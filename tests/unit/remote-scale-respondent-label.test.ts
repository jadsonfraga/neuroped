import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  remoteScaleMatchesRespondent,
  remoteScaleRespondentLabel,
} from "../../shared/remoteScaleCatalog.ts";

// §3 do prompt: no contexto do CONVITE, quem responde é o respondente imposto
// pelo convite — o ARI remoto é do cuidador, embora o instrumento admita
// autorrelato do adolescente na aplicação assistida. A família lê o texto do
// convite, não o texto genérico do instrumento.
assert.equal(remoteScaleMatchesRespondent("ari", "family"), true);
assert.equal(remoteScaleMatchesRespondent("ari", "patient"), false, "ARI remoto nunca é autorrelato");

const family = remoteScaleRespondentLabel("family");
assert.match(family, /cuidador/);
assert.doesNotMatch(family, /autorrelato|própria criança/, "texto do convite familiar não sugere autorrelato");
const patient = remoteScaleRespondentLabel("patient");
assert.match(patient, /própria criança ou o adolescente/);

// O endpoint público entrega o rótulo e a página o mostra junto da faixa.
const root = process.cwd();
const endpoint = readFileSync(join(root, "functions/api/public-scale.ts"), "utf8");
assert.match(endpoint, /respondentLabel: remoteScaleRespondentLabel\(resolved\.row\.respondent_kind\)/);
const publicJs = readFileSync(join(root, "client/public/escala.js"), "utf8");
const publicHtml = readFileSync(join(root, "client/public/escala.html"), "utf8");
assert.match(publicHtml, /id="scale-respondent"/);
assert.match(publicJs, /payload\.respondentLabel/);
assert.match(publicJs, /Faixa do questionário/);

// Progresso acessível e foco no primeiro item pendente quando o envio é barrado.
assert.match(publicHtml, /role="progressbar"/);
assert.match(publicJs, /aria-valuetext/);
assert.match(publicJs, /focusFirstPendingItem/);
assert.match(publicJs, /item-row:not\(\.answered\)/);

// Nada de dado clínico novo no navegador: o formulário segue sem storage.
assert.doesNotMatch(publicJs, /localStorage|sessionStorage/);

console.log("✓ convite remoto: rótulo de respondente do convite (ARI = cuidador), faixa visível, progresso acessível, foco no item pendente");
