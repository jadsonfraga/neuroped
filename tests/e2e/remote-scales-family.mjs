import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(process.env.LIVE_DISCOVERY_EMAIL.endsWith("@example.test"));
const patientId = "audit-patient-155";
const otherPatient = "audit-patient-154";
const requestedScale = process.env.NP_REMOTE_FAMILY_SCALE ?? "q-chat-10";
const expectedItems = new Map([["q-chat-10", 10], ["psc17", 17], ["ari", 6]]).get(requestedScale);
assert.ok(expectedItems, "Use um id de questionário familiar previsto no ensaio");
const browser = await chromium.launch(auditBrowserLaunchOptions());
const match = (r, path, method) => new URL(r.url()).pathname === path && r.request().method() === method;
try {
  const clinic = await browser.newContext({ serviceWorkers: "block" });
  const family = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  for (const context of [clinic, family]) {
    await context.route("**/*", (r) => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
  }
  await clinic.addInitScript((items) => {
    for (const [key, val] of Object.entries(items)) localStorage.setItem(key, val);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const professional = await clinic.newPage();
  await professional.goto(new URL("/?next=" + encodeURIComponent("/paciente/" + patientId) + "#/login", base).href);
  await professional.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await professional.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const login = professional.waitForResponse((r) => match(r, "/api/auth/login", "POST"));
  await professional.getByTestId("login-form").locator('button[type="submit"]').click();
  assert.equal((await login).status(), 200);
  await professional.waitForURL((url) => url.hash === "#/paciente/" + patientId);
  const panel = professional.getByTestId("remote-scale-panel");
  const invites = "/api/live/scale-invitations";
  const scale = panel.getByRole("combobox", { name: /^Escala/ });
  const respondent = panel.getByRole("combobox", { name: /^Respondente/ });
  await scale.locator("option").first().waitFor({ state: "attached" });
  assert.deepEqual(await scale.locator("option").evaluateAll((items) => items.map((item) => item.value)), ["q-chat-10", "psc17", "ari"]);
  await respondent.selectOption("patient");
  assert.deepEqual(await scale.locator("option").evaluateAll((items) => items.map((item) => item.value)), ["gad7ped", "smfq"]);
  await respondent.selectOption("family");
  await scale.selectOption(requestedScale);
  const start = professional.waitForResponse((r) => match(r, invites, "POST"));
  await panel.getByRole("button", { name: "Gerar link · 48 horas", exact: true }).click();
  const created = await start;
  assert.equal(created.status(), 201);
  assert.equal(created.request().postDataJSON().patientId, patientId);
  const invite = await created.json();
  const expiry = Date.parse(invite.expiresAt);
  assert.ok(Math.abs(expiry - Date.now() - 48 * 3_600_000) < 60_000);
  await panel.getByText(/Válido até/).waitFor();
  const temporaryLink = panel.getByRole("textbox", { name: "Link temporário da escala" });
  await temporaryLink.waitFor();
  const link = new URL(await temporaryLink.inputValue());
  assert.equal(link.origin, base.origin);
  assert.equal(link.pathname, "/escala.html");
  assert.ok(link.hash.startsWith("#token="));
  const publicPage = await family.newPage();
  const remote = "/api/public-scale";
  const load = publicPage.waitForResponse((r) => match(r, remote, "GET"));
  await publicPage.goto(link.href);
  const opened = await load;
  assert.equal(opened.status(), 200);
  const { scale: receivedForm } = await opened.json();
  assert.equal(receivedForm.items.length, expectedItems);
  const rows = publicPage.locator("#items .item-row");
  await rows.first().waitFor();
  assert.equal(new URL(publicPage.url()).hash, "");
  assert.equal(await publicPage.locator("#submit-button").isDisabled(), true);
  await publicPage.locator("#respondent-name").fill("Responsável fictício");
  assert.equal(await rows.count(), receivedForm.items.length);
  const expectedAnswers = [];
  for (const [index, item] of receivedForm.items.entries()) {
    const option = index % item.options.length;
    const answer = rows.nth(index).locator(".option-pill").nth(option);
    const selectedLabel = await answer.innerText();
    assert.equal(selectedLabel, item.options[option].label);
    await answer.click();
    expectedAnswers.push({ label: item.text, value: selectedLabel });
  }
  assert.ok(new Set(expectedAnswers.map(({ value }) => value)).size > 1);
  await publicPage.locator("#consent").check();
  const submit = publicPage.waitForResponse((r) => match(r, remote, "POST"));
  await publicPage.locator("#submit-button").click();
  const received = await submit;
  assert.ok(received.ok(), "respostas precisam ser recebidas");
  assert.ok(received.request().headers()["authorization"]?.startsWith("Scale "), "somente o convite autoriza a família");
  await publicPage.locator("#success:not(.hidden)").waitFor();
  await publicPage.close();
  if (process.env.NP_REMOTE_SCALES_BASELINE === "1") await professional.reload();
  else if (process.env.NP_REMOTE_SCALES_AUTO !== "1") {
    await panel.getByRole("button", { name: "Atualizar respostas", exact: true }).click({ timeout: 3000 });
  }
  await panel.getByText("Pendente de revisão", { exact: true }).waitFor({ timeout: 42_000 });
  await panel.getByText(/Resposta recebida/).waitFor();
  async function readVisibleAnswers() {
    return panel.locator("dl > div").evaluateAll((items) => items.map((item) => ({
      label: item.querySelector("dt").textContent,
      value: item.querySelector("dd").textContent,
    })));
  }
  assert.deepEqual(await readVisibleAnswers(), expectedAnswers, "a ficha deve exibir todas as perguntas e respostas, em ordem");

  // Force a new request, rather than relying on the prior render or browser cache.
  const reread = professional.waitForResponse((r) =>
    match(r, invites, "GET") && new URL(r.url()).searchParams.get("patientId") === patientId);
  await professional.reload();
  const afterReload = await reread;
  assert.equal(afterReload.status(), 200);
  const listed = (await afterReload.json()).data.find((item) => item.invitationId === invite.id);
  assert.equal(listed.response.reviewStatus, "pending");
  assert.deepEqual(listed.response.answers, expectedAnswers);
  await panel.getByText("Pendente de revisão", { exact: true }).waitFor();
  assert.deepEqual(await readVisibleAnswers(), expectedAnswers, "as respostas devem reaparecer depois de recarregar");
  const review = professional.waitForResponse((r) => match(r, invites, "PATCH"));
  await panel.getByRole("button", { name: "Marcar como revisada" }).click();
  assert.equal((await review).status(), 200);
  await panel.getByText("Revisada", { exact: true }).waitFor();
  assert.deepEqual(await readVisibleAnswers(), expectedAnswers, "marcar revisada não pode apagar nem resumir as respostas");
  await professional.goto(new URL("/#/paciente/" + otherPatient, base).href);
  await panel.getByText("Nenhuma escala remota criada para este paciente.").waitFor();
  assert.equal(await temporaryLink.count(), 0);
  const second = await family.newPage();
  const reused = second.waitForResponse((r) => match(r, remote, "GET"));
  await second.goto(link.href);
  assert.equal((await reused).status(), 409);
  console.log(`${requestedScale}: ${expectedItems}/${expectedItems} perguntas e respostas na ficha original, após fechar o formulário e recarregar; revisão preserva tudo e outro paciente não recebe respostas.`);
} finally {
  await browser.close();
}
