import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Acréscimo lúdico de 23/12/2026: /marcacao e /agendar ganham "Como funciona,
// em 3 passos" ilustrado e um modelo de mensagem para a recepção. O paciente
// continua sem se autoagendar e nada do que existia muda.
const page = readFileSync(new URL("../../../client/src/pages/agendar.tsx", import.meta.url), "utf8");
const comp = readFileSync(new URL("../../../client/src/components/MarcacaoComoFunciona.tsx", import.meta.url), "utf8");
const art = readFileSync(new URL("../../../client/src/components/illustrations/MarcacaoCaminhoIllustration.tsx", import.meta.url), "utf8");

test("bloco montado no cartão da recepção", () => {
  assert.match(page, /<MarcacaoComoFunciona \/>/);
  assert.match(comp, /data-testid="marcacao-como-funciona"/);
  assert.match(comp, /Como funciona, em 3 passos/);
});

test("não cria autoagendamento nem envio automático", () => {
  assert.doesNotMatch(comp, /apiRequest|fetch\(|window\.open|wa\.me|joinWaitlist|setDate|horário disponível/i);
  assert.match(comp, /copyText\(MODELO_MENSAGEM_RECEPCAO\)/, "só copia quando a família toca");
});

test("modelo sem dado clínico e com lacunas para a família completar", () => {
  const m = comp.match(/MODELO_MENSAGEM_RECEPCAO =\s*([\s\S]*?);\n/)[1];
  assert.match(m, /\[seu nome\]/);
  assert.match(m, /\[nome da criança\]/);
  assert.doesNotMatch(m, /diagn|medica|TEA|TDAH|epilep|crise/i);
  assert.match(comp, /Não precisa contar diagnóstico, medicação ou detalhes de saúde/);
});

test("ilustração decorativa e sem cor crua", () => {
  assert.match(art, /aria-hidden="true"/);
  assert.doesNotMatch(art, /<image|href=|#[0-9a-fA-F]{3,8}\b|rgba?\(/);
});

test("textos e caminhos existentes preservados", () => {
  for (const trecho of [
    "Agendamento exclusivamente pela recepção",
    "O pedido de contato não reserva horário.",
    "Marcação somente pela recepção",
    "Pedir contato da recepção",
    "Já tinha uma reserva? Consulte ou cancele",
    "<PublicBookingFallback />",
  ]) assert.ok(page.includes(trecho), `preservado: ${trecho}`);
});
