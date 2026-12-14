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

test("curadoria: 2 anos — linguagem só via substituição DIRECT-5 existente (Comando simples); visual coberto na rota", () => {
  const linguagem = area(24, "linguagem");
  assert.equal(linguagem.status, "via-substituicao");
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

test("curadoria: motora aos 7 — grossa na rota, fina segue lacuna declarada na nota (sem inventar estação)", () => {
  const motora = area(84, "motora");
  assert.equal(motora.status, "coberta");
  assert.ok(motora.stations.some(s => s.inRoute && s.source === "Observação Motora"));
  assert.match(motora.note ?? "", /fina/);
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
  assert.equal(classifyCognitiveItem("visual", itemsFor(9, "visual")[0], 9), "reconhecimento-visual");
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

test("curadoria: matriz completa renderiza as 19 faixas e declara lacunas sem prometer escore", () => {
  const matrix = curadoriaMatrix();
  assert.equal(matrix.length, 19);
  const text = renderCuradoriaText(48);
  assert.match(text, /Curadoria Amanda 60/);
  assert.match(text, /Linguagem/);
  assert.doesNotMatch(text, /escore|percentil|ponto de corte/i);
});
