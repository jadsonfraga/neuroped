// Destination health smoke for the external DrJadsoneye application.
//
// The NeuroPed sidebar links to https://drjadsoneye.lovable.app, an external
// research application published outside this repository. The previous CI
// smoke fetched only the landing page: a republish that kept the landing
// alive but broke the assessment flow routes — or the JS bundle the landing
// references — would still pass. This smoke verifies the whole published
// entry surface: landing, referenced module bundle and every flow route.
//
// HTTP availability only: this does not validate camera use, gaze accuracy
// or any clinical property of the destination.
//
// CLI:  node scripts/drjadsoneye-destination-smoke.mjs [baseUrl]
// Without arguments it reads the canonical URL from the shortcut component.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const DRJADSONEYE_FLOW_ROUTES = [
  "/avaliacao/identificacao",
  "/avaliacao/qualidade-tecnica",
  "/avaliacao/calibracao",
  "/avaliacao/trials",
  "/avaliacao/relatorio",
];

const REQUEST_TIMEOUT_MS = 20000;

export function extractBundlePath(html) {
  const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]+\.js)"/)
    ?? html.match(/<script[^>]+src="([^"]+\.js)"/);
  return match ? match[1] : null;
}

async function fetchCheck(fetchImpl, name, url, { expectHtml = false, expectJs = false } = {}) {
  try {
    const response = await fetchImpl(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const body = await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    const problems = [];
    if (!response.ok) problems.push(`status ${response.status}`);
    if (expectHtml && !/text\/html/i.test(contentType)) problems.push(`content-type ${contentType}`);
    if (expectJs && !/javascript|ecmascript/i.test(contentType)) problems.push(`content-type ${contentType}`);
    if (!body.trim()) problems.push("empty body");
    return {
      name,
      ok: problems.length === 0,
      detail: problems.length ? problems.join("; ") : `status ${response.status}`,
      finalUrl: response.url,
      body,
    };
  } catch (error) {
    return { name, ok: false, detail: String(error?.message ?? error), finalUrl: url, body: "" };
  }
}

export async function verifyDrJadsoneyeDestination(baseUrl, fetchImpl = fetch) {
  const base = new URL(baseUrl);
  const checks = [];

  const landing = await fetchCheck(fetchImpl, "landing", base.href, { expectHtml: true });
  checks.push({ name: landing.name, ok: landing.ok, detail: landing.detail });
  if (landing.finalUrl && new URL(landing.finalUrl).origin !== base.origin) {
    checks.push({ name: "landing-origin", ok: false, detail: `redirected to ${landing.finalUrl}` });
  }

  const bundlePath = landing.body ? extractBundlePath(landing.body) : null;
  if (!bundlePath) {
    checks.push({ name: "bundle", ok: false, detail: "no module bundle referenced by the landing HTML" });
  } else {
    const bundle = await fetchCheck(fetchImpl, "bundle", new URL(bundlePath, base).href, { expectJs: true });
    checks.push({ name: bundle.name, ok: bundle.ok, detail: bundle.detail });
  }

  for (const route of DRJADSONEYE_FLOW_ROUTES) {
    const result = await fetchCheck(fetchImpl, `route:${route}`, new URL(route, base).href, { expectHtml: true });
    checks.push({ name: result.name, ok: result.ok, detail: result.detail });
  }

  return { ok: checks.every((check) => check.ok), baseUrl: base.href, checks };
}

function readCanonicalDestination() {
  const source = readFileSync("client/src/components/DrJadsoneyeShortcut.tsx", "utf8");
  const match = source.match(/export const DRJADSONEYE_URL = "([^"]+)"/);
  if (!match) throw new Error("The public application URL must be explicit in DrJadsoneyeShortcut.tsx");
  return match[1];
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const baseUrl = process.argv[2] ?? readCanonicalDestination();
  const result = await verifyDrJadsoneyeDestination(baseUrl);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) {
    console.error("DrJadsoneye destination smoke FAILED: the published flow is not fully reachable.");
    process.exit(1);
  }
  console.log("DrJadsoneye destination smoke passed: landing, bundle and flow routes respond.");
}
