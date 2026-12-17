/**
 * receptionImport.ts — leitura da exportação CSV de agendamentos do
 * BoaConsulta para a agenda da recepção (chave `reception_agenda`).
 *
 * O formato exato da exportação do BoaConsulta não foi visto (DADO AUSENTE):
 * as colunas são reconhecidas por apelidos comuns em português, e o que não
 * for reconhecido vira linha recusada com o motivo, nunca um palpite. O
 * arquivo é lido no navegador; ao servidor só vão as linhas já mapeadas.
 */
import type { AppointmentStatus } from "./operations";
import { isValidLocalDate, isValidLocalDateTime } from "./operations";

export interface ImportRow {
  /** Número da linha no arquivo (cabeçalho = 1). */
  ref: number;
  startsAtLocal: string;
  patientName: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  status: AppointmentStatus | null;
  serviceName: string;
  birthDate: string;
  payerKind: "particular" | "convenio" | "";
  payerName: string;
  city: string;
}

export interface ImportRejection {
  ref: number;
  reason: string;
}

export interface ParsedImport {
  rows: ImportRow[];
  rejected: ImportRejection[];
  /** Colunas reconhecidas, para a tela mostrar o que foi lido. */
  recognized: string[];
  /** Colunas do arquivo que não foram usadas. */
  ignored: string[];
}

export const IMPORT_MAX_ROWS = 5000;
export const IMPORT_BATCH_SIZE = 100;

const ALIASES: Record<string, string[]> = {
  date: ["data", "data consulta", "data da consulta", "data agendamento", "data do agendamento", "dia", "data atendimento", "data do atendimento"],
  time: ["hora", "horario", "hora consulta", "hora da consulta", "hora inicio", "inicio", "hora agendamento"],
  datetime: ["data hora", "data e hora", "data hora consulta", "data e hora da consulta", "inicio consulta"],
  patientName: ["paciente", "nome paciente", "nome do paciente", "nome completo", "nome", "crianca", "nome da crianca"],
  guardianName: ["responsavel", "responsavel legal", "nome responsavel", "nome do responsavel", "mae", "pai"],
  guardianPhone: ["telefone", "celular", "whatsapp", "telefone responsavel", "celular responsavel", "fone", "contato"],
  guardianEmail: ["email", "e mail", "email responsavel"],
  status: ["status", "situacao", "situacao consulta", "status consulta", "status do agendamento"],
  serviceName: ["tipo", "tipo de consulta", "tipo consulta", "procedimento", "servico", "tipo de atendimento", "modalidade"],
  birthDate: ["data nascimento", "data de nascimento", "nascimento", "data nasc", "dt nascimento"],
  payer: ["convenio", "plano", "plano de saude", "forma de pagamento", "pagamento"],
  city: ["cidade", "municipio"],
};

export function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[_./\\-]+/g, " ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** CSV com aspas, separador ";" ou "," (o mais frequente no cabeçalho), CRLF ou LF. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === "\"") {
        if (source[index + 1] === "\"") {
          field += "\"";
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === "\"") quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** "02/05/2019", "2019-05-02", "2/5/19" (sem século: recusado) → AAAA-MM-DD ou "". */
export function parseDate(value: string): string {
  const text = value.trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const br = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const parts = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : br ? [Number(br[3]), Number(br[2]), Number(br[1])] : null;
  if (!parts) return "";
  const date = `${parts[0]}-${pad(parts[1])}-${pad(parts[2])}`;
  return isValidLocalDate(date) ? date : "";
}

/** "14:30", "14h30", "14h", "9:05:00" → HH:MM ou "". */
export function parseTime(value: string): string {
  const match = value.trim().toLocaleLowerCase("pt-BR").match(/(\d{1,2})\s*(?::|h)\s*(\d{2})?/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  if (hour > 23 || minute > 59) return "";
  return `${pad(hour)}:${pad(minute)}`;
}

/** Situação do BoaConsulta → situação da agenda; desconhecida → null. */
export function parseStatus(value: string): AppointmentStatus | null | "unknown" {
  const text = normalizeHeader(value);
  if (!text) return null;
  if (/^(nao compareceu|faltou|falta|no show|ausente)/.test(text)) return "no_show";
  if (/^(cancel|desmarc)/.test(text)) return "cancelled";
  if (/^(atendid|realizad|conclu|finalizad|compareceu|presente)/.test(text)) return "completed";
  if (/^(confirmad)/.test(text)) return "confirmed";
  if (/^(agendad|marcad|pendente|aguardando|a confirmar|nao confirmad)/.test(text)) return "requested";
  return "unknown";
}

function cellOf(cells: string[], index: number | undefined): string {
  return index === undefined ? "" : (cells[index] ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Lê o CSV e mapeia cada linha. Recusa (com motivo) linha sem data/hora
 * reconhecível, sem nome da criança ou com situação desconhecida. Não
 * decide a situação de consulta passada sem situação: isso o servidor recusa.
 */
export function parseBoaConsultaAppointments(text: string): ParsedImport {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], rejected: [], recognized: [], ignored: [] };
  const header = table[0].map(normalizeHeader);
  const columns: Record<string, number> = {};
  const used = new Set<number>();
  for (const [key, aliases] of Object.entries(ALIASES)) {
    // Correspondência exata primeiro, na ordem dos apelidos.
    for (const alias of aliases) {
      const index = header.findIndex((name, position) => name === alias && !used.has(position));
      if (index >= 0) {
        columns[key] = index;
        used.add(index);
        break;
      }
    }
  }
  const recognized = Object.keys(columns);
  const ignored = table[0].filter((_, index) => !used.has(index)).map((name) => name.trim()).filter(Boolean);
  const rows: ImportRow[] = [];
  const rejected: ImportRejection[] = [];
  const body = table.slice(1, IMPORT_MAX_ROWS + 1);
  body.forEach((cells, index) => {
    const ref = index + 2;
    const dateCell = cellOf(cells, columns.datetime ?? columns.date);
    const date = parseDate(dateCell);
    const timeSource = columns.time !== undefined ? cellOf(cells, columns.time) : dateCell.replace(/^\S+\s*/, "");
    const time = parseTime(timeSource);
    if (!date) return rejected.push({ ref, reason: "data da consulta ausente ou inválida" });
    if (!time) return rejected.push({ ref, reason: "horário ausente ou inválido" });
    const startsAtLocal = `${date}T${time}`;
    if (!isValidLocalDateTime(startsAtLocal)) return rejected.push({ ref, reason: "data/hora inválida" });
    const patientName = cellOf(cells, columns.patientName);
    if (!patientName) return rejected.push({ ref, reason: "nome da criança ausente" });
    const status = parseStatus(cellOf(cells, columns.status));
    if (status === "unknown") return rejected.push({ ref, reason: `situação não reconhecida: "${cellOf(cells, columns.status).slice(0, 30)}"` });
    const payerCell = cellOf(cells, columns.payer);
    const payerNormalized = normalizeHeader(payerCell);
    const payerKind = !payerCell ? "" : /^particular/.test(payerNormalized) ? "particular" : "convenio";
    const birthCell = cellOf(cells, columns.birthDate);
    const birthDate = birthCell ? parseDate(birthCell) : "";
    if (birthCell && !birthDate) return rejected.push({ ref, reason: "data de nascimento inválida" });
    rows.push({
      ref,
      startsAtLocal,
      patientName: patientName.slice(0, 120),
      guardianName: cellOf(cells, columns.guardianName).slice(0, 120),
      guardianPhone: cellOf(cells, columns.guardianPhone).slice(0, 40),
      guardianEmail: cellOf(cells, columns.guardianEmail).slice(0, 180),
      status,
      serviceName: cellOf(cells, columns.serviceName).slice(0, 80),
      birthDate,
      payerKind,
      payerName: payerKind === "convenio" ? payerCell.slice(0, 80) : "",
      city: cellOf(cells, columns.city).slice(0, 80),
    });
    return undefined;
  });
  if (table.length - 1 > IMPORT_MAX_ROWS) {
    rejected.push({ ref: IMPORT_MAX_ROWS + 2, reason: `arquivo com mais de ${IMPORT_MAX_ROWS} linhas: o restante não foi lido` });
  }
  return { rows, rejected, recognized, ignored };
}
