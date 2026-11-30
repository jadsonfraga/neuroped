import assert from "node:assert/strict";
import test from "node:test";
import {
  appendLabTrial,
  labReferenceKey,
  labSessionSchema,
  newLabSession,
  type LabConfig,
  type LabSession,
  type LabTrial,
} from "../../shared/cognitive-lab";
import {
  bandLimits,
  correctFunctionalResponse,
  functionalBands,
  functionalBandForAge,
  functionalTrial,
  validPlanningMove,
} from "../../client/src/features/cognitive-lab/functionalCatalog";
import {
  labWriteBody,
  loadLabSessions,
} from "../../client/src/features/cognitive-lab/functionalPersistence";
import {
  onRequestGet,
  onRequestPost,
} from "../../functions/api/live/events/index";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";

const config: LabConfig = {
  ageMonths: 96,
  functionalBand: 7,
  mode: "clinic",
  companion: "profissional sintético",
  conditions: "Somente dados sintéticos",
  responseMode: "touch",
  lowStimulation: true,
  reference: false,
  seed: 42,
  initialLevel: 1,
  deadlineMs: 4000,
  advanceAfter: 3,
  reduceAfter: 2,
};
const now = "2026-11-29T12:00:00.000Z";
const id = "44444444-4444-4444-8444-444444444444";
function session(overrides: Partial<LabConfig> = {}): LabSession {
  return {
    ...newLabSession(id, "attention", { ...config, ...overrides }, now),
    phase: "running",
  };
}
function trial(
  s: LabSession,
  outcome: LabTrial["outcome"] = "correct",
  extra: Partial<LabTrial> = {},
): LabTrial {
  return {
    index: s.trials.length,
    level: s.level,
    response: [0],
    outcome,
    source: "software",
    latencyMs: 800,
    durationMs: 900,
    assistance: "none",
    understood: "yes",
    repeats: 0,
    corrections: 0,
    note: "",
    ...extra,
  };
}

test("12–239 meses, todas as faixas existentes e níveis funcionais, incluindo adaptação independente", () => {
  assert.equal(functionalBands.length, 12);
  for (let age = 12; age <= 239; age++) {
    assert.ok(functionalBandForAge(age) >= 0);
    for (let band = 0; band < 12; band++)
      for (const task of [
        "sensorimotor",
        "attention",
        "memory",
        "planning",
        "reasoning",
      ] as const) {
        const s = {
          ...session({
            ageMonths: age,
            functionalBand: band,
            responseMode: age < 24 ? "physical" : "touch",
          }),
          task,
        };
        assert.equal(labSessionSchema.safeParse(s).success, true);
        const spec = functionalTrial(s);
        assert.ok(spec.instruction.length > 20);
        if (age < 24) assert.equal(spec.kind, "physical");
        assert.deepEqual(spec, functionalTrial(s));
      }
  }
  assert.equal(functionalBandForAge(240), -1);
  assert.throws(() => session({ ageMonths: 240 }));
  assert.throws(() => session({ ageMonths: 12 }));
  bandLimits.forEach(([min, max], i) => {
    assert.equal(functionalBandForAge(min), i);
    assert.equal(functionalBandForAge(max), i);
  });
});

test("adaptação determinística usa independência, consistência, compreensão e ajuda; referências permanecem fixas", () => {
  let s = session();
  for (let i = 0; i < 3; i++) s = appendLabTrial(s, trial(s), now);
  assert.equal(s.level, 2);
  assert.equal(s.changes[0].reason, "consistent_independent");
  for (let i = 0; i < 2; i++)
    s = appendLabTrial(
      s,
      trial(s, "omission", { response: [], latencyMs: null }),
      now,
    );
  assert.equal(s.level, 1);
  s = session({ initialLevel: 3 });
  s = appendLabTrial(s, trial(s, "correct", { assistance: "full" }), now);
  assert.equal(s.level, 2);
  assert.equal(s.changes[0].reason, "comprehension_or_support");
  s = session({ reference: true, initialLevel: 2 });
  for (let i = 0; i < 6; i++) s = appendLabTrial(s, trial(s), now);
  assert.equal(s.level, 2);
  assert.equal(s.changes.length, 0);
  assert.throws(() => appendLabTrial({ ...s, phase: "paused" }, trial(s), now));
  assert.throws(() => appendLabTrial(s, { ...trial(s), index: 0 }, now));
});

test("referência longitudinal recusa níveis, ajuda, modalidade e interrupções diferentes", () => {
  let s = session({ reference: true });
  s = appendLabTrial(s, trial(s), now);
  s.phase = "completed";
  assert.ok(labReferenceKey(s));
  assert.equal(labReferenceKey({ ...s, interruptions: 1 }), null);
  assert.equal(
    labReferenceKey({ ...s, trials: [{ ...s.trials[0], assistance: "cue" }] }),
    null,
  );
  assert.notEqual(
    labReferenceKey({ ...s, config: { ...s.config, initialLevel: 2 } }),
    labReferenceKey(s),
  );
  assert.notEqual(
    labReferenceKey({
      ...s,
      config: { ...s.config, responseMode: "keyboard" },
    }),
    labReferenceKey(s),
  );
});

test("fonte familiar e mediação nunca recebem latência digital atribuída à criança", () => {
  const s = {
    ...session({ responseMode: "physical", mode: "home_report" }),
    task: "sensorimotor" as const,
  };
  const t = trial(s, "observed", {
    response: [],
    source: "family_report",
    latencyMs: null,
  });
  assert.equal(appendLabTrial(s, t, now).trials[0].source, "family_report");
  assert.throws(() => appendLabTrial(s, { ...t, source: "software" }, now));
  assert.throws(() => appendLabTrial(s, { ...t, latencyMs: 100 }, now));
  assert.throws(() =>
    appendLabTrial(s, { ...t, source: "human_observation" }, now),
  );
});

test("banco muda substancialmente: associação, padrão, sequência, transformação, sequência inversa e percurso", () => {
  const specs = [3, 5, 7, 9, 11].map((functionalBand) =>
    functionalTrial({ ...session({ functionalBand }), task: "reasoning" }),
  );
  assert.equal(new Set(specs.map((s) => s.stimulus)).size, 5);
  for (const spec of specs)
    assert.equal(correctFunctionalResponse(spec.expected, spec), true);
  const memory = functionalTrial({
    ...session({ functionalBand: 9, initialLevel: 3 }),
    task: "memory",
  });
  assert.equal(memory.reverse, true);
  assert.deepEqual(
    memory.expected,
    memory.stimulus.split(",").map(Number).reverse(),
  );
  for (const level of [1, 2, 3, 4])
    for (const band of [3, 7, 9, 11]) {
      const spec = functionalTrial({
        ...session({ functionalBand: band, initialLevel: level }),
        task: "planning",
      });
      const queue: number[][] = [[]];
      let solved = false;
      const seen = new Set<string>();
      while (queue.length) {
        const path = queue.shift()!;
        if (correctFunctionalResponse(path, spec)) {
          solved = true;
          break;
        }
        const key = `${path.at(-1) ?? 0}/${spec.waypoint === null || path.includes(spec.waypoint)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (let cell = 0; cell < spec.grid ** 2; cell++)
          if (validPlanningMove(path, cell, spec)) queue.push([...path, cell]);
      }
      assert.ok(solved, `percurso solucionável ${band}/${level}`);
      assert.equal(validPlanningMove([], spec.grid - 1, spec), false);
    }
});

test("prontuário LIVE real: migrations, cifragem, recuperação, replay exato e isolamento paciente/tenant", async () => {
  const f = await fixture();
  try {
    const s = { ...session(), phase: "paused" as const };
    const body = labWriteBody(ALFA, "paciente-alfa", s);
    const post = (data: unknown, actor = "prof-a", clinic = ALFA) =>
      f.call(
        actor,
        onRequestPost as never,
        "/api/live/events",
        "POST",
        data,
        clinic,
      );
    const first = await post(body);
    assert.equal(first.status, 201, await first.clone().text());
    const result = (await first.json()) as { id: string };
    assert.equal((await post(body)).status, 200);
    const row = f.raw
      .prepare(
        "SELECT payload_encrypted FROM live_clinical_events WHERE id = ?",
      )
      .get(result.id) as { payload_encrypted: string };
    assert.equal(row.payload_encrypted.includes(config.conditions), false);
    const different = labWriteBody(ALFA, "paciente-alfa", {
      ...s,
      humanObservation: "alteração sem revisão",
    });
    assert.equal((await post(different)).status, 409);
    assert.equal(
      (await post({ ...body, patientId: "paciente-beta" })).status,
      404,
    );
    assert.equal(
      (await post({ ...body, clinicId: BETA }, "prof-a", BETA)).status,
      403,
    );
    assert.equal((await post(body, "sec-a")).status, 403);
    await f.renewSession("prof-a");
    const load = async (url: string) => {
      const response = await f.call(
        "prof-a",
        onRequestGet as never,
        url,
        "GET",
        undefined,
        ALFA,
      );
      assert.equal(response.status, 200);
      return response.json();
    };
    const recovered = await loadLabSessions(
      ALFA,
      "paciente-alfa",
      load,
      () => false,
    );
    assert.equal(recovered.length, 1);
    assert.deepEqual(recovered[0], s);
    const newer = { ...s, phase: "abandoned" as const, revision: 1 };
    assert.equal(
      (await post(labWriteBody(ALFA, "paciente-alfa", newer))).status,
      201,
    );
    assert.deepEqual(
      await loadLabSessions(ALFA, "paciente-alfa", load, () => false),
      [newer],
    );
    assert.throws(() => labWriteBody(ALFA, "paciente-alfa", session()));
  } finally {
    f.raw.close();
  }
});

test("falha de conexão e registros inválidos nunca viram histórico vazio ou sucesso", async () => {
  await assert.rejects(
    loadLabSessions(
      ALFA,
      "paciente-alfa",
      async () => {
        throw new Error("offline sintético");
      },
      () => false,
    ),
    /offline/,
  );
  await assert.rejects(
    loadLabSessions(
      ALFA,
      "paciente-alfa",
      async () => ({
        data: [
          {
            id: "evento",
            clinicId: ALFA,
            patientId: "paciente-alfa",
            status: "active",
            eventType: "observation",
            occurredAt: now,
            payload: { cognitiveLab: {} },
          },
        ],
        nextCursor: null,
      }),
      () => false,
    ),
    /incompatível/,
  );
});

test("aplicação extensa encerra com margem para notas dentro do limite real de 100 KB", async () => {
  let s = session({ reference: true });
  while (s.phase === "running") {
    s = appendLabTrial(
      s,
      trial(s, "incorrect", {
        note: "漢".repeat(1000),
        response: Array(40).fill(99),
        actions: Array.from({ length: 80 }, () => ({
          kind: "invalid_move" as const,
          value: 99,
          elapsedMs: 86_400_000,
        })),
      }),
      now,
    );
  }
  assert.equal(s.phase, "completed");
  assert.ok(s.trials.length < 40);
  s = {
    ...s,
    humanObservation: "漢".repeat(1000),
    familyReport: "漢".repeat(1000),
    review: { status: "reviewed", interpretation: "漢".repeat(1000) },
  };
  const body = labWriteBody(ALFA, "paciente-alfa", s);
  assert.ok(
    new TextEncoder().encode(JSON.stringify(body.payload)).byteLength <
      100 * 1024,
  );
  const f = await fixture();
  try {
    const result = await f.call(
      "prof-a",
      onRequestPost as never,
      "/api/live/events",
      "POST",
      body,
      ALFA,
    );
    assert.equal(result.status, 201, await result.clone().text());
  } finally {
    f.raw.close();
  }
});
