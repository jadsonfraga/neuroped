// Fila das escritas D1 de produção (scripts/ci/wait-d1-writers.mjs).
// Regressão: deploy e migrações compartilhavam o grupo `cloudflare-pages`; como
// o GitHub mantém uma única execução pendente por grupo, migrações e o deploy
// do último commit eram cancelados antes de começar.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { blockingRuns, D1_MIGRATION_WORKFLOWS, PAGES_PUBLISHER_WORKFLOWS } from "../../scripts/ci/wait-d1-writers.mjs";
import { deployCheck } from "../../scripts/ci/write-deploy-check.mjs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const conecta = ".github/workflows/conecta-d1-migration.yml";
const billing = ".github/workflows/saas-billing-d1-migration.yml";
const run = (id, path, extra = {}) => ({ id, path, event: "push", head_branch: "main", status: "in_progress", ...extra });

// 1) Migração espera os escritores MAIS ANTIGOS — migrações e, agora, o deploy de
//    commit anterior (exclusão mútua total, 12/12/2026) — e nunca o mais novo.
{
  const s1 = "1".repeat(40);
  const s2 = "2".repeat(40);
  const runs = [run(10, conecta, { head_sha: s1 }), run(30, billing, { head_sha: s2 }), run(20, ".github/workflows/deploy-cloudflare.yml", { head_sha: s1 })];
  assert.deepEqual(blockingRuns(runs, { mode: "migration", ownRunId: 25, ownHeadSha: s2 }).map((r) => r.id), [10, 20], "migração de commit posterior espera o deploy anterior");
  assert.deepEqual(blockingRuns(runs, { mode: "migration", ownRunId: 5, ownHeadSha: s1 }), [], "migração nunca espera escritor mais novo que ainda não escreve");
}
// 1b) Quem já passou do passo de fila está escrevendo: bloqueia qualquer chave.
{
  const s1 = "1".repeat(40);
  const s9 = "9".repeat(40);
  const writing = run(50, conecta, { head_sha: s9, in_write: true });
  assert.deepEqual(blockingRuns([writing], { mode: "deploy", ownRunId: 20, ownHeadSha: s1 }).map((r) => r.id), [50], "deploy espera migração posterior que já está escrevendo");
  assert.deepEqual(blockingRuns([run(20, ".github/workflows/deploy-cloudflare.yml", { head_sha: s1, in_write: true })], { mode: "migration", ownRunId: 50, ownHeadSha: s9 }).map((r) => r.id), [20], "migração espera deploy que está escrevendo");
}
// 1c) Reexecução tardia (run_attempt > 1) vai para o fim da fila, mesmo com id antigo.
{
  const s1 = "1".repeat(40);
  const rerun = run(5, conecta, { head_sha: s1, run_attempt: 2, run_started_at: "2026-12-12T23:00:00Z" });
  const deploy = run(20, ".github/workflows/deploy-cloudflare.yml", { head_sha: s1 });
  assert.deepEqual(blockingRuns([rerun, deploy], { mode: "deploy", ownRunId: 20, ownHeadSha: s1 }), [], "deploy não espera reexecução que chegou depois");
  assert.deepEqual(blockingRuns([rerun, deploy], { mode: "migration", ownRunId: 5, ownHeadSha: s1, ownAttempt: 2 }).map((r) => r.id), [20], "reexecução espera quem já estava na fila");
}
// 2) Sem o SHA do próprio deploy (falha fechado): espera toda migração ativa,
//    mais nova ou mais antiga — comportamento histórico preservado.
{
  const runs = [run(10, conecta), run(30, billing, { status: "queued" }), run(40, billing, { status: "completed" })];
  assert.deepEqual(blockingRuns(runs, { mode: "deploy", ownRunId: 20 }).map((r) => r.id), [10, 30]);
}
// 2b) Com o SHA: espera as migrações mais antigas e as do MESMO commit (que
//     podem ter id maior que o do deploy), mas não as de commits posteriores.
//     Regressão de 12/12/2026: o deploy de 755993c (run 48997793383) esperou
//     90 min por "Operational Suite D1 migration" #49014816271, criada 3 h
//     depois para a3a2037, e falhou; com merges contínuos e runners saturados,
//     cada migração nova adiava o deploy e a produção ficou parada em 0d45308.
//     Não cria corrida nova: migração mais nova já não espera deploy (modo
//     migration), então essa sobreposição existia antes por esse lado.
{
  const own = "a".repeat(40);
  const later = "b".repeat(40);
  const runs = [
    run(10, conecta, { head_sha: later }),
    run(30, billing, { status: "queued", head_sha: own }),
    run(35, conecta, { status: "queued", head_sha: later }),
    run(36, conecta, { status: "in_progress", head_sha: later }),
  ];
  assert.deepEqual(
    blockingRuns(runs, { mode: "deploy", ownRunId: 20, ownHeadSha: own }).map((r) => r.id),
    [10, 30],
    "deploy espera a mais antiga e a do mesmo commit, nunca a de commit posterior",
  );
  assert.deepEqual(
    blockingRuns(runs, { mode: "deploy", ownRunId: 20, ownHeadSha: "" }).map((r) => r.id),
    [10, 30, 35, 36],
    "SHA vazio falha fechado: volta a esperar todas",
  );
  assert.deepEqual(
    blockingRuns(runs, { mode: "migration", ownRunId: 33, ownHeadSha: own }).map((r) => r.id),
    [10, 30],
    "modo migration inalterado (FIFO por id)",
  );
}
// 3) Execuções de PR, de outra branch, a própria execução e duplicatas não contam.
{
  const runs = [
    run(10, conecta, { event: "pull_request" }),
    run(11, conecta, { head_branch: "feature" }),
    run(12, conecta),
    run(12, conecta),
    run(13, ".github/workflows/test.yml"),
  ];
  assert.deepEqual(blockingRuns(runs, { mode: "deploy", ownRunId: 12 }), []);
  assert.equal(blockingRuns([run(9, conecta, { event: "workflow_dispatch" })], { mode: "migration", ownRunId: 12 }).length, 1);
}
// 3b) Publicações do Pages: FIFO entre publicadores, migração nunca espera publicador.
{
  const deploy = ".github/workflows/deploy-cloudflare.yml";
  const boa = ".github/workflows/boaconsulta-import-release.yml";
  const provision = ".github/workflows/provision-d1.yml";
  const runs = [run(10, deploy), run(20, boa), run(30, provision, { event: "workflow_dispatch" }), run(40, deploy, { status: "queued" })];
  assert.deepEqual(blockingRuns(runs, { mode: "deploy", ownRunId: 25 }).map((r) => r.id), [10, 20].filter((id) => id !== 25));
  assert.deepEqual(blockingRuns(runs, { mode: "deploy", ownRunId: 20 }).map((r) => r.id), [10], "publicador espera só publicadores mais antigos");
  assert.deepEqual(blockingRuns(runs, { mode: "deploy", ownRunId: 5 }), [], "publicador mais antigo não espera o mais novo (sem deadlock)");
  assert.deepEqual(blockingRuns(runs, { mode: "migration", ownRunId: 99 }), [], "publicador sem SHA válido vai para o fim da fila (falha fechado para ele)");
  assert.deepEqual(blockingRuns([run(10, boa, { head_branch: "feature" }), run(11, deploy, { event: "pull_request" })], { mode: "deploy", ownRunId: 50 }), []);
  for (const path of PAGES_PUBLISHER_WORKFLOWS) assert.ok(!D1_MIGRATION_WORKFLOWS.includes(path));
}
// 3c) Sentinela de deploy: mesmos campos para todo publicador; falha fechado sem commit.
{
  const env = { GITHUB_REF_NAME: "main", GITHUB_SHA: "a".repeat(40), GITHUB_RUN_ID: "123", GITHUB_RUN_NUMBER: "7" };
  const sentinel = deployCheck(env, new Date("2026-09-30T00:00:00.123Z"));
  assert.deepEqual(sentinel, { app: "NeuroPed", provider: "cloudflare-pages", branch: "main", commit: "a".repeat(40), run_id: "123", run_number: "7", deployed_at_utc: "2026-09-30T00:00:00Z" });
  assert.throws(() => deployCheck({ ...env, GITHUB_SHA: "" }), /GITHUB_SHA/);
  assert.throws(() => deployCheck({ ...env, GITHUB_SHA: "pending-deploy-workflow" }), /inválido/);
}

// 4) Contrato dos workflows.
const workflows = readdirSync(new URL("../../.github/workflows/", import.meta.url)).map((f) => `.github/workflows/${f}`);
for (const path of D1_MIGRATION_WORKFLOWS) {
  assert.ok(workflows.includes(path), `${path} listado na fila, mas inexistente`);
  const yml = read(path);
  assert.doesNotMatch(yml, /group: cloudflare-pages\s*$/m, `${path}: migração não pode disputar o slot do deploy`);
  assert.match(yml, /^concurrency:\r?\n(?:\s*#.*\r?\n)*\s*group: [^\r\n]*\$\{\{ github\.ref \}\}/m, `${path}: grupo precisa incluir a ref (PR não cancela main)`);
  assert.match(yml, /^\s+actions: read$/m, `${path}: a fila precisa de actions: read`);
  const lock = yml.indexOf("MODE: migration");
  const firstWrite = yml.search(/d1 execute neuroped-db --remote --yes/);
  assert.ok(lock > 0 && lock < firstWrite, `${path}: a fila precisa vir antes da primeira escrita D1`);
}
const publishers = [".github/workflows/deploy-cloudflare.yml", ".github/workflows/boaconsulta-import-release.yml", ".github/workflows/provision-d1.yml"];
for (const path of publishers) {
  assert.ok(PAGES_PUBLISHER_WORKFLOWS.includes(path), `${path} deve estar na fila de publicadores do Pages`);
  const yml = read(path);
  const lock = yml.indexOf("MODE: deploy");
  const firstWrite = yml.search(/d1 execute[^\n]*--remote[^\n]*--yes|d1 execute[^\n]*--yes[^\n]*--remote|--remote --file=/);
  assert.ok(lock > 0 && lock < firstWrite, `${path}: o deploy precisa esperar as migrações antes de escrever no D1`);
  assert.ok(lock < yml.search(/pages deploy/), `${path}: e antes de publicar`);
  const stamp = yml.indexOf("node scripts/ci/write-deploy-check.mjs");
  assert.ok(stamp > 0 && stamp < yml.search(/npm run build:client/), `${path}: sentinela de deploy antes do build`);
  assert.doesNotMatch(yml, /cat > client\/public\/deploy-check\.json/, `${path}: sentinela vem do script compartilhado`);
}
// Deploy canônico segue no grupo cloudflare-pages (com a sincronização diária);
// BoaConsulta e provisionamento saem da vaga pendente única, com grupo por ref.
assert.match(read(publishers[0]), /^concurrency:\n\s*group: cloudflare-pages$/m);
for (const path of publishers.slice(1)) {
  const yml = read(path);
  assert.doesNotMatch(yml, /group: cloudflare-pages\s*$/m, `${path}: não pode disputar a vaga pendente do deploy canônico`);
  assert.match(yml, /group: pages-publisher-\$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}\n\s*cancel-in-progress: false/);
}
// Regressão: o BoaConsulta lia deploy-check.json uma única vez, antes de o
// Cloudflare trocar a versão, e falhava com o deploy correto no ar.
{
  const yml = read(publishers[1]);
  const verify = yml.slice(yml.indexOf("- name: Verificar console publicado"));
  assert.match(verify, /for attempt in \$\(seq 1 \d+\)/, "verificação pública precisa repetir");
  assert.match(verify, /jq -e --arg sha "\$GITHUB_SHA" '\.commit == \$sha'/, "e confirmar o commit exato");
  assert.ok(verify.indexOf("deploy-check.json") < verify.indexOf("sleep"), "o marcador é conferido dentro do laço");
}
// Nenhum outro workflow disparado por push/PR aplica arquivo de migração fora da fila.
for (const path of workflows) {
  const yml = read(path);
  if (!/--file=\.\/db\/(migrations|schema)/.test(yml) || !/^\s{2}(push|pull_request):/m.test(yml)) continue;
  assert.ok(/MODE: (migration|deploy)/.test(yml), `${path} aplica migração D1 sem entrar na fila`);
}
console.log(`✓ fila D1: ${D1_MIGRATION_WORKFLOWS.length} migrações FIFO, deploy após migrações, PR fora do slot do main`);
