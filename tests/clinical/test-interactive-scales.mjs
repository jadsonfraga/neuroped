// @ts-check
/**
 * test-interactive-scales.mjs — Auditoria travada das escalas INTERATIVAS.
 *
 * Garante que toda escala interativa (acervo "runner" interactiveScales + acervo
 * de itens interactiveScaleItems) ABRE, PONTUA e tem FAIXAS coerentes:
 *  - tem itens respondíveis (≥1 item; opções suficientes);
 *  - o escore é calculável e limitado;
 *  - as faixas de interpretação cobrem TODO o intervalo possível, sem buraco;
 *  - o id existe no catálogo / em allScales (logo /generic-scale/:id renderiza
 *    a aplicação, nunca "escala não encontrada").
 *
 * Falha (exit 1) em qualquer violação — trava contra regressão clínica.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..", "..");
const imp = (rel) => import(pathToFileURL(resolve(repoRoot, rel)).href);

const {
  allScales,
  allScalesComFichas,
  EXPECTED_INTERACTIVE_ITEM_COUNTS,
  getDeliveredInteractiveItemCount,
} = await imp("client/src/data/scaleFilter.ts");
const { mergeFilterableCatalog } = await imp("client/src/data/filterableCatalog.ts");
const { aplicacaoInterativaLiberada } = await imp("client/src/data/advancedFilterLogic.ts");
const { interactiveScales, maxScoreOf } = await imp("client/src/data/interactiveScales.ts");
const itemsMod = await imp("client/src/data/interactiveScaleItems.ts");
const interactiveScaleItems = itemsMod.interactiveScaleItems ?? itemsMod.default ?? {};

const allIds = new Set(allScales.map((s) => s.id));
const catalogIds = new Set(mergeFilterableCatalog(allScales).map((s) => s.id));
const incompleteIds = new Set(
  Object.entries(EXPECTED_INTERACTIVE_ITEM_COUNTS)
    .filter(([id, expected]) => getDeliveredInteractiveItemCount(id) !== expected)
    .map(([id]) => id),
);

let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) { failures++; console.error(`  ❌ ${msg}`); }
}
function head(t) { console.log(`\n=== ${t} ===`); }

// ---------- A) Acervo RUNNER (interactiveScales) — bandas {min,max} ----------
head("A) Runner (interactiveScales) — itens, escore e faixas contíguas");
const runnerEntries = Object.entries(interactiveScales);
ok(runnerEntries.length > 0, "registro runner não-vazio");
for (const [id, def] of runnerEntries) {
  ok(Array.isArray(def.items) && def.items.length >= 1, `${id}: tem ≥1 item`);
  ok(def.items.every((it) => Array.isArray(it.options) && it.options.length >= 2), `${id}: todo item tem ≥2 opções`);
  ok(def.items.every((it) => it.options.every((o) => Number.isFinite(o.value))), `${id}: toda opção tem valor numérico`);

  const max = maxScoreOf(def);
  // Escore mínimo possível = soma do menor valor de cada item (pode ser >0 em
  // escalas de NÍVEL, ex.: Viking/MACS/BFMF começam no nível I = 1).
  const min = def.items.reduce((acc, it) => acc + Math.min(...it.options.map((o) => o.value)), 0);
  ok(max > min, `${id}: escore máximo > mínimo (${min}..${max})`);

  // Faixas cobrem [min, max] de forma contígua e completa.
  const bands = [...def.bands].sort((a, b) => a.min - b.min);
  ok(bands.length >= 1, `${id}: tem ≥1 faixa`);
  ok(bands.every((b) => b.min <= b.max), `${id}: toda faixa tem min ≤ max`);
  ok(bands[0].min === min, `${id}: primeira faixa começa no escore mínimo (${min})`);
  ok(bands[bands.length - 1].max >= max, `${id}: última faixa cobre o escore máximo (${bands[bands.length - 1].max} ≥ ${max})`);
  let contiguous = true;
  for (let i = 1; i < bands.length; i++) if (bands[i].min !== bands[i - 1].max + 1) contiguous = false;
  ok(contiguous, `${id}: faixas contíguas (sem buraco/sobreposição)`);
  ok(bands.every((b) => b.risk && b.description && b.tone), `${id}: toda faixa tem rótulo, descrição e tom`);

  // Aplicações parciais permanecem documentadas, mas são bloqueadas até que
  // todos os itens autoritativos existam. As demais precisam abrir no catálogo.
  if (incompleteIds.has(id)) {
    ok(!allIds.has(id), `${id}: aplicação parcial não é oferecida como completa`);
  } else {
    ok(catalogIds.has(id) || allIds.has(id) || id === "faces", `${id}: existe no catálogo/allScales (abre via rota)`);
  }
}

// ---------- B) Acervo de ITENS (interactiveScaleItems) — bandas {minPct} ----------
head("B) Acervo de itens (interactiveScaleItems) — itens, opções e faixas %");
const itemEntries = Object.entries(interactiveScaleItems);
ok(itemEntries.length > 0, "acervo de itens não-vazio");
const orphans = [];
for (const [id, def] of itemEntries) {
  const totalItems = (def.domains ?? []).reduce((acc, d) => acc + (d.items?.length ?? 0), 0);
  ok(totalItems >= 1, `${id}: tem ≥1 item (em ${def.domains?.length ?? 0} domínios)`);
  ok((def.domains ?? []).every((d) => Array.isArray(d.items) && d.items.length >= 1), `${id}: todo domínio tem ≥1 item`);
  // Cada item de escolha precisa de ≥2 opções: as da escala ou as próprias do item
  // (ex.: EPDS). Itens de texto (ex.: dias no PedMIDAS) não usam opções.
  const allItems = (def.domains ?? []).flatMap((d) => d.items ?? []);
  const choiceOptions = allItems
    .filter((it) => typeof it === "string" || it.responseType !== "text")
    .map((it) => (typeof it !== "string" && Array.isArray(it.options) && it.options.length ? it.options : def.labels));
  ok(choiceOptions.every((opts) => Array.isArray(opts) && opts.length >= 2), `${id}: ≥2 opções de resposta em todo item de escolha`);
  ok(allItems.every((it) => typeof it === "string" || !it.options || !it.optionPoints || it.optionPoints.length === it.options.length), `${id}: pontos por item casam com as opções do item`);
  if (def.optionPoints) ok(def.optionPoints.length === def.labels.length, `${id}: optionPoints casa com labels`);

  ok(Array.isArray(def.bands) && def.bands.length >= 1, `${id}: tem ≥1 faixa de interpretação`);
  ok(def.bands.every((b) => b.minPct >= 0 && b.minPct <= 100), `${id}: minPct ∈ [0,100]`);
  ok(Math.min(...def.bands.map((b) => b.minPct)) === 0, `${id}: faixa mínima começa em 0% (cobre qualquer escore)`);
  ok(def.bands.every((b) => b.classification && b.description), `${id}: toda faixa tem classificação e descrição`);

  // INVARIANTE CRÍTICO: toda escala SELECIONÁVEL no filtro precisa abrir como
  // aplicação. Se está no catálogo, tem de estar em allScales (senão
  // /generic-scale/:id mostra "não encontrada"). Defs cujo id não está no
  // catálogo são órfãs (não selecionáveis, não alcançáveis) — apenas reportadas.
  if (catalogIds.has(id)) {
    ok(allIds.has(id), `${id}: SELECIONÁVEL e abre como aplicação (existe em allScales)`);
  } else if (!allIds.has(id) && !incompleteIds.has(id)) {
    orphans.push(id);
  }
}
if (orphans.length) {
  console.log(`  ⚠️  ${orphans.length} definições órfãs (id fora do catálogo/allScales) — dados mortos, não selecionáveis. Ex.: ${orphans.slice(0, 8).join(", ")}`);
}

// ---------- B.1) Contrato clínico EJIA-15 ----------
head("B.1) EJIA-15 — contrato autoral longitudinal");
const ejia = interactiveScaleItems["ejia-15"];
ok(!!ejia, "ejia-15: definição interativa existe");
if (ejia) {
  const ejiaDomainSizes = ejia.domains.map((d) => d.items.length);
  const ejiaTotal = ejiaDomainSizes.reduce((sum, n) => sum + n, 0);
  ok(ejiaTotal === 15, `ejia-15: exatamente 15 itens (= ${ejiaTotal})`);
  ok(
    JSON.stringify(ejiaDomainSizes) === JSON.stringify([6, 4, 2, 2, 1]),
    `ejia-15: domínios preservam 6/4/2/2/1 (= ${ejiaDomainSizes.join("/")})`,
  );
  ok(
    JSON.stringify(ejia.optionPoints) === JSON.stringify([0, 1, 2, 3]),
    "ejia-15: pontuação por item é 0–3",
  );
  ok(
    ejia.bands.length === 1 && ejia.bands[0].minPct === 0,
    "ejia-15: não cria cutoff transversal de gravidade",
  );
  ok(
    ejia.bands[0].description.includes("basal") &&
      ejia.bands[0].description.includes("não são critérios psicométricos validados"),
    "ejia-15: interpretação deixa explícito o uso longitudinal e não validado",
  );
  ok(allIds.has("ejia-15"), "ejia-15: disponível no catálogo aplicável");
}

// ---------- C) Cobertura ----------
head("C) Cobertura no filtro");
const interactiveInCatalog = new Set(
  [...runnerEntries.map(([id]) => id), ...itemEntries.map(([id]) => id)].filter((id) => catalogIds.has(id))
);
console.log(`  runner=${runnerEntries.length} | acervo=${itemEntries.length} | interativas no catálogo=${interactiveInCatalog.size}`);
ok(interactiveInCatalog.size >= 100, `≥100 escalas interativas selecionáveis no filtro (=${interactiveInCatalog.size})`);
const priorityClinicalPack = [
  "engel", "bears", "flacc", "rflacc", "comfort-b", "bars", "uku",
  "psc17", "erc", "hine", "catclams", "fas-fluencia", "bisq", "nddie", "scas", "fas-pr", "ejia-15",
];
for (const id of priorityClinicalPack) {
  ok(interactiveInCatalog.has(id), `${id}: pacote prioritario abre como escala preenchivel`);
}

head("D) Contratos de extensão — parciais nunca aparecem como completos");
for (const [id, expected] of Object.entries(EXPECTED_INTERACTIVE_ITEM_COUNTS)) {
  const delivered = getDeliveredInteractiveItemCount(id);
  const documented = allScalesComFichas.find((scale) => scale.id === id);
  ok(!!documented, `${id}: instrumento parcial permanece documentado`);
  if (delivered !== expected) {
    ok(documented?.implementationStatus === "metadata_only", `${id}: marcado metadata_only (${delivered}/${expected})`);
    ok(!allIds.has(id), `${id}: bloqueado no catálogo aplicável (${delivered}/${expected})`);
    ok(!aplicacaoInterativaLiberada(documented), `${id}: página não abre aplicação pontuável (${delivered}/${expected})`);
  }
}
for (const id of priorityClinicalPack) {
  const documented = allScalesComFichas.find((scale) => scale.id === id);
  ok(aplicacaoInterativaLiberada(documented), `${id}: instrumento completo continua abrindo a aplicação`);
}
// A página precisa consultar o MESMO contrato antes dos dois acervos (runner e
// itens); sem isso, /generic-scale/:id de um parcial voltaria a pontuar.
const pageSrc = readFileSync(resolve(repoRoot, "client/src/pages/generic-scale.tsx"), "utf8");
ok(/const aplicacaoLiberada = aplicacaoInterativaLiberada\(scale\)/.test(pageSrc), "generic-scale: consulta aplicacaoInterativaLiberada(scale)");
ok(/runnerDef = aplicacaoLiberada \? getInteractiveRunnerScale\(scaleId\)/.test(pageSrc), "generic-scale: runner condicionado ao contrato");
ok(/itemDef = aplicacaoLiberada \? getInteractiveItemScale\(scaleId\)/.test(pageSrc), "generic-scale: acervo de itens condicionado ao contrato");

console.log(`\n${"=".repeat(48)}`);
if (failures === 0) {
  console.log(`✅ INTERATIVAS OK — ${checks} verificações passaram.`);
  process.exit(0);
} else {
  console.error(`❌ INTERATIVAS FALHOU — ${failures}/${checks} verificações falharam.`);
  process.exit(1);
}
