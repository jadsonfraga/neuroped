/**
 * Fila do GitHub Actions: todo workflow disparado por pull_request declara
 * concorrência, para que um push novo na mesma PR substitua a execução
 * obsoleta em vez de empilhar outra na fila.
 *
 * Lacuna provada em 2026-12-12: 28 workflows de PR não tinham `concurrency`;
 * cada push em PR somava execuções que ninguém ia ler, e a fila chegou a 287
 * execuções, atrasando o deploy da main por horas.
 *
 * O bloco padrão só cancela em evento pull_request. Em push, agendamento ou
 * disparo manual o grupo leva o run_id, então nada é agrupado nem cancelado
 * e a verificação de cada commit da main continua igual.
 *
 * Rodar: node tests/unit/workflow-pr-concurrency.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = ".github/workflows";
const files = readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)).sort();

function triggersPullRequest(text) {
  return (
    /^ {2}pull_request(_target)?:/m.test(text) ||
    /^on:\s*\[[^\]]*\bpull_request(_target)?\b/m.test(text) ||
    /^on:\s*pull_request(_target)?\s*$/m.test(text)
  );
}

const declaresConcurrency = (text) => /^concurrency:/m.test(text) || /^ {4}concurrency:/m.test(text);

const missing = [];
let prWorkflows = 0;
for (const name of files) {
  const text = readFileSync(`${dir}/${name}`, "utf8");
  if (!triggersPullRequest(text)) continue;
  prWorkflows += 1;
  if (!declaresConcurrency(text)) missing.push(name);
}

assert.ok(prWorkflows > 0, "deveria encontrar workflows de pull_request");
assert.deepEqual(
  missing,
  [],
  `workflows de PR sem concorrência (empilham execuções obsoletas na fila): ${missing.join(", ")}`,
);

// O bloco padrão desta correção não pode cancelar nada fora de pull_request.
const PR_ONLY_GROUP =
  "group: ${{ github.event_name == 'pull_request' && format('{0}-pr-{1}', github.workflow, github.event.pull_request.number) || format('{0}-run-{1}', github.workflow, github.run_id) }}";
const PR_ONLY_CANCEL = "cancel-in-progress: ${{ github.event_name == 'pull_request' }}";
let standard = 0;
for (const name of files) {
  const text = readFileSync(`${dir}/${name}`, "utf8");
  if (!text.includes(PR_ONLY_GROUP)) continue;
  standard += 1;
  assert.ok(
    text.includes(`concurrency:\n  ${PR_ONLY_GROUP}\n  ${PR_ONLY_CANCEL}\n`),
    `${name}: o grupo por PR deve vir com cancelamento só em pull_request`,
  );
}

// Deploy e escritores de D1 continuam serializados sem cancelar o que roda.
for (const name of ["deploy-cloudflare.yml", "deploy-vercel.yml", "deploy.yml"]) {
  const text = readFileSync(`${dir}/${name}`, "utf8");
  assert.match(text, /\nconcurrency:\n\s+group: [^\n]+\n\s+cancel-in-progress: false\n/, `${name} mantém a fila de deploy`);
}

console.log(`✓ ${prWorkflows} workflows de PR declaram concorrência (${standard} com o bloco padrão só-PR)`);
