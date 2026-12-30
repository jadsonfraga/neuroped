/**
 * Brincando e Aprendendo — jogos de verdade (auditoria de produção 29/12/2026).
 * Rodar: node --import tsx --test tests/unit/kid-brincando-jogos.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  ACERTOS_PARA_TERMINAR,
  CENAS_DIFERENCAS,
  GRADE_DIFERENCAS,
  COLUNAS_MEMORIA,
  PARES_POR_FAIXA,
  PASSOS_RESPIRACAO,
  RODADAS_RESPIRACAO,
  embaralhar,
  formamPar,
  montarBaralho,
  montarParDeCenas,
  proximoTique,
  SEQUENCIA_POR_FAIXA,
  conferirToque,
  opcoesDaSequencia,
  sortearSequencia,
  tamanhoDaSequencia,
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

// Nenhuma API que guarde ou envie dado, nem por um módulo intermediário:
// os jogos só podem importar React, ícones e as próprias regras.
const PROIBIDAS = [
  /localStorage/, /sessionStorage/, /indexedDB/, /\bcaches\./, /document\.cookie/,
  /\bfetch\s*\(/, /sendBeacon/, /XMLHttpRequest/, /\bWebSocket\b/, /\bEventSource\b/,
  /navigator\.serviceWorker/, /\bapiRequest\b/, /\buseQuery\b/, /\buseMutation\b/, /queryClient/,
];
const importsDe = (codigo: string) => [...codigo.matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);

test("jogos: atividade livre, sem guardar nem enviar dados (direto ou por import)", () => {
  const arquivos = {
    jogos: read("client/src/features/brincando/jogos.tsx"),
    logica: read("client/src/features/brincando/jogosLogica.ts"),
    pagina: read("client/src/pages/brincando-e-aprendendo.tsx"),
  };
  for (const [nome, codigo] of Object.entries(arquivos)) {
    for (const padrao of PROIBIDAS) assert.doesNotMatch(codigo, padrao, `${nome}: ${padrao}`);
  }
  assert.deepEqual(importsDe(arquivos.logica), [], "regras puras não importam nada");
  assert.deepEqual(importsDe(arquivos.jogos).sort(), ["./jogosLogica", "lucide-react", "react"]);
  for (const origem of importsDe(arquivos.pagina)) {
    assert.ok(
      origem === "react" || origem === "lucide-react" || origem === "wouter" || origem.startsWith("@assets/images/")
        || origem === "@/features/brincando/jogos" || origem === "@/features/brincando/OuvirPergunta",
      `página importou módulo que pode guardar ou enviar dados: ${origem}`,
    );
  }
  // "Ouvir a pergunta" (NOVO): o botão só pode importar React, ícones e as regras puras.
  const ouvirTela = read("client/src/features/brincando/OuvirPergunta.tsx");
  const ouvirRegras = read("client/src/features/brincando/ouvir.ts");
  for (const padrao of PROIBIDAS) {
    assert.doesNotMatch(ouvirTela, padrao, `OuvirPergunta: ${padrao}`);
    assert.doesNotMatch(ouvirRegras, padrao, `ouvir: ${padrao}`);
  }
  assert.deepEqual(importsDe(ouvirTela).sort(), ["@/features/brincando/ouvir", "lucide-react", "react"]);
  assert.deepEqual(importsDe(ouvirRegras), [], "regras da voz não importam nada");
  assert.match(arquivos.jogos, /aria-live="polite"/);
});

test("jogos: animações respeitam redução de movimento e não usam transição inline", () => {
  const jogos = read("client/src/features/brincando/jogos.tsx");
  // Estilo inline vence a classe motion-reduce:*; toda transição fica em classe.
  assert.doesNotMatch(jogos, /\btransition\s*:/, "transição inline anula a redução de movimento");
  // O balão do Respira, Herói tinha `transition` inline e ignorava a preferência.
  assert.match(jogos, /transition-transform ease-in-out motion-reduce:transition-none/);
  for (const animacao of jogos.matchAll(/\b(transition-transform|animate-pulse)\b/g)) {
    const linha = jogos.slice(jogos.lastIndexOf("\n", animacao.index), jogos.indexOf("\n", animacao.index));
    assert.match(linha, /motion-reduce:(transition|animate)-none/, `sem variante de movimento reduzido: ${linha.trim()}`);
  }
});

function jogarMemoria(faixa: FaixaBrincando, acaso: () => number) {
  // Jogador que lembra o que já viu, como a criança faria: vira duas cartas por
  // tentativa e só aceita o par que as regras confirmam.
  const baralho = montarBaralho(faixa, acaso);
  const vistas = new Map<string, number[]>();
  const achadas = new Set<string>();
  let proxima = 0;
  let tentativas = 0;
  const ver = (i: number) => vistas.set(baralho[i].figura, [...(vistas.get(baralho[i].figura) ?? []), i]);
  while (achadas.size < PARES_POR_FAIXA[faixa]) {
    tentativas += 1;
    assert.ok(tentativas <= baralho.length, `${faixa}: partida não termina`);
    const conhecido = [...vistas.entries()].find(([figura, pos]) => pos.length === 2 && !achadas.has(figura));
    if (conhecido) {
      assert.equal(formamPar(baralho, conhecido[1][0], conhecido[1][1]), true);
      achadas.add(conhecido[0]);
      continue;
    }
    const a = proxima++;
    ver(a);
    const parDeA = vistas.get(baralho[a].figura)!;
    const b = parDeA.length === 2 ? parDeA[0] : proxima++;
    if (b !== parDeA[0]) ver(b);
    if (formamPar(baralho, a, b)) achadas.add(baralho[a].figura);
    else assert.notEqual(baralho[a].figura, baralho[b].figura);
  }
  return { baralho, achadas, tentativas };
}

test("memória: partida completa nas três faixas, com 3, 4 e 6 pares", () => {
  assert.deepEqual(FAIXAS.map((f) => PARES_POR_FAIXA[f]), [3, 4, 6]);
  for (const faixa of FAIXAS) {
    for (const seed of [1, 7, 42, 2026]) {
      const { baralho, achadas, tentativas } = jogarMemoria(faixa, acasoFixo(seed));
      assert.equal(achadas.size, PARES_POR_FAIXA[faixa], `${faixa} semente ${seed}: todos os pares`);
      assert.ok(tentativas <= baralho.length, `${faixa}: termina em tempo razoável`);
      assert.equal(baralho.length % COLUNAS_MEMORIA[faixa], 0, `${faixa}: grade sem buraco`);
    }
  }
});

test("caça aos erros: 3, 5 e 7 diferenças e a dica aponta só para o que falta", () => {
  assert.deepEqual(FAIXAS.map((f) => GRADE_DIFERENCAS[f].diferencas), [3, 5, 7]);
  for (const cenaId of Object.keys(CENAS_DIFERENCAS)) {
    for (const faixa of FAIXAS) {
      const par = montarParDeCenas(cenaId, faixa);
      assert.equal(par.original.length % par.colunas, 0, `${cenaId} ${faixa}: grade sem buraco`);
      const achadas = new Set<number>();
      // Simula a criança pedindo dica a cada passo: a dica nunca repete casa achada.
      while (achadas.size < par.posicoes.length) {
        const dica = par.posicoes.find((p) => !achadas.has(p));
        assert.ok(dica !== undefined && !achadas.has(dica));
        achadas.add(dica);
      }
      assert.equal(par.posicoes.find((p) => !achadas.has(p)), undefined, "sem dica depois de achar tudo");
      // Figuras iguais nas duas cenas não contam como diferença.
      const iguais = par.original.map((_, i) => i).filter((i) => !par.posicoes.includes(i));
      assert.equal(iguais.length, par.original.length - par.posicoes.length);
    }
  }
});

test("botões das missões têm alvo de toque de pelo menos 44 px", () => {
  // Catraca de telas (audit:rotas) acusou um alvo pequeno a mais com a arena nova.
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  assert.match(page, /className="kids-button inline-flex min-h-11 /);
  const jogos = read("client/src/features/brincando/jogos.tsx");
  assert.match(jogos, /"inline-flex min-h-11 items-center gap-2 rounded-full/);
});

// ── Siga a sequência (NOVO, 29/12/2026) ─────────────────────────────────────

test("sequência: fileira cresce por faixa até o teto e nunca repete figura vizinha", () => {
  for (const faixa of FAIXAS) {
    const { inicio, teto, opcoes } = SEQUENCIA_POR_FAIXA[faixa];
    assert.equal(tamanhoDaSequencia(faixa, 0), inicio);
    assert.equal(tamanhoDaSequencia(faixa, 99), teto);
    assert.equal(opcoesDaSequencia(faixa).length, opcoes);
    const acaso = acasoFixo(11);
    for (let acertos = 0; acertos <= ACERTOS_PARA_TERMINAR; acertos += 1) {
      const fileira = sortearSequencia(faixa, tamanhoDaSequencia(faixa, acertos), acaso);
      assert.equal(fileira.length, tamanhoDaSequencia(faixa, acertos));
      for (let i = 1; i < fileira.length; i += 1) assert.notEqual(fileira[i], fileira[i - 1]);
      for (const figura of fileira) assert.ok(opcoesDaSequencia(faixa).includes(figura));
    }
  }
  // Teto cresce com a idade: 3–5 nunca passa de 4 figuras.
  assert.ok(SEQUENCIA_POR_FAIXA["3-5"].teto <= 4);
  assert.ok(SEQUENCIA_POR_FAIXA["3-5"].teto < SEQUENCIA_POR_FAIXA["9-12"].teto);
});

test("sequência: confere a ordem toque a toque", () => {
  const fileira = ["🍎", "⭐", "🚗"];
  assert.equal(conferirToque(fileira, [], "🍎"), "certo");
  assert.equal(conferirToque(fileira, [], "⭐"), "errado");
  assert.equal(conferirToque(fileira, ["🍎"], "⭐"), "certo");
  assert.equal(conferirToque(fileira, ["🍎", "⭐"], "🚗"), "completo");
  assert.equal(conferirToque(fileira, ["🍎", "⭐"], "🍎"), "errado");
});

test("sequência: ligada na arena Olhos de Águia, sem cronômetro e sem guardar dados", () => {
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  assert.match(page, /\{ id: "sequencia", label: "Siga a sequência" \}/);
  assert.match(page, /actionId === "sequencia"\) return "sequencia"/);
  assert.match(page, /modo === "sequencia" && <SigaASequencia/);
  const jogos = read("client/src/features/brincando/jogos.tsx");
  const bloco = jogos.slice(jogos.indexOf("export function SigaASequencia"));
  assert.ok(bloco.length > 0, "componente presente");
  assert.doesNotMatch(bloco, /setTimeout|setInterval|localStorage|sessionStorage|fetch\(|indexedDB|navigator\.sendBeacon/);
  assert.match(bloco, /min-h-16/, "botões de resposta com alvo grande");
});
