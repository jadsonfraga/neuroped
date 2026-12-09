import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path) => readFileSync(join(process.cwd(), path), "utf8");
const pkg = JSON.parse(read("package.json"));
const gate = read("tests/e2e/prontuario-release-gate.mjs");
const localRunner = read("tests/e2e/fixtures/run-remote-scales-local.mjs");
const verifyWorkflow = read(".github/workflows/verify.yml");
const deployWorkflow = read(".github/workflows/deploy-cloudflare.yml");

assert.equal(
  pkg.scripts["test:e2e:scale-remote"],
  "node tests/e2e/prontuario-release-gate.mjs --scale-remote",
  "o gate único precisa executar a matriz remota completa",
);
assert.match(
  pkg.scripts["test:scale-responses"],
  /remote-scale-release-gate\.test\.mjs/,
  "o contrato do gate precisa rodar na verificação técnica",
);
assert.match(gate, /"--scale-remote"/, "o runner precisa aceitar o modo integrado");
assert.match(gate, /onlyRemoteConfirmation \|\| onlyRemote/, "o modo integrado precisa incluir o cenário adversarial");
assert.match(gate, /scenario\.runnerArgs/, "o runner precisa permitir invocar o fixture sem argumento artificial");
assert.match(gate, /scenario\.env/, "cada escala familiar precisa receber seu identificador isolado");
for (const scaleId of ["q-chat-10", "psc17", "ari"]) {
  assert.ok(
    gate.includes(`NP_REMOTE_FAMILY_SCALE: "${scaleId}"`),
    `a matriz E2E precisa testar ${scaleId} em banco sintético independente`,
  );
}
assert.match(localRunner, /NP_REMOTE_FAMILY_SCALE/, "o fixture precisa selecionar cada escala familiar");
assert.match(localRunner, /remote-scales-family\.mjs/, "o fixture precisa executar a jornada familiar integral");
assert.match(verifyWorkflow, /run: npm run test:e2e:scale-remote/, "o CI de verificação precisa executar a matriz completa");
assert.match(deployWorkflow, /run: npm run test:e2e:scale-remote/, "a publicação Cloudflare precisa ser bloqueada pela matriz completa");

console.log("✓ remote-scale-release-gate: confirmação adversarial e matriz familiar integral conectadas aos gates de CI e produção");
