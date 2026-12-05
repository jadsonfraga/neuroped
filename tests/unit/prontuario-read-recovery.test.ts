import assert from "node:assert/strict";
import test from "node:test";
import { classifyProntuarioReadFailure as classify, ProntuarioTransportError, readFollowupRecord } from "../../client/src/lib/prontuarioReadRecovery";
const now = Date.UTC(2026, 11, 4, 13);
test("only recognized transport and service statuses retain the pending draft", () => {
  for (const status of [500, 502, 503, 504]) assert.equal(classify({status}).kind, "recoverable");
  for (const status of [400, 401, 403, 404, 409, 422, 501]) assert.deepEqual(classify({status}), {kind:"definitive"});
  assert.equal(classify(new ProntuarioTransportError()).kind, "recoverable");
  assert.equal(classify({status:500,code:"CLINICAL_DECRYPT_FAILED"}).kind, "definitive");
  for (const error of [new TypeError("schema"), new SyntaxError("JSON"), new Error("unknown"), {status:"503"}]) {
    assert.equal(classify(error).kind, "definitive");
  }
});
test("429 accepts seconds and HTTP-date; invalid hints use conservative backoff", () => {
  const retry = (retryAfter: unknown) => classify({ status: 429, retryAfter }, now);
  assert.deepEqual(retry("2"), { kind: "recoverable", retryAt: now + 2_000 });
  assert.deepEqual(retry(new Date(now + 120_000).toUTCString()), { kind: "recoverable", retryAt: now + 120_000 });
  assert.deepEqual(retry("3600"), { kind: "recoverable", retryAt: now + 3_600_000 });
  for (const invalid of [null, "", "-1", "1.2", "1e2", "undefined", "99999999999999999999999999"]) {
    assert.deepEqual(retry(invalid), { kind: "recoverable", retryAt: now + 60_000 });
  }
});
test("a definitive failure outweighs an earlier recoverable read failure", async () => {
  const unavailable={status:503}, unauthorized={status:403}, malformed=new Error("invalid payload");
  await assert.rejects(readFollowupRecord(Promise.reject(unavailable), Promise.reject(unauthorized)), err => err === unauthorized);
  await assert.rejects(readFollowupRecord(Promise.reject(malformed), Promise.reject(unavailable)), err => err === malformed);
  assert.deepEqual(await readFollowupRecord(Promise.resolve("patient"), Promise.resolve("events")), ["patient","events"]);
});
