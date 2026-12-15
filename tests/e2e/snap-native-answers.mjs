import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), { port: 0 });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.addInitScript((values) => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await page.goto(server.origin + "/#/snap");
  const first = page.getByTestId("card-question-0");
  await first.waitFor();
  assert.equal(await page.getByRole("radiogroup").count(), 18);
  const options = first.getByRole("radio");
  assert.equal(await options.count(), 4);
  assert.equal(await first.locator('input[type="radio"]').count(), 4,
    "native browser radios avoid the per-option component mount cost");
  const question = await first.locator("p").first().textContent();
  assert.equal(await first.getByRole("radiogroup", { name: question, exact: true }).count(), 1);
  await first.locator('label[for="q0-o0"]').tap();
  await page.keyboard.press("ArrowRight");
  assert.equal(await options.nth(1).isChecked(), true);
  await page.keyboard.press("ArrowRight");
  assert.equal(await options.nth(2).isChecked(), true);
  assert.equal(await page.getByTestId("card-question-1").getByRole("radio", { checked: true }).count(), 0);
  for (let index = 1; index < 18; index++) {
    await page.getByTestId("card-question-" + index).locator('label[for$="-o0"]').click();
  }
  assert.equal(await page.getByText("18 de 18 respondidas").count(), 1);
  const submit = page.getByTestId("button-submit");
  assert.equal(await submit.getAttribute("aria-disabled"), "false");
  await page.context().setOffline(true);
  await submit.click();
  await page.getByRole("heading", { name: "Respostas registradas — SNAP-IV" }).waitFor();
  const scoreCard = page.getByTestId("snap-score-result");
  await scoreCard.waitFor();
  assert.match(await scoreCard.innerText(), /Pontuação \(soma bruta\)/);
  assert.match(await scoreCard.innerText(), /2\s*\/ 54/);
  assert.match(await scoreCard.innerText(), /Desatenção \(itens 1–9\)\s*2 \/ 27/);
  assert.equal(await page.getByRole("heading", { name: "Perguntas e respostas" }).count(), 0,
    "resultado não duplica o card de perguntas e respostas");
  await page.getByTestId("button-print-report").waitFor();
  await page.locator("[data-scale-response-action]").waitFor();
  await page.context().setOffline(false);
  await page.getByTestId("button-reset").click();
  await first.waitFor();
  assert.equal(await first.getByRole("radio", { checked: true }).count(), 0);
  const tablet = await browser.newPage({ viewport: { width: 834, height: 1112 }, hasTouch: true });
  await tablet.addInitScript((values) => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await tablet.goto(server.origin + "/#/snap");
  await tablet.getByTestId("card-question-0").waitFor();
  const touch = await tablet.context().newCDPSession(tablet);
  const scrollState = () => tablet.evaluate(() => {
    const root = document.scrollingElement;
    return { top: root.scrollTop, max: root.scrollHeight - root.clientHeight };
  });
  for (let swipe = 0; swipe < 22; swipe++) {
    const before = await scrollState();
    if (before.max - before.top <= 2) break;
    const touchPoints = (y) => [{ x: 650, y, id: 1 }];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: touchPoints(890) });
    for (let y = 790; y >= 190; y -= 100) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: touchPoints(y) });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tablet.waitForFunction((start) => document.scrollingElement.scrollTop > start, before.top);
  }
  const end = await scrollState();
  assert.ok(end.max > 0 && end.max - end.top <= 2, "tablet touch reaches the bottom of SNAP");
  const last = tablet.getByTestId("card-question-17").getByRole("radio", { name: "Nem um pouco" });
  await tablet.getByTestId("card-question-17").locator('label[for="q17-o0"]').tap();
  assert.equal(await last.isChecked(), true);
  console.log("[snap-e2e] 18 labelled groups; touch-size labels, keyboard selection, isolated answers, offline report, reset and tablet scroll to the final item");
} finally {
  await browser?.close();
  await server.close();
}
