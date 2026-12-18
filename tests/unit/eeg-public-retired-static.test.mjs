import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";

// 15/12/2026: o Dr. Jadson retirou o EEG público. A página de vídeo-EEG para
// famílias saiu do app; quem abre /#/eletroencefalograma cai na página
// "não encontrada" (noindex), sem passagem pública nem rota protegida.
const root = new URL("../..", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("a página pública de EEG foi retirada e não volta", async () => {
  assert.equal(existsSync(new URL("client/src/pages/eletroencefalograma.tsx", root)), false);
  const app = await read("client/src/App.tsx");
  assert.doesNotMatch(app, /eletroencefalograma/i, "App.tsx sem rota, import ou passagem de EEG");
  assert.doesNotMatch(await read("client/src/security/knownRoutes.ts"), /"\/eletroencefalograma"/);
  assert.doesNotMatch(await read("client/src/security/routeGuardPolicy.ts"), /"\/eletroencefalograma"/);
  assert.doesNotMatch(await read("client/public/sitemap.xml"), /eletroencefalograma|\beeg\b/i);
});
