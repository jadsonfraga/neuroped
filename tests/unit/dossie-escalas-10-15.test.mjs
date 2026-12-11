import assert from "node:assert/strict";
import fs from "node:fs";

// Dossiê 11/12/2026, itens 10 e 15.
const phqa = fs.readFileSync("client/src/pages/phqa.tsx", "utf8");
const draftNotice = fs.readFileSync(
  "client/src/components/ScaleDraftLoading.tsx",
  "utf8",
);
const generic = fs.readFileSync("client/src/components/GenericScale.tsx", "utf8");
const runner = fs.readFileSync(
  "client/src/components/InteractiveScaleRunner.tsx",
  "utf8",
);

// Item 10: escore exibido pela regra já existente (classifyPhqa), sem
// duplicar perguntas/respostas (ClinicalReport é o registro único).
assert.match(phqa, /classifyPhqa\(/);
assert.match(phqa, /data-testid="phqa-score"/);
assert.doesNotMatch(phqa, /Perguntas e respostas/);
assert.match(phqa, /<ClinicalReport/);
assert.match(phqa, /data-testid="phqa-self-harm-result-alert"/);

// Item 15: descartar rascunho exige confirmação com a contagem de respostas,
// em todos os pontos "Começar do zero".
assert.match(draftNotice, /ConfirmClearDraftButton/);
assert.match(draftNotice, /answerCount/);
assert.match(draftNotice, /Apagar \{answerCount\}/);
assert.match(draftNotice, /Manter respostas/);
// GenericScale usa o aviso compartilhado; o "Começar do zero" do aviso é o
// ConfirmClearDraftButton (asserido acima), então a confirmação vale aqui também.
assert.match(generic, /<ScaleDraftRestoredNotice[\s\S]*?answerCount=\{answered\}/);
assert.match(runner, /ConfirmClearDraftButton/);
for (const page of ["phqa", "snap", "cssrs", "pant", "ygtss"]) {
  const src = fs.readFileSync(`client/src/pages/${page}.tsx`, "utf8");
  assert.match(src, /answerCount=\{answered\}/, `${page} passa a contagem`);
}

console.log("✓ dossiê 10/15: PHQ-A com escore único e descarte confirmado");
