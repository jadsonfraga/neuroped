// Automatic, presentation-only structuring for text pasted into the PANT renderer.
// It may add Markdown syntax (#, |, ---, "- ") and replace bullet glyphs, but it
// never adds, removes, reorders or rewrites a word. `wordsOf` guards that invariant
// and structurePastedText fails closed if it is ever violated.

const TERMINAL = /[.!?;:,…]$/;
const BULLET = /^[•●▪◦·‣∙]\s+/;
const LIST = /^(?:[-*+]\s+|\d{1,3}[.)]\s+|[a-z][.)]\s+)/i;
const NUMBER_PREFIX = /^(?:\d{1,3}(?:\.\d{1,3})*[.)]?|[IVXLC]{1,6}[.)])\s+/;

export function wordsOf(text) {
  return String(text).normalize("NFC").match(/[\p{L}\p{N}]+/gu) || [];
}

function words(line) {
  return line.split(/\s+/).filter(Boolean).length;
}

function hasLetters(line) {
  return /\p{L}/u.test(line);
}

// Registro profissional ("CRM-PE 25.227 | RQE 17.756") é linha de identificação, nunca título de seção.
const REGISTRY_LINE = /\b(?:CRM|RQE|CRP|CRFa|CREFITO|COREN)\b[\s-]*(?:[A-Z]{2}\b)?\s*\d/i;

function isUpperTitle(line) {
  const letters = line.replace(NUMBER_PREFIX, "").match(/\p{L}/gu) || [];
  return letters.length >= 3 && !/\p{Ll}/u.test(line) && words(line) <= 12 && line.length <= 100 && !/[.;,]$/.test(line) && !REGISTRY_LINE.test(line);
}

function isLabel(line) {
  return /^[\p{Lu}\d][^:]{1,58}:$/u.test(line) && words(line) <= 8;
}

function isShortTitle(line) {
  return /^[\p{Lu}\d]/u.test(line) && words(line) <= 8 && line.length <= 70 && !TERMINAL.test(line) && hasLetters(line);
}

function isLongText(line) {
  return words(line) >= 10 || /[.!?…]$/.test(line);
}

function escapeCell(cell) {
  return cell.trim().replace(/\|/g, "\\|");
}

function splitPipeRow(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function isPipeSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
}

function tableToMarkdown(rows) {
  const cols = rows.reduce((width, row) => Math.max(width, row.length), 0);
  const pad = (r) => [...r, ...Array(cols - r.length).fill("")];
  const line = (r) => "| " + pad(r).map((c) => escapeCell(c) || " ").join(" | ") + " |";
  return [line(rows[0]), "| " + Array(cols).fill("---").join(" | ") + " |", ...rows.slice(1).map(line)].join("\n");
}

function tabCells(line, expectedWidth = 0) {
  if (!line.includes("\t")) return null;
  const cells = line.split("\t");
  const filled = cells.filter((cell) => cell.trim()).length;
  if (filled >= 2 || (filled === 1 && cells.length === expectedWidth)) return cells;
  return null;
}
const FRAMED_ROW = (l) => /^\s*\|.*\|\s*$/.test(l);
const PIPE_ROW = (l) => FRAMED_ROW(l) && splitPipeRow(l).length >= 2;
const BARE_PIPE_ROW = (l) => /(?<!\\)\|/.test(l) && splitPipeRow(l).length >= 2;
const SPACE_ROW = (l) => !/[\t|]/.test(l) && l.trim().split(/\s{2,}/).length >= 2;

// Collects consecutive delimited rows. Strict mode (any text) accepts only tab-separated rows
// (as copied from Word/Excel/Sheets) and pipe rows framed by "|". Loose mode, used only right
// after a clinical table title or on a recognised clinical header row, also accepts pipes
// without the outer bars and columns separated by two or more spaces.
function readDelimited(lines, start, loose) {
  const first = lines[start];
  const hasMarkdownSeparator = isPipeSeparator(lines[start + 1] ?? "");
  const pipeRow = loose || hasMarkdownSeparator ? BARE_PIPE_ROW : PIPE_ROW;
  // A one-column Markdown table (the framed title produced for free-text prescriptions) is a table
  // only when its separator row follows, so reapplying the structuring to its own output is stable.
  const oneColumn = FRAMED_ROW(first) && hasMarkdownSeparator;
  const firstTabRow = tabCells(first);
  const kind = firstTabRow ? "tab" : pipeRow(first) || oneColumn ? "pipe" : loose && SPACE_ROW(first) ? "space" : null;
  if (!kind) return null;
  const rows = [];
  let i = start;
  let hasSeparator = false;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (kind === "pipe" && isPipeSeparator(l)) {
      if (i !== start + 1) break;
      hasSeparator = true;
      continue;
    }
    if (kind === "tab") {
      const cells = tabCells(l, firstTabRow.length);
      if (!cells) break;
      rows.push(cells);
      continue;
    }
    if (kind === "pipe" ? !(pipeRow(l) || (oneColumn && FRAMED_ROW(l))) : !SPACE_ROW(l)) break;
    rows.push(kind === "pipe" ? splitPipeRow(l) : l.trim().split(/\s{2,}/));
  }
  return rows.length ? { kind, rows, end: i, hasSeparator } : null;
}

function readTable(lines, start, loose = false) {
  const table = readDelimited(lines, start, loose);
  if (!table || table.rows.length < 2) return null;
  // Marked discards cells beyond the header width. Normalize irregular tables
  // before lexing so every cell reaches the PDF.
  const width = table.rows[0].length;
  const rectangular = table.rows.every((row) => row.length === width);
  const separatorWidth = table.hasSeparator ? splitPipeRow(lines[start + 1]).length : 0;
  const framed = FRAMED_ROW(lines[start]);
  if (table.kind === "pipe" && framed && rectangular && separatorWidth === width) {
    return { end: table.end, markdown: lines.slice(start, table.end).join("\n"), converted: false };
  }
  return { end: table.end, markdown: tableToMarkdown(table.rows), converted: true };
}

// ---- Clinical tables: "QUADRO DE TERAPIAS" / "QUADRO DE FARMACOLOGIA" and plain prescriptions ----
const THERAPY_TITLE = /^(?:(?:quadro|tabela)\s+(?:de\s+|das\s+)?|(?:prescrição|carga horária|plano)\s+de\s+)?terapias(?:\s+(?:indicadas|prescritas|propostas|recomendadas))?$/iu;
const DRUG_TITLE = /^(?:(?:quadro|tabela)\s+(?:de\s+|da\s+|das\s+)?|prescrição\s+de\s+)?(?:medicações|medicamentos|fármacos|farmacologia|farmacoterapia)(?:\s+(?:indicad[ao]s|prescrit[ao]s|propost[ao]s|recomendad[ao]s))?$|^tratamento medicamentoso$/iu;
const THERAPY_COLUMNS = "carga horária|carga|frequência e duração|frequência|duração|responsável|objetivo principal|objetivo|indicação|evidência|justificativa";
const THERAPY_HEADER = new RegExp(`^(?:terapia|intervenção|especialidade)(?:\\s+(?:${THERAPY_COLUMNS})){1,5}$`, "iu");
const DRUG_COLUMNS = "dose por tomada|dose|posologia|concentração|horários?|via|duração|ajustes|frequência|responsável|e";
const DRUG_HEADER = new RegExp(`^(?=.*\\b(?:dose|posologia|concentração)\\b)(?:medicamento|fármaco|medicação)(?:\\s+e\\s+concentração)?(?:\\s+(?:${DRUG_COLUMNS})){1,6}$`, "iu");
const EXPLICIT_TABLE_TITLE = /^(?:quadro|tabela)\b/i;
const COLUMN_HEAD = /^(?:terapia|interven[çc][ãa]o|especialidade|medicamentos?(?: e concentra[çc][ãa]o)?|f[áa]rmaco|medica[çc][ãa]o)$/i;
const THERAPY_UNIT = /\b(?:\d+(?:[.,]\d+)?|uma?|duas|tr[êe]s|quatro|cinco|seis|meia)\s*(?:h(?:oras?)?|min(?:utos?)?|sess(?:ão|ões)|vezes|x)\s*(?:\/|por|ao|na|no|a cada|semanais?|quinzenais?|mensais?|diári[ao]s?)|\b(?:semanais?|quinzenais?|mensais?)\b/iu;
const DRUG_UNIT = /\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|mL|gotas?|comprimidos?|cápsulas?|UI)\b/iu;

function cleanTitle(line) {
  return line.trim().replace(/^#{1,6}\s+/, "").replace(/[*_=+`]/g, "").replace(NUMBER_PREFIX, "").replace(/[:.]$/, "").trim();
}

function clinicalTitle(line) {
  const title = cleanTitle(line);
  const explicit = EXPLICIT_TABLE_TITLE.test(title);
  if (THERAPY_TITLE.test(title)) return { therapy: true, explicit, headerLine: false };
  if (DRUG_TITLE.test(title)) return { therapy: false, explicit, headerLine: false };
  if (THERAPY_HEADER.test(title)) return { therapy: true, explicit: false, headerLine: true };
  if (DRUG_HEADER.test(title)) return { therapy: false, explicit: false, headerLine: true };
  return null;
}

// A title line that introduces a table (not a header row that already names the columns).
function isClinicalTitle(line) {
  const info = line && clinicalTitle(line);
  return Boolean(info && !info.headerLine);
}

// A delimited row whose first cell is a column name ("Terapia", "Medicamento e concentração"…).
function isHeaderRow(cells) {
  return COLUMN_HEAD.test(cells[0].trim()) && !cells.some((c) => /\d/.test(c));
}

// Detect clinical blocks conservatively; retain entire prescriptions when column boundaries are ambiguous.
function readClinicalTable(lines, start) {
  const header = lines[start].trim();
  if (/[|\t\\]/.test(header)) return null;
  const info = clinicalTitle(header);
  if (!info) return null;
  const heading = header.replace(/^#{1,6}\s+/, "");
  let i = start + 1;
  if (!lines[i]?.trim()) i++;

  // A title followed by a line that names the columns stays a heading; that line starts the table.
  if (!info.headerLine && lines[i]?.trim() && !/[|\t\\]/.test(lines[i]) && clinicalTitle(lines[i])?.headerLine) return null;

  // Delimited rows under a title: with a real header row the title stays a heading and the table
  // is read on its own; with data rows only, the title becomes the table header (no word is added).
  if (!info.headerLine && lines[i]) {
    const delimited = readDelimited(lines, i, true);
    if (delimited) {
      if (delimited.hasSeparator || isHeaderRow(delimited.rows[0])) return null;
      return { end: delimited.end, markdown: tableToMarkdown([[heading], ...delimited.rows]), converted: true };
    }
  }

  // Free rows: one per line, kept whole in a single cell because column boundaries are ambiguous.
  // After an explicit "Quadro/Tabela de …" title any short row belongs to the table; otherwise
  // each row must carry a recognisable unit (carga horária or dose).
  const unit = info.therapy ? THERAPY_UNIT : DRUG_UNIT;
  const explicit = info.explicit && !info.headerLine;
  const rows = [];
  for (; i < lines.length; i++) {
    const row = lines[i].trim();
    if (!row || /^#|^.{1,70}:$/.test(row) || /[|\\]/.test(row) || isUpperTitle(row) || /^(?:carga total|total)\b/i.test(row)) break;
    if (!(unit.test(row) || (explicit && !isLongText(row)))) break;
    rows.push([row]);
  }
  if (!rows.length) return null;
  // Keep the original heading and all characters of each prescription.
  return { end: i, markdown: tableToMarkdown([[heading], ...rows]), converted: true };
}

/**
 * @param {string} input text pasted or loaded by the clinician
 * @returns {{markdown:string, mode:"markdown"|"plain", headings:number, tables:number, lists:number, titles:string[], changed:boolean}}
 */
export function structurePastedText(input) {
  const source = String(input ?? "").replace(/\r\n?/g, "\n").replace(/ /g, " ");
  const explicitHeadings = /^#{1,6}\s+\S/m.test(source);
  const mode = explicitHeadings ? "markdown" : "plain";
  const lines = source.split("\n");
  const blocks = [];
  let headings = 0;
  let tables = 0;
  let lists = 0;
  let inFence = false;

  const followingText = new Array(lines.length);
  let nextNonblank = "";
  for (let i = lines.length - 1; i >= 0; i--) {
    followingText[i] = nextNonblank;
    nextNonblank = lines[i].trim() || nextNonblank;
  }
  let previousNonblank = "";
  let previousBlock;
  let previousWasBlank = true;
  // Loose delimiters (pipes without outer bars, columns split by 2+ spaces) are read only
  // right after a clinical table title or on a row that starts with a column name.
  const looseContext = (raw, preceding) => {
    if (isClinicalTitle(preceding)) return true;
    if (BARE_PIPE_ROW(raw)) return isHeaderRow(splitPipeRow(raw));
    return SPACE_ROW(raw) && isHeaderRow(raw.trim().split(/\s{2,}/));
  };
  const append = (block) => {
    blocks.push(block);
    previousWasBlank = block.type === "blank";
    if (!previousWasBlank) previousBlock = block;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    const preceding = previousNonblank;
    if (line) previousNonblank = line;
    if (/^```/.test(line)) inFence = !inFence;
    if (inFence || /^```/.test(line)) {
      append({ type: "raw", text: raw });
      continue;
    }
    if (!line) {
      append({ type: "blank" });
      continue;
    }
    const table = readTable(lines, i, looseContext(raw, preceding)) || readClinicalTable(lines, i);
    if (table) {
      append({ type: "table", text: table.markdown });
      if (table.converted) tables++;
      i = table.end - 1;
      previousNonblank = lines[i].trim();
      continue;
    }
    if (mode === "markdown") {
      append({ type: "raw", text: raw });
      continue;
    }
    if (BULLET.test(line)) {
      append({ type: "list", text: "- " + line.replace(BULLET, "") });
      lists++;
      continue;
    }
    if (LIST.test(line) && !isUpperTitle(line)) {
      append({ type: "list", text: line });
      continue;
    }
    const prevClosed = previousWasBlank || previousBlock?.type !== "para" || TERMINAL.test(previousBlock.text);
    const following = followingText[i];
    const hasDose = DRUG_UNIT.test(line);
    if (((isUpperTitle(line) && !hasDose) || isClinicalTitle(line)) && following) {
      append({ type: "heading", text: "## " + line });
      headings++;
      continue;
    }
    if (!hasDose && isLabel(line) && following && !isLabel(following) && prevClosed) {
      append({ type: "heading", text: "### " + line });
      headings++;
      continue;
    }
    if (!hasDose && isShortTitle(line) && prevClosed && following && isLongText(following) && !readTable(lines, i + 1, looseContext(lines[i + 1], line)) && !readClinicalTable(lines, i + 1)) {
      append({ type: "heading", text: "## " + line });
      headings++;
      continue;
    }
    // Hard-wrapped line continuing a sentence (e.g. copied from a PDF): keep it in the same paragraph.
    const last = blocks.at(-1);
    if (last && last.type === "para" && !TERMINAL.test(last.text) && /^\p{Ll}/u.test(line)) {
      last.text += " " + line;
      continue;
    }
    append({ type: "para", text: line });
  }

  // A leading all-caps line above other sections is the document title (level 1).
  const firstText = blocks.find((b) => b.type !== "blank");
  if (mode === "plain" && headings >= 2 && firstText && firstText.type === "heading" &&
      firstText.text.startsWith("## ") && isUpperTitle(firstText.text.slice(3)) &&
      !NUMBER_PREFIX.test(firstText.text.slice(3))) {
    firstText.text = "# " + firstText.text.slice(3);
  }

  let markdown;
  if (mode === "markdown") {
    markdown = blocks.map((b) => (b.type === "blank" ? "" : b.text)).join("\n");
  } else {
    const out = [];
    let previousType;
    for (const block of blocks) {
      if (block.type === "blank") continue;
      const tight = previousType === block.type && (block.type === "list" || block.type === "raw");
      out.push((out.length && !tight ? "\n" : "") + block.text);
      previousType = block.type;
    }
    markdown = out.join("\n");
  }
  markdown = markdown.replace(/\n{3,}/g, "\n\n").trim() + "\n";

  const before = wordsOf(source);
  const after = wordsOf(markdown);
  if (before.length !== after.length || before.some((w, k) => w !== after[k])) {
    throw Error("A estruturação automática alteraria o texto. Confira o conteúdo colado e gere a prévia novamente.");
  }
  const titles = markdown.split("\n").filter((l) => /^#{1,6}\s+\S/.test(l)).map((l) => l.replace(/^#{1,6}\s+/, ""));
  return { markdown, mode, headings, tables, lists, titles, changed: markdown.trim() !== source.trim() };
}
