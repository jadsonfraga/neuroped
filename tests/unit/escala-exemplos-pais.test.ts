import assert from "node:assert/strict";
import {
  interactiveScales,
  getInteractiveScale as getRunnerScale,
} from "../../client/src/data/interactiveScales.ts";
import {
  interactiveScaleItems,
  getInteractiveScale as getGenericItemScale,
} from "../../client/src/data/interactiveScaleItems.ts";
import { allScales } from "../../client/src/data/scaleFilter.ts";
import {
  ESCALA_EXEMPLOS_PAIS_ATIVO,
  EXEMPLOS_PAIS_SISTEMA_A,
  EXEMPLOS_PAIS_SISTEMA_B,
} from "../../client/src/data/escalaExemplosPais.ts";
import { getRemoteScaleDescriptor } from "../../shared/remoteScaleCatalog.ts";

// ============================================================
// Camada aditiva de exemplos para pais (ordem do titular,
// 21/12/2026). Garantias:
//  (a) toda pergunta de relato dos pais do recorte tem exemplo;
//  (b) a camada NÃO altera instrumento algum: textos, opções,
//      escores e exemplos pré-existentes saem dos getters
//      byte a byte iguais aos registros-fonte;
//  (c) o conteúdo respeita as travas editoriais (sem sugerir
//      resposta, sem "é sinal de", sem alarme).
// ============================================================

assert.equal(ESCALA_EXEMPLOS_PAIS_ATIVO, true, "flag da camada ligada");

// Escalas de autorrelato do cuidador sobre si mesmo — fora do
// recorte (perguntas sobre a criança). PHQ-9 e EPDS têm item de
// ideação de autolesão: sem exemplo prático sem revisão clínica.
const FORA_DO_RECORTE = new Set([
  "phq9-cuidador",
  "gad7-cuidador",
  "epds",
  "na-sobrecarga-cuidador",
  "na-apoio-rede-cuidador",
]);

const PADROES_PROIBIDOS = [
  /resposta certa/i,
  /é sinal de/i,
  /sinal de autismo/i,
  /sinal de tdah/i,
  /procure ajuda urgente/i,
  /marque a opção/i,
];

function conferirConteudo(escalaId: string, indice: number, texto: string) {
  assert.ok(
    texto.trim().length >= 60 && texto.length <= 700,
    `${escalaId}[${indice}]: exemplo fora da faixa de tamanho (${texto.length})`,
  );
  assert.doesNotMatch(texto, /^\s*Ex\.:/i, `${escalaId}[${indice}]: não deve começar com "Ex.:" (a tela já rotula)`);
  for (const padrao of PADROES_PROIBIDOS) {
    assert.doesNotMatch(texto, padrao, `${escalaId}[${indice}]: padrão proibido ${padrao}`);
  }
}

// ---------- Sistema A (interactiveScales) ----------
const RECORTE_A = ["q-chat-10", "psc17", "ari"];
assert.deepEqual(
  Object.keys(EXEMPLOS_PAIS_SISTEMA_A).sort(),
  [...RECORTE_A].sort(),
  "Sistema A: camada cobre exatamente as escalas de relato dos pais do runner/remoto",
);
for (const id of RECORTE_A) {
  const fonte = interactiveScales[id];
  assert.ok(fonte, `${id} existe no registro-fonte`);
  const esperado = new Set(
    fonte.items
      .map((item, i) => (item.example && item.example.trim() ? -1 : i))
      .filter((i) => i >= 0),
  );
  const camada = EXEMPLOS_PAIS_SISTEMA_A[id];
  assert.deepEqual(
    new Set(Object.keys(camada).map(Number)),
    esperado,
    `${id}: índices da camada = itens sem exemplo na fonte`,
  );
  for (const [idx, texto] of Object.entries(camada)) {
    assert.ok(Number(idx) < fonte.items.length, `${id}[${idx}]: índice dentro dos limites`);
    conferirConteudo(id, Number(idx), texto);
  }
  // Getter mesclado: tudo com exemplo, instrumento intacto.
  const mesclada = getRunnerScale(id);
  assert.ok(mesclada);
  assert.equal(mesclada.items.length, fonte.items.length, `${id}: contagem de itens preservada`);
  mesclada.items.forEach((item, i) => {
    assert.ok(item.example && item.example.trim(), `${id}[${i}]: item com exemplo após a mescla`);
    assert.equal(item.text, fonte.items[i].text, `${id}[${i}]: texto do item intacto`);
    assert.deepEqual(item.options, fonte.items[i].options, `${id}[${i}]: opções intactas`);
  });
}
// Superfície da família (questionário remoto): descritor com exemplos.
for (const id of RECORTE_A) {
  const descritor = getRemoteScaleDescriptor(id);
  assert.ok(descritor, `descritor remoto de ${id}`);
  descritor.items.forEach((item, i) => {
    assert.ok(item.example && item.example.trim(), `remoto ${id}[${i}]: exemplo presente para a família`);
  });
}
// Escala fora da camada sai do getter com a MESMA referência (nada muda).
assert.equal(
  getRunnerScale("viking-speech"),
  interactiveScales["viking-speech"],
  "escala clínica fora da camada: referência idêntica, zero efeito",
);

// ---------- Sistema B (interactiveScaleItems) ----------
const catalogo = new Map(allScales.map((s) => [s.id, s]));
type ItemB = string | { text: string; example?: string };
const achatar = (def: (typeof interactiveScaleItems)[string]): ItemB[] =>
  def.domains.flatMap((d) => d.items) as ItemB[];
const semExemplo = (item: ItemB) =>
  typeof item === "string" || !(item.example && item.example.trim());

// Recorte esperado, derivado do catálogo: respondente SOMENTE pais,
// fora as exclusões registradas — todo item sem exemplo entra.
const esperadoB = new Map<string, Set<number>>();
for (const [id, def] of Object.entries(interactiveScaleItems)) {
  const entrada = catalogo.get(id);
  if (!entrada) continue;
  if (!(entrada.respondente.length === 1 && entrada.respondente[0] === "pais")) continue;
  if (FORA_DO_RECORTE.has(id)) continue;
  const faltantes = new Set(
    achatar(def)
      .map((item, i) => (semExemplo(item) ? i : -1))
      .filter((i) => i >= 0),
  );
  if (faltantes.size) esperadoB.set(id, faltantes);
}
assert.deepEqual(
  Object.keys(EXEMPLOS_PAIS_SISTEMA_B).sort(),
  [...esperadoB.keys()].sort(),
  "Sistema B: camada cobre exatamente as escalas somente-pais do recorte com itens sem exemplo",
);
let totalB = 0;
for (const [id, faltantes] of esperadoB) {
  const camada = EXEMPLOS_PAIS_SISTEMA_B[id];
  assert.deepEqual(
    new Set(Object.keys(camada).map(Number)),
    faltantes,
    `${id}: índices da camada = itens sem exemplo na fonte`,
  );
  for (const [idx, texto] of Object.entries(camada)) {
    conferirConteudo(id, Number(idx), texto);
    totalB++;
  }
  // Getter mesclado: cobertura total e instrumento intacto.
  const fonte = interactiveScaleItems[id];
  const mesclada = getGenericItemScale(id);
  assert.ok(mesclada);
  const itensFonte = achatar(fonte);
  const itensMesclados = achatar(mesclada);
  assert.equal(itensMesclados.length, itensFonte.length, `${id}: contagem de itens preservada`);
  assert.deepEqual(mesclada.labels, fonte.labels, `${id}: rótulos de resposta intactos`);
  itensMesclados.forEach((item, i) => {
    const original = itensFonte[i];
    const textoOriginal = typeof original === "string" ? original : original.text;
    const textoMesclado = typeof item === "string" ? item : item.text;
    assert.equal(textoMesclado, textoOriginal, `${id}[${i}]: texto do item intacto`);
    const exemploOriginal = typeof original === "string" ? undefined : original.example;
    const exemploMesclado = typeof item === "string" ? undefined : item.example;
    if (exemploOriginal && exemploOriginal.trim()) {
      assert.equal(exemploMesclado, exemploOriginal, `${id}[${i}]: exemplo pré-existente NUNCA é sobrescrito`);
    } else {
      assert.ok(exemploMesclado && exemploMesclado.trim(), `${id}[${i}]: item do recorte com exemplo após a mescla`);
    }
  });
}
assert.ok(totalB >= 700, `Sistema B: cobertura ampla (${totalB} exemplos)`);

// Escala clínica fora da camada: referência idêntica.
const foraDaCamada = Object.keys(interactiveScaleItems).find(
  (id) => !EXEMPLOS_PAIS_SISTEMA_B[id],
);
assert.ok(foraDaCamada);
assert.equal(
  getGenericItemScale(foraDaCamada),
  interactiveScaleItems[foraDaCamada],
  "escala fora da camada: referência idêntica, zero efeito",
);

console.log(
  `✓ exemplos para pais: Sistema A ${RECORTE_A.length} escalas, Sistema B ${esperadoB.size} escalas/${totalB} exemplos — cobertura total do recorte, instrumentos intactos`,
);
