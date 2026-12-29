/**
 * Brincando e Aprendendo — jogos de verdade (auditoria de produção 29/12/2026).
 * Rodar: node --import tsx --test tests/unit/kid-brincando-jogos.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  CENAS_DIFERENCAS,
  GRADE_DIFERENCAS,
  PARES_POR_FAIXA,
  PASSOS_RESPIRACAO,
  RODADAS_RESPIRACAO,
  embaralhar,
  formamPar,
  montarBaralho,
  montarParDeCenas,
  proximoTique,
  type FaixaBrincando,
} from "../../client/src/features/brincando/jogosLogica";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const FAIXAS: FaixaBrincando[] = ["3-5", "6-8", "9-12"];

function acasoFixo(seed = 7) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

test("memória: cada faixa recebe exatamente dois de cada figura", () => {
  for (const faixa of FAIXAS) {
    const baralho = montarBaralho(faixa, acasoFixo());
    assert.equal(baralho.length, PARES_POR_FAIXA[faixa] * 2);
    const contagem = new Map<string, number>();
    for (const carta of baralho) contagem.set(carta.figura, (contagem.get(carta.figura) ?? 0) + 1);
    assert.equal(contagem.size, PARES_POR_FAIXA[faixa]);
    for (const n of contagem.values()) assert.equal(n, 2);
    assert.deepEqual(baralho.map((c) => c.id), baralho.map((_, i) => i));
  }
});

test("memória: par só com figuras iguais e cartas diferentes", () => {
  const baralho = [
    { id: 0, figura: "🐶" },
    { id: 1, figura: "🐱" },
    { id: 2, figura: "🐶" },
  ];
  assert.equal(formamPar(baralho, 0, 2), true);
  assert.equal(formamPar(baralho, 0, 1), false);
  assert.equal(formamPar(baralho, 0, 0), false, "a mesma carta duas vezes não é par");
});

test("embaralhar não perde nem inventa itens", () => {
  const itens = ["a", "b", "c", "d", "e"];
  const resultado = embaralhar(itens, acasoFixo(3));
  assert.deepEqual([...resultado].sort(), itens);
  assert.deepEqual(itens, ["a", "b", "c", "d", "e"], "entrada não é alterada");
});

test("caça aos erros: diferenças cabem na grade, mudam a figura e a cena 1 é a original", () => {
  for (const cenaId of Object.keys(CENAS_DIFERENCAS)) {
    assert.equal(CENAS_DIFERENCAS[cenaId].base.length, 16);
    for (const faixa of FAIXAS) {
      const grade = GRADE_DIFERENCAS[faixa];
      const par = montarParDeCenas(cenaId, faixa);
      assert.equal(par.original.length, grade.casas);
      assert.equal(par.mudada.length, grade.casas);
      assert.equal(par.posicoes.length, grade.diferencas, `${cenaId} ${faixa}: número de diferenças`);
      assert.equal(new Set(par.posicoes).size, par.posicoes.length, "posições repetidas");
      for (let i = 0; i < grade.casas; i += 1) {
        if (par.posicoes.includes(i)) assert.notEqual(par.original[i], par.mudada[i], `${cenaId} ${faixa} casa ${i} deveria mudar`);
        else assert.equal(par.original[i], par.mudada[i], `${cenaId} ${faixa} casa ${i} deveria ficar igual`);
      }
    }
  }
});

test("respira: cinco rodadas de 4 s entrando e 4 s saindo, sem prender o ar", () => {
  assert.deepEqual(PASSOS_RESPIRACAO.map((p) => [p.id, p.segundos]), [["inspira", 4], ["solta", 4]]);
  let estado = { rodada: 1, passo: 0, restante: PASSOS_RESPIRACAO[0].segundos };
  let tiques = 0;
  for (;;) {
    const seguinte = proximoTique(estado);
    tiques += 1;
    if (seguinte.terminou) break;
    estado = { rodada: seguinte.rodada, passo: seguinte.passo, restante: seguinte.restante };
    assert.ok(tiques < 1000, "não termina");
  }
  assert.equal(tiques, RODADAS_RESPIRACAO * 8, "5 rodadas × 8 segundos");
});

test("página: jogos de verdade ligados e perguntas sem cena inexistente", () => {
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  assert.match(page, /<JogoDaMemoria /);
  assert.match(page, /<CacaAosErros /);
  assert.match(page, /<RespiraHeroi /);
  assert.match(page, /data-testid="brincando-estimulo"/, "figuras da pergunta aparecem separadas das respostas");
  assert.doesNotMatch(page, /currentQuestion\.visual\[index\]/, "estímulo voltou a ser desenhado dentro de cada resposta");
  for (const frase of [
    "Na cena, qual objeto mudou de lugar?",
    "Qual cor estava no cartão?",
    "Qual item não estava no quarto?",
    "Qual detalhe você encontrou?",
    "Encontre as 7 diferenças",
    "Você escolheu muito bem!",
  ]) {
    assert.ok(!page.includes(frase), `texto que a tela não cumpre voltou: ${frase}`);
  }
});

test("jogos: atividade livre, sem guardar nem enviar dados", () => {
  const jogos = read("client/src/features/brincando/jogos.tsx") + read("client/src/features/brincando/jogosLogica.ts");
  assert.doesNotMatch(jogos, /localStorage|sessionStorage|fetch\(|indexedDB/);
  assert.match(jogos, /motion-reduce/, "animações respeitam redução de movimento");
  assert.match(jogos, /aria-live="polite"/);
});

test("botões das missões têm alvo de toque de pelo menos 44 px", () => {
  // Catraca de telas (audit:rotas) acusou um alvo pequeno a mais com a arena nova.
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  assert.match(page, /className="kids-button inline-flex min-h-11 /);
  const jogos = read("client/src/features/brincando/jogos.tsx");
  assert.match(jogos, /"inline-flex min-h-11 items-center gap-2 rounded-full/);
});
