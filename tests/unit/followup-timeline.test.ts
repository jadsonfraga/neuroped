import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFollowupTimeline, validFollowupDay } from "../../shared/followup-timeline";

test("ordering preserves observed dates, authors and unknown chronology", () => {
  const changes = [
    { id:"x", day:"2026-11-21", medication:"Produto A", action:"decrease" as const, source:"Responsável", note:"", recordedAt:"2026-11-26T00:00:00Z" },
    { id:"y", day:"2026-11-23", medication:"Produto B", action:"increase" as const, source:"Pai", note:"", recordedAt:"2026-11-26T00:00:00Z" },
  ];
  const result=buildFollowupTimeline(changes,[
    {id:"1",answeredAt:"2026-11-27T12:00:00Z",respondent:"teacher",answer:{outcome:"observed",observedOn:"2026-11-20",sourceLabel:"Professora",note:"Relato de sala"}},
    {id:"2",answeredAt:"2026-11-25T12:00:00Z",respondent:"family",answer:{outcome:"observed",observedOn:"2026-11-23",sourceLabel:"Pai",note:"Relato de casa"}},
    {id:"3",answeredAt:"2026-11-25T12:00:00Z",respondent:"family",answer:{outcome:"observed",sourceLabel:"Mãe",note:"Sem data"}},
    {id:"4",answeredAt:"2026-11-25T12:00:00Z",respondent:"teacher",answer:{outcome:"no_opportunity",sourceLabel:"Outra professora",note:"Sem aula"}},
  ]);
  assert.deepEqual(result.days.map(d=>[d.day,d.changes.length,d.observations.map(e=>e.sourceLabel)]),[
    ["2026-11-20",0,["Professora"]],["2026-11-21",1,[]],["2026-11-23",1,["Pai"]],
  ]);
  assert.deepEqual(result.undated.map(x=>x.id),["3","4"]);
  assert.equal(result.hasCloseChanges,true);
});

test("rejects impossible calendar dates and preserves leap days",()=>{
  assert.equal(validFollowupDay("2026-02-29"),false);
  assert.equal(validFollowupDay("2024-02-29"),true);
  assert.equal(validFollowupDay("2026-06-31"),false);
});
