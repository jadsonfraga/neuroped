import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  COGNITIVA_SCREEN_MIN_MONTHS,
  COGNITIVA_VALIDATION,
  COGNITIVA_VERSION,
  cognitivaActivitiesForMonths,
  cognitivaBandForMonths,
  cognitivaBands,
  cognitivaCatalog,
  cognitivaNucleusIds,
  cognitivaScreenLevel,
  cognitivaSessionSchema,
  cognitivaSourceReference,
  cognitivaValueText,
  summarizeCognitiva,
  type CognitivaSession,
  type CognitivaTrial,
} from "../../shared/cognitiva";
import { clinicFeatureDefault } from "../../shared/clinicFeatures";
import { clinicalEventInputSchema } from "../../shared/clinical-core";
import { buildActivityPlan } from "../../client/src/features/cognitiva/plans";

const read = (path: string) => readFileSync(path, "utf8");

test("catálogo P0: 21 atividades autorais cobrindo os 8 núcleos", () => {
  assert.equal(cognitivaCatalog.length, 21);
  assert.equal(new Set(cognitivaCatalog.map((entry) => entry.id)).size, 21);
  for (const nucleus of cognitivaNucleusIds) {
    assert.ok(cognitivaCatalog.some((entry) => entry.nucleus === nucleus), `núcleo sem atividade: ${nucleus}`);
  }
  for (const entry of cognitivaCatalog) {
    assert.equal(entry.priority, "P0");
    if (entry.mechanic === "observe") assert.ok(entry.maxMonths < COGNITIVA_SCREEN_MIN_MONTHS, `${entry.id}: observação é para menores de 3 anos`);
    else assert.ok(entry.minMonths >= COGNITIVA_SCREEN_MIN_MONTHS, `${entry.id}: nenhuma medida em tela abaixo de 36 meses`);
  }
});

test("as 17 faixas do Circuito Amanda 60 cobrem 0 a 239 meses sem lacuna", () => {
  assert.equal(cognitivaBands.length, 17);
  const amanda = read("client/src/features/amanda/circuito60.ts");
  for (const band of cognitivaBands) assert.ok(amanda.includes(`band: "${band.label}"`), `rótulo idêntico ao da Amanda: ${band.label}`);
  for (let months = 0; months <= 239; months++) assert.ok(cognitivaBandForMonths(months), `sem faixa para ${months} meses`);
  assert.equal(cognitivaBandForMonths(240), null);
  assert.equal(cognitivaScreenLevel(35), -1);
  assert.equal(cognitivaScreenLevel(36), 0);
  assert.equal(cognitivaScreenLevel(239), 7);
});

test("toda faixa tem atividade e todo plano é jogável e coerente", () => {
  for (const band of cognitivaBands) {
    for (const months of [band.min, band.max]) {
      const list = cognitivaActivitiesForMonths(months);
      assert.ok(list.length > 0, `faixa ${band.label} sem atividade`);
      if (months < COGNITIVA_SCREEN_MIN_MONTHS) assert.ok(list.every((entry) => entry.mechanic === "observe"), `${months} meses: só observação`);
      for (const entry of list) {
        const level = cognitivaScreenLevel(months);
        for (const seed of [1, 42, 9999]) {
          const built = buildActivityPlan(entry.id, months, level, seed);
          assert.ok(built.instruction.length > 10 && built.adultNote.includes("Interrompa"), `${entry.id}: instrução e critério de interrupção`);
          const plan = built.plan;
          assert.equal(plan.mechanic, entry.mechanic, `${entry.id}: mecânica do catálogo`);
          switch (plan.mechanic) {
            case "observe":
              assert.ok(plan.items.length >= 3, `${entry.id} ${band.label}: itens de observação`);
              break;
            case "choice":
              assert.ok(plan.items.length >= 4, entry.id);
              for (const item of plan.items) {
                const ids = item.options.map((option) => option.id);
                assert.ok(ids.length >= 2, `${entry.id}/${item.id}: alternativas`);
                assert.equal(new Set(ids).size, ids.length, `${entry.id}/${item.id}: alternativas únicas`);
                assert.equal(ids.filter((id) => id === item.answer).length, 1, `${entry.id}/${item.id}: uma única resposta esperada`);
              }
              break;
            case "stream":
              assert.ok(plan.stimuli.some((stimulus) => stimulus.target), entry.id);
              break;
            case "search":
              for (const round of plan.rounds) assert.ok(round.cells.some((cell) => cell.target) && round.cells.some((cell) => !cell.target), entry.id);
              break;
            case "switch":
              assert.ok(plan.phases.length >= 2 && plan.phases[0].rule !== plan.phases[1].rule, `${entry.id}: há mudança de regra`);
              break;
            case "span":
              assert.ok(plan.startLength >= 2 && plan.maxLength <= plan.positions, entry.id);
              break;
            case "recall":
              assert.equal(plan.blocks, 3, `${entry.id}: três tentativas para a curva`);
              assert.equal(new Set([...plan.list, ...plan.distractors].map((item) => item.label)).size, plan.list.length * 2);
              break;
            case "sequence":
              for (const puzzle of plan.puzzles) assert.ok(puzzle.steps.length >= 3, entry.id);
              break;
            case "shelves":
              assert.ok(plan.shelves.some((shelf) => shelf.coupon), `${entry.id}: memória prospectiva`);
              for (const item of plan.list) assert.ok(plan.shelves.some((shelf) => shelf.items.some((value) => value.label === item.label)), `${entry.id}: item da lista em algum corredor`);
              break;
          }
        }
      }
    }
  }
});

test("mesma semente gera o mesmo plano", () => {
  assert.deepEqual(buildActivityPlan("ilha-numeros", 96, cognitivaScreenLevel(96), 7), buildActivityPlan("ilha-numeros", 96, cognitivaScreenLevel(96), 7));
});

const trial = (overrides: Partial<CognitivaTrial>): CognitivaTrial => ({
  index: 0, block: 0, rulePhase: 0, item: "x", expected: "a", response: "a", outcome: "acerto", rtMs: 500,
  selfCorrections: 0, perseveration: false, assistance: "nenhum", ...overrides,
});

function session(overrides: Partial<CognitivaSession> = {}): CognitivaSession {
  return {
    version: COGNITIVA_VERSION,
    validation: COGNITIVA_VALIDATION,
    id: "6f1c3f3e-1c2b-4f53-9d3a-2a4b1c9e8d70",
    activityId: "fabrica-pocoes",
    ageMonths: 80,
    band: "b12",
    mode: "tela",
    level: 3,
    accessibility: { responseMode: "toque", lowStimulation: false, extendedTime: false, audioInstructions: true },
    startedAt: "2026-12-17T12:00:00.000Z",
    updatedAt: "2026-12-17T12:05:00.000Z",
    revision: 0,
    phase: "concluida",
    stopReason: "concluida",
    trials: [
      trial({ index: 0, rtMs: 600 }),
      trial({ index: 1, rtMs: 800, outcome: "erro" }),
      trial({ index: 2, block: 1, rulePhase: 1, outcome: "erro", perseveration: true, rtMs: 900 }),
      trial({ index: 3, block: 1, rulePhase: 1, outcome: "acerto", rtMs: 100, assistance: "demonstracao", selfCorrections: 2 }),
      trial({ index: 4, block: 1, rulePhase: 1, outcome: "omissao", rtMs: null }),
    ],
    observations: [],
    pauses: 0,
    confounders: [],
    professionalNote: "",
    ...overrides,
  };
}

test("resumo é contagem de processo, sem conversão normativa", () => {
  const s = summarizeCognitiva(session().trials);
  assert.equal(s.acertos, 2);
  assert.equal(s.erros, 2);
  assert.equal(s.omissoes, 1);
  assert.equal(s.perseveracoes, 1);
  assert.equal(s.autocorrecoes, 2);
  assert.equal(s.comAuxilio, 1);
  assert.equal(s.tempoMedioMs, 767, "antecipação (<150 ms) fora do tempo médio");
  assert.deepEqual(s.porRegra, [{ fase: 0, acertos: 1, ensaios: 2 }, { fase: 1, acertos: 1, ensaios: 3 }]);
  assert.deepEqual(Object.keys(s).sort(), [
    "acertos", "autocorrecoes", "comAuxilio", "confianca", "curva", "erros", "indevidas", "inibicoesCorretas",
    "omissoes", "perseveracoes", "porRegra", "tempoMedioMs", "trials", "variabilidadeMs",
  ], "só contagens de processo: nenhum QI, percentil, escore, corte ou idade equivalente");
  const text = cognitivaValueText(session());
  assert.match(text, /Não validado psicometricamente/);
  assert.ok(text.length <= 1000);
});

test("esquema da sessão é fail-closed", () => {
  assert.equal(cognitivaSessionSchema.safeParse(session()).success, true);
  assert.equal(cognitivaSessionSchema.safeParse(session({ activityId: "teste-protegido" })).success, false);
  assert.equal(cognitivaSessionSchema.safeParse(session({ band: "b13" })).success, false, "faixa coerente com a idade");
  assert.equal(cognitivaSessionSchema.safeParse(session({ ageMonths: 30, band: "b08" })).success, false, "sem tela abaixo de 36 meses");
  assert.equal(cognitivaSessionSchema.safeParse(session({ phase: "interrompida" })).success, false, "interrupção exige motivo");
  assert.equal(cognitivaSessionSchema.safeParse(session({ validation: "validado" as never })).success, false);
  const observation = session({
    activityId: "brincar-junto", ageMonths: 20, band: "b07", mode: "observacao_mediada", level: -1, trials: [],
    observations: [{ item: "Segue o apontar do adulto", mark: "observado", note: "" }],
  });
  assert.equal(cognitivaSessionSchema.safeParse(observation).success, true);
  assert.equal(cognitivaSessionSchema.safeParse({ ...observation, trials: [trial({})] }).success, false);
  assert.equal(cognitivaSourceReference(session()), "npcg-save-v1-6f1c3f3e-1c2b-4f53-9d3a-2a4b1c9e8d70-0");
});

test("evento clínico: COGNITIVA sem escore nem sinal de alerta", () => {
  const base = {
    patientId: "p1", eventType: "observation", occurredAt: "2026-12-17T12:05:00.000Z",
    provenance: { kind: "documented", source: "clinician" },
  };
  const ok = clinicalEventInputSchema.safeParse({ ...base, data: { domain: "development", findingStatus: "not_assessed", valueText: "x", cognitiva: session() } });
  assert.equal(ok.success, true, JSON.stringify(ok.success ? null : ok.error.issues));
  assert.equal(clinicalEventInputSchema.safeParse({ ...base, data: { domain: "development", findingStatus: "present", cognitiva: session() } }).success, false);
  assert.equal(clinicalEventInputSchema.safeParse({ ...base, data: { domain: "development", findingStatus: "not_assessed", valueNumber: 100, cognitiva: session() } }).success, false);
  assert.equal(clinicalEventInputSchema.safeParse({ ...base, data: { domain: "development", findingStatus: "not_assessed", redFlag: true, cognitiva: session() } }).success, false);
});

test("servidor: chave por clínica desligada por padrão e conferida depois da membership", () => {
  assert.equal(clinicFeatureDefault("cognitiva"), false);
  const events = read("functions/api/live/events/index.ts");
  const membership = events.indexOf("membershipCanWriteClinical(membership)");
  const flag = events.indexOf('isClinicFeatureEnabled(db, clinicId, "cognitiva")');
  assert.ok(membership > 0 && flag > membership, "chave conferida depois de membership, cobrança e paciente");
  assert.match(events, /COGNITIVA_DISABLED/);
  assert.match(read("functions/api/clinical-core/index.ts"), /COGNITIVA_LIVE_ONLY/);
  assert.match(read("functions/api/live/intelligence.ts"), /delete summaryPayload\.cognitiva/);
});

test("telas e conteúdo não citam baterias protegidas nem prometem escore", () => {
  const sources = ["client/src/features/cognitiva/plans.ts", "client/src/features/cognitiva/Runner.tsx", "client/src/features/cognitiva/Cognitiva.tsx"].map(read).join("\n");
  for (const name of ["CANTAB", "NIH Toolbox", "NEPSY", "KiTAP", "WISC", "WPPSI", "Raven", "CogState", "Penn CNB", "TEA-Ch", "NEUPSILIN", "BENCI", "EPELI"]) {
    assert.ok(!sources.includes(name), `nome de bateria protegida no app: ${name}`);
  }
  assert.ok(!/\bQI\b|percentil\s+\d|idade equivalente de/i.test(sources.replace(/sem escore, percentil ou diagnóstico/g, "")), "nenhuma saída normativa");
  assert.match(read("client/src/features/cognitiva/Cognitiva.tsx"), /COGNITIVA_STATUS_LABEL/);
});
