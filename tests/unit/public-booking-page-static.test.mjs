/**
 * Contrato estático das telas que a família e a equipe leem: página pública de
 * agendamento, aba Espera/Comunicação da agenda e visão do dia. O comportamento
 * das funções está em tests/unit/user-facing-labels.test.ts; aqui fica o que não
 * pode voltar no código: erro cru na tela, estado em inglês, lista de horários
 * obsoleta depois de reservar.
 *
 * Rodar: node tests/unit/public-booking-page-static.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const strip = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const booking = strip(read("client/src/pages/agendar.tsx"));
const agenda = strip(read("client/src/pages/agenda.tsx"));
const unifiedDay = strip(read("client/src/components/AgendaUnifiedDay.tsx"));

// ── Página pública: informativa, erro nunca cru ──────────────────────────
// Sem autoagendamento (só recepção agenda); consultar/cancelar reserva
// existente permanece, com erro tratado e estado em português.
assert.doesNotMatch(booking, /description:\s*String\(err\)/, "toast não pode mostrar String(err) (JSON cru do servidor)");
assert.doesNotMatch(booking, /function serverMessage\(/, "um único auxiliar de mensagem de erro (lib/apiErrorMessage)");
assert.match(booking, /import \{ errorStatus, userFacingErrorMessage \} from "@\/lib\/apiErrorMessage"/);
assert.match(booking, /exclusivamente pela recepção/i);
assert.doesNotMatch(booking, /action=slots|action:\s*"book"|action:\s*"reschedule"|action:\s*"waitlist"|formatMoneyBRL|guardianName|patientName/);
assert.match(booking, /action:\s*"manage"/);
assert.match(booking, /action:\s*"cancel"/);

// "Reserva não encontrada" só com 404: falha de rede ou 5xx não pode sugerir que a reserva sumiu.
assert.match(booking, /if \(errorStatus\(err\) === 404\) \{[\s\S]{0,200}Reserva não encontrada\./);
assert.match(booking, /Não foi possível consultar a reserva agora\./);
assert.match(booking, /appointmentStatusLabel\[managed\.status\] \?\? managed\.status/, "estado da reserva em português");
assert.doesNotMatch(booking, /<Badge variant="outline">\{managed\.status\}<\/Badge>/, "estado cru em inglês não vai à tela");

// ── Agenda interna: estados em português ──────────────────────────────────
assert.match(agenda, /appointmentStatusLabel as statusLabel/, "um único mapa de estados (shared/operations)");
assert.doesNotMatch(agenda, /const statusLabel: Record</, "sem cópia local do mapa de estados");
assert.match(agenda, /waitlistStatusLabel\[item\.status\] \?\? item\.status/, "lista de espera em português");
assert.doesNotMatch(agenda, /<Badge variant="outline">\{item\.status\}<\/Badge>/, "estado cru da espera não vai à tela");
assert.match(agenda, /notificationTemplateLabel\(item\.template\)/, "modelo da mensagem em português");
assert.doesNotMatch(agenda, />\{item\.template\}</, "identificador interno do modelo não vai à tela");

// ── Visão do dia usa o mesmo mapa ─────────────────────────────────────────
assert.match(unifiedDay, /appointmentStatusLabel as statusLabel/);
assert.doesNotMatch(unifiedDay, /const statusLabel: Record</, "sem cópia local do mapa na visão do dia");

console.log("public-booking-page-static: página informativa sem autoagendamento, erro nunca cru, 'não encontrada' só com 404, estados em português OK");
