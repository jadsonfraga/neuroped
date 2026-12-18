/**
 * Plano do dia, rotina visual e trilha dos pais (lacunas 3, 20 e 18).
 * Só lógica pura e travas estáticas; nenhum dado real.
 *
 * Rodar: node --import tsx tests/unit/plano-familia.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addPasso, alternarFeito, etapasDaTrilha, feitosDeHoje, lerPlano, missionById, MISSION_COUNT, movePasso,
  nextMission, planoFamiliaEnabled, planoVazio, removePasso, ROTINA_MAX, ROTINA_SUGESTOES,
} from "../../client/src/features/familia-plano/plano";

// Flag desligada por padrão.
for (const off of [undefined, "", "0", "false", true, 1]) assert.equal(planoFamiliaEnabled(off), false);
assert.equal(planoFamiliaEnabled("1"), true);

// Missões vêm do conteúdo existente, em ordem, e recomeçam depois da última.
assert.equal(MISSION_COUNT, 30);
assert.equal(missionById(1)?.id, 1);
assert.ok(missionById(1)?.title);
assert.equal(missionById(31), null);
assert.equal(nextMission(1), 2);
assert.equal(nextMission(30), 1);

// Rotina: incluir, reordenar, tirar, limite, sem ids repetidos, texto aparado.
let rotina = addPasso([], ROTINA_SUGESTOES[0]);
rotina = addPasso(rotina, ROTINA_SUGESTOES[1]);
rotina = addPasso(rotina, { id: "meu-passo", icon: "⭐", label: "  Dar comida ao gato  " });
rotina = addPasso(rotina, { id: "meu-passo", icon: "⭐", label: "Regar a planta" });
assert.deepEqual(rotina.map((p) => p.label), ["Acordar", "Banheiro", "Dar comida ao gato", "Regar a planta"]);
assert.equal(new Set(rotina.map((p) => p.id)).size, rotina.length, "ids únicos");
assert.equal(addPasso(rotina, { id: "x", icon: "⭐", label: "   " }).length, rotina.length, "passo vazio não entra");
assert.deepEqual(movePasso(rotina, 0, 1).map((p) => p.id).slice(0, 2), [rotina[1].id, rotina[0].id]);
assert.deepEqual(movePasso(rotina, 0, -1), rotina, "não sai dos limites");
assert.equal(removePasso(rotina, 1).length, 3);
let cheia: ReturnType<typeof addPasso> = [];
for (let i = 0; i < ROTINA_MAX + 5; i += 1) cheia = addPasso(cheia, { id: `p${i}`, icon: "⭐", label: `Passo ${i}` });
assert.equal(cheia.length, ROTINA_MAX);

// Feito vale só no dia.
let plano = { ...planoVazio(), rotina };
plano = alternarFeito(plano, "2026-12-16", rotina[0].id);
assert.deepEqual(feitosDeHoje(plano, "2026-12-16"), [rotina[0].id]);
assert.deepEqual(feitosDeHoje(plano, "2026-12-17"), [], "no dia seguinte recomeça");
plano = alternarFeito(plano, "2026-12-16", rotina[0].id);
assert.deepEqual(feitosDeHoje(plano, "2026-12-16"), []);

// Leitura do aparelho: valida e nunca quebra.
assert.deepEqual(lerPlano(null), planoVazio());
assert.deepEqual(lerPlano("{lixo"), planoVazio());
assert.equal(lerPlano(JSON.stringify({ missao: 99 })).missao, 1);
assert.equal(lerPlano(JSON.stringify({ rotina: [{ id: 1 }, { id: "a", icon: "⭐", label: "Ok" }] })).rotina.length, 1);
assert.deepEqual(lerPlano(JSON.stringify({ ...plano, missao: 5 })).rotina, rotina);

// Trilha: só o texto que já existe na orientação parental, na ordem faça → evite → procure.
const etapas = etapasDaTrilha({ doList: ["a", "b"], dontList: ["c"], whenToSeekHelp: ["d"] });
assert.deepEqual(etapas.map((e) => e.tipo), ["faca", "faca", "evite", "procure"]);

// Travas estáticas: atrás da flag, carregamento sob demanda, nada enviado, sem nota.
const portal = readFileSync("client/src/pages/portal-familia.tsx", "utf8");
assert.match(portal, /planoFamiliaEnabled\(import\.meta\.env\?\.VITE_PLANO_FAMILIA\) && \(/);
assert.match(portal, /lazy\(\(\) => import\("@\/features\/familia-plano\/PlanoDaFamilia"\)\)/);
assert.match(portal, /from "@\/features\/familia-plano\/flag"/, "a capa não importa o conteúdo das missões");
const ui = readFileSync("client/src/features/familia-plano/PlanoDaFamilia.tsx", "utf8");
assert.doesNotMatch(ui, /fetch\(|authFetch|apiRequest|sessionStorage/, "nada é enviado");
assert.match(ui, /checked=\{guardar\}/, "guardar no aparelho é escolha da família");
assert.doesNotMatch(ui, /pontua|escore|percentil|acert/i);
// Ligada no build de produção por decisão do titular (17/12/2026).
assert.match(readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8"), /^ {10}VITE_PLANO_FAMILIA: "1"$/m);

console.log("plano-familia: OK");
