import assert from "node:assert/strict";
import test from "node:test";
import {
  appendLabTrial,
  newLabSession,
  type LabConfig,
  type LabSession,
  type LabTrial,
} from "../../shared/cognitive-lab";
import {
  labWriteBody,
} from "../../client/src/features/cognitive-lab/functionalPersistence";
import {
  onRequestGet,
  onRequestPost,
} from "../../functions/api/live/events/index";
import { fixture, ALFA } from "./_multiclinic-fixture";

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

import { buildClinicalIntelligence } from "../../shared/clinical-intelligence";
import { onRequestPost as createDiary, onRequestGet as readDiary } from "../../functions/api/live/diaries/index";
import { onRequestGet as readIntelligence } from "../../functions/api/live/intelligence";
test("Cogteste não encobre desfechos e diários anteriores, mesmo com revisões clínicas volumosas", async () => {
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

  const fixtureDb = await fixture();
  const q = "?clinicId=" + ALFA + "&patientId=paciente-alfa";
  try {
    const diaryMarker = "Observação escolar sintética anterior";
    const diary = await fixtureDb.call("prof-a", createDiary as never, "/api/live/diaries", "POST", {
      clinicId: ALFA, patientId: "paciente-alfa", diaryId: "diario-escola",
      entryDate: "2026-10-24", reportedBy: "school", fields: { ocorrencias: diaryMarker },
    }, ALFA);
    assert.equal(diary.status, 201, await diary.clone().text());
    const diaryUrl = "/api/live/diaries" + q + "&view=return-evidence";
    const beforeDiary = await fixtureDb.call("prof-a", readDiary as never, diaryUrl);
    assert.equal(beforeDiary.status, 200);
    const beforeDiaryText = await beforeDiary.text();
    assert.match(beforeDiaryText, new RegExp(diaryMarker));

    for (const [day, minutes] of [["23", 5], ["24", 8]] as const) {
      const outcome = await fixtureDb.call("prof-a", onRequestPost as never, "/api/live/events", "POST", {
        clinicId: ALFA, patientId: "paciente-alfa", eventType: "outcome",
        occurredAt: `2026-10-${day}T12:00:00.000Z`, provenanceKind: "observed", provenanceSource: "school",
        payload: { domain: "school", goalId: "meta-ficticia", measure: "Engajamento", valueNumber: minutes, unit: "min", context: "school" },
      }, ALFA);
      assert.equal(outcome.status, 201, await outcome.clone().text());
    }
    const before = await fixtureDb.call("prof-a", readIntelligence as never, "/api/live/intelligence" + q);
    assert.equal(before.status, 200, await before.clone().text());
    const baseline = await before.json();
    assert.equal(baseline.numericDeltas[0]?.change, 3);
    let bytes = 0;
    for (let i = 0; i < 25; i++) {
      const request = labWriteBody(ALFA, "paciente-alfa", { ...s, revision: s.revision + i });
      bytes = new TextEncoder().encode(JSON.stringify(request.payload)).byteLength;
      assert.ok(bytes > 80_000 && bytes < 100_000);
      const write = await fixtureDb.call("prof-a", onRequestPost as never, "/api/live/events", "POST", request, ALFA);
      assert.equal(write.status, 201, await write.clone().text());
      if (i === 24) {
        const replay = await fixtureDb.call("prof-a", onRequestPost as never, "/api/live/events", "POST", request, ALFA);
        assert.equal(replay.status, 200, await replay.clone().text());
        assert.equal((await replay.json()).id, (await write.json()).id);
      }
    }
    const events = await fixtureDb.call("prof-a", onRequestGet as never, "/api/live/events" + q);
    assert.equal(events.status, 200);
    const records = (await events.json()).data;
    const total = new TextEncoder().encode(JSON.stringify(records)).byteLength;
    assert.equal(records.length, 27);
    assert.ok(total > 2_000_000);
    assert.equal(records.filter((row: { payload: { cognitiveLab?: unknown } }) => row.payload.cognitiveLab !== undefined).length, 25);
    const analysis = await fixtureDb.call("prof-a", readIntelligence as never, "/api/live/intelligence" + q);
    console.log("Cogteste: 25 snapshots válidos de", bytes, "bytes; fonte original", total, "bytes; status", analysis.status);
    assert.equal(analysis.status, 200, await analysis.clone().text());
    assert.match(analysis.headers.get("cache-control") ?? "", /no-store/);
    const summary = await analysis.json();
    assert.equal(summary.coverage.eventCount, 27);
    assert.equal(summary.coverage.sourceWindowComplete, true);
    assert.deepEqual(summary.numericDeltas, baseline.numericDeltas);
    assert.deepEqual(summary.safetyAlerts, baseline.safetyAlerts);
    assert.doesNotMatch(JSON.stringify(summary), /"cognitiveLab":|漢/);
    const labRecords = summary.timeline.filter((row: { eventType: string }) => row.eventType === "observation");
    assert.equal(labRecords.length, 25);
    assert.ok(labRecords.every((row: { payload: { valueText: string }; provenanceSource: string; authorUserId: string }) =>
      row.payload.valueText.startsWith("Cognitive Lab") && row.provenanceSource === "clinician" && row.authorUserId === "prof-a"));

    const diaryAfter = await fixtureDb.call("prof-a", readDiary as never, diaryUrl);
    assert.equal(diaryAfter.status, 200);
    assert.deepEqual(await diaryAfter.json(), JSON.parse(beforeDiaryText), "relato prévio segue no retorno, sem mistura com Cogteste");

    assert.throws(() => buildClinicalIntelligence(
      [{ ...records[0], payload: { valueText: "x".repeat(2_000_000) } }],
      { clinicId: ALFA, patientId: "paciente-alfa" }, { now },
    ), /INTELLIGENCE_PAYLOAD_LIMIT/, "limite do motor permanece");
  } finally {
    fixtureDb.raw.close();
  }
});
