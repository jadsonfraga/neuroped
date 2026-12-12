import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  INSTALL_DISMISS_DAYS,
  detectInstallPlatform,
  isDismissRecent,
  shouldOfferInstall,
} from "../../client/src/lib/installPromptPolicy";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

test("plataforma: evento nativo tem prioridade; Safari do iPhone/iPad recebe instrução manual", () => {
  assert.equal(detectInstallPlatform({ userAgent: ANDROID_CHROME, maxTouchPoints: 5, hasDeferredPrompt: true }), "prompt");
  assert.equal(detectInstallPlatform({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5, hasDeferredPrompt: false }), "ios-safari");
  assert.equal(detectInstallPlatform({ userAgent: IPAD_DESKTOP_UA, maxTouchPoints: 5, hasDeferredPrompt: false }), "ios-safari");
  // Mac de verdade (sem toque) e Chrome no iPhone não recebem instrução errada.
  assert.equal(detectInstallPlatform({ userAgent: IPAD_DESKTOP_UA, maxTouchPoints: 0, hasDeferredPrompt: false }), "none");
  assert.equal(detectInstallPlatform({ userAgent: IPHONE_CHROME, maxTouchPoints: 5, hasDeferredPrompt: false }), "none");
  assert.equal(detectInstallPlatform({ userAgent: ANDROID_CHROME, maxTouchPoints: 5, hasDeferredPrompt: false }), "none");
});

test("dispensa vale 30 dias e valor corrompido não bloqueia para sempre", () => {
  const now = Date.UTC(2026, 11, 12);
  const day = 24 * 60 * 60 * 1000;
  assert.equal(isDismissRecent(String(now - day), now), true);
  assert.equal(isDismissRecent(String(now - (INSTALL_DISMISS_DAYS + 1) * day), now), false);
  assert.equal(isDismissRecent(null, now), false);
  assert.equal(isDismissRecent("lixo", now), false);
  assert.equal(isDismissRecent("-5", now), false);
});

test("nunca oferece no app instalado, depois de dispensar ou na tarefa da criança", () => {
  const base = { platform: "prompt" as const, isStandalone: false, dismissedRecently: false, path: "/" };
  assert.equal(shouldOfferInstall(base), true);
  assert.equal(shouldOfferInstall({ ...base, isStandalone: true }), false);
  assert.equal(shouldOfferInstall({ ...base, dismissedRecently: true }), false);
  assert.equal(shouldOfferInstall({ ...base, path: "/cognitive-lab/go-no-go" }), false);
  assert.equal(shouldOfferInstall({ ...base, platform: "none" }), false);
});

test("convite fica acima do dock e some em drawer/tarefa; nenhum dado clínico guardado", () => {
  const css = readFileSync(new URL("../../client/src/styles/flow-os.css", import.meta.url), "utf8");
  assert.match(css, /np-mobile-dock-active \[data-testid="install-prompt"\]\s*\{\s*bottom: calc\(6rem/);
  assert.match(css, /np-task-running \[data-testid="install-prompt"\]/);
  const component = readFileSync(new URL("../../client/src/components/InstallPrompt.tsx", import.meta.url), "utf8");
  assert.match(component, /data-testid="install-prompt"/);
  const setItems = [...component.matchAll(/localStorage\.setItem\(([^,]+),/g)].map((m) => m[1].trim());
  assert.deepEqual(setItems, ["INSTALL_DISMISS_KEY"]);
  assert.doesNotMatch(component, /nesplora|\bEEG\b/i);
});
