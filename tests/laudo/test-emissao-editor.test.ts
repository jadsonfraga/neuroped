// Emissão do Editor de Laudos — decisão do titular de 2026-12-20:
// o PDF do Editor passa pelo mesmo gate do Renderizador (auditoria 5-A +
// aprovação explícita do titular ligada ao SHA-256 do texto integral).
// Sem aprovação+hash, sem PDF. 100% sintético — nenhum dado de paciente.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarAprovacaoEditorPdf,
  exigirPdfEditorLiberado,
  motivosBloqueioPdfEditor,
  sha256HexTexto,
} from "../../client/src/lib/laudo/emissaoEditor.ts";

const TEXTO = [
  "Laudo sintético de exemplo.",
  "Considero o quadro estável nesta avaliação de exemplo.",
  "Soli Deo Gloria",
].join("\n");
const OUTRO_TEXTO = TEXTO + "\nLinha acrescentada depois da aprovação.";

test("sem aprovação, o PDF do Editor é recusado", async () => {
  const hash = await sha256HexTexto(TEXTO);
  assert.deepEqual(
    motivosBloqueioPdfEditor({ textoSha256Atual: hash, auditoria: null, aprovacao: null }),
    ["auditoria_5a_nao_executada", "sem_aprovacao_explicita"],
  );
  await assert.rejects(
    () => exigirPdfEditorLiberado({ texto: TEXTO, auditoria: null, aprovacao: null }),
    /PDF bloqueado/,
  );
});

test("aprovação ligada a hash diverso do conteúdo atual é recusada", async () => {
  const { auditoria, aprovacao } = await criarAprovacaoEditorPdf({
    texto: TEXTO,
    aprovadoPor: "titular-sintetico",
  });
  const motivos = motivosBloqueioPdfEditor({
    textoSha256Atual: await sha256HexTexto(OUTRO_TEXTO),
    auditoria,
    aprovacao,
  });
  assert.ok(motivos.includes("hash_aprovado_divergente"));
  assert.ok(motivos.includes("auditoria_5a_de_outro_texto"));
  await assert.rejects(
    () => exigirPdfEditorLiberado({ texto: OUTRO_TEXTO, auditoria, aprovacao }),
    /PDF bloqueado/,
  );
});

test("aprovação válida para o hash do texto atual gera (libera o PDF)", async () => {
  const { auditoria, aprovacao } = await criarAprovacaoEditorPdf({
    texto: TEXTO,
    aprovadoPor: "titular-sintetico",
  });
  assert.deepEqual(
    motivosBloqueioPdfEditor({
      textoSha256Atual: await sha256HexTexto(TEXTO),
      auditoria,
      aprovacao,
    }),
    [],
  );
  const hash = await exigirPdfEditorLiberado({ texto: TEXTO, auditoria, aprovacao });
  assert.equal(hash, aprovacao.markdownSha256);
});

test("a aprovação registra quem aprovou e quando, e a 5-A roda sobre o mesmo texto", async () => {
  const agora = new Date("2026-12-20T12:00:00.000Z");
  const { auditoria, aprovacao } = await criarAprovacaoEditorPdf({
    texto: TEXTO,
    aprovadoPor: "titular-sintetico",
    agora,
  });
  assert.equal(aprovacao.aprovadoPor, "titular-sintetico");
  assert.equal(aprovacao.aprovadoEm, "2026-12-20T12:00:00.000Z");
  assert.equal(auditoria.markdownSha256, aprovacao.markdownSha256);
  assert.equal(auditoria.executadaEm, "2026-12-20T12:00:00.000Z");
});
