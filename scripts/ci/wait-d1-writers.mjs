#!/usr/bin/env node
/**
 * Fila das escritas no D1 de produção (neuroped-db) — sem descartar execuções.
 *
 * Antes, o deploy canônico e todas as migrações D1 compartilhavam o grupo de
 * concorrência `cloudflare-pages`. O GitHub mantém só UMA execução pendente por
 * grupo: cada nova execução enfileirada CANCELA a pendente anterior. Num merge
 * que dispara o deploy e várias migrações, o resultado era deploy do último
 * commit cancelado antes de começar (e o Vercel falhando por esperar o mesmo
 * commit no Cloudflare) ou migrações canceladas em silêncio.
 *
 * Agora cada migração tem o próprio grupo e a serialização das escritas D1 é
 * feita aqui, por ordem de criação (id da execução), sem pending slot:
 *
 *   MODE=migration  espera toda migração D1 MAIS ANTIGA (id menor) terminar.
 *                   Fila FIFO entre migrações; nunca espera deploy, então não
 *                   há ciclo de espera (deadlock). Prazo padrão 45 min (18
 *                   migrações serializadas levaram ~15 min em 29/09).
 *   MODE=deploy     espera as migrações D1 MAIS ANTIGAS e as do MESMO commit
 *                   (GITHUB_SHA) terminarem antes das escritas D1 e da
 *                   publicação — o deploy roda depois das migrações do mesmo
 *                   push. Migração de commit posterior não o bloqueia: com
 *                   merges contínuos, esperar "toda migração" adiava o deploy
 *                   sem fim (12/12/2026). Sem SHA válido, espera todas. Também espera as
 *                   publicações do Pages MAIS ANTIGAS (PAGES_PUBLISHER_WORKFLOWS):
 *                   deploy canônico, BoaConsulta e provisionamento têm grupos de
 *                   concorrência distintos, então a exclusão mútua da publicação
 *                   é FIFO por id aqui (publicador nunca espera um mais novo, sem
 *                   deadlock; o commit mais novo publica por último).
 *
 * Só contam execuções de push/workflow_dispatch em main (execuções de
 * pull_request não escrevem no D1). Estouro do prazo falha fechado.
 */

export const D1_MIGRATION_WORKFLOWS = Object.freeze([
  ".github/workflows/clinical-core-d1-migration.yml",
  ".github/workflows/conecta-d1-migration.yml",
  ".github/workflows/lgpd-worker-foundation-d1.yml",
  ".github/workflows/operations-clinic-scope-d1-migration.yml",
  ".github/workflows/operations-d1-migration.yml",
  ".github/workflows/public-booking-consent-d1.yml",
  ".github/workflows/saas-billing-d1-migration.yml",
  ".github/workflows/saas-billing-trial-seats.yml",
  ".github/workflows/saas-phase1-d1-migration.yml",
  // Migrações mais novas, que já tinham grupo próprio mas não esperavam nada.
  ".github/workflows/canonical-email-identity-d1.yml",
  ".github/workflows/clinic-feature-flags-d1.yml",
  ".github/workflows/email-verification-d1.yml",
  ".github/workflows/membership-seat-fix-d1.yml",
  ".github/workflows/notification-email-d1.yml",
  ".github/workflows/password-recovery-d1.yml",
  ".github/workflows/public-submission-audit-d1.yml",
  ".github/workflows/remote-scale-response-d1.yml",
  ".github/workflows/saas-identity-settings-d1.yml",
  ".github/workflows/saas-legal-acceptance-d1.yml",
  ".github/workflows/saas-remote-intake-d1.yml",
  ".github/workflows/staff-links-multi-d1.yml",
  // Itens 5–8 do roadmap (0034–0037): portal da família, marca, registro de IA, painel.
  ".github/workflows/roadmap-items-d1.yml",
  // 0039: diários de acompanhamento no Clinical LIVE.
  ".github/workflows/live-diaries-d1.yml",
  // 0041–0042: workspace cifrado da conta e cofre do certificado A1.
  ".github/workflows/account-workspace-d1.yml",
]);

// Workflows que publicam o Cloudflare Pages de produção (--branch main).
export const PAGES_PUBLISHER_WORKFLOWS = Object.freeze([
  ".github/workflows/deploy-cloudflare.yml",
  ".github/workflows/boaconsulta-import-release.yml",
  ".github/workflows/provision-d1.yml",
  // Só observados (não chamam esta fila): continuam no grupo cloudflare-pages /
  // de recuperação; os demais publicadores esperam por eles se forem mais antigos.
  ".github/workflows/daily-authorial-static-sync.yml",
  ".github/workflows/deploy-cloudflare-recovery.yml",
]);

const ACTIVE_STATUSES = ["queued", "in_progress", "waiting", "requested", "pending"];

/** Nome canônico do passo de fila: todo escritor que o completou está escrevendo no D1. */
export const WAIT_STEP_PREFIX = "Aguardar fila de escritas D1";

/** Publicadores que não chamam a fila (só observados): nunca esperam ninguém. */
const OBSERVED_ONLY = new Set([
  ".github/workflows/daily-authorial-static-sync.yml",
  ".github/workflows/deploy-cloudflare-recovery.yml",
]);

const workflowPath = (run) => String(run?.path ?? "").split("@")[0];
const isSha = (value) => /^[0-9a-f]{40}$/.test(String(value ?? ""));

/** Escritor D1/Pages de produção ativo (push/dispatch em main). */
function isActiveWriter(run) {
  const path = workflowPath(run);
  if (!D1_MIGRATION_WORKFLOWS.includes(path) && !PAGES_PUBLISHER_WORKFLOWS.includes(path)) return false;
  if (!["push", "workflow_dispatch"].includes(run.event)) return false;
  if (run.head_branch !== "main") return false;
  return ACTIVE_STATUSES.includes(run.status);
}

/**
 * Chave de ordem total entre escritores (menor escreve primeiro):
 *  - migração: o id da execução (FIFO por criação);
 *  - publicador: depois de toda migração ativa do MESMO commit (que pode ter id
 *    maior, criada no mesmo push), mas antes das de commits posteriores;
 *  - reexecução (run_attempt > 1) ou publicador sem SHA válido vai para o fim
 *    da fila: quem chega tarde nunca fura quem já esperava.
 */
export function writerKey(run, activeRuns) {
  const id = Number(run.id);
  const late = Number(run.run_attempt ?? 1) > 1;
  if (late) return Number.MAX_SAFE_INTEGER / 2 + Date.parse(run.run_started_at ?? 0) / 1000;
  if (D1_MIGRATION_WORKFLOWS.includes(workflowPath(run))) return id;
  if (!isSha(run.head_sha)) return Number.MAX_SAFE_INTEGER / 4 + id;
  let key = id;
  for (const other of activeRuns) {
    if (other.head_sha === run.head_sha && D1_MIGRATION_WORKFLOWS.includes(workflowPath(other))) {
      key = Math.max(key, Number(other.id));
    }
  }
  return key + 0.5;
}

/**
 * Execuções que bloqueiam a execução atual. Função pura (testada).
 *
 * Exclusão mútua entre TODOS os escritores do D1 de produção, migração ou
 * publicação. A execução atual espera quem:
 *  (a) já passou do próprio passo de fila e ainda está ativo (está escrevendo),
 *      qualquer que seja a chave — cobre a migração que começou antes do deploy
 *      chegar e a reexecução tardia;
 *  (b) é publicador só observado (não entra na fila) e está ativo e em curso
 *      ou é mais antigo;
 *  (c) tem chave menor (writerKey): ordem total, então não há ciclo de espera.
 * O deploy não espera migração de commit posterior que ainda não escreveu (sem
 * inanição); essa migração é que espera o deploy terminar.
 */
export function blockingRuns(runs, { mode, ownRunId, ownHeadSha = "", ownAttempt = 1, ownStartedAt = "", ownPath = "" }) {
  const own = Number(ownRunId);
  const seen = new Set();
  const active = [];
  for (const run of runs) {
    if (!run || seen.has(run.id)) continue;
    seen.add(run.id);
    if (isActiveWriter(run)) active.push(run);
  }
  const selfPath = ownPath || (mode === "migration" ? D1_MIGRATION_WORKFLOWS[0] : PAGES_PUBLISHER_WORKFLOWS[0]);
  // A própria execução, como a API a vê, define a chave: todos os escritores
  // calculam a mesma ordem (sem isso, duas reexecuções podiam esperar uma à outra).
  const listedSelf = runs.find((run) => run && Number(run.id) === own) ?? {};
  const self = {
    id: own,
    path: workflowPath(listedSelf) || selfPath,
    head_sha: isSha(listedSelf.head_sha) ? listedSelf.head_sha : (isSha(ownHeadSha) ? ownHeadSha : ""),
    run_attempt: listedSelf.run_attempt ?? ownAttempt,
    run_started_at: listedSelf.run_started_at ?? ownStartedAt,
  };
  const ownKey = writerKey(self, active);
  return active.filter((run) => {
    if (Number(run.id) === own) return false;
    if (run.in_write === true) return true;
    if (OBSERVED_ONLY.has(workflowPath(run))) return run.status === "in_progress" || Number(run.id) < own;
    return writerKey(run, active) < ownKey;
  });
}

/** Marca in_write nas execuções ativas que já completaram o passo de fila. */
async function markWriters(runs, { repository, token, apiUrl, ownRunId }) {
  for (const run of runs) {
    if (Number(run.id) === Number(ownRunId) || run.status !== "in_progress" || !isActiveWriter(run)) continue;
    if (OBSERVED_ONLY.has(workflowPath(run))) continue;
    const response = await fetch(
      `${apiUrl}/repos/${repository}/actions/runs/${run.id}/attempts/${run.run_attempt ?? 1}/jobs?per_page=100`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } },
    );
    if (!response.ok) throw new Error(`GitHub API ${response.status} ao ler os passos da execução ${run.id}.`);
    const { jobs = [] } = await response.json();
    run.in_write = jobs.some((job) => job.status !== "completed" && (job.steps ?? []).some(
      (step) => String(step.name ?? "").startsWith(WAIT_STEP_PREFIX) && step.status === "completed" && step.conclusion === "success",
    ));
  }
  return runs;
}

async function listActiveRuns({ repository, token, apiUrl }) {
  const runs = [];
  for (const status of ACTIVE_STATUSES) {
    const response = await fetch(
      `${apiUrl}/repos/${repository}/actions/runs?status=${status}&branch=main&per_page=100`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } },
    );
    if (!response.ok) throw new Error(`GitHub API ${response.status} ao listar execuções (${status}).`);
    const body = await response.json();
    runs.push(...(body.workflow_runs ?? []));
  }
  return runs;
}

async function main() {
  const mode = process.env.MODE;
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: ownRunId } = process.env;
  const apiUrl = process.env.GITHUB_API_URL || "https://api.github.com";
  const timeoutMinutes = Number(process.env.TIMEOUT_MINUTES || 45);
  const pollSeconds = Number(process.env.POLL_SECONDS || 20);
  if (mode !== "migration" && mode !== "deploy") throw new Error("MODE deve ser 'migration' ou 'deploy'.");
  if (!token || !repository || !ownRunId) throw new Error("GITHUB_TOKEN, GITHUB_REPOSITORY e GITHUB_RUN_ID são obrigatórios.");

  const deadline = Date.now() + timeoutMinutes * 60_000;
  for (;;) {
    const listed = await listActiveRuns({ repository, token, apiUrl });
    const blockers = blockingRuns(await markWriters(listed, { repository, token, apiUrl, ownRunId }), {
      mode,
      ownRunId,
      ownHeadSha: process.env.GITHUB_SHA,
      ownAttempt: Number(process.env.GITHUB_RUN_ATTEMPT || 1),
      ownStartedAt: process.env.NP_RUN_STARTED_AT || new Date().toISOString(),
      ownPath: process.env.GITHUB_WORKFLOW_REF ? `.github/workflows/${String(process.env.GITHUB_WORKFLOW_REF).split("/.github/workflows/")[1]?.split("@")[0] ?? ""}` : "",
    });
    if (blockers.length === 0) {
      console.log(`Fila D1 livre (modo ${mode}); seguindo.`);
      return;
    }
    const summary = blockers.map((run) => `${run.name ?? run.path} #${run.id} (${run.status})`).join(", ");
    if (Date.now() >= deadline) {
      console.log(`::error::Fila D1 ainda ocupada após ${timeoutMinutes} min: ${summary}. Nada foi escrito no D1; reexecute quando a fila esvaziar.`);
      process.exit(1);
    }
    console.log(`Aguardando escritas D1 anteriores: ${summary}`);
    await new Promise((resolve) => setTimeout(resolve, pollSeconds * 1000));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.log(`::error::Falha ao verificar a fila D1: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
