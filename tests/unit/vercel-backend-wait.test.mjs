// Executa o passo "Wait for matching Cloudflare backend release" do
// deploy-vercel.yml com curl, gh e sleep simulados, para provar o
// comportamento da espera — não apenas a presença de texto no workflow.
//
// Regressão (11/12 c392870 e 12/12 fc78196): o espelho Vercel desistia após
// 90 × 10 s contados do fim da própria catraca, e o Cloudflare — que só
// publica depois da própria catraca, da fila D1 e das migrações, num job que
// pode começar minutos depois com os runners saturados — publicava o mesmo
// SHA 1–2 min mais tarde. O Vercel ficava preso no último SHA publicado.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const workflow = readFileSync(new URL("../../.github/workflows/deploy-vercel.yml", import.meta.url), "utf8");

function extractStep(yml, name) {
  const lines = yml.split("\n");
  const start = lines.findIndex((line) => line.trim() === `- name: ${name}`);
  assert.ok(start >= 0, `passo "${name}" ausente no deploy-vercel.yml`);
  const stepIndent = lines[start].indexOf("-");
  const block = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() !== "" && line.search(/\S/) <= stepIndent) break;
    block.push(line);
  }
  const runAt = block.findIndex((line) => /^\s+run: \|\s*$/.test(line));
  assert.ok(runAt >= 0, `passo "${name}" sem bloco run`);
  const runIndent = block[runAt].search(/\S/);
  const body = [];
  for (const line of block.slice(runAt + 1)) {
    if (line.trim() !== "" && line.search(/\S/) <= runIndent) break;
    body.push(line);
  }
  const bodyIndent = Math.min(...body.filter((l) => l.trim()).map((l) => l.search(/\S/)));
  return { header: block.slice(0, runAt).join("\n"), script: body.map((l) => l.slice(bodyIndent)).join("\n") };
}

const step = extractStep(workflow, "Wait for matching Cloudflare backend release");
assert.doesNotMatch(step.script, /\$\{\{/, "o script da espera não interpola expressões do Actions; usa variáveis de ambiente");
assert.match(step.header, /GH_TOKEN: \$\{\{ github\.token \}\}/, "a espera consulta o GitHub e precisa do token do job");

const TARGET = "a".repeat(40);
const OLD = "0".repeat(40);
const NEWER = "f".repeat(40);
const CONTEXT = "NeuroPed / Cloudflare production";

const planValue = `plan_value() {
  local plan="$1" value="" part n
  local IFS=','
  for part in $plan; do
    n="\${part%%:*}"
    [ "$attempt" -ge "$n" ] && value="\${part#*:}"
  done
  printf '%s' "$value"
}`;

const stubs = {
  curl: `#!/usr/bin/env bash
out=""; url=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -*) shift ;;
    *) url="$1"; shift ;;
  esac
done
attempt="\${url##*attempt=}"
printf '%s' "$attempt" > "$STUB_STATE/attempt"
${planValue}
case "$url" in
  https://neuroped.pages.dev/deploy-check.json\\?*)
    case "$(plan_value "$SENTINEL_PLAN")" in
      target) commit="$TARGET_SHA" ;;
      old) commit="$OLD_SHA" ;;
      newer) commit="$NEWER_SHA" ;;
      *) exit 22 ;;
    esac
    printf '{"app":"NeuroPed","provider":"cloudflare-pages","commit":"%s"}' "$commit" > "$out" ;;
  https://neuroped.pages.dev/api/health\\?*)
    if [ "\${HEALTH:-ok}" = ok ]; then
      printf '{"database":"ok","authentication":{"required":true,"configured":true}}' > "$out"
    else
      printf '{"database":"error","authentication":{"required":true,"configured":true}}' > "$out"
    fi ;;
  *) exit 6 ;;
esac
`,
  gh: `#!/usr/bin/env bash
[ "$1" = api ] || exit 2
shift
path="$1"; shift
expr="."
while [ $# -gt 0 ]; do
  case "$1" in
    --jq|-q) expr="$2"; shift 2 ;;
    *) shift ;;
  esac
done
attempt="$(cat "$STUB_STATE/attempt" 2>/dev/null || echo 0)"
printf '%s\\n' "$path" >> "$STUB_STATE/gh-calls"
${planValue}
case "$path" in
  "repos/$GITHUB_REPOSITORY/commits/$TARGET_SHA/statuses"*)
    state="$(plan_value "$CF_PLAN")"
    if [ -z "$state" ]; then
      json='[{"context":"NeuroPed / Vercel production","state":"pending"}]'
    else
      # Mais recente primeiro, como a API do GitHub devolve.
      json="[{\\"context\\":\\"$CF_CONTEXT\\",\\"state\\":\\"$state\\"},{\\"context\\":\\"NeuroPed / Vercel production\\",\\"state\\":\\"pending\\"},{\\"context\\":\\"$CF_CONTEXT\\",\\"state\\":\\"pending\\"}]"
    fi ;;
  "repos/$GITHUB_REPOSITORY/compare/$TARGET_SHA...$OLD_SHA") json='{"status":"behind"}' ;;
  "repos/$GITHUB_REPOSITORY/compare/$TARGET_SHA...$NEWER_SHA") json='{"status":"ahead"}' ;;
  *) echo "gh simulado: rota inesperada $path" >&2; exit 1 ;;
esac
printf '%s' "$json" | jq -r "$expr"
`,
  sleep: `#!/usr/bin/env bash
printf 'x\\n' >> "$STUB_STATE/sleeps"
`,
};

const root = mkdtempSync(join(tmpdir(), "vercel-backend-wait-"));
const bin = join(root, "bin");
mkdirSync(bin);
for (const [name, body] of Object.entries(stubs)) {
  writeFileSync(join(bin, name), body);
  chmodSync(join(bin, name), 0o755);
}

let scenarioCount = 0;
function runWait(env) {
  scenarioCount += 1;
  const state = join(root, `state-${scenarioCount}`);
  const work = join(root, `work-${scenarioCount}`);
  mkdirSync(state);
  mkdirSync(work);
  const script = step.script.replaceAll("/tmp/", `${work}/`);
  const result = spawnSync("bash", ["-e", "-c", script], {
    encoding: "utf8",
    timeout: 120_000,
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: root,
      GITHUB_SHA: TARGET,
      GITHUB_RUN_ID: "4242",
      GITHUB_REPOSITORY: "acme/neuroped",
      GH_TOKEN: "token-simulado",
      STUB_STATE: state,
      TARGET_SHA: TARGET,
      OLD_SHA: OLD,
      NEWER_SHA: NEWER,
      CF_CONTEXT: CONTEXT,
      CF_PLAN: "",
      HEALTH: "ok",
      ...env,
    },
  });
  const count = (file) => (existsSync(join(state, file)) ? readFileSync(join(state, file), "utf8").split("\n").filter(Boolean).length : 0);
  return { code: result.status, output: `${result.stdout}${result.stderr}`, sleeps: count("sleeps") };
}

try {
  {
    // Backend publica o mesmo SHA depois do antigo limite de 90 tentativas
    // (o caso real: Cloudflare na fila, depois catraca, fila D1 e migrações).
    const r = runWait({ SENTINEL_PLAN: "1:old,100:target", CF_PLAN: "1:,20:pending" });
    assert.equal(r.code, 0, `deve aguardar o backend atrasado e confirmar o SHA:\n${r.output}`);
    assert.match(r.output, new RegExp(`Backend canônico confirma ${TARGET}`));
    assert.equal(r.sleeps, 99, "confirma na primeira leitura em que o backend serve o SHA");
  }
  {
    // Rede instável ao ler o marcador não derruba a espera.
    const r = runWait({ SENTINEL_PLAN: "1:down,3:old,6:target", CF_PLAN: "1:pending" });
    assert.equal(r.code, 0, `falha transitória de leitura deve só repetir:\n${r.output}`);
  }
  {
    // Nunca libera com outro commit no ar ou com health ruim: fail-closed com
    // prazo máximo limitado (no máximo 45 min de espera).
    const other = runWait({ SENTINEL_PLAN: "1:old", CF_PLAN: "1:pending" });
    assert.equal(other.code, 1, "commit anterior no ar não libera o Vercel");
    assert.match(other.output, /Cloudflare não confirmou .*; Vercel não será publicado\./);
    assert.ok(other.sleeps >= 90 && other.sleeps * 10 <= 45 * 60, `prazo máximo limitado (${other.sleeps} esperas)`);
    const unhealthy = runWait({ SENTINEL_PLAN: "1:target", CF_PLAN: "1:success", HEALTH: "bad" });
    assert.equal(unhealthy.code, 1, "SHA certo com health ruim não libera o Vercel");
    assert.ok(unhealthy.sleeps * 10 <= 45 * 60);
  }
  {
    // Cloudflare reportou falha neste SHA: ele nunca será servido; encerra
    // na hora em vez de segurar um runner até o prazo.
    const r = runWait({ SENTINEL_PLAN: "1:old", CF_PLAN: "1:pending,3:failure" });
    assert.equal(r.code, 1);
    assert.match(r.output, new RegExp(`Cloudflare reportou failure em ${TARGET}`));
    assert.equal(r.sleeps, 2, "encerra na primeira leitura do status de falha");
  }
  {
    // Backend já serve um commit posterior: este SHA foi substituído na fila do
    // Cloudflare e nunca será servido; o Vercel não publica frontend desalinhado.
    const r = runWait({ SENTINEL_PLAN: "1:old,4:newer", CF_PLAN: "1:pending" });
    assert.equal(r.code, 1);
    assert.match(r.output, new RegExp(`já serve ${NEWER}, posterior a ${TARGET}`));
    assert.equal(r.sleeps, 3, "encerra na primeira leitura do commit posterior");
  }
  console.log("✓ espera do Vercel pelo backend canônico: atraso tolerado, falha e substituição encerram cedo, fail-closed limitado");
} finally {
  rmSync(root, { recursive: true, force: true });
}
