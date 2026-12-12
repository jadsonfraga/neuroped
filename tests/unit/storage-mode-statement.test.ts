/**
 * Dossiê 11/12/2026, P0 item 2: nenhuma tela descreve um modo de armazenamento
 * diferente do real. Produção é modo remoto (login + servidor da clínica);
 * o texto de /qualidade, /portal-familia/acesso e /sobre-neuroped vem de uma
 * fonte única que segue o modo do build.
 *
 * Rodar: node --import tsx tests/unit/storage-mode-statement.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveAuthMode } from "../../client/src/lib/authCapabilityPolicy";
import { storageStatementFor, storageStatementForAccessMode } from "../../client/src/lib/storageModeStatement";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// Produção sem VITE_AUTH_MODE = remoto, e o texto remoto não promete "só local".
assert.equal(resolveAuthMode(undefined, true), "remote");
const remote = storageStatementFor("remote");
assert.match(remote.storage, /servidor da clínica/);
assert.match(remote.access, /login profissional/);
for (const text of [remote.title, remote.storage, remote.access, remote.backup]) {
  assert.doesNotMatch(text, /PIN master|apenas no dispositivo|Nada é enviado a servidores/i, `texto remoto contraditório: ${text}`);
}

// Modo local continua dizendo a verdade do modo local.
const local = storageStatementFor("local");
assert.match(local.storage, /apenas neste navegador/);
assert.match(local.access, /PIN/);

// A capacidade observada prevalece sobre o modo inferido no build.
assert.equal(storageStatementForAccessMode("remote").mode, "remote");
assert.equal(storageStatementForAccessMode("local").mode, "local");
const checking = storageStatementForAccessMode("checking");
assert.doesNotMatch(checking.storage, /servidor da clínica|apenas neste navegador/);

// As telas leem da fonte única e não voltam a afirmar o modo local fixo.
const pages = {
  "client/src/pages/qualidade.tsx": read("client/src/pages/qualidade.tsx"),
  "client/src/pages/portal-acesso.tsx": read("client/src/pages/portal-acesso.tsx"),
  "client/src/pages/sobre-neuroped.tsx": read("client/src/pages/sobre-neuroped.tsx"),
};
for (const [path, source] of Object.entries(pages)) {
  assert.match(source, /storageStatementForAccessMode\(accessMode\)/, `${path} deve usar a fonte única`);
  assert.doesNotMatch(source, /apenas no dispositivo|Armazenamento local por padrão|PIN master|Nada é enviado a servidores/, `${path} não pode afirmar modo fixo`);
}

console.log("storage-mode-statement: texto de armazenamento segue o modo real OK");
