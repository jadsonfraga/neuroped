import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  PUBLISHED_HEALTH_CHECKS,
  evaluatePublishedHealthCheck,
  resolveExpectedCommit,
} from "../../scripts/ci/published-health-core.mjs";

const eventPayloadText = process.env.GITHUB_EVENT_PATH
  ? await readFile(process.env.GITHUB_EVENT_PATH, "utf8").catch(() => null)
  : null;
const expectedCommit = resolveExpectedCommit(process.env, eventPayloadText);
const report = { startedAt: new Date().toISOString(), expectedCommit: expectedCommit || null, checks: [] };
let bookingProviderSlug = "";

for (const check of PUBLISHED_HEALTH_CHECKS) {
  const started = Date.now();
  const item = { ...check, ok: false, status: null, durationMs: 0, body: null, error: null };
  try {
    // Cache-buster na sentinela/health: provar o SHA implantado com resposta
    // de cache provaria o deploy anterior, não este.
    if (check.kind === "booking-profile" && !bookingProviderSlug) {
      throw new Error("diretório não forneceu profissional para verificar o perfil");
    }
    const url = check.kind === "deploy-sentinel" || check.kind === "api-health"
      ? `${check.url}?smoke=${Date.now()}`
      : check.kind === "booking-profile"
        ? `${check.url}&provider=${encodeURIComponent(bookingProviderSlug)}`
        : check.url;
    item.url = url;
    const response = await fetch(url, { redirect: "follow", headers: { Accept: "application/json,text/html" } });
    const body = await response.text();
    item.status = response.status;
    item.durationMs = Date.now() - started;
    item.body = body.replace(/\s+/g, " ").slice(0, 600);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    item.ok = evaluatePublishedHealthCheck(check, body, expectedCommit);
    if (item.ok && check.kind === "booking-directory") bookingProviderSlug = JSON.parse(body).providers[0].slug;
  } catch (error) {
    item.error = String(error?.message ?? error);
  }
  report.checks.push(item);
  console.log(`${item.ok ? "✓" : "✗"} ${check.platform}/${check.kind} ${item.status ?? "ERR"} ${item.durationMs}ms${item.error ? ` — ${item.error}` : ""}`);
}

report.finishedAt = new Date().toISOString();
await mkdir("artifacts/e2e", { recursive: true });
await writeFile("artifacts/e2e/published-health.json", JSON.stringify(report, null, 2));
process.exitCode = report.checks.every((item) => item.ok) ? 0 : 1;
