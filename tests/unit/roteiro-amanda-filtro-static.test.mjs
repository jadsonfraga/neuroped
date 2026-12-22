// Contrato estático do Roteiro da Amanda (v2) no Filtro de Escalas:
// (a) o painel está montado no topo da página do Filtro, logo após o header e
//     antes das métricas, com as 9 seções do roteiro e o portão de perfil
//     dentro do componente; nasce recolhido por padrão (Lote B da Missão
//     Visual V2 — a ferramenta vem primeiro, item H2 da Régua V2) e abre
//     inteiro pelo botão "Mostrar roteiro";
// (b) varredura de client/src: só a página do Filtro importa o painel —
//     nenhuma tela de criança, família ou pública o referencia;
// (c) os marcos do motor do Filtro seguem intactos e o teste está encadeado
//     em test:filter (roda no verify).
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const engine = readFileSync("client/src/pages/filtro-engine.tsx", "utf8");
const panel = readFileSync("client/src/components/RoteiroAmandaPanel.tsx", "utf8");

// (a) Montagem no topo do Filtro: import + uso após o </header>, antes das métricas.
assert.ok(
  engine.includes('import { RoteiroAmandaPanel } from "@/components/RoteiroAmandaPanel";'),
  "filtro-engine deve importar RoteiroAmandaPanel",
);
const idxHeaderClose = engine.indexOf("</header>");
const idxPanelUse = engine.indexOf("<RoteiroAmandaPanel />");
const idxMetrics = engine.indexOf('aria-label="Métricas do filtro"');
assert.ok(idxHeaderClose >= 0, "header do filtro não encontrado");
assert.ok(idxPanelUse > idxHeaderClose, "painel deve ser montado logo após o </header>");
assert.ok(idxMetrics > idxPanelUse, "painel deve ficar antes das métricas do filtro");

// (a) As 9 seções do roteiro e as frases-guia da v2.
const sections = [
  "Regra de bolso",
  "Antes de começar (toda criança, toda vez)",
  "A rotina de 5 minutos",
  "Onde você está na jornada",
  "Escolha pela idade (primeiro passo)",
  "Escolha pela queixa (caminho curto)",
  "Alertas (fora da fila, sempre)",
  "Fechamento de cada tarefa (um status só)",
  "Limites (não negociáveis)",
];
for (const title of sections) {
  assert.ok(panel.includes(title), `painel deve conter a seção: ${title}`);
}
const guidePhrases = [
  "Uma pergunta clínica",
  "Acesso auditivo e visual confirmados",
  "Fase Pré",
  "Fase Sala",
  "SAMU 192",
  "BoaConsulta é a fonte oficial",
  "Nem pontuação nem preferência de tela",
  "ofertada sem registro",
  "apresentada sem desfecho",
  "sem oportunidade (motivo)",
  "conduza, registre, não interprete",
];
for (const phrase of guidePhrases) {
  assert.ok(panel.includes(phrase), `painel deve conter a frase-guia: ${phrase}`);
}

// (a) Portão de perfil dentro do componente: papéis de condução + modo local,
//     nasce recolhido a cada entrada (useState(false) — Lote B da Missão
//     Visual V2: a ferramenta vem primeiro e o guia abre por um toque) e some
//     por completo fora do portão (return null) — reader/visitor nunca veem.
assert.ok(panel.includes('from "@/contexts/AuthContext"'), "painel deve usar useAuth");
assert.ok(panel.includes("useAuth()"), "painel deve ler a sessão via useAuth()");
assert.ok(
  panel.includes('const ROTEIRO_ROLES = ["admin", "professional", "operator"] as const;'),
  "portão deve listar exatamente admin | professional | operator",
);
assert.ok(panel.includes('accessMode !== "local"'), "portão deve considerar o modo local da clínica");
assert.ok(panel.includes("return null"), "fora do portão o painel não renderiza nada");
assert.ok(panel.includes("useState(false)"), "painel nasce recolhido a cada entrada na tela (guia a um toque, ferramenta primeiro)");
assert.ok(!panel.includes("useState(true)"), "painel não pode voltar a nascer aberto (empurra a ferramenta para fora do 1º viewport)");
assert.ok(
  panel.includes('data-testid="roteiro-amanda-panel"'),
  "painel deve expor data-testid estável",
);

// (b) Varredura: quem importa/referencia o painel em client/src.
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (/\.(tsx?|mts|cts)$/.test(entry)) out.push(path);
  }
  return out;
}
const importers = walk("client/src").filter((file) =>
  readFileSync(file, "utf8").includes("RoteiroAmandaPanel"),
);
assert.deepEqual(
  importers.sort(),
  ["client/src/components/RoteiroAmandaPanel.tsx", "client/src/pages/filtro-engine.tsx"],
  "só o componente e a página do Filtro podem referenciar o painel",
);

// (c) Marcos do motor do Filtro intactos (o painel é aditivo: não altera
//     lógica, polaridade nem resultados).
const engineMarkers = [
  'from "@/lib/scaleSearch"',
  "searchScaleCatalog(matches.map((m) => m.scale), query)",
  "computeFilterFacetCounts(catalog, filterContext",
  "readFilterUrlState({",
  'data-filter-pilot-header',
  'data-testid="filter-autocomplete"',
  'data-testid="filter-empty-diagnosis"',
];
for (const marker of engineMarkers) {
  assert.ok(engine.includes(marker), `marco do motor do Filtro ausente: ${marker}`);
}

// (c) Encadeamento no CI: test:filter roda este contrato.
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
assert.ok(
  pkg.scripts["test:filter"].includes("tests/unit/roteiro-amanda-filtro-static.test.mjs"),
  "test:filter deve rodar o contrato do Roteiro da Amanda",
);

console.log("✓ contrato estático do Roteiro da Amanda fixo no Filtro de Escalas");
