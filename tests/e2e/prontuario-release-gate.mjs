// Run real Chromium persistence journeys against one compiled Pages bundle.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureClientBuild } from "../../scripts/lib/browser-audit-runtime.mjs";

const [mode, ...otherArgs] = process.argv.slice(2);
assert.ok(!otherArgs.length && [undefined, "--with-archive", "--with-all-archive", "--scale-safety-partial", "--scale-provenance", "--scale-remote-confirmation", "--scale-remote", "--consulta-hoje", "--social-mind", "--expressoes-idiomaticas", "--consultorio"].includes(mode), "Modo inválido para o gate clínico.");
const onlyConsultorio = mode === "--consultorio";
const onlyTodayVisit = mode === "--consulta-hoje";
const onlyIdioms = mode === "--expressoes-idiomaticas";
const onlySocialMind = mode === "--social-mind";
const onlyScaleProvenance = mode === "--scale-provenance";
const onlyScaleSafety = mode === "--scale-safety-partial";
const onlyRemoteConfirmation = mode === "--scale-remote-confirmation";
const onlyRemote = mode === "--scale-remote";
const withArchive = mode === "--with-archive" || mode === "--with-all-archive";
const wranglerVersion = "4.168.0";
const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "neuroped-prontuario-release-"));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", XDG_CONFIG_HOME: join(temp, "config") };
// Scenarios explicitly select their own faults. Never inherit another local
// fixture's settings and mistake a different case for a successful gate.
for (const key of [
  "PRONTUARIO_FAULT_LOST_RESPONSE", "SCALE_RETRY_FAULT", "AGENDA_FAULT_LOST_RESPONSE",
  "ARCHIVE_AUDIT_LOST", "ARCHIVE_AUDIT_READBACK_DOWN", "ARCHIVE_AUDIT_REPEAT", "ARCHIVE_AUDIT_SWITCH", "ARCHIVE_AUDIT_VERSION",
]) delete env[key];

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
  const cases = onlyConsultorio || onlyTodayVisit || onlySocialMind || onlyIdioms || onlyScaleSafety || onlyScaleProvenance || onlyRemoteConfirmation || onlyRemote ? [] : [
    { title: "Prontuário LIVE · criação gravada antes de perder a resposta", suite: "--prontuario", fault: { PRONTUARIO_FAULT_LOST_RESPONSE: "create" } },
    { title: "Prontuário LIVE · correção gravada antes de perder a resposta", suite: "--prontuario", fault: { PRONTUARIO_FAULT_LOST_RESPONSE: "correct" } },
    { title: "Ferramentas · exame por idade gravado e relido no paciente fictício", suite: "--tool-prontuario", fault: {} },
  ];
  if (onlyConsultorio || withArchive) cases.push({ title: "Consultório · da Agenda ao PDF privado do atendimento", suite: "--consultorio", fault: {}, timeout: 180_000 });
  if (onlyTodayVisit) cases.push({ title: "Consulta de hoje · observações chegam ao prontuário correto para revisão", suite: "--consulta-hoje", fault: {} });
  if (onlySocialMind) cases.push({ title: "Social Mind · aplicação descritiva completa, gravação e isolamento", suite: "--social-mind", fault: {}, timeout: 170_000 });
  if (onlyIdioms) cases.push({ title: "Expressões idiomáticas · apresentação e revisão sem gravação", suite: "--expressoes-idiomaticas", fault: {} });
  const lost = { ARCHIVE_AUDIT_LOST: "1" };
  if (withArchive) cases.push(
    { title: "Laudo privado · gravação confirmada por releitura, sem nova gravação", suite: "--archive-audit", fault: { ...lost } },
    { title: "Laudo privado · releitura 503 mantém arquivamento a conferir", suite: "--archive-audit", fault: { ...lost, ARCHIVE_AUDIT_READBACK_DOWN: "1" } },
  );
  if (mode === "--with-all-archive") cases.push(
    { title: "Laudo privado · controle normal sem releitura", suite: "--archive-audit", fault: {} },
    { title: "Laudo privado · dois cliques deliberados, duas tentativas distintas", suite: "--archive-audit", fault: { ...lost, ARCHIVE_AUDIT_REPEAT: "1" } },
    { title: "Laudo privado · troca de clínica durante releitura", suite: "--archive-audit", fault: { ...lost, ARCHIVE_AUDIT_SWITCH: "1" } },
    { title: "Laudo privado · versão mais recente excluída da recuperação inicial", suite: "--archive-audit", fault: { ARCHIVE_AUDIT_VERSION: "1" } },
  );
  if (onlyScaleSafety) cases.push(
    { title: "Escalas LIVE · alerta imediato sem gravação de aplicação incompleta", suite: "--scale-safety-partial", fault: {} },
  );
  if (onlyScaleProvenance) cases.push(
    { title: "Evolução e Laudo Um Clique · origem e versão das aplicações vigentes", suite: "--scale-provenance", fault: {} },
  );
  if (onlyRemoteConfirmation || onlyRemote) cases.push(
    { title: "Escalas remotas · estado correto após perda de confirmação e reenvio", suite: "--remote-confirmation", fault: {}, runner: "tests/e2e/fixtures/run-remote-scales-local.mjs" },
  );
  if (onlyRemote) cases.push(
    { title: "Escalas remotas · jornada familiar integral q-chat-10", runner: "tests/e2e/fixtures/run-remote-scales-local.mjs", runnerArgs: [], fault: {}, env: { NP_REMOTE_FAMILY_SCALE: "q-chat-10" } },
    { title: "Escalas remotas · jornada familiar integral psc17", runner: "tests/e2e/fixtures/run-remote-scales-local.mjs", runnerArgs: [], fault: {}, env: { NP_REMOTE_FAMILY_SCALE: "psc17" } },
    { title: "Escalas remotas · jornada familiar integral ari", runner: "tests/e2e/fixtures/run-remote-scales-local.mjs", runnerArgs: [], fault: {}, env: { NP_REMOTE_FAMILY_SCALE: "ari" } },
  );
  for (const [index, scenario] of cases.entries()) {
    const tag = `[clinical-persistence ${index + 1}/${cases.length}]`;
    const started = performance.now();
    console.log(tag, "INÍCIO", scenario.title);
    run(process.execPath, [scenario.runner ?? "tests/e2e/fixtures/run-live-scale-save-retry.mjs", ...(scenario.runnerArgs ?? [scenario.suite])], {
      ...(scenario.timeout ? { timeout: scenario.timeout } : {}),
      env: {
        ...env,
        SCALE_RETRY_MINIFLARE: miniflare,
        SCALE_RETRY_WORKER: join(bundle, "index.js"),
        ...scenario.fault,
        ...(scenario.env ?? {}),
      },
    });
    console.log(tag, "OK", `${((performance.now() - started) / 1000).toFixed(1)}s`, scenario.title);
  }
  console.log(`[clinical-persistence] ${cases.length}/${cases.length} cenários aprovados em D1 descartável. Não é prova de produção.`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
