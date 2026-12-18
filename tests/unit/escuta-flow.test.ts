// Regressão (auditoria 12/12/2026): correções da transcrição eram sobrescritas
// em silêncio ao transcrever de novo; serviço desabilitado não dizia o motivo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { confirmRetranscribe, escutaDisabledMessage, needsRetranscribeConfirm, RETRANSCRIBE_WARNING } from "../../client/src/lib/escutaFlow";

test("pergunta antes de substituir correções", () => {
  assert.equal(needsRetranscribeConfirm(false, "texto"), false);
  assert.equal(needsRetranscribeConfirm(true, "   "), false);
  assert.equal(needsRetranscribeConfirm(true, "texto corrigido"), true);
  let asked = "";
  assert.equal(confirmRetranscribe(true, "texto", (m) => { asked = m; return false; }), false);
  assert.equal(asked, RETRANSCRIBE_WARNING);
  assert.equal(confirmRetranscribe(false, "texto", () => { throw new Error("não deveria perguntar"); }), true);
});

test("mostra o motivo do serviço desabilitado", () => {
  assert.equal(escutaDisabledMessage({ configured: true, enabled: false, message: "Chave ausente." }), "Processamento não habilitado: Chave ausente.");
  assert.match(escutaDisabledMessage({ configured: false, enabled: false, message: null }), /não está configurado/);
});

test("a tela usa o aviso e marca a edição", () => {
  const src = readFileSync("client/src/pages/escuta-clinica.tsx", "utf8");
  assert.ok(src.includes("transcriptEdited.current=true"));
  assert.ok(src.includes("confirmRetranscribe(transcriptEdited.current,transcript)"));
  assert.ok(!src.includes("onClick={()=>void task(processAudio)}"));
});
