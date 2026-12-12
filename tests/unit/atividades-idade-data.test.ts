// Regressão (auditoria das atividades, 12/12/2026): ICED-8 mandava "8 anos" ao
// prontuário sem ninguém informar e datava a aplicação pelo salvamento; o
// OBSERVA-TEA-2A6 aceitava qualquer idade e também ignorava a data digitada.
process.env.TZ = "America/Sao_Paulo";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseTypedApplicationDate } from "../../client/src/lib/clinicalDate";
import { icedPatientAge } from "../../client/src/features/dyslexia-risk/report";
import { buildResponseItems, emptyTrilhaState, trilhaAgeStatus } from "../../client/src/data/trilhaTea";

const NOW = new Date("2026-12-12T10:00:00-03:00");

describe("data de aplicação digitada", () => {
  it("aceita AAAA-MM-DD e dd/mm/aaaa e guarda o dia informado", () => {
    const iso = parseTypedApplicationDate("2026-12-05", NOW);
    assert.ok(iso);
    assert.equal(iso!.toISOString(), "2026-12-05T15:00:00.000Z");
    assert.equal(parseTypedApplicationDate("5/12/2026", NOW)!.toISOString(), "2026-12-05T15:00:00.000Z");
  });
  it("recusa data vazia, inexistente ou futura", () => {
    for (const v of ["", "   ", "31/02/2026", "2026-13-01", "ontem", "2026-12-13", null, undefined]) {
      assert.equal(parseTypedApplicationDate(v as string, NOW), null, String(v));
    }
    assert.ok(parseTypedApplicationDate("2026-12-12", NOW), "hoje vale");
  });
});

describe("ICED-8: idade", () => {
  it("não inventa idade", () => {
    assert.equal(icedPatientAge(""), undefined);
    assert.equal(icedPatientAge("  "), undefined);
    assert.equal(icedPatientAge("9"), "9 anos");
    assert.equal(icedPatientAge("8 anos e 3 meses"), "8 anos e 3 meses");
  });
  it("a tela não vem com idade preenchida e envia a data digitada", () => {
    const src = readFileSync("client/src/pages/dyslexia-risk.tsx", "utf8");
    assert.ok(!/idade:\s*"8"/.test(src), "idade padrão 8 voltou");
    assert.ok(!src.includes('s.idade || "8 anos"'));
    assert.ok(src.includes("parseTypedApplicationDate(s.data)"));
    assert.ok(!/applicationDate=\{new Date\(\)\}/.test(src));
  });
});

describe("OBSERVA-TEA-2A6", () => {
  it("confere a faixa de 24 a 83 meses", () => {
    assert.equal(trilhaAgeStatus(""), "vazio");
    assert.equal(trilhaAgeStatus("23"), "fora");
    assert.equal(trilhaAgeStatus("24"), "ok");
    assert.equal(trilhaAgeStatus("83"), "ok");
    assert.equal(trilhaAgeStatus("84"), "fora");
    assert.equal(trilhaAgeStatus("200"), "fora");
    const src = readFileSync("client/src/pages/trilha-tea.tsx", "utf8");
    assert.ok(src.includes("parseTypedApplicationDate(state.id.date)"));
    assert.ok(src.includes('trilha-save-bloqueado'));
  });
  it("leva ao prontuário contexto, fontes, ainda não verificado e matriz preenchida", () => {
    const s = emptyTrilhaState("2026-12-05");
    s.id.observer = "Observadora fictícia";
    s.history.pending = "perguntar à escola";
    const firstDomain = Object.keys(s.domains)[0];
    s.domains[firstDomain].supports = "exemplo fictício";
    s.stations[0].pause = true;
    const { ids, items } = buildResponseItems(s);
    assert.equal(ids.length, items.length);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes("contexto") && ids.includes("ainda-nao-verificado") && ids.includes(`matriz-${firstDomain}`));
    assert.ok(items[ids.indexOf("contexto")].answer.includes("2026-12-05"));
    assert.ok(items[ids.indexOf("fonte-1")].answer.includes("pausa"));
    assert.equal(ids.filter((id) => id.startsWith("matriz-")).length, 1, "matriz vazia não entra");
  });
});
