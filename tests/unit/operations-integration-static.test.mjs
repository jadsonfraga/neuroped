import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const app = read("client/src/App.tsx");
const nav = read("client/src/data/navigation.ts");
const routeGuard = read("client/src/components/RouteGuard.tsx");
const middleware = read("functions/api/_middleware.ts");
const professional = read("functions/api/operations/index.ts");
const access = read("functions/api/operations/_access.ts");
const publicBooking = read("functions/api/public-booking.ts");
const core = read("functions/api/operations/_core.ts");
const bookingAdapter = read("server/routes/booking-adapter.ts");
const sharedOperations = read("shared/operations.ts");
const migration = read("db/migrations/0007_operational_suite.sql");
const hardeningMigration = read("db/migrations/0008_operational_hardening.sql");
const agenda = read("client/src/pages/agenda.tsx");
const recepcao = read("client/src/pages/recepcao.tsx");
const booking = read("client/src/pages/agendar.tsx");
const workflow = read(".github/workflows/operations-d1-migration.yml");

assert.match(app, /import\("@\/pages\/agenda"\)/);
assert.match(app, /import\("@\/pages\/agendar"\)/);
assert.match(app, /path="\/agenda"/);
assert.match(app, /path="\/agendar"/);
assert.match(nav, /href: "\/agenda", label: "Agenda da clínica"/);

assert.match(middleware, /"\/api\/public-booking"/);
assert.match(
  middleware,
  /user\.role === "operator" && path === "\/api\/operations" && method === "POST"/,
  "operator deve ter exceção somente no endpoint operacional raiz",
);
assert.doesNotMatch(
  middleware,
  /user\.role === "operator"[\s\S]{0,180}path\.startsWith/,
  "operator não pode ganhar wildcard de escrita",
);
assert.match(professional, /role === "operator"/);
assert.match(professional, /STAFF_LINK_REQUIRED/);
assert.match(professional, /resolveOperationsContext/, "o handler resolve a agenda pela fonte única compartilhada com o middleware");
assert.match(professional, /principal\.canConfigure/);
assert.match(professional, /appointment_status/);
assert.match(professional, /INVALID_TRANSITION/);
assert.match(professional, /appointment_payment/);
assert.match(professional, /waitlist_status/);
assert.match(professional, /review_moderate/);
assert.match(professional, /notification_status/);
assert.match(professional, /logOperationsAudit/);
assert.match(professional, /localNow\(profile\.timezone\)/, "métricas devem respeitar fuso da agenda");
assert.match(professional, /isValidTimeZone\(timezone\)/, "perfil não pode persistir timezone IANA inválido");
assert.ok(
  (professional.match(/meta\?\.changes/g) ?? []).length >= 6,
  "mutações por ID devem confirmar linha afetada antes de retornar sucesso/auditar",
);
assert.match(professional, /amountCents: null/, "financeiro de consulta deve ser redigido para recepção");
assert.match(
  professional,
  /fullServices\.map\(\(item\) => \(\{ \.\.\.item, priceCents: null \}\)\)/,
  "preço dos serviços deve ser redigido para recepção",
);
assert.match(
  professional,
  /const linkedPatientId = principal\.delegated \? null : cleanOptionalText\(body\.patientId, 100\)[\s\S]*?const patientId = linkedPatientId;/,
  "recepção não pode associar agendamento diretamente a identificador clínico",
);
// AUTHZ-P1-06 (ciclo 4, 2026-09-26): e-mail inexistente, papel/estado
// inválido e já vinculado a outro profissional não podem mais ser
// distinguidos pelo código/status devolvido ao cliente — todos caem no
// mesmo STAFF_NOT_AVAILABLE (404). O código interno STAFF_ALREADY_LINKED
// continua existindo em _access.ts (não é o que vaza), mas não pode
// aparecer como um branch de resposta HTTP separado em index.ts.
assert.match(professional, /STAFF_NOT_AVAILABLE/, "conta indisponível para vínculo deve responder com um único código anti-enumeração");
assert.doesNotMatch(
  professional,
  /STAFF_ALREADY_LINKED:\s*["']/,
  "vínculo já pertencente a outro profissional não pode virar mensagem/código distinto exposto ao cliente",
);
assert.match(professional, /SCHEDULE_CONFLICT/, "API privada deve converter conflito físico de agenda em 409");
// Desde a etapa B a derivação vive em _context.ts (fonte única do middleware e do
// handler); a regra é a mesma: o tenant do operator é o do PROFISSIONAL.
const context = read("functions/api/operations/_context.ts");
const operationsMiddleware = read("functions/api/operations/_middleware.ts");
assert.match(
  context,
  /resolveBillingClinicId\(db, access\.principal\.providerUserId, request\)/,
  "operator deve herdar o tenant operacional do profissional sem ganhar membership clínico",
);
assert.match(operationsMiddleware, /resolveOperationsContext/, "middleware e handler resolvem a agenda pela mesma função");
assert.match(
  context,
  /new URL\(request\.url\)\.searchParams\.get\(PROVIDER_PARAM\)/,
  "o profissional pedido vem só da query; o corpo nunca define o profissional",
);
assert.doesNotMatch(context, /body/i, "o contexto da agenda não lê o corpo da requisição");
assert.match(
  context,
  /access\.principal\.delegated && !\(await operatorHasActiveAssistantMembership\(db, user\.id, clinicId\)\)/,
  "toda recepção precisa de membership assistant ativa na clínica da requisição, a cada requisição",
);
assert.doesNotMatch(access + context, /\bstrict\b/, "a exigência de membership não depende mais de um modo 'strict'");
// O vínculo só vale com membership assistant ativa numa clínica em comum com o
// profissional: sem isso a recepção não recebe nem a lista de nomes do 409.
assert.match(
  access,
  /ms\.user_id = l\.staff_user_id AND ms\.role = 'assistant' AND ms\.active = 1\s+AND mp\.user_id = l\.provider_user_id AND mp\.active = 1/,
  "o vínculo válido exige membership assistant ativa da recepção numa clínica em comum com o profissional",
);
assert.match(
  access,
  /ACTIVE_VALID_PROVIDER_LINK = `[^`]*\$\{OPERATOR_SHARES_CLINIC_WITH_PROVIDER\}/,
  "a condição de clínica em comum faz parte do vínculo válido (lista, escolha e vínculo único)",
);
assert.match(professional, /reviews: principal\.canConfigure \? fullReviews : \[\]/, "recepção não deve receber reviews privados");

assert.match(access, /booking_staff_links/);
// OPS-03 (migração 0032, issue #1064): a UNIQUE isolada de staff_user_id saiu —
// uma recepção pode ter mais de um profissional. Contrato novo, mais forte que o
// anterior: a chave composta continua impedindo vínculo duplicado, o operador
// ganha índice próprio e a ambiguidade (mais de um vínculo ativo) é fail-closed.
assert.doesNotMatch(access, /staff_user_id TEXT NOT NULL UNIQUE/, "bootstrap em runtime deve espelhar a tabela da 0032 (sem UNIQUE em staff_user_id)");
assert.match(access, /PRIMARY KEY \(provider_user_id, staff_user_id\)/, "o par (profissional, recepção) segue único");
assert.match(access, /idx_booking_staff_staff_active/, "consulta por operador precisa de índice próprio sem a UNIQUE");
// Etapa B: a ambiguidade (mais de um profissional possível e nenhum escolhido)
// nunca resolve por ordem de armazenamento — vira `selection_required`.
assert.match(
  access,
  /if \(choices\.length > 1\) return \{ kind: "selection_required"/,
  "operador com mais de um vínculo ativo não recebe agenda escolhida por acaso",
);
assert.match(
  access,
  /if \(!hit\) return \{ kind: "not_available" \}/,
  "profissional pedido que não está entre os vínculos ativos é indisponível",
);
assert.match(access, /user\.role !== "operator"/);
assert.match(
  access,
  /l\.staff_user_id = \? AND l\.active = 1/,
  "contexto do operador deve ser resolvido pelo vínculo ativo do próprio staff_user_id",
);
assert.match(
  access,
  /p\.is_active = 1 AND p\.role IN \('admin','professional'\)/,
  "só profissional ativo entra entre as escolhas da recepção",
);
// OPS-03: o vínculo é do PAR (profissional, recepção). O contrato antigo ("um
// operador pertence a um só profissional": getExistingStaffOwner /
// STAFF_ALREADY_LINKED) deixou de existir de propósito; a membership assistant
// ativa continua exigida e repetida no predicado das DUAS escritas.
assert.doesNotMatch(access, /getExistingStaffOwner|STAFF_ALREADY_LINKED/, "o vínculo único por operador saiu (0032)");
assert.match(
  access,
  /SET active = 1, created_by_user_id = \?, updated_at = \?\s+WHERE provider_user_id = \? AND staff_user_id = \?\s+AND \$\{STAFF_MEMBERSHIP_PREDICATE\}/,
  "reativação do vínculo repete a membership assistant no predicado",
);
assert.match(
  access,
  /SELECT \?, \?, 1, \?, \?, \?\s+WHERE \$\{STAFF_MEMBERSHIP_PREDICATE\}/,
  "criação do vínculo repete a membership assistant no predicado",
);
assert.doesNotMatch(
  access,
  /UPDATE booking_staff_links\s+SET(?:(?!WHERE)[^`])*provider_user_id\s*=/,
  "vínculo de recepção nunca reatribui o profissional por UPDATE (só a cláusula SET; o WHERE usa o profissional como filtro)",
);
assert.doesNotMatch(
  access,
  /ON CONFLICT\(staff_user_id\) DO UPDATE SET[\s\S]{0,240}provider_user_id = excluded\.provider_user_id/,
  "vínculo de recepção não pode reatribuir provider em UPSERT",
);
assert.match(access, /trg_appointments_respect_blocks_insert/);
assert.match(access, /trg_blocks_respect_appointments_insert/);
assert.match(access, /RAISE\(ABORT, 'SCHEDULE_CONFLICT'\)/);
assert.match(access, /role !== "operator"/);
assert.match(access, /safeAuditMetadata/);
assert.doesNotMatch(access, /guardianName|patientName|phone|email.*metadata/i, "auditoria não deve copiar PII operacional");

for (const table of [
  "booking_provider_profiles",
  "booking_services",
  "booking_availability_rules",
  "booking_blocks",
  "appointments",
  "appointment_slot_locks",
  "waitlist_entries",
  "appointment_reviews",
  "notification_outbox",
]) {
  assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
}
assert.match(hardeningMigration, /CREATE TABLE IF NOT EXISTS booking_staff_links/);
// A 0008 é histórica (já aplicada): não se edita, e ainda carrega a UNIQUE. A 0032
// é a migração forward-only que a remove.
assert.match(hardeningMigration, /staff_user_id TEXT NOT NULL UNIQUE/);
assert.match(
  read("db/migrations/0032_booking_staff_links_multi_provider.sql"),
  /ALTER TABLE booking_staff_links RENAME TO booking_staff_links_legacy_0032;[\s\S]*DROP TABLE booking_staff_links_legacy_0032;/,
  "0032 reconstrói a tabela preservando os vínculos",
);
assert.match(hardeningMigration, /CREATE TABLE IF NOT EXISTS operations_audit_log/);
assert.match(hardeningMigration, /idx_operations_audit_provider_time/);
assert.match(hardeningMigration, /idx_operations_audit_actor_time/);
for (const trigger of [
  "trg_appointments_respect_blocks_insert",
  "trg_appointments_respect_blocks_update",
  "trg_blocks_respect_appointments_insert",
  "trg_blocks_respect_appointments_update",
]) {
  assert.match(hardeningMigration, new RegExp(`CREATE TRIGGER IF NOT EXISTS ${trigger}`));
  assert.match(workflow, new RegExp(trigger));
}
assert.match(hardeningMigration, /RAISE\(ABORT, 'SCHEDULE_CONFLICT'\)/);

assert.match(migration, /ux_appointments_occupied_slot/);
assert.match(migration, /PRIMARY KEY \(provider_user_id, slot_key\)/);
assert.match(core, /slotLockStatements/);
assert.match(core, /releaseSlotLocksStatement/);
assert.match(core, /Promise<boolean>/);
assert.match(core, /operations\.notification-outbox/);
assert.match(professional, /env\.DB\.batch/);
assert.match(publicBooking, /env\.DB\.batch/);
assert.match(publicBooking, /ensureOperationsHardeningSchema/);
assert.match(publicBooking, /SCHEDULE_CONFLICT/);
assert.doesNotMatch(publicBooking, /selectFutureSlots/, "horários públicos não são mais calculados nem oferecidos");
assert.match(publicBooking, /"slots"/, "slots permanece no conjunto fechado (403)");
assert.match(publicBooking, /isValidLocalDate\(preferredDate\)/, "data de preferência da lista de espera rejeita data calendárica impossível");
assert.match(
  professional,
  /value === null \|\| value === undefined \|\| value === ""/,
  "campos inteiros não podem converter ausência em zero silenciosamente",
);
assert.doesNotMatch(core, /return slots\.slice\(0, 96\)/, "cap de slots não pode ocorrer antes do filtro de horários passados");
assert.match(sharedOperations, /date\.getUTCFullYear\(\) === year/);
assert.match(sharedOperations, /hour >= 0 && hour <= 23/);
assert.doesNotMatch(publicBooking, /searchParams\.get\("token"\)/, "capability token não pode trafegar em query string");
assert.match(publicBooking, /action === "manage"/);
assert.match(booking, /apiRequest\("POST", "\/api\/public-booking", \{ action: "manage"/);
assert.doesNotMatch(booking, /rescheduleBooking|action:\s*"reschedule"/, "remarcação pública fechada: só pela recepção");
assert.match(publicBooking, /PUBLIC_SELF_BOOKING_DISABLED/, "autoagendamento fechado no servidor");
assert.match(migration, /booking_token_hash TEXT NOT NULL UNIQUE/);
assert.match(core, /AES-GCM/);
assert.match(core, /neuroped-operational-v1/);
assert.match(core, /OPERATIONAL_DATA_KEY/);
assert.doesNotMatch(core, /OPERATIONAL_DATA_KEY\?\.trim\(\) \|\| env\.NEUROPED_JWT_SECRET/);
assert.match(core, /OPERATIONAL_CRYPTO_NOT_CONFIGURED/);
assert.match(bookingAdapter, /process\.env\.OPERATIONAL_DATA_KEY\?\.trim\(\)/);
assert.doesNotMatch(bookingAdapter, /NEUROPED_MASTER_KEY|OPERATIONAL_DATA_KEY[\s\S]{0,120}NEUROPED_JWT_SECRET/);
assert.match(bookingAdapter, /OPERATIONAL_CRYPTO_NOT_CONFIGURED/);
assert.match(core, /sha256\(token\)/);
assert.doesNotMatch(migration, /guardian_name\s+TEXT/i, "contato do responsável não pode persistir em plaintext");
assert.doesNotMatch(migration, /guardian_phone\s+TEXT/i, "telefone não pode persistir em plaintext");
assert.doesNotMatch(migration, /patient_name\s+TEXT/i, "nome da criança não pode persistir em plaintext");

assert.match(publicBooking, /privacyAccepted/);
assert.match(publicBooking, /SLOT_CONFLICT/);
assert.match(
  core,
  /Math\.max\(5, rule\.slot_minutes, service\.duration_minutes\)/,
  "o motor público não pode oferecer inícios mais frequentes do que a duração da consulta",
);
assert.match(publicBooking, /findAppointmentByToken/);
assert.match(publicBooking, /status !== "completed"/);
assert.doesNotMatch(publicBooking, /diagn[oó]stico|medica[cç][aã]o.*body/i, "booking público não deve pedir dado clínico livre");

assert.match(routeGuard, /path !== "\/agenda"/, "RouteGuard deve manter a exceção operacional estrita da agenda");
assert.match(routeGuard, /roles\.includes\("operator"\)/);
assert.match(routeGuard, /\.\.\.roles, "operator"/);
assert.match(agenda, /data\.access\.canConfigure/);
assert.match(agenda, /Recepção vinculada/);
assert.match(agenda, /action: "staff_link"/);
assert.match(agenda, /Trilha operacional/);
assert.match(agenda, /WhatsApp, SMS e e-mail externos não são simulados/);
assert.match(agenda, /\/api\/live\/patients\?clinicId=\$\{encodeURIComponent\(clinicId\)\}&q=\$\{patientSearchParam\}/, "o seletor deve consultar pacientes LIVE com tenant e busca parametrizada");
assert.match(agenda, /Buscar paciente por nome/, "a agenda deve oferecer busca incremental de paciente LIVE");
assert.doesNotMatch(agenda, /\.slice\(0,\s*40\)/, "a lista de próximas consultas não pode truncar silenciosamente");
assert.match(agenda, /pending_provider/);
assert.doesNotMatch(agenda, /pagamento aprovado|pix gerado|teleconsulta ativa/i);

assert.doesNotMatch(recepcao, /<AgendaBoard\s*\/>/, "Recepção não pode manter segunda agenda editável");
assert.doesNotMatch(recepcao, /import \{ AgendaBoard \}/, "agenda local antiga não deve ser renderizada na Recepção");
assert.match(recepcao, /Agenda oficial: Agenda & Gestão/);
assert.match(recepcao, /href="\/agenda"/);

assert.match(booking, /Não informe diagnóstico, medicação ou detalhes clínicos/);
assert.match(booking, /action: "waitlist"/, "pedido de contato/lista de espera aberto");
assert.doesNotMatch(booking, /action=slots|action: "book"|formatMoneyBRL|priceCents/, "página pública sem horários, reserva ou preço");
assert.doesNotMatch(booking, /pagamento aprovado|pix gerado|teleconsulta ativa/i);

assert.match(workflow, /0007_operational_suite\.sql/);
assert.match(workflow, /0008_operational_hardening\.sql/);
assert.match(workflow, /booking_provider_profiles/);
assert.match(workflow, /ux_appointments_occupied_slot/);
assert.doesNotMatch(workflow, /workflow_dispatch:/);

console.log("✓ Operational Suite hardening: fonte única, equipe, RBAC, anti-sequestro, finanças/clinical boundary, conflitos físicos, auditoria, fuso, PII e locks aprovados");