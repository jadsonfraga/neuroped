/**
 * Login da família (acesso de 6 meses) — regras puras, compartilhadas entre o
 * backend (Cloudflare Functions) e as telas (equipe e família).
 *
 * Princípios (não negociáveis):
 *  - a credencial nasce na consulta: login + código gerados na hora, válidos
 *    por exatamente 6 meses de calendário a partir da data da consulta;
 *  - o código NUNCA é guardado em claro: só o blind index (mesmo padrão do
 *    Portal da Família, 0034) e ele é exibido uma única vez à equipe;
 *  - a família só acessa o próprio filho: toda leitura/escrita deriva o
 *    patient_id da sessão, nunca do corpo da requisição;
 *  - acesso encerrado = acesso encerrado: expirada ou revogada, a credencial
 *    não lê, não escreve, não envia arquivo nem mensagem — e as sessões
 *    abertas morrem junto (a sessão é revalidada a cada requisição);
 *  - NADA de agendamento pela família: lembrete e mensagens só orientam a
 *    falar com a recepção (WhatsApp da clínica). Sem reserva de horário;
 *  - nenhum conteúdo clínico é gerado pelo sistema: sem escore, sem
 *    classificação, sem interpretação. A Amanda segue observação estruturada.
 */

export const FAMILY_ACCESS_VALIDITY_MONTHS = 6;
export const FAMILY_ACCESS_SESSION_MAX_MS = 12 * 3_600_000;
export const FAMILY_ACCESS_REMINDER_DAYS: ReadonlyArray<number> = Object.freeze(
  [30, 7],
);
export const FAMILY_ACCESS_FEATURE_NEWS = "family_news";

export const FAMILY_ACCESS_LIMITS = Object.freeze({
  maxMessageChars: 2000,
  maxDiaryTextChars: 1000,
  maxMedicationNameChars: 120,
  maxDoseChars: 80,
  // O arquivo vai cifrado numa única linha do D1 (teto de 2.000.000 bytes por
  // linha). Base64 do conteúdo + base64 da cifra ≈ 1,78× o arquivo: acima de
  // ~1,1 MB o INSERT falha. 1.000.000 bytes deixa margem para o restante.
  maxUploadBytes: 1_000_000,
  maxFileNameChars: 120,
});

export const FAMILY_ACCESS_MESSAGES: Readonly<
  Record<"expired" | "revoked" | "invalid", string>
> = Object.freeze({
  expired:
    "O acesso da família encerrou: ele vale por 6 meses a partir da consulta. Para renovar, fale com a recepção da clínica — um novo acesso é gerado na próxima consulta.",
  revoked:
    "Este acesso foi cancelado pela clínica. Fale com a recepção se precisar de um novo acesso.",
  invalid:
    "Login ou código não conferem. Confira os dados entregues pela clínica e tente de novo.",
});

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDay(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Soma meses de calendário a um dia ISO, com clamp no último dia do mês alvo. */
export function addMonthsToDay(day: string, months: number): string | null {
  if (!isValidDay(day) || !Number.isInteger(months)) return null;
  const [year, month, date] = day.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const clamped = Math.min(date, lastDay);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, "0");
  const d = String(clamped).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Instante em que o acesso encerra: fim do dia que fica exatamente 6 meses
 * depois da data da consulta (horário de Brasília, UTC-3 sem horário de verão).
 * Consulta em 15/01 → acesso vale até 15/07 às 23:59:59.999 (-03:00).
 */
export function familyAccessExpiresAt(consultationDay: string): string | null {
  const endDay = addMonthsToDay(consultationDay, FAMILY_ACCESS_VALIDITY_MONTHS);
  return endDay ? `${endDay}T23:59:59.999-03:00` : null;
}

const LOGIN_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function pick(alphabet: string, bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out;
}

/** Login legível e único por clínica: "familia-xxxxxxxx". */
export function generateFamilyLogin(
  randomBytes: (n: number) => Uint8Array,
): string {
  return `familia-${pick(LOGIN_ALPHABET, randomBytes(8))}`;
}

/** Código de acesso legível para entregar no papel: "XXXX-XXXX". */
export function generateFamilyAccessCode(
  randomBytes: (n: number) => Uint8Array,
): string {
  const raw = pick(CODE_ALPHABET, randomBytes(8));
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** Normaliza o código digitado pela família (sem hífen, maiúsculas). */
export function normalizeFamilyAccessCode(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/[\s-]/g, "").toUpperCase()
    : "";
}

export type FamilyAccessState = "active" | "expired" | "revoked";
export interface FamilyAccessCredentialLike {
  status: "active" | "revoked";
  expiresAt: string;
}

export function familyAccessState(
  credential: FamilyAccessCredentialLike,
  now: Date = new Date(),
): FamilyAccessState {
  if (credential.status === "revoked") return "revoked";
  if (Date.parse(credential.expiresAt) <= now.getTime()) return "expired";
  return "active";
}

/** A sessão morre com a credencial: vale até min(agora + 12 h, expiração da credencial). */
export function familySessionExpiresAt(
  credentialExpiresAt: string,
  now: Date = new Date(),
): string {
  const cap = Date.parse(credentialExpiresAt);
  if (now.getTime() + FAMILY_ACCESS_SESSION_MAX_MS >= cap)
    return credentialExpiresAt;
  return new Date(now.getTime() + FAMILY_ACCESS_SESSION_MAX_MS).toISOString();
}

/** Escopo estrito: a sessão da família só alcança o próprio paciente. */
export function familyScopeAllows(
  sessionPatientId: string,
  requestedPatientId: string,
): boolean {
  return (
    typeof sessionPatientId === "string" &&
    sessionPatientId.length > 0 &&
    sessionPatientId === requestedPatientId
  );
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function validateFamilyMessage(
  raw: unknown,
): ValidationResult<{ body: string }> {
  const body = cleanText(raw, FAMILY_ACCESS_LIMITS.maxMessageChars + 1);
  if (!body)
    return { ok: false, message: "Escreva a mensagem antes de enviar." };
  if (body.length > FAMILY_ACCESS_LIMITS.maxMessageChars) {
    return {
      ok: false,
      message: `A mensagem pode ter no máximo ${FAMILY_ACCESS_LIMITS.maxMessageChars} caracteres.`,
    };
  }
  return { ok: true, value: { body } };
}

export interface FamilyDiaryEntry {
  entryDate: string;
  medicationName: string | null;
  doseText: string | null;
  takenAt: string | null;
  medicationTaken: boolean | null;
  sleepNotes: string | null;
  behaviorNotes: string | null;
}

const TIME_HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateFamilyDiaryEntry(
  raw: unknown,
  now: Date = new Date(),
): ValidationResult<FamilyDiaryEntry> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { ok: false, message: "Registro inválido." };
  const input = raw as Record<string, unknown>;
  const entryDate = cleanText(input.entryDate, 10);
  if (!isValidDay(entryDate))
    return {
      ok: false,
      message: "Informe a data do registro (formato AAAA-MM-DD).",
    };
  const todayUtc = now.toISOString().slice(0, 10);
  if (entryDate > todayUtc)
    return { ok: false, message: "A data do registro não pode ser no futuro." };

  const medicationName =
    cleanText(
      input.medicationName,
      FAMILY_ACCESS_LIMITS.maxMedicationNameChars,
    ) || null;
  const doseText =
    cleanText(input.doseText, FAMILY_ACCESS_LIMITS.maxDoseChars) || null;
  const takenAtRaw = cleanText(input.takenAt, 5);
  const takenAt = takenAtRaw
    ? TIME_HHMM.test(takenAtRaw)
      ? takenAtRaw
      : null
    : null;
  if (takenAtRaw && !takenAt)
    return {
      ok: false,
      message: "Horário do medicamento inválido (use HH:MM).",
    };
  const medicationTaken =
    typeof input.medicationTaken === "boolean" ? input.medicationTaken : null;
  const sleepNotes =
    cleanText(input.sleepNotes, FAMILY_ACCESS_LIMITS.maxDiaryTextChars) || null;
  const behaviorNotes =
    cleanText(input.behaviorNotes, FAMILY_ACCESS_LIMITS.maxDiaryTextChars) ||
    null;

  const hasMedication =
    medicationTaken !== null || doseText !== null || takenAt !== null;
  if (hasMedication && !medicationName) {
    return {
      ok: false,
      message:
        "Para registrar o medicamento, informe o nome dele (como está na receita).",
    };
  }
  if (!hasMedication && !medicationName && !sleepNotes && !behaviorNotes) {
    return {
      ok: false,
      message:
        "Preencha ao menos um item do registro: medicamento, sono ou comportamento.",
    };
  }
  return {
    ok: true,
    value: {
      entryDate,
      medicationName,
      doseText,
      takenAt,
      medicationTaken,
      sleepNotes,
      behaviorNotes,
    },
  };
}

export type FamilyUploadKind = "exame" | "relatorio-escola";
export const FAMILY_UPLOAD_KINDS: ReadonlyArray<FamilyUploadKind> =
  Object.freeze(["exame", "relatorio-escola"]);
export const FAMILY_UPLOAD_MIME_TYPES: ReadonlyArray<string> = Object.freeze([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

export interface FamilyUploadMeta {
  kind: FamilyUploadKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export function validateFamilyUpload(
  raw: unknown,
): ValidationResult<FamilyUploadMeta> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { ok: false, message: "Arquivo inválido." };
  const input = raw as Record<string, unknown>;
  const kind = cleanText(input.kind, 30) as FamilyUploadKind;
  if (!FAMILY_UPLOAD_KINDS.includes(kind))
    return {
      ok: false,
      message: "Tipo de envio inválido: escolha exame ou relatório da escola.",
    };
  const mimeType = cleanText(input.mimeType, 60);
  if (!FAMILY_UPLOAD_MIME_TYPES.includes(mimeType)) {
    return { ok: false, message: "Formato não aceito: envie PDF, JPG ou PNG." };
  }
  const fileName = cleanText(
    input.fileName,
    FAMILY_ACCESS_LIMITS.maxFileNameChars,
  );
  if (
    !fileName ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("..")
  ) {
    return { ok: false, message: "Nome de arquivo inválido." };
  }
  const sizeBytes = typeof input.sizeBytes === "number" ? input.sizeBytes : NaN;
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0)
    return { ok: false, message: "Tamanho do arquivo inválido." };
  if (sizeBytes > FAMILY_ACCESS_LIMITS.maxUploadBytes) {
    return {
      ok: false,
      message:
        "Arquivo muito grande: o limite é de 1 MB. Fotos são reduzidas automaticamente; para PDF maior, entregue na recepção.",
    };
  }
  return { ok: true, value: { kind, fileName, mimeType, sizeBytes } };
}

export type FamilyReminderKind = "retorno_30" | "retorno_7";
export interface FamilyReminderLike {
  status: "active" | "revoked";
  expiresAt: string;
  reminder30SentAt: string | null;
  reminder7SentAt: string | null;
}

const DAY_MS = 24 * 3_600_000;

/**
 * Lembretes devidos agora. Cadência fixa: 30 dias e 7 dias antes do fim da
 * validade (que é a data do retorno de 6 meses). Na janela de 7 dias só o
 * lembrete de 7 é devido (o de 30 não repete). Credencial revogada — inclusive
 * pela geração de uma nova na consulta seguinte — ou expirada não lembra nada:
 * novo ciclo, novos lembretes.
 */
export function dueFamilyReminders(
  credential: FamilyReminderLike,
  now: Date = new Date(),
): FamilyReminderKind[] {
  if (familyAccessState(credential, now) !== "active") return [];
  const expires = Date.parse(credential.expiresAt);
  const t = now.getTime();
  if (t >= expires - 7 * DAY_MS) {
    return credential.reminder7SentAt ? [] : ["retorno_7"];
  }
  if (t >= expires - 30 * DAY_MS) {
    return credential.reminder30SentAt ? [] : ["retorno_30"];
  }
  return [];
}

export interface FamilyReminderContext {
  clinicName?: string;
  receptionWhatsappDisplay?: string;
  expiresAt: string;
  pendingForms?: number;
  missingSchoolReport?: boolean;
}

function formatDayPtBr(isoInstant: string): string {
  const date = new Date(isoInstant);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

/**
 * Texto do lembrete (mensagem de sistema da clínica na área da família).
 * Direciona à recepção pelo WhatsApp — o app não agenda consulta.
 */
export function buildFamilyReminderText(
  kind: FamilyReminderKind,
  context: FamilyReminderContext,
): string {
  const dia = formatDayPtBr(context.expiresAt);
  const lines = [
    kind === "retorno_30"
      ? `Lembrete da clínica: falta cerca de 1 mês para a data de retorno de 6 meses da consulta${dia ? ` (o acesso da família vale até ${dia})` : ""}.`
      : `Lembrete da clínica: a data de retorno de 6 meses da consulta está chegando${dia ? ` — o acesso da família vale até ${dia}` : ""}.`,
    "Para marcar o retorno, fale com a recepção da clínica pelo WhatsApp" +
      (context.receptionWhatsappDisplay
        ? ` ${context.receptionWhatsappDisplay}`
        : "") +
      ". O agendamento é feito pela recepção; este espaço não marca consultas.",
  ];
  if (context.pendingForms && context.pendingForms > 0) {
    lines.push(
      `Há ${context.pendingForms} questionário${context.pendingForms > 1 ? "s" : ""} aguardando resposta em casa — responder antes do retorno ajuda o médico na consulta.`,
    );
  }
  if (context.missingSchoolReport) {
    lines.push(
      "Se ainda não enviou, você pode enviar o relatório da escola (FAROL) aqui pela área da família, na parte de envios.",
    );
  }
  if (context.clinicName) lines.push(context.clinicName);
  return lines.join("\n");
}

export type FamilyAgeBand =
  | "0-1"
  | "2-3"
  | "4-5"
  | "6-9"
  | "10-13"
  | "14-17"
  | "18+";

/** Faixa etária simples (anos completos) para filtrar novidades. Sem estimativa de desenvolvimento. */
export function ageBandFor(
  birthDay: string,
  now: Date = new Date(),
): FamilyAgeBand | null {
  if (!isValidDay(birthDay)) return null;
  const birth = new Date(`${birthDay}T00:00:00Z`);
  let years = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birth.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())
  )
    years -= 1;
  if (years < 0) return null;
  if (years <= 1) return "0-1";
  if (years <= 3) return "2-3";
  if (years <= 5) return "4-5";
  if (years <= 9) return "6-9";
  if (years <= 13) return "10-13";
  if (years <= 17) return "14-17";
  return "18+";
}

export interface FamilyNewsItem {
  id: string;
  titulo: string;
  faixasEtarias?: ReadonlyArray<string>;
  temas?: ReadonlyArray<string>;
  [key: string]: unknown;
}

/**
 * Filtro das Novidades para a família — FAIL-CLOSED (decisão do titular,
 * 19/12/2026, ao autorizar FAMILY_NEWS_ENABLED com a condição de metadata
 * consistente):
 *  - sem a faixa etária da criança, nada é exibido (não há como filtrar);
 *  - item sem `faixasEtarias` (a fonte não trouxe marcação de idade)
 *    NUNCA aparece aqui — ele segue visível só na Novidades pública.
 * Antes o item sem metadado passava sem filtro, o que esvaziaria a
 * promessa de "filtradas para a faixa etária" feita à família.
 *
 * Temas: não há fonte de temas por família (a view devolve `themes: []`
 * fixo), então o filtro é SÓ por idade. A regra de tema permanece neutra
 * — item com temas só é barrado se um filtro de temas real for informado
 * e não houver interseção — para não esconder nem prometer por um
 * critério que a clínica ainda não alimenta.
 */
export function filterNovidadesForFamily<T extends FamilyNewsItem>(
  items: ReadonlyArray<T>,
  filter: { ageBand: string | null; themes: ReadonlyArray<string> },
): T[] {
  if (!filter.ageBand) return [];
  return items.filter((item) => {
    const bandOk =
      Array.isArray(item.faixasEtarias) &&
      item.faixasEtarias.length > 0 &&
      item.faixasEtarias.includes(filter.ageBand as string);
    if (!bandOk) return false;
    const themeOk =
      !item.temas ||
      item.temas.length === 0 ||
      filter.themes.length === 0 ||
      item.temas.some((tema) => filter.themes.includes(tema));
    return themeOk;
  });
}
