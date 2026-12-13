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

/** Execuções que bloqueiam a execução atual. Função pura (testada). */
export function blockingRuns(runs, { mode, ownRunId, ownHeadSha = "" }) {
  const own = Number(ownRunId);
  // Deploy espera migração mais antiga ou do MESMO commit; a de commit
  // posterior não o bloqueia (evita inanição com merges contínuos). Sem SHA
  // válido, falha fechado: espera todas, como antes.
  const ownSha = /^[0-9a-f]{40}$/.test(String(ownHeadSha)) ? String(ownHeadSha) : "";
  const seen = new Set();
  return runs.filter((run) => {
    if (!run || seen.has(run.id)) return false;
    seen.add(run.id);
    if (Number(run.id) === own) return false;
    const path = String(run.path ?? "").split("@")[0];
    const migration = D1_MIGRATION_WORKFLOWS.includes(path);
    const publisher = PAGES_PUBLISHER_WORKFLOWS.includes(path);
    if (!migration && !publisher) return false;
    if (!["push", "workflow_dispatch"].includes(run.event)) return false;
    if (run.head_branch !== "main") return false;
    if (!ACTIVE_STATUSES.includes(run.status)) return false;
    const older = Number(run.id) < own;
    if (mode === "deploy") {
      if (publisher) return older;
      // Uma migração posterior que já escreve ainda pode concorrer com o
      // deploy. As posteriores apenas enfileiradas não o adiam.
      return !ownSha || older || run.head_sha === ownSha || run.status === "in_progress";
    }
    if (migration) return older;
    // Migrações do mesmo SHA são pré-requisito do deploy e não podem esperar
    // por ele. As demais aguardam o publicador anterior antes de escrever.
    return publisher && older && (!ownSha || run.head_sha !== ownSha);
  });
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
    const blockers = blockingRuns(await listActiveRuns({ repository, token, apiUrl }), {
      mode,
      ownRunId,
      ownHeadSha: process.env.GITHUB_SHA,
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
