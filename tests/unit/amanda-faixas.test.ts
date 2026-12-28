// Recortes etários da Amanda (etapa 3). Conteúdo autoral novo está marcado para revisão médica; sem normas,
// escores ou pontos de corte. Dados exclusivamente sintéticos.
import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, amandaSharedBandNote } from "../../client/src/features/amanda/plan";

const plan = (m: number) => amandaPlan(String(m))!;
const emoji = /\p{Extended_Pictographic}/u;

test("18–23 meses: troca mediada com pedir, mostrar, recusar e voltar, sem exigir toque", () => {
  for (let m = 18; m <= 23; m++) {
    const s = plan(m).steps.find(x => x.id === "early-interaction")!;
    assert.equal(s.mode, "mediated", `aos ${m} meses`);
    for (const word of ["pedir", "mostrar", "recus", "voltar"]) assert.match(s.prompt.toLowerCase(), new RegExp(word), `${word} aos ${m}`);
    assert.match(s.prompt, /sem pedir que a criança toque no tablet/);
    assert.match(s.limit, /oportunidade que não ocorreu não é dificuldade/i);
    assert.equal(plan(m).minutes, 22, "teto de tempo preservado");
  }
  for (let m = 12; m <= 17; m++) assert.doesNotMatch(plan(m).steps.find(x => x.id === "early-interaction")!.prompt, /recus/i, `aos ${m}`);
});

test("2–5 anos: uma demanda por vez e ensaio separado da tentativa, com toque do adulto fora da resposta", () => {
  for (let m = 24; m < 72; m++) {
    const steps = plan(m).steps;
    const warm = steps.find(s => s.id === "warmup")!;
    assert.ok(warm.prompt.length <= 110, `instrução curta aos ${m}`);
    assert.match(warm.prompt, m >= 48 && m < 60 ? /Vamos fazer um pouco cada um\?/ : /Qual você quer\?/);
    for (const id of ["eon", "visual", "direct"]) {
      const s = steps.find(x => x.id === id)!;
      assert.match(s.setup, /Ensaio à parte, fora do registro/, `${id} aos ${m}`);
      assert.match(s.setup, /primeira tentativa, repetição ou após demonstração/, `${id} aos ${m}`);
      assert.match(s.setup, /toque do adulto não é resposta da criança/, `${id} aos ${m}`);
    }
    assert.match(steps.find(x => x.id === "visual")!.setup, /objeto real ou desenho/i);
  }
});

test("6–17 anos: sem prometer teste por idade quando os anos compartilham a estação", () => {
  assert.equal(amandaSharedBandNote(plan(18)), "");
  assert.equal(amandaSharedBandNote(plan(48)), "");
  for (const m of [72, 100, 143, 200, 215]) {
    const note = amandaSharedBandNote(plan(m));
    assert.match(note, /Mesma sequência para toda a faixa/);
    assert.match(note, /não é um teste por idade/);
    assert.ok(note.includes(plan(m).band));
  }
});

test("18–19 anos: comunicação e organização funcional, sem estímulo infantil e com resposta escrita", () => {
  for (let m = 216; m < 240; m++) {
    const p = plan(m);
    assert.ok(p.steps.every(s => s.adult), `etapas sem moldura infantil aos ${m}`);
    for (const s of p.steps) {
      assert.doesNotMatch((s.stimulus ?? []).join(" "), emoji, `${s.id} aos ${m}`);
      assert.doesNotMatch(`${s.title} ${s.prompt}`, /\b(criança|brincar|brincadeira)\b/i, `${s.id} aos ${m}`);
    }
    assert.match(p.steps.find(s => s.id === "start")!.prompt, /escrevendo/);
  }
  for (let m = 24; m < 216; m++) assert.ok(plan(m).steps.every(s => !s.adult), `aos ${m}`);
});
