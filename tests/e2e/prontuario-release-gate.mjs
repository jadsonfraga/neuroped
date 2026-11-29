// Run the existing persistence contract against the actual Pages bundle.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureClientBuild } from "../../scripts/lib/browser-audit-runtime.mjs";

const wranglerVersion = "4.168.0";
const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "neuroped-prontuario-release-"));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", XDG_CONFIG_HOME: join(temp, "config") };

function run(bin, args, options = {}) {
  execFileSync(bin, args, {
    cwd: repoRoot,
    stdio: "inherit",
    env,
    timeout: 100_000,
    ...options,
  });
}

try {
  const override = process.env.NEUROPED_E2E_TOOLCHAIN_ROOT;
  const tools = override ? resolve(override) : join(temp, "toolchain");
  if (!override) {
    run(npm, ["install", "--prefix", tools, "--no-save", "--package-lock=false", "wrangler@" + wranglerVersion], {
      shell: process.platform === "win32",
    });
  }
  const fromTools = createRequire(join(tools, "package.json"));
  const wranglerManifestPath = fromTools.resolve("wrangler/package.json");
  const wranglerManifest = JSON.parse(readFileSync(wranglerManifestPath, "utf8"));
  assert.equal(wranglerManifest.version, wranglerVersion, "Use a versão de Wrangler fixada para este gate");
  const wrangler = join(dirname(wranglerManifestPath), wranglerManifest.bin.wrangler);
  const miniflare = createRequire(wranglerManifestPath).resolve("miniflare");
  const bundle = join(temp, "functions");

  ensureClientBuild(repoRoot, "authenticated");
  run(process.execPath, [wrangler, "pages", "functions", "build", "functions", "--outdir", bundle]);

  // Each process recreates the synthetic D1 fixture. No case reuses a session or DB.
  for (const scenario of ["create", "correct"]) {
    console.log("[prontuario-release-gate] perda da resposta após gravação:", scenario);
    run(process.execPath, ["tests/e2e/fixtures/run-live-scale-save-retry.mjs", "--prontuario"], {
      env: {
        ...env,
        SCALE_RETRY_MINIFLARE: miniflare,
        SCALE_RETRY_WORKER: join(bundle, "index.js"),
        PRONTUARIO_FAULT_LOST_RESPONSE: scenario,
      },
    });
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
