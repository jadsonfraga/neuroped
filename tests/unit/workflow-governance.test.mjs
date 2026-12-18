import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(
    /\r\n?/g,
    "\n",
  );
const cloudflareDeploy = read(".github/workflows/deploy-cloudflare.yml");
const boaConsultaPr = read(".github/workflows/boaconsulta-import-pr.yml");
const dailyContract = read(".github/workflows/daily-authorial-contract.yml");
const dailyInventory = read(".github/workflows/daily-authorial-inventory.yml");
const dailyStaticSync = read(
  ".github/workflows/daily-authorial-static-sync.yml",
);
const githubPagesDeploy = read(".github/workflows/deploy.yml");
const packageJson = JSON.parse(read("package.json"));
const provisionD1 = read(".github/workflows/provision-d1.yml");
const securityAudit = read(".github/workflows/security-audit.yml");
const testAndBuild = read(".github/workflows/test-and-build.yml");
const vercelDeploy = read(".github/workflows/deploy-vercel.yml");
const verify = read(".github/workflows/verify.yml");
const prCheck = read(".github/workflows/pr-check.yml");
const vercelConfig = read("vercel.json");
const cloudflareHeaders = read("client/public/_headers");

const workflowsDir = new URL("../../.github/workflows/", import.meta.url);
for (const file of readdirSync(workflowsDir).filter((name) =>
  /\.ya?ml$/.test(name),
)) {
  const source = read(`.github/workflows/${file}`);
  const jobs = source.split(/^jobs:\s*$/m)[1] ?? "";
  const jobBlocks = jobs.split(/(?=^  [A-Za-z0-9_-]+:\s*$)/m);

  for (const job of jobBlocks) {
    const gates = [
      ...job.matchAll(
        /npm run verify(?::release)?|npm run test:e2e:[A-Za-z0-9:_-]+/g,
      ),
    ];
    if (gates.length === 0) continue;

    const browserInstall = job.indexOf(
      "npx playwright install --with-deps chromium",
    );
    assert.ok(
      browserInstall >= 0 && gates.every((gate) => browserInstall < gate.index),
      `${file}: todo job que executa gate E2E deve instalar Chromium antes do primeiro gate`,
    );
  }
}

assert.match(boaConsultaPr, /on:\s*\n\s*pull_request:/);
assert.doesNotMatch(
  boaConsultaPr,
  /secrets\.|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID|--remote|pages secret|d1 execute/,
  "workflows de pull request devem permanecer somente leitura e nunca tocar produção",
);

assert.match(securityAudit, /set -euo pipefail/);
assert.match(securityAudit, /if \[ "\$audit_exit" -gt 1 \]/);
assert.match(securityAudit, /python3 - "\$report"/);
assert.match(securityAudit, /npm audit --json "\$@"/);
assert.match(
  securityAudit,
  /run_audit audit-production-report\.json --omit=dev/,
);
assert.doesNotMatch(securityAudit, /npm audit[^\n]*\|\| true/);
assert.doesNotMatch(securityAudit, /\|\| echo "0"/);
assert.match(securityAudit, /Alerta de vulnerabilidades high\/critical/);
assert.match(
  securityAudit,
  /github\.paginate\(github\.rest\.issues\.listForRepo/,
);
assert.match(securityAudit, /state: "all"/);
assert.match(securityAudit, /state_reason = "reopened"/);
assert.match(securityAudit, /state_reason: "not_planned"/);
assert.match(securityAudit, /state_reason: "completed"/);

assert.match(prCheck, /issues: write/);
assert.match(prCheck, /- name: Lint\s+id: lint\s+run: npm run lint/);
assert.doesNotMatch(prCheck, /npm run lint --if-present/);
assert.match(
  prCheck,
  /const ready = buildStatus && typecheckStatus && lintStatus && functionsBuildStatus && accessStatus && conectaStatus/,
  "o PR Check deve exigir também o contrato do NeuroPed Conecta",
);
assert.match(
  prCheck,
  /id: access[\s\S]{0,240}npm run validate:public && npm run audit:access[\s\S]{0,160}route-guard-policy\.test\.ts/,
  "o status do PR deve incluir a política de acesso fail-closed",
);
assert.match(
  prCheck,
  /id: functions_build[\s\S]{0,400}wrangler@4 pages functions build functions/,
  "o PR Check deve reproduzir o bundle real das Cloudflare Functions antes do merge",
);
assert.match(
  prCheck,
  /steps\.functions_build\.outcome.*!= "success"/,
  "o gate de bundle das Functions precisa bloquear o merge quando falhar",
);
assert.match(prCheck, /<!-- neuroped-pr-check -->/);
assert.match(prCheck, /github\.paginate\(github\.rest\.issues\.listComments/);
assert.match(prCheck, /github\.rest\.issues\.updateComment/);

assert.equal(
  packageJson.scripts?.["test:daily-inventory"],
  "node --import tsx tests/unit/daily-inventory-regressions.test.ts",
  "o teste de regressão diário deve permanecer nomeado e executável",
);
assert.match(
  packageJson.scripts?.["verify:release"] ?? "",
  /npm run test:daily-inventory/,
  "o gate de release não pode desconectar as regressões do inventário diário",
);
for (const guardedPath of [
  "client/src/lib/instrument-library-filters.ts",
  "tests/unit/daily-inventory-regressions.test.ts",
  "package.json",
]) {
  assert.match(
    dailyContract,
    new RegExp(guardedPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `o contrato diário deve observar ${guardedPath}`,
  );
}
assert.match(
  dailyContract,
  /run: npm run test:daily-inventory/,
  "o contrato especializado deve executar a regressão diretamente",
);
assert.match(
  dailyInventory,
  /npm run verify/,
  "a automação diária deve passar pelo gate completo antes de gravar na main",
);
assert.match(
  dailyInventory,
  /GH_TOKEN: \$\{\{ secrets\.NEUROPED_AUTOMATION_TOKEN \|\| github\.token \}\}/,
  "a automação diária deve usar github.token como fallback seguro quando o token dedicado estiver ausente",
);
assert.doesNotMatch(
  dailyInventory,
  /NEUROPED_AUTOMATION_TOKEN é obrigatório/,
  "a ausência do token dedicado não pode invalidar um artefato já gerado, auditado e preservado em PR draft",
);
assert.match(
  dailyInventory,
  /git push origin "HEAD:refs\/heads\/\$branch"/,
  "o fallback deve continuar publicando somente uma branch de revisão, nunca a main",
);
assert.match(
  dailyInventory,
  /remote_sha="\$\(git ls-remote origin "refs\/heads\/\$branch"/,
  "uma branch de revisão já existente deve ser detectada antes de qualquer sobrescrita",
);
assert.ok(
  dailyInventory.indexOf("git add client/src/data/daily-authorial") <
    dailyInventory.indexOf('if [ -n "$remote_sha" ]; then'),
  "conteúdo já incorporado à main deve encerrar idempotentemente antes de classificar branch antiga como pendência",
);
assert.match(
  dailyInventory,
  /branch_preserved_pending_pr/,
  "branch auditada sem PR deve virar pendência de revisão, não falso erro de geração",
);
assert.match(
  dailyInventory,
  /GitHub Actions is not permitted to create or approve pull requests/,
  "o bloqueio conhecido da política do repositório deve possuir fallback explícito e restrito",
);
assert.match(
  dailyInventory,
  /gh issue create[\s\S]{0,220}\$review_title/,
  "o fallback deve abrir uma issue rastreável para revisão humana",
);
assert.match(
  dailyInventory,
  /Erro inesperado ao criar o PR draft[\s\S]{0,180}exit 1/,
  "erros diferentes da limitação conhecida devem continuar falhando fechado",
);
assert.match(
  dailyInventory,
  /Data inválida[^\n]*calendário|isValidCalendarDate|toISOString\(\)\.slice\(0, 10\)/,
  "a entrada manual deve rejeitar datas inexistentes antes da geração e do fallback",
);
assert.doesNotMatch(
  dailyInventory,
  /rm -f "\$\{\{ steps\.current\.outputs\.file \}\}"/,
  "falhas de promoção ou force devem preservar o inventário anterior",
);
assert.match(
  dailyInventory,
  /Bloquear force não concretizado[\s\S]{0,300}steps\.gpt\.outcome != 'success'[\s\S]{0,180}exit 1/,
  "force que não substituiu o registro deve falhar de modo explícito",
);
assert.ok(
  (dailyStaticSync.match(/npm run verify/g) ?? []).length >= 2,
  "cada rota auxiliar de sincronização deve validar a revisão antes de publicar",
);
assert.match(
  dailyStaticSync,
  /cloudflare:[\s\S]{0,500}concurrency:\s*\n\s*group: cloudflare-pages/,
  "a sincronização Cloudflare deve compartilhar o lock do deploy canônico",
);
assert.match(
  dailyStaticSync,
  /vercel:[\s\S]{0,500}concurrency:\s*\n\s*group: vercel-production/,
  "a sincronização Vercel deve compartilhar o lock do deploy canônico",
);
// provision-d1 saiu da vaga pendente única de `cloudflare-pages`; a publicação
// é serializada pela fila FIFO de scripts/ci/wait-d1-writers.mjs (MODE=deploy).
assert.doesNotMatch(provisionD1, /group: cloudflare-pages\s*$/m);
assert.match(provisionD1, /group: pages-publisher-\$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}/);
assert.match(provisionD1, /MODE: deploy/);
assert.match(provisionD1, /ref: main/);
assert.match(
  provisionD1,
  /GITHUB_REF[^\n]*refs\/heads\/main[\s\S]{0,180}exit 1/,
  "o provisionamento não pode executar a partir de uma ref escolhida manualmente",
);
assert.match(
  provisionD1,
  /npm run verify/,
  "o provisionamento não pode publicar frontend sem o gate completo",
);

for (const [name, workflow] of [
  ["Deploy Cloudflare", cloudflareDeploy],
  ["Deploy GitHub Pages", githubPagesDeploy],
  ["Deploy Vercel", vercelDeploy],
  ["Test, Lint & Build", testAndBuild],
  ["Verify NeuroPed", verify],
]) {
  // O gate substitui o npm audit literal: continua bloqueando high/critical,
  // com exceções rastreáveis (advisory exato + pacote + motivo + validade).
  assert.match(
    workflow,
    /node scripts\/guards\/npm-audit-gate\.mjs/,
    `${name} deve bloquear high/critical no grafo completo via o gate rastreável`,
  );
  assert.doesNotMatch(
    workflow,
    /run:\s*npm audit --audit-level=high/,
    `${name} não pode chamar npm audit sem o gate (exceções invisíveis)`,
  );
}

assert.match(testAndBuild, /permissions:\s*\n\s*contents: read/);
assert.match(
  testAndBuild,
  /require-checks:[\s\S]{0,180}if: always\(\)/,
  "o agregador deve executar mesmo após falha, cancelamento ou skip",
);
assert.match(
  testAndBuild,
  /- name: Check CI Status[\s\S]{0,700}exit 1/,
  "o agregador deve reprovar explicitamente qualquer resultado não-success",
);
const prCriticalFailureStep =
  prCheck.match(
    /- name: Falhar se qualquer verificação crítica quebrou[\s\S]*?(?=\n\s{6}- name:|\s*$)/,
  )?.[0] ?? "";
assert.match(
  prCriticalFailureStep,
  /steps\.access\.outcome/,
  "o PR Check deve falhar quando o gate de acesso falhar",
);
assert.match(
  prCriticalFailureStep,
  /steps\.conecta\.outcome/,
  "o PR Check deve falhar quando o gate do Conecta falhar",
);
assert.match(
  prCriticalFailureStep,
  /exit 1/,
  "o PR Check deve reprovar explicitamente qualquer gate crítico não-success",
);
for (const dependency of ["quality", "build", "production-readiness"]) {
  assert.match(
    testAndBuild,
    new RegExp(
      `needs\\.${dependency.replace("-", "\\-")}\\.result \\}\\}" != "success"`,
    ),
    `o agregador deve falhar se ${dependency} for skipped/cancelled`,
  );
}

for (const [name, workflow, firstJob] of [
  ["Cloudflare", cloudflareDeploy, "status-pending"],
  ["GitHub Pages", githubPagesDeploy, "status-pending"],
  ["Vercel", vercelDeploy, "preflight"],
]) {
  assert.doesNotMatch(
    workflow,
    /workflow_dispatch:/,
    `${name} não deve executar YAML ou secrets a partir de uma ref escolhida manualmente`,
  );
  assert.match(
    workflow,
    /assert-main:/,
    `${name} deve validar a origem do deploy`,
  );
  assert.match(
    workflow,
    /if \[ "\$GITHUB_REF" != "refs\/heads\/main" \]; then[\s\S]{0,180}exit 1/,
    `${name} deve falhar explicitamente fora da main`,
  );
  assert.match(
    workflow,
    new RegExp(`${firstJob}:\\n\\s*needs: assert-main`),
    `${name} deve bloquear todos os jobs de publicação atrás de assert-main`,
  );
  // Com a fila de runners saturada e merges frequentes na main, cancelar o
  // deploy em andamento impede que qualquer um termine (inanição) e faz o
  // relatório publicar "falha" num SHA que só foi substituído. O grupo de
  // concorrência já serializa: um em execução e, no máximo, o mais novo pendente.
  assert.match(
    workflow,
    /\nconcurrency:\n\s+group: [^\n]+\n\s+cancel-in-progress: false\n/,
    `${name} deve serializar deploys sem cancelar o que já está em andamento`,
  );
}

assert.match(
  vercelDeploy,
  /npm install --global vercel@56\.4\.1/,
  "Vercel CLI deve usar versão reproduzível",
);
assert.doesNotMatch(vercelDeploy, /vercel@latest/);
assert.match(
  vercelConfig,
  /connect-src 'self' https:\/\/neuroped\.pages\.dev/,
  "o mirror Vercel deve autorizar somente os destinos de rede necessários",
);
assert.doesNotMatch(
  vercelConfig,
  /connect-src 'self' https:;/,
  "o mirror Vercel não pode liberar conexões para qualquer origem HTTPS",
);
assert.doesNotMatch(
  cloudflareHeaders,
  /raw\.githubusercontent\.com/,
  "o header canônico não pode autorizar o host Raw sem uso em produção",
);

assert.match(cloudflareDeploy, /A project with this name already exists\./);
assert.match(cloudflareDeploy, /\[code: 8000002\]/);
assert.doesNotMatch(
  cloudflareDeploy,
  /pages project create[^\n]*\\\s*\n\s*\|\| echo/,
  "falhas inesperadas ao criar/consultar projeto Cloudflare não podem ser mascaradas",
);
assert.equal(
  cloudflareDeploy.match(/context="NeuroPed \/ Cloudflare production"/g)
    ?.length,
  2,
  "Cloudflare deve publicar status pendente e resultado final no commit",
);
assert.match(
  cloudflareDeploy,
  /DEPLOY_RESULT: \$\{\{ needs\.deploy-cloudflare\.result \}\}/,
);
assert.match(
  cloudflareDeploy,
  /Backend canônico, D1, CORS e autenticação confirmados\./,
);
assert.doesNotMatch(
  cloudflareDeploy,
  /CERT_P12_B64|CERT_P12_PASSWORD|CERT_B64|CERT_PW/,
  "o deploy nunca deve sincronizar certificado ICP-Brasil ou senha para o provedor",
);

// Chave duplicada num mapeamento YAML é erro de parse no GitHub Actions
// ("'workflow_dispatch' is already defined"): o workflow inteiro deixa de rodar,
// inclusive os crons. PyYAML/js-yaml em modo padrão engolem a duplicata e
// escondem exatamente isso — foi como uma segunda `workflow_dispatch:` chegou a
// main em authorial-scale-delivery.yml. Aqui a verificação é sem dependência:
// irmãs no mesmo bloco (mesma indentação, sob o mesmo pai) não podem repetir.
function duplicateYamlKeys(source) {
  const duplicates = [];
  const stack = []; // [{ indent, keys: Set }]
  const lines = source.split(/\r?\n/);
  let scalarIndent = -1; // dentro de `chave: |` ou `chave: >`, o texto não é YAML
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const leading = /^\s*/.exec(raw)[0].length;
    if (scalarIndent >= 0) {
      if (leading > scalarIndent) continue;
      scalarIndent = -1;
    }
    const match = /^(\s*)(-\s+)?([A-Za-z_][\w.-]*|"[^"]*"|'[^']*')\s*:(\s|$)/.exec(raw);
    if (!match) continue;
    const indent = match[1].length + (match[2] ? match[2].length : 0);
    if (/:\s*[|>][+-]?\d*\s*(#.*)?$/.test(raw)) scalarIndent = match[1].length;
    while (stack.length && stack[stack.length - 1].indent > indent) stack.pop();
    if (match[2] || !stack.length || stack[stack.length - 1].indent < indent) {
      // item de lista abre um mapeamento novo; indentação maior abre um bloco novo
      stack.push({ indent, keys: new Set() });
    }
    const block = stack[stack.length - 1];
    const key = match[3];
    if (block.keys.has(key)) duplicates.push(`${key} (linha ${index + 1})`);
    block.keys.add(key);
  }
  return duplicates;
}
for (const file of readdirSync(workflowsDir).filter((name) => /\.ya?ml$/.test(name))) {
  const found = duplicateYamlKeys(readFileSync(new URL(file, workflowsDir), "utf8"));
  assert.deepEqual(found, [], `${file}: chave YAML duplicada — o Actions recusa o workflow inteiro: ${found.join(", ")}`);
}
assert.deepEqual(
  duplicateYamlKeys("on:\n  push:\n    branches: [main]\n  workflow_dispatch:\n  workflow_dispatch:\njobs:\n  a:\n    runs-on: x\n"),
  ["workflow_dispatch (linha 5)"],
  "o detector precisa enxergar a duplicata que derrubou a entrega autoral",
);
assert.deepEqual(
  duplicateYamlKeys("jobs:\n  a:\n    steps:\n      - name: x\n        run: y\n      - name: x\n        run: y\n  b:\n    steps:\n      - name: x\n"),
  [],
  "passos com o mesmo name em itens de lista distintos não são duplicata",
);

console.log(
  "✓ workflows falham fechado, não emitem sinais ou alertas duplicados e não repetem chaves YAML",
);
