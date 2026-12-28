// /agendar (pedido de contato à recepção): data de preferência padrão em dia
// útil, Enter envia, pedido não duplica, cancelamento pede confirmação e
// link não envolve botão. Sem autoagendamento (contrato em
// public-booking-page-static).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextBusinessDay } from "../../client/src/lib/businessDay";

assert.equal(nextBusinessDay("2026-12-26"), "2026-12-28", "sábado → segunda");
assert.equal(nextBusinessDay("2026-12-27"), "2026-12-28", "domingo → segunda");
assert.equal(nextBusinessDay("2026-12-28"), "2026-12-29", "segunda → terça");
assert.equal(nextBusinessDay("2027-01-01"), "2027-01-04", "sexta → segunda (virada de ano)");
assert.equal(nextBusinessDay("2028-02-28"), "2028-02-29", "ano bissexto");
assert.equal(nextBusinessDay("lixo"), "lixo");

const page = readFileSync("client/src/pages/agendar.tsx", "utf8");
assert.match(page, /useState\(\(\) => nextBusinessDay\(todayLocal\(\)\)\)/, "padrão inicial já em dia útil");
assert.match(page, /<form noValidate className="space-y-5" onSubmit=\{\(e\) => \{ e\.preventDefault\(\); if \(!waitlistBlocked\) void joinWaitlist\(\); \}\}>/, "Enter envia o pedido");
assert.match(page, /<Button type="submit" disabled=\{waitlistBlocked\}/);
assert.match(page, /setContact\(\{ guardianName: "", guardianPhone: "", guardianEmail: "", patientName: "", privacy: false \}\)/, "formulário limpo após o envio");
assert.match(page, /role="status" aria-live="polite"/, "confirmação anunciada na página");
assert.match(page, /if \(!cancelArmed\) \{\s*setCancelArmed\(true\);\s*return;/, "primeiro toque só arma o cancelamento");
assert.match(page, /Confirmar cancelamento/);
assert.match(page, /onSubmit=\{\(e\) => \{ e\.preventDefault\(\); if \(!busy && manageToken\.trim\(\)\) void manageBooking\(\); \}\}/, "Enter consulta a reserva");
assert.doesNotMatch(page, /<a [^>]*>\s*<Button/, "nenhum botão dentro de link");
console.log("✓ /agendar: dia útil, Enter envia, sem duplicar, cancelamento confirmado");
