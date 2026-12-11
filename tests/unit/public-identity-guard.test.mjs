/**
 * Guard permanente da identidade pública do NeuroPed.
 *
 * Decisões do Dr. Jadson (2026-12-11): credenciais CRM-PE 25227 · RQE 17756,
 * neuropediatra (não neurofisiologista clínico), clínica NeuroPed SDG,
 * WhatsApp da clínica (87) 9 9109-7371, Instagram @drjadsonfraganeuroped,
 * sem CNPJ na vitrine pública, sem Nesplora/EEG como serviço público e
 * paciente NÃO se autoagenda — só a recepção marca. Consultar/cancelar
 * reserva já existente continua permitido (manage/cancel).
 *
 * Rodar: node tests/unit/public-identity-guard.test.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// ── Fonte única de identidade ─────────────────────────────────────────────
assert.ok(
  existsSync(new URL("../../shared/public-identity.ts", import.meta.url)),
  "shared/public-identity.ts deve existir como fonte única da identidade pública",
);
const identity = read("shared/public-identity.ts");
for (const literal of [
  "Dr. Jadson Fraga Araújo Júnior",
  "Neuropediatra",
  "CRM-PE 25227",
  "RQE 17756",
  "NeuroPed SDG",
  "Rua Raimundo Lacerda, 001",
  "São José",
  "Petrolina/PE",
  "56302-470",
  "(87) 9 9109-7371",
  "https://wa.me/5587991097371",
  "tel:+5587991097371",
  "@drjadsonfraganeuroped",
  "https://www.instagram.com/drjadsonfraganeuroped/",
  "drjadsonfraga@proton.me",
]) {
  assert.ok(identity.includes(literal), `fonte única deve conter: ${literal}`);
}

// ── Nada divergente volta às páginas públicas tocadas ─────────────────────
const publicPages = {
  "client/src/pages/sobre.tsx": read("client/src/pages/sobre.tsx"),
  "client/src/pages/servicos-clinica.tsx": read("client/src/pages/servicos-clinica.tsx"),
  "client/src/pages/agendar.tsx": read("client/src/pages/agendar.tsx"),
  "client/src/pages/marcacao.tsx": read("client/src/pages/marcacao.tsx"),
};
const bannedEverywhere = [
  [/9105-5790|91055790/, "WhatsApp divergente (9105)"],
  [/\bCNPJ\b|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, "CNPJ na vitrine pública"],
  [/neurofisiologist/i, "especialidade divergente (neurofisiologista)"],
  [/15\.237|8\.697|\b15237\b|\b8697\b/, "credenciais divergentes"],
  [/dr\.jadsonfraganeuroped/, "Instagram não oficial"],
  [/Clínica Jadson Fraga/, "nome antigo da unidade"],
  [/nesplora/i, "Nesplora como serviço público"],
  [/\bEEG\b|eletroencefalograma/i, "EEG como serviço público"],
  [/8h às 16h/, "horário público não confirmado"],
];
for (const [path, source] of Object.entries({ ...publicPages, "shared/public-identity.ts": identity })) {
  for (const [pattern, label] of bannedEverywhere) {
    assert.doesNotMatch(source, pattern, `${path}: não pode conter ${label}`);
  }
}

// Consumidores públicos leem da fonte única, sem cópia local dos contatos.
for (const path of [
  "client/src/pages/sobre.tsx",
  "client/src/pages/servicos-clinica.tsx",
  "client/src/pages/agendar.tsx",
]) {
  assert.match(
    publicPages[path],
    /from "@shared\/public-identity"/,
    `${path} deve importar a fonte única de identidade`,
  );
  assert.doesNotMatch(
    publicPages[path],
    /wa\.me\/\d|tel:\+?\d|mailto:[^"']*@/,
    `${path} não pode hardcodar contato fora da fonte única`,
  );
}

// ── /agendar e /marcacao: informativa, sem autoagendamento ────────────────
const booking = publicPages["client/src/pages/agendar.tsx"];
assert.match(booking, /exclusivamente pela recepção/i, "página deve dizer que só a recepção agenda");
for (const pattern of [
  /action=providers|action=profile|action=slots/,
  /action:\s*"(book|prepare_booking|recover_booking|waitlist|reschedule|review)"/,
  /formatMoneyBRL|priceCents/,
  /Horários disponíveis|Consultar horários|Solicitar este horário|lista de espera/i,
  /guardianName|patientName|guardianPhone|guardianEmail/,
  /type="date"/,
]) {
  assert.doesNotMatch(booking, pattern, `agendar.tsx não pode voltar a exibir autoagendamento: ${pattern}`);
}
// Direito da família sobre reserva já existente permanece na página.
assert.match(booking, /action:\s*"manage"/, "consultar reserva existente permanece");
assert.match(booking, /action:\s*"cancel"/, "cancelar reserva existente permanece");

// ── Servidor: actions de autoagendamento fechadas, manage/cancel abertos ──
const server = read("functions/api/public-booking.ts");
const closedMatch = server.match(/CLOSED_PUBLIC_BOOKING_ACTIONS[^=]*=\s*new Set\(\[([\s\S]*?)\]\)/);
assert.ok(closedMatch, "public-booking deve declarar o conjunto de actions fechadas");
const closed = [...closedMatch[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
for (const action of [
  "providers", "profile", "slots", "book", "prepare_booking",
  "recover_booking", "waitlist", "reschedule", "review",
]) {
  assert.ok(closed.includes(action), `action de autoagendamento deve estar fechada: ${action}`);
}
for (const action of ["manage", "cancel"]) {
  assert.ok(!closed.includes(action), `action de reserva existente não pode fechar: ${action}`);
}
assert.match(server, /PUBLIC_SELF_BOOKING_DISABLED/, "fechamento deve ter código próprio");
assert.match(server, /403/, "fechamento deve responder 403");
assert.match(server, /recepção/i, "erro deve orientar contato com a recepção");

// ── Rotas públicas: EEG fora da vitrine; agendar/marcacao informativas ────
const routes = read("client/src/lib/publicRoutes.ts");
assert.doesNotMatch(routes, /"\/eletroencefalograma"/, "/eletroencefalograma fora das rotas públicas");
assert.match(routes, /"\/agendar"/);
assert.match(routes, /"\/marcacao"/);

console.log("public-identity-guard: identidade única, sem CNPJ/Nesplora/EEG público, sem autoagendamento; manage/cancel preservados OK");
