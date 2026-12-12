// Tela acesa durante a coleta do OBS-10: só a detecção e os avisos (sem DOM).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { wakeLockApi, wakeLockNote } from "../../client/src/hooks/useScreenWakeLock";

describe("tela acesa na coleta", () => {
  it("detecta a função do navegador só quando ela existe", () => {
    assert.equal(wakeLockApi(undefined), null);
    assert.equal(wakeLockApi({}), null);
    assert.equal(wakeLockApi({ wakeLock: {} }), null);
    const api = { request: async () => ({ release: async () => undefined }) };
    assert.equal(wakeLockApi({ wakeLock: api }), api);
  });
  it("avisa quando a tela fica acesa e quando o navegador não oferece isso", () => {
    assert.match(wakeLockNote("on") ?? "", /mantida acesa/);
    assert.match(wakeLockNote("unsupported") ?? "", /bloquear a tela encerra a coleta/);
    assert.equal(wakeLockNote("off"), null);
  });
});
