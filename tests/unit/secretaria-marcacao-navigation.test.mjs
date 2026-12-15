import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const root = new URL("../..", import.meta.url);
async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("Secretaria pública: contato/lista de espera, agendamento só pela recepção", async () => {
  const [app, navigation, page, booking, publicBooking] = await Promise.all([
    source("client/src/App.tsx"),
    source("client/src/data/navigation.ts"),
    source("client/src/pages/marcacao.tsx"),
    source("client/src/pages/agendar.tsx"),
    source("functions/api/public-booking.ts"),
  ]);

  assert.match(app, /import\("@\/pages\/marcacao"\)/);
  assert.match(app, /path="\/marcacao" component=\{MarcacaoPage\}/);
  assert.match(navigation, /href: "\/marcacao",[\s\S]{0,200}label: "Contato e lista de espera"/);
  assert.match(navigation, /Contato com a recepção · lista de espera · sem reserva de horário/);
  assert.match(navigation, /aliases: \["Secretaria IA"/);

  assert.match(page, /import AgendarPage from "@\/pages\/agendar"/);
  assert.match(page, /<main id="conteudo"[^>]*>\s*<AgendarPage \/>\s*<\/main>/, "rota montada fora do Layout traz o próprio landmark <main>");
  assert.doesNotMatch(page, /BoaConsulta|boaconsulta|BOACONSULTA_PROFILE_URL/);

  // Sem autoagendamento público: sem horários/reserva/preço na página;
  // contato/lista de espera e consultar/cancelar reserva permanecem.
  assert.match(booking, /exclusivamente pela recepção/i);
  assert.doesNotMatch(booking, /action=slots|action: "book"|action: "prepare_booking"|action: "recover_booking"|action: "reschedule"|action: "review"/);
  assert.match(booking, /action: "waitlist"/);
  assert.match(booking, /action: "manage"/);
  assert.match(booking, /action: "cancel"/);
  assert.doesNotMatch(booking, /BoaConsulta|boaconsulta/);

  assert.match(publicBooking, /CLOSED_PUBLIC_BOOKING_ACTIONS/);
  assert.match(publicBooking, /PUBLIC_SELF_BOOKING_DISABLED/);
  assert.match(publicBooking, /action === "manage"/);
  assert.match(publicBooking, /action === "cancel"/);
});

console.log("✓ Secretaria pública com contato/lista de espera, sem autoagendamento e sem BoaConsulta");
