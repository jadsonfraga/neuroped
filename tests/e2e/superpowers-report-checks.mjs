import assert from "node:assert/strict";

/** Faz o percurso de registro, cópia e limpeza sem enviar ou armazenar nada. */
export async function assertSuperpowersReport({ page, frame, id }) {
  const trilha = id.startsWith("trilha-");
  const report = frame.locator(trilha ? "#preview" : "#report");
  const status = frame.locator(trilha ? "#copystatus" : "#copyStatus");
  const marker = `Observação sintética de auditoria [${id}]`;
  const initial = await report.inputValue();
  assert.equal(initial.includes(marker), false, id);

  await frame.locator("#note").fill(marker);
  assert.doesNotMatch(await report.inputValue(), /Observação sintética de auditoria/, id);
  assert.match(await report.inputValue(), /não confirmado|rascunho não registrado/i, id);
  await frame.locator("#add").click();
  assert.match(await frame.locator("#warn").innerText(), /registre|escolha|selecione|indique|informe/i, id);
  assert.equal((await report.inputValue()).includes(marker), false, id);

  const age = frame.locator("#age");
  // Conserva o mesmo roteiro inicial para não trocar a chave do rascunho antes de registrar.
  await age.fill(trilha ? "72" : await age.getAttribute("min"));
  await frame.locator("#support").selectOption({ label: trilha ? "Convite inicial" : "Convite ou gesto neutro" });
  const actor = frame.locator("#actor");
  if (await actor.count()) await actor.selectOption({ label: trilha ? "Criança diretamente" : "Toque ou apontar da criança" });
  await frame.locator("#result").selectOption({ label: trilha ? "Ocorreu" : "Resolveu como proposto" });
  await frame.locator("#note").fill(marker);
  await frame.locator("#add").click();
  const saved = await report.inputValue();
  assert.ok(saved.includes(marker), `${id}: a tentativa registrada precisa aparecer no resumo`);
  assert.equal(saved.split(marker).length, 2, id);
  assert.doesNotMatch(saved, /não confirmado|rascunho não registrado/i, id);

  if (trilha) {
    await page.emulateMedia({ media: "print" });
    try {
      const paper = frame.locator("#paper");
      assert.equal(await paper.isVisible(), true, `${id}: o resumo é visível no modo de impressão`);
      assert.equal(await paper.innerText(), saved, `${id}: o texto impresso vem da prévia integral`);
      assert.equal(await frame.locator("#closing textarea:visible, #closing label:visible").count(), 0,
        `${id}: a impressão não deve duplicar o resumo com os campos editáveis`);
    } finally {
      await page.emulateMedia({ media: "screen" });
    }
  }

  // O iframe opaco deve selecionar imediatamente, mesmo se a API do navegador
  // existir e não resolver o pedido (por exemplo, uma solicitação de permissão).
  await report.evaluate((node) => {
    const state = node.ownerDocument.defaultView;
    state.__syntheticClipboardWrites = 0;
    Object.defineProperty(state.navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => {
        state.__syntheticClipboardWrites += 1;
        return new Promise(() => {});
      } },
    });
  });
  await frame.locator("#copy").click();
  assert.equal(await report.evaluate(node => node.ownerDocument.defaultView.__syntheticClipboardWrites),
    0, `${id}: a moldura isolada não deve chamar Clipboard API`);
  assert.match(await status.innerText(), /resumo selecionado/i, id);
  assert.doesNotMatch(await status.innerText(), /copiado/i, id);
  const selection = await report.evaluate(node => node.value.slice(node.selectionStart, node.selectionEnd));
  assert.equal(selection, saved, id);
  await report.evaluate(node => {
    const state = node.ownerDocument.defaultView;
    delete state.navigator.clipboard;
    delete state.__syntheticClipboardWrites;
  });

  page.once("dialog", (dialog) => dialog.dismiss());
  await frame.locator("#reset").click();
  assert.equal(await report.inputValue(), saved, `${id}: cancelar limpeza não perde registros`);
  await frame.locator("#note").fill("Novo rascunho sintético");
  assert.notEqual(await report.inputValue(), saved, id);
  assert.equal(await status.innerText(), "", `${id}: aviso da cópia anterior não pode valer para um resumo editado`);
  page.once("dialog", (dialog) => dialog.accept());
  await frame.locator("#reset").click();
  assert.equal(await report.inputValue(), initial, `${id}: limpeza confirmada devolve o estado inicial`);
  assert.equal(await status.innerText(), "", id);
}
