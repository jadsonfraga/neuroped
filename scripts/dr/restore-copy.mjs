#!/usr/bin/env node
/**
 * Prova de restauração do backup de produção em cópia separada — apoio
 * metadata-only do workflow `dr-production-restore-drill.yml`.
 *
 * Nada aqui imprime conteúdo de linha. As únicas saídas são nomes de tabela,
 * contagens e um SHA-256 do esquema (tipo + nome dos objetos), suficientes
 * para reconciliar o backup restaurado com a origem sem expor PHI.
 *
 * Modos:
 *   baseline <dump.sql>              carrega o backup num SQLite em memória e
 *                                    imprime {tables, counts, schemaSha256}
 *   count-sql <baseline.json>        imprime UM SELECT de contagens por tabela
 *   schema-sql                       imprime o SELECT do inventário de esquema
 *   observed <counts.json> <schema.json>
 *                                    converte a saída --json do Wrangler em
 *                                    {counts, schemaSha256}
 *   compare <baseline.json> <observed.json> [--tolerate-drift]
 *                                    compara e imprime o relatório; sai 1 se
 *                                    houver divergência (exceto com
 *                                    --tolerate-drift, usado para a produção
 *                                    viva, que recebe escritas durante o run)
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const TABLE_NAME = /^[A-Za-z0-9_]+$/;

export const SCHEMA_SQL =
  "SELECT type, name FROM sqlite_master " +
  "WHERE type IN ('table','index','trigger','view') " +
  "AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' " +
  "ORDER BY type, name";

export function schemaSha256(rows) {
  const lines = rows
    .map((row) => `${row.type}\t${row.name}`)
    .sort();
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

/**
 * O D1 recusa resultado com mais de 100 colunas ("too many columns in result
 * set"), e a produção tem mais tabelas que isso. Cada SELECT conta no máximo
 * COUNT_COLUMNS_PER_STATEMENT tabelas; os SELECTs vão juntos, separados por
 * ";", num único --command, e o Wrangler devolve um resultado por SELECT.
 */
export const COUNT_COLUMNS_PER_STATEMENT = 50;

export function buildCountSql(tables) {
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new Error("Lista de tabelas vazia; contagem recusada.");
  }
  const columns = tables.map((name) => {
    if (typeof name !== "string" || !TABLE_NAME.test(name)) {
      throw new Error(`Nome de tabela fora do padrão aceito: ${String(name).slice(0, 40)}`);
    }
    return `(SELECT COUNT(*) FROM "${name}") AS "${name}"`;
  });
  const statements = [];
  for (let i = 0; i < columns.length; i += COUNT_COLUMNS_PER_STATEMENT) {
    statements.push(`SELECT ${columns.slice(i, i + COUNT_COLUMNS_PER_STATEMENT).join(", ")}`);
  }
  return statements.join(";\n");
}

/**
 * Texto do erro de uma saída --json do Wrangler. Só consultas de contagem e de
 * esquema passam por aqui, então a mensagem cita no máximo nomes de tabela.
 */
export function wranglerErrorText(raw) {
  const text = String(raw).replace(/\u001b\[[0-9;]*m/g, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return "sem detalhe na saída do Wrangler";
  try {
    const payload = JSON.parse(text.slice(start, end + 1));
    const message = payload?.error?.text ?? payload?.error?.message;
    if (typeof message === "string" && message.trim()) return message.trim().slice(0, 300);
  } catch {
    // saída fora do formato: cai no genérico
  }
  return "sem detalhe na saída do Wrangler";
}

/** Extrai as linhas de resultado da saída --json do Wrangler (com ruído). */
export function wranglerRows(raw) {
  const text = String(raw).replace(/\u001b\[[0-9;]*m/g, "");
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end <= start) throw new Error("Saída do Wrangler sem JSON.");
  const payload = JSON.parse(text.slice(start, end + 1));
  const envelopes = Array.isArray(payload) ? payload : [payload];
  const rows = envelopes.flatMap((envelope) =>
    envelope?.success && Array.isArray(envelope.results) ? envelope.results : [],
  );
  if (rows.length === 0) throw new Error("Wrangler não devolveu linhas de resultado.");
  return rows;
}

/**
 * Mensagens do SQLite que citam só nomes de objeto do esquema (nunca valores
 * de linha) e podem sair do processo para diagnóstico. Qualquer outra
 * mensagem (por exemplo "near ...: syntax error", que pode citar um trecho de
 * INSERT) é substituída pelo aviso genérico.
 */
const SCHEMA_ONLY_SQLITE_ERRORS = [
  /^FOREIGN KEY constraint failed$/,
  /^(UNIQUE|NOT NULL|PRIMARY KEY) constraint failed: [A-Za-z0-9_]+\.[A-Za-z0-9_]+(, [A-Za-z0-9_]+\.[A-Za-z0-9_]+)*$/,
  /^CHECK constraint failed: [A-Za-z0-9_ ]{1,80}$/,
  /^no such (table|module|function|column|collation): [A-Za-z0-9_.]+$/,
  /^(table|index|trigger|view) "?[A-Za-z0-9_]+"? already exists$/,
  /^object name reserved for internal use: [A-Za-z0-9_]+$/,
  /^foreign key mismatch - "[A-Za-z0-9_]+" referencing "[A-Za-z0-9_]+"$/,
];

export function safeSqliteError(error) {
  const message = String(error?.message ?? "").trim();
  const code = typeof error?.errcode === "number" ? ` (código SQLite ${error.errcode})` : "";
  const known = SCHEMA_ONLY_SQLITE_ERRORS.some((pattern) => pattern.test(message));
  return known ? `${message}${code}` : `motivo não exibido para não expor dado${code}`;
}

/**
 * Vínculos órfãos do backup: linhas cuja chave estrangeira aponta para uma
 * linha-mãe que não existe. O D1 confere as chaves estrangeiras no fim da
 * importação e desfaz tudo se houver uma só, então o backup não restaura até
 * que elas sejam tratadas. Sai só tabela, tabela-mãe e quantidade.
 */
export async function foreignKeyOrphans(sqlText) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  try {
    db.exec(sqlText);
    const groups = new Map();
    for (const row of db.prepare("PRAGMA foreign_key_check").iterate()) {
      const key = `${row.table} -> ${row.parent}`;
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    const items = [...groups.entries()]
      .map(([link, rows]) => ({ link, rows }))
      .sort((a, b) => a.link.localeCompare(b.link));
    return { total: items.reduce((sum, item) => sum + item.rows, 0), items };
  } finally {
    db.close();
  }
}

export async function baselineFromDump(sqlText) {
  const { DatabaseSync } = await import("node:sqlite");
  // O export do D1 lista as tabelas na ordem de criação; depois de uma
  // reconstrução de tabela (migração que recria e renomeia), linhas-filhas
  // podem vir antes das linhas-mãe. A conferência só conta linhas e lê o
  // esquema, então a checagem de chave estrangeira fica desligada aqui (o
  // padrão do SQLite); a importação no D1 separado continua sendo a prova
  // de que o backup restaura de verdade.
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  try {
    db.exec(sqlText);
    const schemaRows = db.prepare(SCHEMA_SQL).all();
    const tables = schemaRows
      .filter((row) => row.type === "table")
      .map((row) => row.name)
      .filter((name) => TABLE_NAME.test(name));
    const counts = {};
    for (const name of tables) {
      counts[name] = Number(db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n);
    }
    return { tables, counts, schemaSha256: schemaSha256(schemaRows) };
  } finally {
    db.close();
  }
}

function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

/**
 * Ordena as tabelas para que cada uma venha depois das que ela referencia
 * por chave estrangeira. Ciclo ou referência a tabela ausente: a tabela
 * entra na ordem original, depois das que já se resolveram.
 */
export function orderTablesByForeignKeys(tables, depsOf) {
  const pending = [...tables];
  const done = new Set();
  const ordered = [];
  let progressed = true;
  while (pending.length > 0 && progressed) {
    progressed = false;
    for (let i = 0; i < pending.length; i += 1) {
      const name = pending[i];
      const deps = (depsOf(name) ?? []).filter((dep) => dep !== name && tables.includes(dep));
      if (deps.every((dep) => done.has(dep))) {
        ordered.push(name);
        done.add(name);
        pending.splice(i, 1);
        i -= 1;
        progressed = true;
      }
    }
  }
  return [...ordered, ...pending];
}

/**
 * Literal SQL sem perda para um valor da coluna. quote() do SQLite corta um
 * TEXT no primeiro byte NUL; só nesse caso o texto vai como bytes
 * (CAST(X'..' AS TEXT)), que o SQLite lê de volta idêntico.
 */
function literalOf(c) {
  return (
    `CASE WHEN typeof(${c}) = 'text' AND instr(CAST(${c} AS BLOB), X'00') > 0 ` +
    `THEN 'CAST(X''' || hex(${c}) || ''' AS TEXT)' ELSE quote(${c}) END`
  );
}

function literalExpression(column) {
  return literalOf(quoteIdent(column));
}

/** Acima disto, a linha é gravada em partes (o D1 recusa instrução > 100 KB). */
export const ROW_SPLIT_BYTES = 90_000;
const TEXT_CHUNK_CHARS = 8_000;
const BLOB_CHUNK_BYTES = 20_000;
const FIRST_PIECE = 1_000;

/**
 * INSERTs de uma tabela. Uma linha cujo INSERT passaria de ROW_SPLIT_BYTES
 * entra com o primeiro pedaço de cada valor grande e recebe o resto em
 * UPDATEs de até ~64 KB (texto em pedaços; blob e texto com NUL como bytes
 * concatenados). Os gatilhos só são criados depois de todas as linhas, então
 * esses UPDATEs não disparam nada.
 */
function tableInsertStatements(db, name, columns, pk, withoutRowid, deferred = new Set(), later = []) {
  const table = quoteIdent(name);
  // Tabela comum: a linha é achada pelo rowid, que é único e nunca NULL
  // (uma chave primária não inteira pode ter NULL ou se repetir com NULL).
  // WITHOUT ROWID exige chave primária NOT NULL, então ali vale a chave.
  const useRowid = !withoutRowid || pk.length === 0;
  const keyExprs = useRowid ? ["rowid"] : pk.map(quoteIdent);
  const select =
    `SELECT ${[
      ...columns.map((col, i) => `${literalExpression(col)} AS "l${i}"`),
      ...columns.map((col, i) => `typeof(${quoteIdent(col)}) AS "t${i}"`),
      ...keyExprs.map((expr, i) => `quote(${expr}) AS "k${i}"`),
    ].join(", ")} FROM ${table}`;
  const statements = [];
  for (const row of db.prepare(select).iterate()) {
    const literals = columns.map((_, i) => String(row[`l${i}`]));
    const where = keyExprs.map((expr, i) => `${expr} IS ${row[`k${i}`]}`).join(" AND ");
    // Auto-referência (ex.: sessão que aponta para a sessão que a substituiu):
    // a linha entra com NULL e o vínculo é refeito no fim, depois de todas as
    // linhas, porque o D1 confere as chaves estrangeiras em trechos do arquivo.
    const held = columns
      .map((col, i) => ({ col, i }))
      .filter((c) => deferred.has(c.col) && literals[c.i] !== "NULL");
    for (const c of held) {
      later.push(`UPDATE ${table} SET ${quoteIdent(c.col)} = ${literals[c.i]} WHERE ${where};`);
      literals[c.i] = "NULL";
    }
    const plain = `INSERT INTO ${table} (${columns.map(quoteIdent).join(",")}) VALUES(${literals.join(",")});`;
    if (Buffer.byteLength(plain, "utf8") <= ROW_SPLIT_BYTES && (held.length === 0 || !useRowid)) {
      statements.push(plain);
      continue;
    }
    const big = columns
      .map((col, i) => ({ col, i, type: row[`t${i}`], bytes: Buffer.byteLength(literals[i], "utf8") }))
      .filter((c) => (c.type === "text" || c.type === "blob") && c.bytes > 2_000);
    for (const c of big) {
      const ident = quoteIdent(c.col);
      // blob e texto com byte NUL: vão como bytes, concatenados como blob.
      c.asBytes = c.type === "blob" || literals[c.i].startsWith("CAST(X'");
      const length = Number(
        db.prepare(`SELECT length(CAST(${ident} AS BLOB)) AS n, length(${ident}) AS c FROM ${table} WHERE ${where}`).get()[
          c.asBytes ? "n" : "c"
        ],
      );
      const step = c.asBytes ? BLOB_CHUNK_BYTES : TEXT_CHUNK_CHARS;
      c.pieces = [];
      // O primeiro pedaço vai no INSERT e é pequeno, para que uma linha com
      // vários valores grandes não passe do limite do D1 nesse INSERT.
      for (let start = 1; start <= length; ) {
        const size = start === 1 ? FIRST_PIECE : step;
        const pieceSql = c.asBytes
          ? `SELECT 'X''' || hex(substr(CAST(${ident} AS BLOB), ${start}, ${size})) || '''' AS p FROM ${table} WHERE ${where}`
          : `SELECT ${literalOf(`substr(${ident}, ${start}, ${size})`)} AS p FROM ${table} WHERE ${where}`;
        c.pieces.push(String(db.prepare(pieceSql).get().p));
        start += size;
      }
    }
    // O INSERT já leva o primeiro pedaço de cada valor grande (nunca vazio),
    // para que CHECKs de tamanho mínimo da tabela continuem satisfeitos.
    const first = literals.map((lit, i) => big.find((c) => c.i === i)?.pieces[0] ?? lit);
    const insertCols = useRowid ? ["rowid", ...columns.map(quoteIdent)] : columns.map(quoteIdent);
    const insertVals = useRowid ? [row.k0, ...first] : first;
    statements.push(`INSERT INTO ${table} (${insertCols.join(",")}) VALUES(${insertVals.join(",")});`);
    for (const c of big) {
      const ident = quoteIdent(c.col);
      for (const piece of c.pieces.slice(1)) {
        // Concatenar como blob preserva os bytes e mantém length() em bytes,
        // nunca acima do valor final (CHECKs de tamanho máximo).
        const value = c.asBytes ? `CAST(${ident} || ${piece} AS BLOB)` : `${ident} || ${piece}`;
        statements.push(`UPDATE ${table} SET ${ident} = ${value} WHERE ${where};`);
      }
      if (c.asBytes && c.type === "text") {
        statements.push(`UPDATE ${table} SET ${ident} = CAST(${ident} AS TEXT) WHERE ${where};`);
      }
    }
  }
  return statements;
}

/**
 * Regrava o backup numa ordem que o D1 aceita importar. O export do D1 lista
 * as tabelas na ordem de criação; depois de uma reconstrução de tabela, uma
 * tabela-filha (com linhas) pode vir antes da mãe, e o D1 recusa o INSERT
 * ("no such table: main.<mãe>"). Aqui: todas as tabelas na ordem das chaves
 * estrangeiras, cada uma com suas linhas (valores pelo quote() do SQLite),
 * depois índices, gatilhos e visões. Nada é impresso; o arquivo de saída
 * fica no diretório efêmero do job.
 */
export async function reorderDump(sqlText) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  try {
    db.exec(sqlText);
    const objects = db
      .prepare(
        "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL " +
          "AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid",
      )
      .all();
    const tableSql = new Map(objects.filter((o) => o.type === "table").map((o) => [o.name, o.sql]));
    const tables = [...tableSql.keys()];
    const byLowerName = new Map(tables.map((t) => [t.toLowerCase(), t]));
    const deps = new Map(
      tables.map((name) => [
        name,
        db
          .prepare(`PRAGMA foreign_key_list(${quoteIdent(name)})`)
          .all()
          .map((row) => byLowerName.get(String(row.table).toLowerCase()) ?? row.table),
      ]),
    );
    const out = ["PRAGMA defer_foreign_keys=TRUE;"];
    const later = [];
    // Índices UNIQUE criados à parte podem ser o alvo de uma chave estrangeira
    // (REFERENCES mae(codigo)); sem eles o D1 recusa o INSERT da filha com
    // "foreign key mismatch". Por isso entram logo após a tabela, antes das linhas.
    const earlyIndexes = new Set();
    // Só os UNIQUE que alguma chave estrangeira usa: os demais ficam no fim,
    // para nunca indexar o prefixo temporário de um valor grande dividido.
    const referencedKeys = new Set();
    for (const t of tables) {
      const groups = new Map();
      for (const fk of db.prepare(`PRAGMA foreign_key_list(${quoteIdent(t)})`).all()) {
        if (fk.to == null) continue;
        // O SQLite resolve nomes sem diferenciar maiúsculas; a comparação também.
        const key = `${String(fk.table).toLowerCase()}\u0000${fk.id}`;
        groups.set(key, [...(groups.get(key) ?? []), [Number(fk.seq), String(fk.to).toLowerCase()]]);
      }
      for (const [key, cols] of groups) {
        const parent = key.split("\u0000")[0];
        referencedKeys.add(`${parent}\u0000${cols.map((c) => c[1]).sort().join("\u0000")}`);
      }
    }
    for (const name of orderTablesByForeignKeys(tables, (t) => deps.get(t))) {
      out.push(`${tableSql.get(name)};`);
      for (const idx of db.prepare(`PRAGMA index_list(${quoteIdent(name)})`).all()) {
        const object = objects.find((o) => o.type === "index" && o.name === idx.name);
        const idxCols = db
          .prepare(`PRAGMA index_info(${quoteIdent(idx.name)})`)
          .all()
          .map((c) => (c.name == null ? null : String(c.name).toLowerCase()));
        const usedByForeignKey =
          !idxCols.includes(null) &&
          referencedKeys.has(`${name.toLowerCase()}\u0000${[...idxCols].sort().join("\u0000")}`);
        if (Number(idx.unique) === 1 && idx.origin === "c" && object && usedByForeignKey) {
          out.push(`${object.sql};`);
          earlyIndexes.add(idx.name);
        }
      }
      const info = db
        .prepare(`PRAGMA table_xinfo(${quoteIdent(name)})`)
        .all()
        .filter((col) => Number(col.hidden) === 0);
      const columns = info.map((col) => col.name);
      if (columns.length === 0) continue;
      const pk = info
        .filter((col) => Number(col.pk) > 0)
        .sort((a, b) => Number(a.pk) - Number(b.pk))
        .map((col) => col.name);
      const pkCols = new Set(pk);
      const nullable = new Set(info.filter((col) => Number(col.notnull) === 0).map((col) => col.name));
      const deferred = new Set(
        db
          .prepare(`PRAGMA foreign_key_list(${quoteIdent(name)})`)
          .all()
          .filter((fk) => String(fk.table).toLowerCase() === name.toLowerCase() && nullable.has(fk.from) && !pkCols.has(fk.from))
          .map((fk) => fk.from),
      );
      const withoutRowid = /\bWITHOUT\s+ROWID\b/i.test(tableSql.get(name));
      for (const statement of tableInsertStatements(db, name, columns, pk, withoutRowid, deferred, later)) out.push(statement);
    }
    out.push(...later);
    reorderDump.lastDeferredLinks = later.length;
    for (const type of ["index", "trigger", "view"]) {
      for (const object of objects.filter((o) => o.type === type && !earlyIndexes.has(o.name))) out.push(`${object.sql};`);
    }
    return `${out.join("\n")}\n`;
  } finally {
    db.close();
  }
}

/** Limite do D1 para uma instrução SQL (100 KB). */
export const D1_MAX_STATEMENT_BYTES = 100_000;

/**
 * Linha de erro sem dado: o que estiver entre aspas simples ou duplas, blobs
 * X'..' e números longos viram reticências. Sobra a forma do erro (tipo,
 * código, nomes fora de aspas), que é o que falta para corrigir a rotina.
 */
export function redactErrorLine(line) {
  return String(line)
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/X'[0-9A-Fa-f]*'/g, "X'…'")
    .replace(/'(?:[^']|'')*'/g, "'…'")
    .replace(/"(?:[^"]|"")*"/g, '"…"')
    .replace(/\d{4,}/g, "#")
    .trim()
    .slice(0, 200);
}

/**
 * Do log da importação: mensagens de esquema da lista segura e códigos de
 * erro da API; sem nenhuma delas, até 3 linhas de erro com todo trecho entre
 * aspas oculto. O resto do log nunca sai.
 */
export function importErrorSummary(raw) {
  const text = String(raw).replace(/\u001b\[[0-9;]*m/g, "");
  const found = new Set();
  for (const match of text.matchAll(/([^\n:]+(?::[^\n:]+)?): SQLITE_[A-Z_]+/g)) {
    const message = match[1].replace(/^.*\[ERROR\]\s*/, "").trim();
    if (SCHEMA_ONLY_SQLITE_ERRORS.some((pattern) => pattern.test(message))) found.add(message);
  }
  for (const match of text.matchAll(/\[code: (\d{3,6})\]/g)) found.add(`código da API ${match[1]}`);
  if (found.size > 0) return [...found].slice(0, 5).join("; ");
  const lines = text
    .split("\n")
    .filter((line) => /ERROR|Error|SQLITE_|code:/.test(line))
    .map(redactErrorLine)
    .filter(Boolean);
  if (lines.length === 0) return "motivo não exibido para não expor dado";
  return `${[...new Set(lines)].slice(0, 3).join(" | ")} (trechos entre aspas ocultos)`;
}

/** Métricas da regravação, sem conteúdo: quantas instruções e o tamanho. */
export function statementStats(sql) {
  const statements = String(sql).split(";\n").filter((statement) => statement.trim());
  let maxBytes = 0;
  let overLimit = 0;
  for (const statement of statements) {
    const bytes = Buffer.byteLength(statement, "utf8");
    if (bytes > maxBytes) maxBytes = bytes;
    if (bytes > D1_MAX_STATEMENT_BYTES) overLimit += 1;
  }
  return { statements: statements.length, maxBytes, overLimit };
}

export function observedFrom(countsRaw, schemaRaw) {
  const counts = {};
  for (const row of wranglerRows(countsRaw)) {
    for (const [name, value] of Object.entries(row)) counts[name] = Number(value);
  }
  return { counts, schemaSha256: schemaSha256(wranglerRows(schemaRaw)) };
}

export function compare(baseline, observed, { tolerateDrift = false } = {}) {
  const mismatches = [];
  for (const name of baseline.tables) {
    const expected = baseline.counts[name];
    const actual = observed.counts[name];
    if (actual !== expected) mismatches.push({ table: name, expected, actual: actual ?? null });
  }
  const schemaOk = baseline.schemaSha256 === observed.schemaSha256;
  const totalRows = baseline.tables.reduce((sum, name) => sum + baseline.counts[name], 0);
  const ok = schemaOk && mismatches.length === 0;
  return { ok, pass: ok || tolerateDrift, schemaOk, tables: baseline.tables.length, totalRows, mismatches };
}

async function main(argv) {
  const [mode, ...args] = argv;
  switch (mode) {
    case "baseline": {
      let result;
      try {
        result = await baselineFromDump(readFileSync(args[0], "utf8"));
      } catch (error) {
        // A mensagem do SQLite pode citar um trecho do SQL (e portanto de
        // dado); só mensagens de esquema da lista acima saem do processo.
        throw new Error(`o backup não carregou no SQLite local de conferência: ${safeSqliteError(error)}.`);
      }
      process.stdout.write(JSON.stringify(result));
      return 0;
    }
    case "count-sql": {
      const baseline = JSON.parse(readFileSync(args[0], "utf8"));
      process.stdout.write(buildCountSql(baseline.tables));
      return 0;
    }
    case "fk-check": {
      let result;
      try {
        result = await foreignKeyOrphans(readFileSync(args[0], "utf8"));
      } catch (error) {
        throw new Error(`o backup não carregou para conferir vínculos: ${safeSqliteError(error)}.`);
      }
      process.stdout.write(`vinculos_orfaos=${result.total}\n`);
      for (const item of result.items) process.stdout.write(`  ${item.link}: ${item.rows} linha(s)\n`);
      return 0;
    }
    case "reorder": {
      let sql;
      try {
        sql = await reorderDump(readFileSync(args[0], "utf8"));
      } catch (error) {
        throw new Error(`o backup não pôde ser reordenado: ${safeSqliteError(error)}.`);
      }
      writeFileSync(args[1], sql, { mode: 0o600 });
      const stats = statementStats(sql);
      process.stdout.write(
        `regravado: instrucoes=${stats.statements} maior_instrucao_bytes=${stats.maxBytes} ` +
          `acima_do_limite_d1=${stats.overLimit} autorreferencias_adiadas=${reorderDump.lastDeferredLinks ?? 0}
`,
      );
      return 0;
    }
    case "import-error":
      console.error(`Import na cópia falhou: ${importErrorSummary(readFileSync(args[0], "utf8"))}`);
      return 0;
    case "wrangler-error":
      console.error(`Wrangler recusou a consulta: ${wranglerErrorText(readFileSync(args[0], "utf8"))}`);
      return 0;
    case "schema-sql":
      process.stdout.write(SCHEMA_SQL);
      return 0;
    case "observed": {
      const result = observedFrom(readFileSync(args[0], "utf8"), readFileSync(args[1], "utf8"));
      process.stdout.write(JSON.stringify(result));
      return 0;
    }
    case "compare": {
      const baseline = JSON.parse(readFileSync(args[0], "utf8"));
      const observed = JSON.parse(readFileSync(args[1], "utf8"));
      const result = compare(baseline, observed, { tolerateDrift: args.includes("--tolerate-drift") });
      process.stdout.write(
        `tabelas=${result.tables} linhas=${result.totalRows} esquema=${result.schemaOk ? "igual" : "DIVERGENTE"} ` +
          `divergencias=${result.mismatches.length}\n`,
      );
      for (const item of result.mismatches) {
        process.stdout.write(`  ${item.table}: esperado ${item.expected}, obtido ${item.actual}\n`);
      }
      return result.pass ? 0 : 1;
    }
    default:
      console.error("Modo inválido. Use baseline | count-sql | schema-sql | observed | compare | reorder | import-error | wrangler-error.");
      return 2;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(`restore-copy: ${error instanceof Error ? error.message : "falha"}`);
      process.exit(1);
    },
  );
}
