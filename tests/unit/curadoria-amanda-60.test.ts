/**
 * Curadoria Amanda 60 — alocação faixa anual (2–20) × 9 áreas do Dr. Jadson
 * sobre o conteúdo que JÁ existe no app. Nenhum item clínico novo: a camada de
 * curadoria só lê a rota do Circuito (plan.ts/circuito60.ts), os bancos
 * existentes (cognitive-age, DIRECT-5, EON, cenas pragmáticas) e classifica
 * pela atividade de origem. Área sem conteúdo existente = lacuna declarada.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANNUAL_BANDS, CURADORIA_AREAS, annualBandForMonths, buildCuradoria,
  classifyCognitiveItem, curadoriaMatrix, renderCuradoriaText,
} from "../../client/src/features/amanda/curadoria60";
import { itemsFor } from "../../client/src/features/cognitive-age/bank";

const area = (months: number, id: string) => {
  const c = buildCuradoria(months);
  assert.ok(c, `curadoria deveria existir para ${months} meses`);
  const found = c.areas.find(a => a.area === id);
  assert.ok(found, `área ${id} ausente em ${months} meses`);
  return found;
};

test("curadoria: 19 faixas anuais de 2 a 20 anos; 20 anos fora do teto atual do app (239 meses)", () => {
  assert.equal(ANNUAL_BANDS.length, 19);
  assert.deepEqual(ANNUAL_BANDS.map(b => b.anos), Array.from({ length: 19 }, (_, i) => i + 2));
  const b19 = ANNUAL_BANDS.find(b => b.anos === 19)!;
  assert.equal(b19.minMonths, 228);
  assert.equal(b19.maxMonths, 239);
  assert.equal(b19.supported, true);
  const b20 = ANNUAL_BANDS.find(b => b.anos === 20)!;
  assert.equal(b20.supported, false);
  assert.equal(annualBandForMonths(24)?.anos, 2);
  assert.equal(annualBandForMonths(35)?.anos, 2);
  assert.equal(annualBandForMonths(36)?.anos, 3);
  assert.equal(annualBandForMonths(239)?.anos, 19);
  assert.equal(annualBandForMonths(240), null);
});

test("curadoria: as 9 áreas do Dr. Jadson, na ordem pedida", () => {
  assert.deepEqual([...CURADORIA_AREAS], [
    "habilidades-gerais", "motora", "linguagem", "reconhecimento-visual",
    "conhecimentos-gerais", "leitura", "escrita", "aritmetica", "comportamento",
  ]);
});

test("curadoria: 4 anos — linguagem coberta na rota (História em três cenas); social só via substituição EON existente", () => {
  const linguagem = area(48, "linguagem");
  assert.equal(linguagem.status, "coberta");
  assert.ok(linguagem.stations.some(s => s.title === "História em três cenas" && s.inRoute));
  const gerais = area(48, "habilidades-gerais");
  // "Arquiteto em dupla" (EON social) existe no banco e entra como substituição da estação EON.
  assert.ok(gerais.stations.some(s => s.title === "Arquiteto em dupla" && s.viaSwap));
});

test("curadoria: 2 anos — linguagem coberta na rota pelas cenas da Pragmática (integração 2026-12-15); visual coberto na rota", () => {
  // Estado anterior ("só via substituição DIRECT-5") mudou por ordem do
  // Dr. Jadson em 2026-12-15: as cenas da Pragmática viraram estações da
  // rota, então linguagem passa a ser coberta na rota. A substituição
  // DIRECT-5 existente (Comando simples) continua registrada como tal.
  const linguagem = area(24, "linguagem");
  assert.equal(linguagem.status, "coberta");
  assert.ok(linguagem.stations.some(s => s.inRoute && s.source.includes("Pragmática")),
    "as cenas devem constar como estações de linguagem na rota");
  assert.ok(linguagem.stations.some(s => s.title === "Comando simples" && s.viaSwap));
  const visual = area(24, "reconhecimento-visual");
  assert.equal(visual.status, "coberta");
  assert.ok(visual.stations.some(s => s.title === "Ache a figura igual" && s.inRoute));
});

test("curadoria: escrita — não se aplica aos 2–5 anos; condensada do banco cognitivo (build) a partir dos 5", () => {
  for (const m of [24, 36, 48]) assert.equal(area(m, "escrita").status, "nao-se-aplica", `${m}m`);
  const e7 = area(84, "escrita");
  assert.equal(e7.status, "coberta-condensada");
  assert.ok(e7.stations.some(s => s.condensed && /ditada: GATO/.test(s.title)));
});

test("curadoria: leitura — nomeação antes dos 5 não é leitura; leitura real condensada/na rota depois", () => {
  assert.equal(area(36, "leitura").status, "nao-se-aplica");
  // Aos 3 anos os itens 'leitura' do banco são nomeação ("O que é isto?") → contam em linguagem condensada.
  const lang3 = area(36, "linguagem");
  assert.ok(lang3.stations.some(s => s.condensed && s.source.includes("Testes Cognitivos")));
  const leitura9 = area(108, "leitura");
  assert.notEqual(leitura9.status, "lacuna");
});

test("curadoria: aritmética — quantidade condensada aos 2; na rota a partir dos 6 anos", () => {
  assert.equal(area(24, "aritmetica").status, "coberta-condensada");
  const a7 = area(84, "aritmetica");
  assert.equal(a7.status, "coberta");
  assert.ok(a7.stations.some(s => s.inRoute && s.title === "Quantos, não qual número"));
});

test("curadoria: motora aos 7 — grossa na rota pela Observação Motora; fina coberta pela atividade autoral de lacuna (2026-12-15)", () => {
  const motora = area(84, "motora");
  assert.equal(motora.status, "coberta");
  assert.ok(motora.stations.some(s => s.inRoute && s.source === "Observação Motora"));
  // A fina não é mais lacuna: a estação que a cobre é a cobertura autoral
  // criada por ordem do titular, com origem explícita na curadoria.
  assert.ok(motora.stations.some(s => s.inRoute && s.subfield === "fina" &&
    s.source === "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)"));
  assert.match(motora.note ?? "", /não é exame médico/);
});

test("curadoria: comportamento é transversal em toda faixa com rota (contexto + botão de episódio)", () => {
  for (const m of [24, 48, 84, 120, 180, 228]) {
    assert.equal(area(m, "comportamento").status, "transversal", `${m}m`);
  }
});

test("curadoria: 20 anos — sem rota no app hoje: todas as áreas lacuna estrutural, nada inventado", () => {
  const c = buildCuradoria(240);
  assert.ok(c);
  assert.equal(c.supported, false);
  for (const a of c.areas) assert.equal(a.status, "lacuna", a.area);
});

test("curadoria: classificação do banco cognitivo segue a demanda real do item, não o rótulo do banco", () => {
  const escrita3 = itemsFor(3, "escrita")[0]; // "Toque na letra A" (tap)
  assert.equal(classifyCognitiveItem("escrita", escrita3, 3), "reconhecimento-visual");
  const leitura3 = itemsFor(3, "leitura").find(i => i.kind === "say")!;
  assert.equal(classifyCognitiveItem("leitura", leitura3, 3), "linguagem");
  const escrita7 = itemsFor(7, "escrita").find(i => i.kind === "build")!;
  assert.equal(classifyCognitiveItem("escrita", escrita7, 7), "escrita");
  const leitura9 = itemsFor(9, "leitura").find(i => i.kind === "say")!;
  assert.equal(classifyCognitiveItem("leitura", leitura9, 9), "leitura");
  // Pareamento genuíno segue reconhecimento visual; sequência não.
  const igual4 = itemsFor(4, "visual").find(i => /igual/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("visual", igual4, 4), "reconhecimento-visual");
  const sequencia9 = itemsFor(9, "visual").find(i => /continua a sequência/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("visual", sequencia9, 9), "conhecimentos-gerais");
  assert.equal(classifyCognitiveItem("aritmetica", itemsFor(2, "aritmetica")[0], 2), "aritmetica");
});

test("curadoria: nenhuma estação ativa da rota fica sem área; nenhuma duplicada dentro da área", () => {
  for (const band of ANNUAL_BANDS.filter(b => b.supported)) {
    const c = buildCuradoria(band.minMonths)!;
    const keys = new Set<string>();
    for (const a of c.areas) {
      for (const s of a.stations) {
        const key = `${a.area}::${s.source}::${s.title}`;
        assert.ok(!keys.has(key), `duplicada ${key} (${band.label})`);
        keys.add(key);
      }
    }
    for (const station of c.routeStations) {
      if (station.status !== "ativa") continue;
      const covered = c.areas.some(a => a.stations.some(s => s.title === station.title && s.source === station.source && s.inRoute));
      assert.ok(covered, `estação ativa sem área: ${station.title} (${band.label})`);
    }
  }
});

test("curadoria: desenho como via de resposta não vira área motora (domínio vem da origem)", () => {
  const c = buildCuradoria(120)!; // 10 anos: "Ensinar um jogo a alguém novo" (Só tablet)
  const motora = c.areas.find(a => a.area === "motora")!;
  assert.ok(!motora.stations.some(s => s.title === "Ensinar um jogo a alguém novo"));
  const linguagem = c.areas.find(a => a.area === "linguagem")!;
  assert.ok(linguagem.stations.some(s => s.title === "Ensinar um jogo a alguém novo"));
});

test("curadoria: 20 anos — sem rota (não 'não existe no app'): candidatas 20+ registradas, nunca cobertura", () => {
  const c = buildCuradoria(240)!;
  for (const a of c.areas) {
    assert.equal(a.status, "lacuna", a.area);
    assert.match(a.note ?? "", /sem rota aos 20/i, a.area);
    assert.match(a.note ?? "", /candidat/i, a.area);
    assert.doesNotMatch(a.note ?? "", /não tem rota nem banco/i, a.area);
  }
  const gerais = area(240, "habilidades-gerais");
  assert.ok(gerais.stations.some(s => s.title === "Entre Contextos 20+" && s.candidate));
  // Lote de 20 anos do Dr. Jadson: Foco em Ação 20+ é Comportamento, não Conhecimentos.
  const comportamento = area(240, "comportamento");
  assert.ok(comportamento.stations.some(s => s.title === "Foco em Ação 20+" && s.candidate));
  const conhecimentos = area(240, "conhecimentos-gerais");
  assert.ok(!conhecimentos.stations.some(s => s.title === "Foco em Ação 20+"));
  // Candidata não vira cobertura em nenhuma faixa/área.
  for (const band of ANNUAL_BANDS) {
    const cc = buildCuradoria(band.minMonths)!;
    for (const a of cc.areas) {
      if (a.stations.some(s => s.candidate)) assert.equal(a.status, "lacuna", `${band.label}/${a.area}`);
    }
  }
});

test("curadoria: 4 anos — abertura é acolhimento e não cobre o social; quem cobre é a atividade autoral; História em três cenas é linguagem", () => {
  const gerais = area(48, "habilidades-gerais");
  const abertura = gerais.stations.find(s => s.title === "Combinar como responder");
  assert.ok(abertura?.opening, "a estação de abertura deve vir marcada como abertura");
  // A área social aos 4 anos é coberta pela observação direta criada em
  // 2026-12-15 (faz de conta a dois) — a abertura continua fora da cobertura.
  assert.equal(gerais.status, "coberta");
  assert.ok(gerais.stations.some(s => s.inRoute &&
    s.source === "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)"),
    "a cobertura social vem da atividade autoral de lacuna, não da abertura");
  assert.match(gerais.note ?? "", /abertura|acolhimento/i);
  assert.match(gerais.note ?? "", /não fecha a lacuna social/i);
  assert.ok(!gerais.stations.some(s => s.title === "História em três cenas"),
    "História em três cenas não pode cobrir habilidades gerais/sociais");
  const linguagem = area(48, "linguagem");
  assert.ok(linguagem.stations.some(s => s.title === "História em três cenas" && s.inRoute));
});

test("curadoria: 5 anos — precursor fonológico e nomeação de letra não são leitura; cópia não é escrita autônoma", () => {
  const leitura = area(60, "leitura");
  assert.equal(leitura.status, "nao-se-aplica");
  assert.match(leitura.note ?? "", /precursor fonológico/i);
  assert.match(leitura.note ?? "", /decodificação/i);
  // Os itens de rima/som inicial do banco contam como precursor em Linguagem.
  const linguagem = area(60, "linguagem");
  assert.ok(linguagem.stations.some(s => s.condensed && s.demand === "precursor-fonologico"));
  // Nomeação de letra conta em Reconhecimento visual, não em Leitura.
  const visual = area(60, "reconhecimento-visual");
  assert.ok(visual.stations.some(s => s.condensed && s.demand === "nomeacao-letra"));
  // Escrita aos 5: a única referência é cópia de palavra — declarada como cópia.
  const escrita = area(60, "escrita");
  assert.ok(escrita.stations.some(s => s.demand === "copia"));
  assert.match(escrita.note ?? "", /cópia/i);
  assert.match(escrita.note ?? "", /não é escrita autônoma/i);
});

test("curadoria: classificação por demanda — rima é precursor, nomear letra não é decodificar, ler texto é leitura", () => {
  const rima5 = itemsFor(5, "leitura").find(i => /rima/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("leitura", rima5, 5), "linguagem");
  const letra5 = itemsFor(5, "escrita").find(i => i.kind === "say")!;
  assert.equal(classifyCognitiveItem("escrita", letra5, 5), "reconhecimento-visual");
  const texto9 = itemsFor(9, "leitura").find(i => i.kind === "say")!;
  assert.equal(classifyCognitiveItem("leitura", texto9, 9), "leitura");
  const ditada7 = itemsFor(7, "escrita").find(i => i.kind === "build")!;
  assert.equal(classifyCognitiveItem("escrita", ditada7, 7), "escrita");
});

test("curadoria: motora tem subcampos grossa/fina separados e não é exame médico", () => {
  const m4 = area(48, "motora");
  assert.equal(m4.subareas?.find(s => s.id === "grossa")?.status, "coberta");
  assert.equal(m4.subareas?.find(s => s.id === "fina")?.status, "coberta");
  const m7 = area(84, "motora");
  assert.equal(m7.subareas?.find(s => s.id === "grossa")?.status, "coberta");
  // Desde 2026-12-15 a fina aos 7 é coberta pela atividade autoral de lacuna.
  assert.equal(m7.subareas?.find(s => s.id === "fina")?.status, "coberta");
  assert.match(m7.note ?? "", /não é exame médico/i);
  assert.match(renderCuradoriaText(84), /Motora fina:/);
});

test("curadoria: 'Mude a regra' registra demanda de flexibilidade — não é prova de conhecimentos gerais", () => {
  const conhecimentos = area(48, "conhecimentos-gerais");
  const mude = conhecimentos.stations.find(s => s.title === "Mude a regra");
  assert.ok(mude?.inRoute);
  assert.equal(mude?.demand, "flexibilidade");
  assert.match(conhecimentos.note ?? "", /flexibilidade/i);
  assert.match(conhecimentos.note ?? "", /decisão clínica/i);
});

test("curadoria: matriz completa renderiza as 19 faixas e declara lacunas sem prometer escore", () => {
  const matrix = curadoriaMatrix();
  assert.equal(matrix.length, 19);
  const text = renderCuradoriaText(48);
  assert.match(text, /Curadoria Amanda 60/);
  assert.match(text, /Linguagem/);
  assert.doesNotMatch(text, /escore|percentil|ponto de corte/i);
});

test("curadoria: sequência não é reconhecimento visual — a demanda do item manda (especificação §2)", () => {
  // "Qual número continua a sequência?" exige descobrir a regra, não parear.
  const seq = itemsFor(9, "visual").find(i => /continua a sequência/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("visual", seq, 9), "conhecimentos-gerais");
  // Excluir por categoria semântica é conhecimento, não discriminação visual.
  const exclui = itemsFor(6, "visual").find(i => /NÃO é fruta/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("visual", exclui, 6), "conhecimentos-gerais");
  // Analogia verbal é raciocínio verbal.
  const analogia = itemsFor(8, "visual").find(i => /usa LUVA/i.test(i.prompt))!;
  assert.equal(classifyCognitiveItem("visual", analogia, 8), "conhecimentos-gerais");
  // Nenhuma referência condensada de reconhecimento visual pode ser item de sequência.
  for (const band of ANNUAL_BANDS.filter(b => b.supported)) {
    const visual = area(band.minMonths, "reconhecimento-visual");
    for (const s of visual.stations) {
      assert.doesNotMatch(s.title, /continua a sequência|vem depois/i, `${band.label}: ${s.title}`);
    }
  }
});

test("curadoria: consequência honesta — visual genuíno some do banco aos 9–19 (lacuna) e conhecimentos 15–17 ganha o raciocínio", () => {
  // Lacuna em TODAS as faixas 9–19: o que o banco chamava de "visual" nessas
  // idades é sequência, categoria ou raciocínio verbal. Pareamento genuíno
  // (igualar, tocar na cor/forma, contar formas mostradas) segue condensado
  // até os 8 anos.
  for (const anos of [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]) {
    assert.equal(area(anos * 12, "reconhecimento-visual").status, "lacuna", `${anos} anos`);
  }
  // Pareamento genuíno segue coberto onde o banco o tem (2–8 anos).
  for (const anos of [4, 6, 8]) {
    assert.notEqual(area(anos * 12, "reconhecimento-visual").status, "lacuna", `${anos} anos`);
  }
  for (const anos of [15, 16, 17]) {
    const cg = area(anos * 12, "conhecimentos-gerais");
    assert.equal(cg.status, "coberta-condensada", `${anos} anos`);
    assert.ok(cg.stations.some(s => s.condensed && s.demand === "raciocinio-verbal"), `${anos} anos`);
  }
});
