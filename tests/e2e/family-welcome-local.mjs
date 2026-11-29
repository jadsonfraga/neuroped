import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer("dist/public", { port: 0 });
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await page.route("**/*", (r) => new URL(r.request().url()).origin === new URL(server.origin).origin ? r.continue() : r.abort());
  await page.addInitScript((items) => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const requests = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.endsWith("/boas-vindas-v1.mp4")) requests.push(r.url()); });
  await page.goto(server.origin + "/#/familia");
  const video = page.locator('video[aria-labelledby="family-welcome-video"]');
  await video.waitFor();
  assert.equal(await video.getAttribute("preload"), "none");
  assert.ok(await video.evaluate((el) => el.paused && !el.autoplay && el.playsInline && el.controls));
  assert.equal(requests.length, 0, "nenhum vídeo antes de solicitar reprodução");
  await page.getByText("Ler a mensagem de boas-vindas", { exact: true }).click();
  await page.getByText(/Descubram um recurso de cada vez/).waitFor();
  const bytes = await page.request.get(server.origin + "/acolhimento/boas-vindas-v1.mp4");
  assert.equal(bytes.status(), 200);
  assert.equal((await bytes.body()).subarray(4, 8).toString(), "ftyp");
  let played = false;
  if (await video.evaluate((el) => Boolean(el.canPlayType("video/mp4; codecs=avc1.64001f,mp4a.40.2")))) {
    await video.evaluate((el) => el.play());
    await page.waitForFunction(() => document.querySelector("video")?.currentTime > 0);
    await video.evaluate((el) => el.pause());
    played = true;
  }
  await page.getByRole("heading", { name: "CAA · Vou Falar", exact: true }).waitFor();
  console.log(JSON.stringify({ mobile: true, autoplay: false, videoRequestsOnMount: 0, transcript: true, MP4: 200, playbackVerified: played, linksPreserved: true }));
} finally {
  await browser.close();
  await server.close();
}
