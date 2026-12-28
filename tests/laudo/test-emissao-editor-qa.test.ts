// Emissão do Editor de Laudos sobre QA de doutrina REPROVADO — decisão do
// titular de 2026-12-20 (fases 2b/2c): imprimir/assinar/gerar PDF com o QA
// reprovado só prossegue com a confirmação explícita do TITULAR, registrada
// (quem, quando, sobre qual texto/hash, com quais violações). Titular =
// papel com clinical.write (owner/clinic_admin/professional); recepção
// (assistant) e financeiro (financial) NÃO confirmam.
// 100% sintético — nenhum dado de paciente.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarConfirmacaoEmissaoQa,
  exigirEmissaoQaLiberada,
  motivosBloqueioEmissaoQa,
  papelPodeConfirmarEmissaoQa,
  sha256HexTexto,
  type ConfirmacaoEmissaoQa,
} from "../../client/src/lib/laudo/emissaoEditor.ts";

const TEXTO = [
  "Laudo sintético de exemplo.",
  "Considero o quadro estável nesta avaliação de exemplo.",
  "Soli Deo Gloria",
].join("\n");
const OUTRO_TEXTO = TEXTO + "\nLinha acrescentada depois da confirmação.";
const VIOLACOES = ['prosa: conector/perfumaria vetado — "vale ressaltar"'];

test("QA reprovado sem confirmação do titular: emissão bloqueada", async () => {
  const hash = await sha256HexTexto(TEXTO);
  assert.deepEqual(
    motivosBloqueioEmissaoQa({ qaAprovado: false, textoSha256Atual: hash, confirmacao: null }),
    ["qa_reprovado_sem_confirmacao_do_titular"],
  );
  await assert.rejects(
    () => exigirEmissaoQaLiberada({ texto: TEXTO, qaAprovado: false, confirmacao: null }),
    /Emissão bloqueada/,
  );
});

test("papel sem clinical.write (recepção/financeiro) não confirma", async () => {
  assert.equal(papelPodeConfirmarEmissaoQa("assistant"), false);
  assert.equal(papelPodeConfirmarEmissaoQa("financial"), false);
  assert.equal(papelPodeConfirmarEmissaoQa("owner"), true);
  assert.equal(papelPodeConfirmarEmissaoQa("clinic_admin"), true);
  assert.equal(papelPodeConfirmarEmissaoQa("professional"), true);
  await assert.rejects(
    () =>
      criarConfirmacaoEmissaoQa({
        texto: TEXTO,
        violacoes: VIOLACOES,
        confirmadoPor: "recepcao-sintetica",
        papel: "assistant",
      }),
    /Só o titular/,
  );
  // Nem um registro forjado com papel sem a permissão libera a emissão:
  const forjada: ConfirmacaoEmissaoQa = {
    confirmadoPor: "recepcao-sintetica",
    papel: "assistant",
    confirmadoEm: new Date().toISOString(),
    textoSha256: await sha256HexTexto(TEXTO),
    violacoes: VIOLACOES,
  };
  assert.ok(
    motivosBloqueioEmissaoQa({ qaAprovado: false, textoSha256Atual: await sha256HexTexto(TEXTO), confirmacao: forjada })
      .includes("confirmacao_qa_papel_sem_clinical_write"),
  );
});

test("confirmação do titular libera a emissão e fica registrada (quem, papel, quando, hash, violações)", async () => {
  const agora = new Date("2026-12-20T13:00:00.000Z");
  const confirmacao = await criarConfirmacaoEmissaoQa({
    texto: TEXTO,
    violacoes: VIOLACOES,
    confirmadoPor: "titular-sintetico",
    papel: "owner",
    agora,
  });
  assert.equal(confirmacao.confirmadoPor, "titular-sintetico");
  assert.equal(confirmacao.papel, "owner");
  assert.equal(confirmacao.confirmadoEm, "2026-12-20T13:00:00.000Z");
  assert.equal(confirmacao.textoSha256, await sha256HexTexto(TEXTO));
  assert.deepEqual(confirmacao.violacoes, VIOLACOES);
  assert.deepEqual(
    motivosBloqueioEmissaoQa({
      qaAprovado: false,
      textoSha256Atual: await sha256HexTexto(TEXTO),
      confirmacao,
    }),
    [],
  );
  await exigirEmissaoQaLiberada({ texto: TEXTO, qaAprovado: false, confirmacao });
});

test("confirmação ligada a outro texto (hash diverso) não libera", async () => {
  const confirmacao = await criarConfirmacaoEmissaoQa({
    texto: TEXTO,
    violacoes: VIOLACOES,
    confirmadoPor: "titular-sintetico",
    papel: "professional",
  });
  assert.ok(
    motivosBloqueioEmissaoQa({
      qaAprovado: false,
      textoSha256Atual: await sha256HexTexto(OUTRO_TEXTO),
      confirmacao,
    }).includes("confirmacao_qa_de_outro_texto"),
  );
  await assert.rejects(
    () => exigirEmissaoQaLiberada({ texto: OUTRO_TEXTO, qaAprovado: false, confirmacao }),
    /Emissão bloqueada/,
  );
});

test("QA aprovado emite pelo fluxo normal, sem confirmação nenhuma", async () => {
  assert.deepEqual(
    motivosBloqueioEmissaoQa({ qaAprovado: true, textoSha256Atual: null, confirmacao: null }),
    [],
  );
  await exigirEmissaoQaLiberada({ texto: TEXTO, qaAprovado: true, confirmacao: null });
  // Sem geração (sem veredito), esta trava também não acrescenta bloqueio:
  await exigirEmissaoQaLiberada({ texto: TEXTO, qaAprovado: null, confirmacao: null });
});
