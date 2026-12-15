import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CIRCUITO60_PILOT_SUSPENDED, circuito60Enabled } from "../../client/src/features/amanda/circuito60";

// Alerta crítico 2026-12-14 (Dr. Jadson): em "História em três cenas" no
// commit be77009, DOIS TOQUES COMUNS saíram da tela infantil e abriram o
// painel da assistente. Estes testes travam a correção:
// 1) piloto suspenso por código até nova autorização expressa;
// 2) saída da tela infantil só por gesto deliberado do adulto (segurar),
//    reutilizando o AdultHoldButton da casa — nunca por toque comum.

const circuitoSource = readFileSync(
  new URL("../../client/src/features/amanda/Circuito60.tsx", import.meta.url), "utf8");

test("piloto suspenso: flag do ambiente não liga o Circuito enquanto durar a suspensão", () => {
  assert.equal(CIRCUITO60_PILOT_SUSPENDED, true,
    "a suspensão do piloto precisa estar declarada no código");
  assert.equal(circuito60Enabled("1"), false,
    "VITE_CIRCUITO_AMANDA_60=1 não pode reativar o piloto durante a suspensão");
  assert.equal(circuito60Enabled("true"), false);
  assert.equal(circuito60Enabled("0"), false);
  assert.equal(circuito60Enabled(undefined), false);
});

test("tela infantil: 'Chamar a assistente' é gesto de segurar do adulto, não toque comum", () => {
  assert.ok(circuitoSource.includes("AdultHoldButton"),
    "Circuito60 precisa reutilizar o AdultHoldButton (segurar 1s) nas saídas da tela infantil");
  const chamar = circuitoSource.match(/<AdultHoldButton[^>]*onHold=\{[^}]*setConfirming\w+Close\(true\)[^}]*\}[^>]*>\s*Chamar a assistente/s);
  assert.ok(chamar, "'Chamar a assistente' deve ser AdultHoldButton com onHold abrindo a confirmação");
  assert.ok(!/onClick=\{\(\) => setConfirming(Child|Present)Close\(true\)\}/.test(circuitoSource),
    "abrir a confirmação de saída não pode ser um onClick comum");
});

test("tela infantil: 'Voltar ao painel' exige segurar — dois toques comuns não saem", () => {
  assert.ok(!circuitoSource.includes("onClick={closePresentation}"),
    "fechar a apresentação não pode ser onClick comum de Button");
  assert.ok(!/onClick=\{\(\) => \{ setConfirmingChildClose\(false\); setChildOpen\(false\); \}\}/.test(circuitoSource),
    "fechar o mapa da jornada não pode ser onClick comum de Button");
  const voltar = circuitoSource.match(/<AdultHoldButton[^>]*onHold=\{(closePresentation|\(\) => \{ setConfirmingChildClose\(false\); setChildOpen\(false\); \})\}/g) ?? [];
  assert.ok(voltar.length >= 2,
    "toda saída ('Voltar ao painel') das duas telas infantis precisa ser AdultHoldButton com onHold");
});

test("tela infantil: controles da assistente também só por gesto deliberado", () => {
  assert.ok(!/onClick=\{\(\) => \{ setConfirmingPresentClose\(false\); setAssistantPresentationOpen\(true\); \}\}/.test(circuitoSource),
    "'Usar controles da assistente' não pode ser onClick comum");
  assert.ok(/<AdultHoldButton[^>]*onHold=\{\(\) => \{ setConfirmingPresentClose\(false\); setAssistantPresentationOpen\(true\); \}\}/s.test(circuitoSource),
    "'Usar controles da assistente' deve ser AdultHoldButton com onHold");
});
