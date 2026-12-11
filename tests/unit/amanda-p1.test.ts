import assert from "node:assert/strict";
import test from "node:test";
import { AMANDA_PICTURE_SWAP_MAX_MONTHS, amandaPlan, amandaSwaps, swapAmandaStage } from "../../client/src/features/amanda/plan";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";
import { tasksForDirect5Age } from "../../client/src/features/direct5/bank";

/**
 * P1 — guardas de cobertura que a auditoria apontou como silenciosas:
 * a troca visual sumia sem aviso se o banco perdesse figuras, e as trocas
 * casam por título literal com os bancos de origem. Estes testes falham
 * em voz alta em vez de deixar o roteiro encolher ou a troca parar de
 * funcionar. Sem escore, sem inferência: só presença e rastreabilidade.
 */
test("visual swap is offered for every month 24-71 and capped after that (RV pool never silently empty)", () => {
  assert.equal(AMANDA_PICTURE_SWAP_MAX_MONTHS, 71);
  for (let m = 24; m <= 239; m++) {
    const plan = amandaPlan(String(m));
    assert.ok(plan, `missing plan at ${m}`);
    const visual = amandaSwaps(plan).find(s => s.alternative.title === "Prancha de figuras");
    if (m > AMANDA_PICTURE_SWAP_MAX_MONTHS) {
      assert.equal(visual, undefined, `picture swap must stay capped at ${m} months`);
      continue;
    }
    assert.ok(visual, `visual swap missing at ${m} months — RV pool has fewer than 3 verified symbols`);
    assert.equal(visual.slot, plan.months < 72 ? "visual" : "tablet");
    assert.ok(visual.alternative.visualTrial, `visual swap at ${m} has no trial`);
    // Nomeação mostra só a figura-alvo (resposta oral); pareamento e
    // receptivo mostram 3 alternativas. Em todos os modos o alvo está
    // entre as opções apresentadas.
    const expectedOptions = m < 48 ? 3 : 1;
    assert.equal(visual.alternative.visualTrial!.optionIds.length, expectedOptions, `options at ${m} months`);
    assert.ok(visual.alternative.visualTrial!.optionIds.includes(visual.alternative.visualTrial!.targetId));
    assert.equal(
      visual.alternative.visualTrial!.artStyle,
      m < 60 ? "kawaii" : "sobrio",
      `art style at ${m} months`,
    );
  }
});

test("every swap alternative title traces to a source bank title, and a renamed title swaps nothing", () => {
  for (let m = 24; m <= 239; m++) {
    const plan = amandaPlan(String(m));
    assert.ok(plan, `missing plan at ${m}`);
    const age = Math.floor(m / 12);
    const eonTitles = age >= 2 && age <= 5
      ? new Set(eonMissionsForAge(age as 2 | 3 | 4 | 5).map(x => x.title))
      : new Set<string>();
    const directTitles = new Set(tasksForDirect5Age(m).map(x => x.title));
    for (const swap of amandaSwaps(plan)) {
      const title = swap.alternative.title;
      assert.ok(
        title === "Prancha de figuras" || eonTitles.has(title) || directTitles.has(title),
        `swap title "${title}" at ${m} months traces to no EON mission, DIRECT-5 task or visual board`,
      );
      const renamed = swapAmandaStage(plan, swap.slot, `${title} (renomeado)`);
      assert.deepEqual(renamed.steps, plan.steps, `renamed title must not swap at ${m} months`);
      const applied = swapAmandaStage(plan, swap.slot, title);
      assert.equal(
        applied.steps.filter((s, i) => s !== plan.steps[i]).length,
        1,
        `swap "${title}" at ${m} months must change exactly one step`,
      );
    }
  }
});
