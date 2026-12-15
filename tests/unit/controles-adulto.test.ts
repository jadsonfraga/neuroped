// Controles do adulto na tela da criança: toque longo (useAdultHold) e confirmação antes de substituir dados.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (p: string) => readFileSync(p, "utf8");

test("Não Verbal: sem resposta, recusou, pausar e encerrar pedem toque longo; nova sessão confirma; saída protegida", () => {
  const page = read("client/src/pages/superneuropad-nao-verbal.tsx");
  for (const h of ["holdNoAnswer", "holdRefused", "holdPause", "holdFinish", "holdFinishPaused"]) assert.match(page, new RegExp(`\\{\\.\\.\\.${h}\\.props\\}`), h);
  assert.doesNotMatch(page, /onClick=\{finishNow\}/, "encerrar nunca fica em clique simples");
  assert.match(page, /window\.confirm\("O resultado ainda não foi copiado nem baixado/);
  assert.match(page, /useSondaExitGuard\(screen === "aquecimento"/);
});

test("EON Digital: controles da assistente durante o jogo pedem toque longo", () => {
  const page = read("client/src/features/eon-digital/EonDigital.tsx");
  for (const h of ["holdReveal", "holdPause", "holdRecord", "holdStop"]) assert.match(page, new RegExp(`\\{\\.\\.\\.${h}\\.props\\}`), h);
  assert.doesNotMatch(page, /<Button variant="outline" onClick=\{pause\}>Pausar · controles da assistente/);
});

test("DIRECT-5: tela da criança avulsa também protege voltar e pausar", () => {
  assert.match(read("client/src/features/direct5/Direct5.tsx"), /onBack=\{\(\) => setPhase\("apply"\)\} adultHold \/>/);
});

test("CAA: modo Criança esconde criar/exportar/importar, sair do modo pede toque longo, importar confirma", () => {
  const page = read("client/src/pages/caa.tsx");
  assert.match(page, /usageMode === "crianca" \? \(\s*<p[^>]*data-testid="caa-adult-tools-hidden"/);
  assert.match(page, /useAdultHold\(\(\) => setUsageMode\("familia"\), usageMode === "crianca"\)/);
  assert.match(page, /window\.confirm\("Importar substitui a prancha/);
});
