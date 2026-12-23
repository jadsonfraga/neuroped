import "./filter-visual-pilot.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { loadNeuropsychRegistry } from "@/lib/neuropsychRegistry";
import {
  Activity,
  ArrowRight,
  Award,
  Baby,
  BookOpen,
  Brain,
  ClipboardCheck,
  Clock,
  History,
  FileDown,
  Filter,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  Medal,
  MessageCircle,
  Moon,
  Pill,
  RotateCcw,
  School,
  Search,
  ShieldAlert,
  Star,
  Table,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Mascote } from "@/components/Mascote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FilterAgeInputs } from "@/components/FilterAgeInputs";
import { idadeCorrigidaEnabled } from "@shared/correctedAge";
import { FilterReportInput } from "@/components/FilterReportInput";
import { RoteiroAmandaPanel } from "@/components/RoteiroAmandaPanel";
import { SocialMindEntry } from "@/components/SocialMindEntry";
import { applyCorrectedFilterAge, resolveFilterAge, inferComplaintIds, analyzeComplaintMentions, filterComplaintOptions, parseFilterQueryIntent, type ExactFilterAge, type FilterQueryRespondent } from "@/lib/filterClinicalInput";
import {
  searchScaleCatalog,
  suggestSearchCorrections,
  describeSearchHit,
  highlightSegments,
  highlightTermsOf,
  type ScaleSearchHit,
} from "@/lib/scaleSearch";
import { computeFilterFacetCounts, diagnoseEmptyResult, withinTimeBudget, TIME_BUCKETS } from "@/lib/filterDiagnostics";
import { readFilterUrlState, sameFilterUrlState, writeFilterUrlState } from "@/lib/filterUrlState";
import { buildAutocomplete, moveActiveIndex, type AutocompleteItem } from "@/lib/filterAutocomplete";
import { clearFilterRecents, loadFilterRecents, recordFilterRecent, type FilterRecentItem } from "@/lib/filterRecents";
import { loadFilterFavorites, toggleFilterFavorite } from "@/lib/filterFavorites";
import { inferSignalIds } from "@/lib/filterSignalInference";
import { formatScaleAgeRange } from "@/lib/scaleAgeRange";
import { getScaleScoringDisplay } from "@/lib/scaleScoringDisplay";
import { parseScaleMinutes } from "@/lib/scaleTime";
import { classifyRecommendationAgeFit, formatRecommendationAgeRange } from "@/data/recommendationAgeFit";
import { DirectTestsRecommender } from "@/components/DirectTestsRecommender";
import { ParentTestsRecommender } from "@/components/ParentTestsRecommender";
import { OPBRecommendationCards } from "@/components/OPBRecommendationCards";
import { AssessmentPlanCard } from "@/components/AssessmentPlanCard";
import {
  allScales,
  faixasEtarias,
  queixas,
  QUEIXA_COOCORRENCIA,
  type ScaleEntry,
} from "@/data/scaleFilter";
import { INTERACTIVE_SCALE_IDS } from "@/data/interactiveScaleIds.generated";
import { norm, guessQueixas, guessRespondente } from "@/data/queixaMapping";
import { mergeFilterableCatalog } from "@/data/filterableCatalog";
import { matchSocialMindDiscovery } from "@/data/socialMindDiscovery";
import { noCostWorldScales } from "@/data/noCostWorldScales";
import { parseAgeRangeMonths } from "@/lib/ageRangeParse";
import type {
  QueixaAgeRecommendations,
  RecommendationOPB,
} from "@/data/filterRecommendationsOPB";
import { getClinicalTiers } from "@/data/clinicalRanking";
import { resolveSpecificClinicalContext, selectSpecificClinicalChoices, type SpecificClinicalPurpose } from "@/data/filterSpecificChoice";
import { selectCuratedTiers, selectPodiumDetailed } from "@/data/filterPodium";
import { auditPodium, type MedalAudit, type PodiumMedalKey } from "@/data/filterPodiumAudit";
import { opbParentCopy } from "@/data/opbParentCopy";
import { PopularSymptomPicker } from "@/components/PopularSymptomPicker";
import { getFilterSignalLabels, getValidFilterSignalIds } from "@/data/filterSignalState";
import {
  filterScalesWithClinicalRescue,
  getBroadbandFallback,
  generateContextualRecommendation,
  getImplementationStatus,
  isAcuteRiskContext,
  SAFE_EMPTY_MESSAGE,
  type FilterContext,
  type RefinedScaleMatch,
} from "@/data/advancedFilterLogic";
import { haptic } from "@/lib/haptic";
import { softTap, softTick } from "@/lib/softSounds";
import {
  buildFilterCsv,
  buildFilterPdf,
  downloadBlob,
  type FilterExportRow,
  type FilterExportMeta,
} from "@/lib/filterExport";
import {
  saveFilterPreferences,
} from "@/lib/filterPreferences";
import {
  clearFilterSessionState,
  loadFilterSessionState,
  parseFilterSessionState,
  saveFilterSessionState,
} from "@/lib/filterSessionState";

type Slot =
  | "Ouro"
  | "Prata"
  | "Bronze"
  | "Teste Direto"
  | "Questionário Escolar"
  | "Satisfação Medicação";
/** Liga o rótulo visível da vaga à chave da auditoria do pódio (filterPodiumAudit). */
const PODIUM_SLOT_KEY: Partial<Record<Slot, PodiumMedalKey>> = {
  Ouro: "ouro",
  Prata: "prata",
  Bronze: "bronze",
  "Teste Direto": "direct",
  "Questionário Escolar": "school",
};
/** O filtro mostra somente instrumentos que abrem integralmente no app (decisão de 15/10/2026). */
type AvailabilityMode = "complete";
type Tier = "ouro" | "prata" | "bronze";
type Row =
  | [
      number,
      string,
      string,
      string,
      string,
      string,
      "Ouro" | "Prata" | "Bronze",
      "embed" | "permission" | "link",
    ]
  | [
      number,
      string,
      string,
      string,
      string,
      string,
      "Ouro" | "Prata" | "Bronze",
      "embed" | "permission" | "link",
      string, // score — sistema de escore (referência)
      string, // cutoff — pontos de corte (referência)
      string, // diagnose — diagnóstico-alvo da escala
      string, // sintomas — sinais/sintomas-alvo separados por "|"
      string, // queixas — ids de queixa canônicos separados por "|"
      string, // pubmed — URL da referência PubMed
    ];

// Servido pela PRÓPRIA origem (client/public/data/ entra no build). Antes isto
// apontava para raw.githubusercontent.com: um app clínico offline-first buscando
// catálogo num host de terceiro a cada carga do filtro — falha sem rede, vaza o
// IP do usuário para o GitHub, e o navegador registra erro de console quando a
// requisição falha (reprovava a auditoria errors-in-console e derrubava
// best-practices para 96). A cópia local tem as mesmas 100 linhas e a mesma
// version; só troca travessão por hífen na faixa etária, e ageMonths aceita [–-].
// Fonte única: data/neuroped_escalas_neuropsiquiatria_infantil_100.json, servido
// só com login (ver @/lib/neuropsychRegistry; curadoria de 15/12/2026).
// EUSM-10 agora vive no catálogo canônico (filterableCatalog, id "eusm10") — sem
// duplicata. CORE_FILTERABLE_CATALOG já o inclui.
const CORE_FILTERABLE_CATALOG = mergeFilterableCatalog(allScales);

// Conjunto canônico de ids que abrem como ficha técnica via catch-all
// (/generic-scale/:id renderiza qualquer escala de allScales — página real).
const ALL_SCALE_IDS = new Set(allScales.map((s) => s.id));

/**
 * Rota REAL para a qual uma escala abre (página renderizada de verdade):
 *  1. appRoute dedicado (validado contra App.tsx pelo guard audit:data — ROUTE_404);
 *  2. ficha técnica /generic-scale/:id quando o id existe em allScales (catch-all);
 *  3. catálogo mundial /escalas-neuropsiquiatria para escalas "world-*".
 * Retorna null quando a escala NÃO abre em lugar nenhum (deve sair do filtro).
 */
function resolveAppRoute(scale: ScaleEntry): string | null {
  if (scale.appRoute) return scale.appRoute;
  if (ALL_SCALE_IDS.has(scale.id)) return `/generic-scale/${scale.id}`;
  if (scale.id.startsWith("world-")) return "/escalas-neuropsiquiatria";
  return null;
}

// ids que renderizam APLICAÇÃO INTERATIVA real em /generic-scale/:id
// (itens respondíveis + cálculo de escore) — ver generic-scale.tsx. Inclui os
// Manifesto leve gerado dos dois acervos interativos. Importar os objetos
// completos aqui adicionava quase 2 MB de JavaScript à abertura do filtro.

// Rota dedicada = página implementada de verdade (ex.: /mchat, /asq3), NÃO o
// catch-all /generic-scale/:id (que pode ser só ficha técnica) nem o catálogo
// mundial.
function hasDedicatedRoute(scale: ScaleEntry): boolean {
  const r = scale.appRoute;
  return (
    !!r &&
    !r.startsWith("/generic-scale/") &&
    r !== "/escalas-neuropsiquiatria" &&
    r !== "/filtro"
  );
}

// Abre uma FERRAMENTA USÁVEL (aplicação real), não apenas uma ficha técnica.
// Usado nos rótulos/CTA do pódio e como base do ranking clínico curado.
function opensAsUsableTool(scale: ScaleEntry): boolean {
  return hasDedicatedRoute(scale) || INTERACTIVE_SCALE_IDS.has(scale.id);
}

// Só permanecem no filtro escalas que ABREM uma página própria. Escala sem rota
// real — ou cuja única rota é o catálogo mundial genérico
// (/escalas-neuropsiquiatria), que NÃO abre a escala específica — é removida.
function opensInApp(scale: ScaleEntry): boolean {
  const route = resolveAppRoute(scale);
  if (!route) return false;
  if (route === "/escalas-neuropsiquiatria") return false;
  return true;
}

// Aplicação COMPLETA e preenchível dentro do app: deve ter itens/fluxo interno
// respondível e cálculo/registro. Fichas técnicas, catálogo mundial e escalas
// externas/licenciadas não entram no filtro principal.
function isFullApp(scale: ScaleEntry): boolean {
  // Psicoeducação / portais informativos NÃO são escalas preenchíveis — abrem
  // conteúdo de leitura, não uma aplicação com itens+escore. Fora do filtro.
  if (scale.applicationMode === "psicoeducacao") return false;
  return (
    getImplementationStatus(scale) === "complete" && opensAsUsableTool(scale)
  );
}

function unique(scales: ScaleEntry[]) {
  const seen = new Set<string>();
  return scales.filter((s) =>
    seen.has(s.id) ? false : (seen.add(s.id), true),
  );
}

// Faixa etária do registro mundial: parser canônico fail-closed
// (lib/ageRangeParse). O parser antigo só reconhecia "X–Y" com travessão e
// FALHAVA ABERTO para 0–216: 77 das 112 linhas ("0 a 6 anos", "Nascimento a
// 68 meses") viravam faixas fabricadas de 0–18 anos — Bayley (≤42 meses)
// aparecia elegível para adolescente. Linha ilegível agora é EXCLUÍDA do
// ranking, e o gate de release (age-range-parse.test) exige o registro
// inteiro parseável para o build passar.

function rowToScale(row: Row): ScaleEntry {
  if (!Array.isArray(row) || row.length < 8) {
    throw new Error(
      `Invalid row structure: expected 8+ fields, got ${Array.isArray(row) ? row.length : "non-array"}`,
    );
  }
  const [n, sigla, nome, categoria, idade, respondente, selo, politica] = row;
  const a = parseAgeRangeMonths(idade);
  if (!a) {
    throw new Error(`Faixa etária ilegível no registro: "${idade}" (${sigla})`);
  }
  // Registro enriquecido (v2.0) traz queixas canônicas e sintomas curados por
  // evidência nas colunas 12 e 11; quando ausentes, mantém a inferência por
  // heurística (guessQueixas) como backup.
  const queixasCuradas =
    row.length >= 13 && String(row[12] ?? "") ? String(row[12]).split("|").filter(Boolean) : guessQueixas(categoria, `${sigla} ${nome}`);
  const sintomasCurados =
    row.length >= 12 && String(row[11] ?? "") ? String(row[11]).split("|").filter(Boolean) : undefined;
  return {
    id: `world-registry-${String(n).padStart(3, "0")}`,
    name: sigla,
    fullName: nome,
    ageMin: a.min,
    ageMax: a.max,
    queixas: queixasCuradas,
    respondente: guessRespondente(respondente),
    prioridade: selo === "Bronze" ? "monitorizacao" : "triagem",
    tempo: "3–10 min",
    description: `Escala mundial sem custo. Política: ${politica}. Usar como triagem/monitoramento, nunca diagnóstico isolado.`,
    fonte:
      "Catálogo NeuroPed de escalas mundiais · verificar fonte oficial antes de embutir itens",
    licencaUso: politica === "embed" ? "livre" : "restrita",
    signalTags: sintomasCurados?.length ? sintomasCurados : undefined,
  } as ScaleEntry;
}

// Busca livre v2 (lib/scaleSearch): siglas sem pontuação, numerais romanos,
// tolerância a erro de digitação, sinônimos leigos/clínicos e explicação do
// acerto. NÃO decide pertinência clínica — só reordena/filtra, dentro dos
// candidatos já validados pelo motor, os que casam com o que foi digitado.
type SearchHitMap = Map<string, ScaleSearchHit<ScaleEntry>>;

// Primeira frase de uma descrição (corta em quebra de linha ou ponto).
function firstSentence(text?: string): string {
  return (text ?? "").split(/[\n.]/)[0].trim();
}

const RESP_LABEL: Record<string, string> = {
  pais: "os pais/cuidadores",
  clinico: "o clínico",
  professor: "o professor",
  autoaplicavel: "o próprio adolescente",
  crianca: "a criança",
  teste_direto_crianca: "a criança (teste direto)",
};

// Monta um card OPB (parent-friendly). Usa o texto curado à mão (opbParentCopy)
// quando existe; senão, deriva um fallback honesto dos dados da própria escala.
// whyUseful do OURO vem da regra (racional contextual); PRATA/BRONZE preferem o
// texto curado da escala e caem para o genérico passado.
function buildOPB(
  seal: "ouro" | "prata" | "bronze",
  scale: ScaleEntry,
  whyUsefulFallback: string,
  queixaLabel: string,
): RecommendationOPB {
  const copy = opbParentCopy[scale.id];
  const resp =
    scale.respondente
      .map((r) => RESP_LABEL[r] ?? r)
      .filter(Boolean)
      .join(", ") || "o avaliador";
  return {
    seal,
    scaleId: scale.id,
    scaleName: scale.name,
    time: scale.tempo || "—",
    mainQuestion:
      copy?.mainQuestion ||
      firstSentence(scale.description) ||
      scale.fullName ||
      scale.name,
    parentExample:
      copy?.parentExample ||
      // Exemplo concreto em linguagem de pais (auditoria escala-a-escala 2026-07):
      // o que observar no dia a dia ao responder — melhor que o fallback genérico.
      scale.exemploPais ||
      `Aplicada com ${resp}; os itens avaliam ${queixaLabel.toLowerCase()} de forma ajustada à faixa etária da criança.`,
    whyUseful:
      seal === "ouro"
        ? whyUsefulFallback
        : copy?.whyUseful || whyUsefulFallback,
  };
}

const OPB_WHY: Record<"prata" | "bronze", string> = {
  prata:
    "Complementa o OURO com outra modalidade, respondente ou domínio de avaliação.",
  bronze:
    "Perspectiva adicional, aprofundamento ou monitorização quando OURO + PRATA deixam dúvidas.",
};

const FLASH_STORAGE_KEY = "neuroped:filter-flash";

function isFlashRoute(): boolean {
  if (typeof window === "undefined") return false;
  const raw = `${window.location.hash || ""}${window.location.search || ""}`;
  // A rota /filtro-escalas ("Triar sem cadastrar", no menu) é SEMPRE efêmera:
  // o clínico que escolhe triar sem cadastrar não deve ter nada persistido em
  // localStorage. Sem esta linha o link caía no filtro normal COM persistência
  // ligada — quebrando a promessa de "sem cadastro" (privacidade/LGPD). O modo
  // flash usa apenas sessionStorage e é apagado ao sair da tela.
  if (/\/filtro-escalas(?:[/?#&]|$)/.test(raw)) return true;
  return /[?&]mode=flash(?:&|$)/.test(raw);
}

// Fonte ÚNICA de verdade: roda o motor clínico (advancedFilterLogic) sobre o
// catálogo e, dentro dos candidatos seguros, aplica o realce de busca.
// Pode retornar [] — NUNCA cai para o catálogo inteiro (sem fallback perigoso).
function rankSafely(
  catalog: ScaleEntry[],
  ctx: FilterContext,
  query: string,
  timeBudget: number | null = null,
): { matches: RefinedScaleMatch[]; searchUnmatched: boolean; searchKnown: boolean; searchHits: SearchHitMap } {
  const uniq = unique(catalog);
  let matches = filterScalesWithClinicalRescue(uniq, ctx);
  let searchUnmatched = false;
  // O termo existe no catálogo, mas nenhum instrumento que casa passou nos
  // filtros clínicos (ex.: "mchat" para uma criança de 5 anos).
  let searchKnown = false;
  const searchHits: SearchHitMap = new Map();
  if (query.trim()) {
    // Busca FILTRA de verdade: entre os candidatos seguros, mantém só os que casam
    // com o termo digitado. Se nada casar (ex.: termo inexistente), não esvazia —
    // cai para o conjunto seguro completo, reordenado por relevância, e a UI
    // DIZ isso (auditoria semanal, P3: fallback silencioso parecia resultado
    // da busca).
    const hits = searchScaleCatalog(matches.map((m) => m.scale), query);
    for (const hit of hits) searchHits.set(hit.scale.id, hit);
    const anyMatch = hits.length > 0;
    searchUnmatched = !anyMatch;
    if (!anyMatch) searchKnown = searchScaleCatalog(uniq, query, { limit: 1 }).length > 0;
    const kept = anyMatch ? matches.filter((m) => searchHits.has(m.scale.id)) : matches;
    matches = kept
      .map((m) => ({ m, b: searchHits.get(m.scale.id)?.boost ?? 0 }))
      .sort((a, b) => b.m.relevanceScore + b.b - (a.m.relevanceScore + a.b))
      .map((x) => x.m);
  }
  // Orçamento de tempo: subconjunto dos candidatos seguros (tempo ilegível
  // permanece — fail-open visível; ver lib/filterDiagnostics.withinTimeBudget).
  if (timeBudget) matches = matches.filter((m) => withinTimeBudget(m.scale, timeBudget));
  // Nunca dar vazio para uma queixa+idade real: se não há instrumento específico
  // seguro, oferece rastreio AMPLO apropriado à idade (escalas reais), rotulado.
  if (
    matches.length === 0 &&
    (ctx.queixas.length > 0 || ctx.ageBand != null || ctx.ageMonths != null)
  ) {
    matches = getBroadbandFallback(uniq, ctx).filter((m) => withinTimeBudget(m.scale, timeBudget));
  }
  return { matches, searchUnmatched, searchKnown, searchHits };
}

const CATALOG_PREVIEW_BATCH = 24;

type SortMode = "relevancia" | "favoritos" | "rapidas" | "nome" | "idade";
const SORT_LABEL: Record<SortMode, string> = {
  relevancia: "Relevância clínica",
  favoritos: "Favoritos primeiro",
  rapidas: "Mais rápidas",
  nome: "Nome A–Z",
  idade: "Faixa mais justa",
};

const FILTER_RESPONDENT_OPTIONS: ScaleEntry["respondente"][number][] = [
  "teste_direto_crianca",
  "pais",
  "professor",
  "clinico",
];

const RESPONDENT_SHORT: Record<string, string> = {
  pais: "pais/cuidador",
  professor: "professor/escola",
  clinico: "clínico",
  autoaplicavel: "o próprio adolescente",
  teste_direto_crianca: "criança (teste direto)",
  crianca: "criança",
};

const INTENT_LABEL: Record<FilterQueryRespondent, string> = {
  pais: "Pais/cuidador respondem",
  professor: "Professor/escola responde",
  autoaplicavel: "O próprio adolescente responde",
  teste_direto_crianca: "Teste direto com a criança",
  clinico: "Observação do clínico",
};

// Nome acessível dos chips com contador. Começa pelo texto visível (rótulo +
// número), como pede a WCAG 2.5.3, e termina com a descrição completa.
function chipName(visible: string, n: number | undefined, detail: string) {
  const count = n === undefined ? "" : ` ${n} ${n === 1 ? "escala" : "escalas"}`;
  return `${visible}${count} · ${detail}`;
}

// Contador discreto dentro dos botões de faceta ("quantos resultados se eu
// escolher isto?"). Padrão Baymard: contagem viva por opção, opção zerada
// continua clicável mas avisa visualmente.
function CountBadge({ n }: { n: number | undefined }) {
  if (n === undefined) return null;
  // O espaço separa o número do rótulo como palavra própria no texto visível.
  return (
    <>
      {" "}
      <span
        aria-label={`${n} ${n === 1 ? "escala" : "escalas"}`}
        className={`ml-1 inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-1 text-[9px] font-black tabular-nums ${n === 0 ? "bg-muted text-muted-foreground/60" : "bg-primary/10 text-primary"}`}
      >
        {n}
      </span>
    </>
  );
}

// Realce de termos da busca no nome do instrumento (sem alterar o texto).
function HighlightedText({ text, terms }: { text: string; terms: readonly string[] }) {
  const segments = highlightSegments(text, terms);
  if (segments.length === 1 && !segments[0].hit) return <>{text}</>;
  return (
    <>
      {segments.map((segment, index) =>
        segment.hit ? (
          <mark key={index} className="rounded-sm bg-primary/15 px-0.5 text-inherit">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

function tierFromSlot(slot: Slot): Tier | null {
  if (slot === "Ouro") return "ouro";
  if (slot === "Prata") return "prata";
  if (slot === "Bronze") return "bronze";
  return null;
}

// Label reflects the podium slot, not the score-based tier, so the badge on
// the Ouro card always reads "1ª linha clínica" regardless of the raw score.
const SLOT_CLINICAL_LABEL: Partial<Record<Slot, string>> = {
  Ouro: "1ª linha clínica",
  Prata: "complementar",
  Bronze: "apoio adicional",
  "Teste Direto": "teste direto",
  "Questionário Escolar": "perspectiva escolar",
};

// Selo de licença do instrumento — deixa explícito ao clínico se a escala
// recomendada é gratuita, autoral (Dr. Jadson) ou licenciada/comercial. Agora
// que o filtro nomeia instrumentos padrão-ouro licenciados (Denver, CBCL…),
// a origem/licença precisa ficar visível em cada card.
function licenseChip(
  scale?: ScaleEntry,
): { label: string; cls: string } | null {
  const lic = scale?.licencaUso;
  if (!lic) return null;
  if (lic === "livre")
    return {
      label: "Gratuita",
      cls: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
    };
  if (lic === "autoral")
    return {
      label: "Autoral",
      cls: "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200",
    };
  return {
    label: "Licenciada",
    cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  };
}

// QUALIFICAÇÃO CLÍNICA — sinal de validação brasileira derivado do campo REAL
// `validacaoBrasil` (nunca inventado). Para um neuropediatra no Brasil, saber se
// a escala tem adaptação/validação nacional é o principal marcador de confiança.
// Ausência do campo NÃO vira "sem validação": simplesmente não exibimos o selo
// (metadado ausente ≠ escala não validada) — evita esconder bons instrumentos.
function brValidationChip(
  scale?: ScaleEntry,
): { label: string; cls: string } | null {
  const v = scale?.validacaoBrasil?.trim();
  if (!v) return null;
  const head = norm(v).split(/[\s\-—]+/)[0];
  if (head === "sim")
    return {
      label: "🇧🇷 Validada no Brasil",
      cls: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
    };
  if (head === "parcial")
    return {
      label: "🇧🇷 Adaptação parcial (BR)",
      cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
    };
  if (head === "nao")
    return {
      label: "Sem validação BR",
      cls: "border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300",
    };
  // Autoral / observacional / outros textos curados — mostra o próprio rótulo.
  return {
    label: `🇧🇷 ${v.length > 26 ? v.slice(0, 26) + "…" : v}`,
    cls: "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200",
  };
}

// Tempo de aplicação como chip curto — carga do instrumento num relance.
function timeChip(scale?: ScaleEntry): string | null {
  const t = scale?.tempo?.trim();
  return t && t !== "—" ? t : null;
}

// Link PubMed a partir do campo REAL `pubmedId` (ex.: "PMID 24422648"). O dado
// já existe no catálogo mas nunca era exibido no filtro — para um neuropediatra,
// poder abrir o estudo de validação é o que separa uma "recomendação" de uma
// decisão embasada. Só retorna link quando há um PMID numérico real.
function pubmedRef(scale?: ScaleEntry): { pmid: string; href: string } | null {
  const raw = scale?.pubmedId?.trim();
  if (!raw) return null;
  const digits = raw.match(/\d{4,}/)?.[0];
  if (!digits) return null;
  return { pmid: digits, href: `https://pubmed.ncbi.nlm.nih.gov/${digits}/` };
}

// Atalhos clínicos comuns — 1 toque preenche idade + queixa e já traz o pódio.
// Reduz a fricção do primeiro uso e faz o filtro parecer "esperto".
const QUICK_STARTS: {
  emoji: string;
  label: string;
  sub: string;
  age: string;
  queixas: string[];
}[] = [
  {
    emoji: "⚡",
    label: "TDAH",
    sub: "6–12 anos",
    age: "6-12a",
    queixas: ["tdah"],
  },
  { emoji: "🧩", label: "TEA", sub: "2–4 anos", age: "2-4a", queixas: ["tea"] },
  {
    emoji: "🌱",
    label: "Atraso",
    sub: "1–2 anos",
    age: "1-2a",
    queixas: ["atraso"],
  },
  {
    emoji: "🌙",
    label: "Sono",
    sub: "4–6 anos",
    age: "4-6a",
    queixas: ["sono"],
  },
  {
    emoji: "💭",
    label: "Ansiedade",
    sub: "12–18 anos",
    age: "12-18a",
    queixas: ["ansiedade"],
  },
];

function rec(
  slot: Slot,
  match: RefinedScaleMatch | undefined,
  reason: string,
  tone: string,
) {
  const scale = match?.scale;
  // Estado HONESTO vindo do motor (req. 3): aplicação completa vs ficha vs externo.
  const state = match
    ? match.implementationLabel
    : "Sem opção complementar segura para este perfil.";
  return {
    slot,
    tier: tierFromSlot(slot),
    // A própria escala (quando há match) — usada para derivar os motivos sem
    // refazer busca frágil por nome no pool.
    scale,
    // Toda escala recomendada abre uma página real: aplicação completa, ficha
    // técnica (/generic-scale/:id) ou catálogo mundial. Nunca mais o loop /filtro.
    route: scale
      ? (resolveAppRoute(scale) ?? `/generic-scale/${scale.id}`)
      : "/filtro",
    title: scale?.name || "Sem escala segura",
    subtitle:
      scale?.fullName ||
      (slot === "Ouro"
        ? "Sem instrumento padrão-ouro para este perfil"
        : "Refine idade, queixa ou respondente"),
    reason: match?.isBroadbandFallback
      ? "Opção ampla de apoio. Não responde, por si só, à queixa selecionada."
      : reason,
    state,
    source: scale?.fonte,
    tone,
    hasScale: Boolean(scale),
    // Saída do motor de filtragem avançada (advancedFilterLogic)
    clinicalTier: match
      ? match.isBroadbandFallback ? "Triagem ampla" : (SLOT_CLINICAL_LABEL[slot] ?? slot.toLowerCase())
      : null,
    confidence: match?.isBroadbandFallback ? null : (match?.confidenceLevel ?? null),
    warnings: match?.warningFlags ?? [],
    clinicalReason: match?.clinicalReason ?? null,
    implementationStatus: match?.implementationStatus ?? null,
    isBroadbandFallback: match?.isBroadbandFallback ?? false,
  };
}

// Slot vazio HONESTO: explica ao clínico POR QUE aquele lugar do pódio ficou
// sem escala e o que ajustar — em vez de sumir ou mostrar card genérico.
function emptySlotReason(
  slot: Slot,
  sel: {
    hasQueixa: boolean;
    hasAge: boolean;
    respondente: string | null;
    communication: "verbal" | "nonverbal" | null;
  },
): string {
  if (slot === "Questionário Escolar") {
    if (sel.respondente && sel.respondente !== "professor")
      return "Nenhum questionário com o professor como respondente bate com o filtro atual — remova o filtro “Quem responde” para incluir a perspectiva escolar.";
    return "Sem questionário escolar (professor) preenchível para esta idade/queixa. A perspectiva escolar pode entrar por relato livre.";
  }
  if (slot === "Teste Direto") {
    if (sel.communication === "nonverbal")
      return "Nenhum teste aplicado diretamente com a criança é compatível com perfil não-verbal aqui — priorize instrumentos respondidos por pais/clínico.";
    return "Nenhum teste aplicado diretamente com a criança para este perfil (comum quando a queixa depende do relato de pais/escola ou a criança é muito nova).";
  }
  if (slot === "Ouro") {
    if (!sel.hasQueixa && !sel.hasAge)
      return "Selecione idade e/ou queixa para o filtro encontrar o instrumento principal.";
    return "Nenhum instrumento padrão-ouro preenchível cruza idade + queixa + respondente selecionados. Amplie a faixa etária ou remova o filtro de respondente para ver mais opções aplicáveis.";
  }
  return "Sem complementar seguro além dos já listados para este perfil — os instrumentos acima cobrem o essencial, ou faltam escalas preenchíveis validadas nesta faixa.";
}

function icon(slot: Slot) {
  if (slot === "Ouro") return <Award className="h-5 w-5" />;
  if (slot === "Prata") return <Medal className="h-5 w-5" />;
  if (slot === "Bronze") return <Star className="h-5 w-5" />;
  if (slot === "Teste Direto") return <ClipboardCheck className="h-5 w-5" />;
  return <School className="h-5 w-5" />;
}

// Emoji didático da medalha — reforça visualmente a prioridade do ranking.
function slotEmoji(slot: Slot): string {
  if (slot === "Ouro") return "🥇";
  if (slot === "Prata") return "🥈";
  if (slot === "Bronze") return "🥉";
  if (slot === "Teste Direto") return "🧒";
  if (slot === "Questionário Escolar") return "🏫";
  if (slot === "Satisfação Medicação") return "💊";
  return "🏅";
}

interface ScaleVisual {
  label: string;
  Icon: LucideIcon;
  tone: string;
}

function getScaleVisual(scale: ScaleEntry): ScaleVisual {
  const t = norm(
    `${scale.name} ${scale.fullName} ${scale.description} ${scale.queixas.join(" ")} ${scale.respondente.join(" ")}`,
  );

  if (/tea|autis|social|assq|m-chat|q-chat|cast|aq/.test(t))
    return {
      label: "TEA / social",
      Icon: Brain,
      tone: "from-violet-600 via-purple-700 to-slate-950",
    };
  if (/tdah|adhd|snap|vanderbilt|aten|weiss|wfirs/.test(t))
    return {
      label: "atenção",
      Icon: Activity,
      tone: "from-amber-500 via-orange-600 to-red-800",
    };
  if (/linguagem|fala|comunic|language|speech/.test(t))
    return {
      label: "linguagem",
      Icon: MessageCircle,
      tone: "from-cyan-600 via-blue-700 to-slate-950",
    };
  if (
    /school|professor|teacher|aprendiz|leitura|escrita|aritmet|academ/.test(t)
  )
    return {
      label: "escola",
      Icon: GraduationCap,
      tone: "from-emerald-600 via-teal-700 to-slate-950",
    };
  if (/sono|sleep|bears|psq|cshq/.test(t))
    return {
      label: "sono",
      Icon: Moon,
      tone: "from-indigo-700 via-blue-900 to-slate-950",
    };
  if (/ansiedade|depress|humor|mood|phq|gad|scared|rcads|scas/.test(t))
    return {
      label: "humor",
      Icon: HeartPulse,
      tone: "from-rose-600 via-red-700 to-slate-950",
    };
  if (/desenvolvimento|milestone|cdc|swyc|atraso|motor|gmfcs/.test(t))
    return {
      label: "desenvolvimento",
      Icon: Baby,
      tone: "from-blue-600 via-indigo-700 to-slate-950",
    };
  if (
    /eusm|medic|dose|farmaco|risperidona|metilfenidato|tolerab|adesao|efeito/.test(
      t,
    )
  )
    return {
      label: "medicação",
      Icon: Pill,
      tone: "from-teal-600 via-cyan-700 to-slate-950",
    };
  if (/pais|parent|cuidador|family/.test(t))
    return {
      label: "família",
      Icon: Users,
      tone: "from-slate-600 via-slate-800 to-slate-950",
    };

  return {
    label: "clínico",
    Icon: ClipboardCheck,
    tone: "from-primary via-chart-2 to-slate-950",
  };
}

function getRecommendationReasons(
  scale: ScaleEntry | undefined,
  selectedQueixas: string[],
  ageRange: { min: number; max: number } | null,
): string[] {
  if (!scale) return [];
  const reasons: string[] = [];

  // Faixa parcial não equivale a idade individual confirmada.
  if (ageRange) {
    const fit = classifyRecommendationAgeFit(scale.ageMin, scale.ageMax, ageRange);
    const rangeLabel = formatRecommendationAgeRange(scale.ageMin, scale.ageMax);
    reasons.push(fit === "full"
      ? "✓ Faixa de uso: " + rangeLabel
      : fit === "partial"
        ? "⚠ Compatível em parte · confirme a idade (" + rangeLabel + ")"
        : "⚠ Fora da faixa de uso (" + rangeLabel + ")");
  }

  // Motivo contextual por queixa
  if (selectedQueixas.length > 0) {
    const matchedQueixas = scale.queixas.filter((q) =>
      selectedQueixas.includes(q),
    );
    if (matchedQueixas.length > 0) {
      if (matchedQueixas.length === 1) {
        reasons.push(`✓ Cobre sintoma: ${matchedQueixas[0]}`);
      } else {
        reasons.push(`✓ Cobre ${matchedQueixas.length} sintomas selecionados`);
      }
    }
  }

  // Motivo contextual por respondente
  if (scale.respondente.includes("professor")) {
    reasons.push("✓ Respondente: Professor");
  } else if (scale.respondente.includes("pais")) {
    reasons.push("✓ Respondente: Pais/Cuidador");
  } else if (scale.respondente.includes("clinico")) {
    reasons.push("✓ Respondente: Clínico (observação direta)");
  }

  // Toda escala do filtro abre uma ferramenta usável: rota dedicada,
  // itens interativos ou marcada "complete".
  if (
    opensAsUsableTool(scale) ||
    getImplementationStatus(scale) === "complete"
  ) {
    reasons.push("✓ Aplicação completa no app");
  } else if (resolveAppRoute(scale)) {
    reasons.push("✓ Ficha técnica no app");
  }
  if (scale.prioridade === "triagem") reasons.push("✓ Instrumento de triagem");

  return reasons.length ? reasons : ["✓ Compatibilidade geral"];
}

type RecommendationItem = ReturnType<typeof rec>;
type AssessmentFilterType = "diagnostic" | "monitoring" | null;

const QUAL_RESP_LABEL: Record<ScaleEntry["respondente"][number], string> = {
  pais: "pais/cuidadores",
  clinico: "clínico",
  professor: "professor/escola",
  autoaplicavel: "autorrelato",
  crianca: "criança/adolescente",
  teste_direto_crianca: "teste direto com a criança",
};

function tidySentence(value?: string | null): string {
  return (value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;:]+$/g, "");
}

function joinNatural(items: string[]): string {
  const clean = items.map((item) => item.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} e ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")} e ${clean[clean.length - 1]}`;
}

function getQueixaLabels(selectedQueixas: string[]): string[] {
  return selectedQueixas.map(
    (id) => queixas.find((q) => q.id === id)?.label ?? id,
  );
}

function scaleDetailLine(scale: ScaleEntry | undefined): string {
  if (!scale) return "";
  const details = [
    scale.validacaoBrasil ? `validação BR: ${scale.validacaoBrasil}` : "",
    scale.tempo ? `tempo: ${scale.tempo}` : "",
    getScaleScoringDisplay(scale) ? `interpretação/corte: ${getScaleScoringDisplay(scale)}` : "",
  ].filter(Boolean);
  return details.length ? ` Metadados úteis: ${details.join("; ")}.` : "";
}

function itemCoverageLabel(
  item: RecommendationItem,
  selectedQueixas: string[],
): string {
  if (!item.scale || item.isBroadbandFallback || selectedQueixas.length === 0) return "";
  const covered = selectedQueixas
    .filter((queixaId) => item.scale?.queixas.includes(queixaId))
    .map(
      (queixaId) => queixas.find((q) => q.id === queixaId)?.label ?? queixaId,
    );
  return covered.length ? `Cobre ${joinNatural(covered)}.` : "";
}

function buildQualitativeFilterReport(args: {
  ranking: RecommendationItem[];
  refinedMatches: RefinedScaleMatch[];
  clinicalRecommendation: string;
  selectedQueixas: string[];
  ageLabel: string;
  selectedRespondente: ScaleEntry["respondente"][number] | null;
  selectedAssessmentType: AssessmentFilterType;
  selectedSignalIds: string[];
  usingBroadbandFallback: boolean;
}): string {
  const {
    ranking,
    refinedMatches,
    clinicalRecommendation,
    selectedQueixas,
    ageLabel,
    selectedRespondente,
    selectedAssessmentType,
    selectedSignalIds,
    usingBroadbandFallback,
  } = args;
  if (refinedMatches.length === 0) return "";

  const queixaLabel = selectedQueixas.length
    ? joinNatural(getQueixaLabels(selectedQueixas))
    : "queixa não especificada";
  const respondentLabel = selectedRespondente
    ? QUAL_RESP_LABEL[selectedRespondente]
    : "sem restringir respondente";
  const assessmentLabel =
    selectedAssessmentType === "diagnostic"
      ? "avaliação diagnóstica/estruturação inicial"
      : selectedAssessmentType === "monitoring"
        ? "monitoramento evolutivo"
        : "triagem e apoio à decisão";
  const signalLabels = getFilterSignalLabels(
    selectedQueixas,
    selectedSignalIds,
  ).slice(0, 6);

  const ouro = ranking.find((item) => item.slot === "Ouro" && item.hasScale);
  const prata = ranking.find((item) => item.slot === "Prata" && item.hasScale);
  const bronze = ranking.find(
    (item) => item.slot === "Bronze" && item.hasScale,
  );
  const direct = ranking.find(
    (item) => item.slot === "Teste Direto" && item.hasScale,
  );
  const school = ranking.find(
    (item) => item.slot === "Questionário Escolar" && item.hasScale,
  );
  const paragraphs: string[] = [];

  paragraphs.push(
    `Para este perfil (${ageLabel}; ${queixaLabel}; ${respondentLabel}; finalidade: ${assessmentLabel}), o filtro priorizou escalas que cruzam segurança por idade, aderência à queixa, modo de aplicação e disponibilidade real dentro do app. ${tidySentence(clinicalRecommendation)}.`,
  );

  if (signalLabels.length > 0) {
    paragraphs.push(
      `Os sinais refinados selecionados (${joinNatural(signalLabels)}) aumentaram o peso das escalas mais específicas para o padrão descrito, em vez de favorecer apenas instrumentos amplos.`,
    );
  }

  if (usingBroadbandFallback) {
    paragraphs.push(
      "Como não havia instrumento específico seguro e preenchível para esta combinação, a recomendação foi rebaixada para triagem ampla apropriada à idade. Use esse resultado como porta de entrada e complemente com anamnese, exame neurológico e dados escolares/terapêuticos.",
    );
  } else {
    const broadbandComplements = [ouro, prata, bronze].filter(
      (item): item is RecommendationItem =>
        Boolean(item?.scale && item.isBroadbandFallback),
    );
    if (broadbandComplements.length > 0) {
      paragraphs.push(
        `Como apoio complementar, o filtro também encontrou ${joinNatural(broadbandComplements.map((item) => item.title))}. Essas opções são amplas e não equivalem a instrumentos específicos para a queixa central.`,
      );
    }
  }

  if (ouro?.scale && !ouro.isBroadbandFallback) {
    const coverage = itemCoverageLabel(ouro, selectedQueixas);
    const reason = tidySentence(
      ouro.reason || ouro.clinicalReason || ouro.scale.description,
    );
    paragraphs.push(
      `A melhor primeira escolha é ${ouro.title}: ${reason}. ${coverage} Por isso ela deve ser aplicada primeiro, pois tende a responder a pergunta clínica central antes de abrir instrumentos secundários.${scaleDetailLine(ouro.scale)}`,
    );
  }

  const complements = [prata, bronze].filter(
    (item): item is RecommendationItem => Boolean(item?.scale),
  );
  if (complements.length > 0) {
    const complementText = complements
      .map((item) => {
        const reason = tidySentence(
          item.reason || item.clinicalReason || item.scale?.description,
        );
        const coverage = itemCoverageLabel(item, selectedQueixas);
        return `${item.slot}: ${item.title}${reason ? ` (${reason})` : ""}${coverage ? ` ${coverage}` : ""}`;
      })
      .join(" ");
    paragraphs.push(
      `Como composição qualitativa, ${complementText} Confira o que cada opção acrescenta antes de aplicá-la; não é necessário usar todas as posições.`,
    );
  }

  if (selectedQueixas.length > 1) {
    const coveredQueixas = selectedQueixas.filter((queixaId) =>
      ranking.some((item) => item.scale?.queixas.includes(queixaId)),
    );
    const missingQueixas = selectedQueixas.filter(
      (queixaId) => !coveredQueixas.includes(queixaId),
    );
    const coveredLabel = coveredQueixas.length
      ? joinNatural(getQueixaLabels(coveredQueixas))
      : "nenhuma queixa principal";
    const missingLabel = missingQueixas.length
      ? joinNatural(getQueixaLabels(missingQueixas))
      : "";
    paragraphs.push(
      missingQueixas.length
        ? `Cobertura das queixas: o pódio cobre ${coveredLabel}. Ainda fica menos coberto: ${missingLabel}; nesse caso, use a prévia do catálogo ou uma escala complementar dirigida depois da primeira rodada.`
        : `Cobertura das queixas: o pódio cobre todas as queixas marcadas (${coveredLabel}), reduzindo o risco de escolher três instrumentos bons isoladamente, mas redundantes entre si.`,
    );
  }

  const perspectiveItems = [direct, school].filter(
    (item): item is RecommendationItem => Boolean(item?.scale),
  );
  if (perspectiveItems.length > 0) {
    paragraphs.push(
      `Perspectivas adicionais disponíveis: ${perspectiveItems.map((item) => `${item.slot}: ${item.title}`).join("; ")}. Use-as quando houver divergência entre relato familiar, observação em consulta e funcionamento escolar.`,
    );
  }

  paragraphs.push(
    "Leitura prática final: aplique o Ouro primeiro, use Prata/Bronze para confirmar gravidade, impacto e contexto, e interprete divergências entre respondentes como dado clínico relevante. O resultado organiza a escolha das escalas, mas não substitui julgamento clínico, entrevista, exame e seguimento.",
  );

  return paragraphs.join("\n\n");
}

interface FilterNavigationPrefill {
  age: string | null;
  queixas: string[];
  present: boolean;
}

function readFilterNavigationPrefill(): FilterNavigationPrefill {
  if (typeof window === "undefined")
    return { age: null, queixas: [], present: false };

  const state = window.history.state as {
    filterPrefill?: { age?: unknown; queixas?: unknown };
  } | null;
  const prefill = state?.filterPrefill;
  if (!prefill) return { age: null, queixas: [], present: false };

  const age =
    typeof prefill.age === "string" &&
    faixasEtarias.some((item) => item.id === prefill.age)
      ? prefill.age
      : null;
  const validQueixaIds = new Set(queixas.map((item) => item.id));
  const selectedQueixas = Array.isArray(prefill.queixas)
    ? prefill.queixas.filter(
        (id): id is string => typeof id === "string" && validQueixaIds.has(id),
      )
    : [];

  return { age, queixas: selectedQueixas, present: true };
}

function clearFilterNavigationPrefill(): void {
  if (typeof window === "undefined") return;
  const state = window.history.state;
  if (!state || typeof state !== "object" || !("filterPrefill" in state))
    return;

  const nextState = { ...state } as Record<string, unknown>;
  delete nextState.filterPrefill;
  window.history.replaceState(
    Object.keys(nextState).length > 0 ? nextState : null,
    "",
    window.location.href,
  );
}

export default function FiltroPage() {
  const flashMode = isFlashRoute();
  const [navigationPrefill] = useState(readFilterNavigationPrefill);
  const [sessionFilters] = useState(() =>
    flashMode ? null : loadFilterSessionState(),
  );
  const useNavigationPrefill = !flashMode && navigationPrefill.present;
  const validQueixaIds = new Set(queixas.map((item) => item.id));
  const sessionAge =
    sessionFilters?.selectedAge &&
    faixasEtarias.some((item) => item.id === sessionFilters.selectedAge)
      ? sessionFilters.selectedAge
      : null;
  const sessionQueixas = (sessionFilters?.selectedQueixas ?? []).filter((id) =>
    validQueixaIds.has(id),
  );
  // Fonte única de validade de sinal (detalhados + populares): data/filterSignalState.
  const validSessionSignalIds = getValidFilterSignalIds(sessionQueixas);
  const sessionSignalIds = (sessionFilters?.selectedSignalIds ?? []).filter(
    (id) => validSessionSignalIds.has(id),
  );
  // Deep-link: `#/filtro?idade=5a6m&queixas=tea&resp=pais` reproduz a busca.
  // Lido uma vez na montagem; aplicado abaixo (prefill de navegação prevalece).
  const [urlState] = useState(() =>
    readFilterUrlState({
      queixaIds: validQueixaIds,
      ageBandIds: new Set(faixasEtarias.map((item) => item.id)),
    }),
  );
  // A URL é só o espelho que esta aba escreveu? Então a sessão prevalece
  // (ela preserva até a idade inválida digitada, que a URL não carrega). Um
  // link DIFERENTE colado na aba é estado completo e substitui a sessão.
  const urlMirrorsSession =
    !flashMode &&
    !urlState.search &&
    sessionFilters !== null &&
    sameFilterUrlState(
      {
        search: sessionFilters.search,
        queixas: sessionQueixas,
        ageBand: sessionAge ?? undefined,
        exactAge: sessionFilters.exactAge,
        respondente:
          sessionFilters.selectedRespondente && sessionFilters.selectedRespondente !== "crianca"
            ? sessionFilters.selectedRespondente
            : undefined,
        communication: sessionFilters.selectedCommunication ?? undefined,
        literacy: sessionFilters.selectedLiteracy ?? undefined,
        assessmentType: sessionFilters.selectedAssessmentType ?? undefined,
        signals: sessionSignalIds,
        timeBudget: sessionFilters.timeBudget,
      },
      urlState,
    );
  const applyUrlState = urlState.present && !useNavigationPrefill && !urlMirrorsSession;
  // Hydrate the complete link on first render. No frame with a previous
  // profile's recommendation, nor an effect that rewrites the new link first.
  const useStoredProfile = !flashMode && !useNavigationPrefill && !applyUrlState;
  const initialComplaints = applyUrlState ? (urlState.queixas ?? [])
    : useNavigationPrefill ? navigationPrefill.queixas
    : useStoredProfile ? sessionQueixas : [];
  const [privateReportFilters, setPrivateReportFilters] = useState(false);
  const [reportInputVersion, setReportInputVersion] = useState(0);
  const [search, setSearch] = useState(applyUrlState ? (urlState.search ?? "")
    : useStoredProfile ? (sessionFilters?.search ?? "") : "");
  const [selectedQueixas, setSelectedQueixas] = useState<string[]>(initialComplaints);
  const [selectedAge, setSelectedAge] = useState<string | null>(
    applyUrlState ? (urlState.exactAge ? null : urlState.ageBand ?? null)
      : useNavigationPrefill ? navigationPrefill.age : useStoredProfile ? sessionAge : null,
  );
  const [exactAge, setExactAge] = useState<ExactFilterAge>(
    (applyUrlState ? urlState.exactAge : useStoredProfile ? sessionFilters?.exactAge : undefined)
      ?? { years: "", months: "" },
  );
  const [complaintSearch, setComplaintSearch] = useState("");
  const [selectedRespondente, setSelectedRespondente] = useState<ScaleEntry["respondente"][number] | null>(
    (applyUrlState ? urlState.respondente : useStoredProfile ? sessionFilters?.selectedRespondente : undefined) ?? null,
  );
  const [selectedCommunication, setSelectedCommunication] = useState<"verbal" | "nonverbal" | null>(
    (applyUrlState ? urlState.communication : useStoredProfile ? sessionFilters?.selectedCommunication : undefined) ?? null,
  );
  const [selectedLiteracy, setSelectedLiteracy] = useState<"literate" | "preliterate" | null>(
    (applyUrlState ? urlState.literacy : useStoredProfile ? sessionFilters?.selectedLiteracy : undefined) ?? null,
  );
  const [specificPurpose, setSpecificPurpose] = useState<SpecificClinicalPurpose | null>(null);
  const [selectedAssessmentType, setSelectedAssessmentType] = useState<"diagnostic" | "monitoring" | null>(
    (applyUrlState ? urlState.assessmentType : useStoredProfile ? sessionFilters?.selectedAssessmentType : undefined) ?? null,
  );
  const [selectedSignalIds, setSelectedSignalIds] = useState<string[]>(() => {
    if (!applyUrlState) return useStoredProfile ? sessionSignalIds : [];
    const valid = getValidFilterSignalIds(initialComplaints);
    return (urlState.signals ?? []).filter((id) => valid.has(id));
  });
  // Preferência antiga "all" (fichas) é ignorada e regravada como "complete".
  const availabilityMode: AvailabilityMode = "complete";
  const [copiedRec, setCopiedRec] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [timeBudget, setTimeBudget] = useState<number | null>(
    (applyUrlState ? urlState.timeBudget : useStoredProfile ? sessionFilters?.timeBudget : undefined) ?? null,
  );
  // Escalas que a pessoa trocou no pódio. O pódio é recalculado SOBRE o conjunto
  // já seguro (bloqueios, idade, respondente e risco não são contornados).
  const [podiumExcluded, setPodiumExcluded] = useState<string[]>([]);
  const [sortMode, setSortMode] = useState<SortMode>("relevancia");
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Autocompletar (combobox APG): aberto só com foco + ≥ 2 caracteres.
  const [acOpen, setAcOpen] = useState(false);
  const [acIndex, setAcIndex] = useState(-1);
  const acBlurTimer = useRef<number | null>(null);
  // Recentes: só ids/nomes/rotas de instrumentos; nunca em modo efêmero.
  const [recents, setRecents] = useState<FilterRecentItem[]>(() => (flashMode ? [] : loadFilterRecents()));
  const rememberOpened = (scale: Pick<ScaleEntry, "id" | "name">, route: string) => {
    if (flashMode) return;
    setRecents(recordFilterRecent({ id: scale.id, name: scale.name, route }));
  };
  // Favoritos (estrela): só ids de instrumento; nunca em modo efêmero.
  const [favorites, setFavorites] = useState<string[]>(() => (flashMode ? [] : loadFilterFavorites()));
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const toggleFavorite = (id: string) => {
    if (flashMode) return;
    softTick();
    setFavorites(toggleFilterFavorite(id));
  };
  const [world, setWorld] = useState<ScaleEntry[]>(noCostWorldScales);
  const [, setStatus] = useState<"loading" | "ok" | "fallback">("loading");

  useEffect(() => {
    if (flashMode || !navigationPrefill.present) return;
    clearFilterNavigationPrefill();
  }, [flashMode, navigationPrefill.present]);

  // Atalhos: "/" foca a busca (fora de campos de texto); Esc limpa a busca.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!flashMode) return;
    return () => {
      try {
        sessionStorage.removeItem(FLASH_STORAGE_KEY);
      } catch {
        /* sessionStorage indisponível — nada a limpar */
      }
    };
  }, [flashMode]);

  useEffect(() => {
    if (!flashMode) return;
    try {
      const saved = JSON.parse(
        sessionStorage.getItem(FLASH_STORAGE_KEY) || "{}",
      ) as {
        search?: string;
        selectedAge?: string | null;
        selectedQueixas?: string[];
      };
      setExactAge(parseFilterSessionState(JSON.stringify(saved)).exactAge ?? { years: "", months: "" });
      if (typeof saved.search === "string") setSearch(saved.search);
      if (typeof saved.selectedAge === "string" || saved.selectedAge === null)
        setSelectedAge(saved.selectedAge);
      if (Array.isArray(saved.selectedQueixas))
        setSelectedQueixas(saved.selectedQueixas);
    } catch {
      /* sessionStorage indisponível — modo flash segue sem persistir */
    }
  }, [flashMode]);

  useEffect(() => {
    if (!flashMode || privateReportFilters) return;
    try {
      sessionStorage.setItem(
        FLASH_STORAGE_KEY,
        JSON.stringify({ search, selectedAge, selectedQueixas, exactAge }),
      );
    } catch {
      /* sessionStorage indisponível — modo flash segue sem persistir */
    }
  }, [flashMode, privateReportFilters, search, selectedAge, selectedQueixas, exactAge]);

  // Auto-close welcome tour on /filtro — ensures filter content is visible immediately
  useEffect(() => {
    try {
      localStorage.setItem("np_tour_v2_done", "1");
      localStorage.setItem("np_tour_intro_v2", "1");
    } catch {
      /* tour é best-effort */
    }
  }, []);

  // A disponibilidade segue como preferência não clínica persistente.
  useEffect(() => {
    if (flashMode) return;
    saveFilterPreferences(availabilityMode);
  }, [flashMode, availabilityMode]);

  // O contexto clínico vive SOMENTE na sessão da aba: sobrevive ao abrir uma
  // escala e voltar ao filtro, mas não é gravado em localStorage permanente.
  useEffect(() => {
    if (flashMode) return;
    if (privateReportFilters) return;
    saveFilterSessionState({
      exactAge,
      search,
      selectedAge,
      selectedQueixas,
      selectedRespondente,
      selectedCommunication,
      selectedLiteracy,
      selectedAssessmentType,
      selectedSignalIds,
      timeBudget: timeBudget ?? undefined,
    });
  }, [
    flashMode,
    privateReportFilters,
    exactAge,
    search,
    selectedAge,
    selectedQueixas,
    selectedRespondente,
    selectedCommunication,
    selectedLiteracy,
    selectedAssessmentType,
    selectedSignalIds,
    timeBudget,
  ]);

  // Deep-link vivo: a URL espelha o estado (replaceState, sem empilhar
  // histórico). Modo efêmero não escreve nada na URL.
  useEffect(() => {
    if (flashMode) return;
    if (privateReportFilters) return;
    writeFilterUrlState({
      search,
      queixas: selectedQueixas,
      ageBand: selectedAge ?? undefined,
      exactAge,
      respondente:
        selectedRespondente && selectedRespondente !== "crianca" ? selectedRespondente : undefined,
      communication: selectedCommunication ?? undefined,
      literacy: selectedLiteracy ?? undefined,
      assessmentType: selectedAssessmentType ?? undefined,
      signals: selectedSignalIds,
      timeBudget: timeBudget ?? undefined,
    });
  }, [
    flashMode,
    privateReportFilters,
    exactAge,
    search,
    selectedAge,
    selectedQueixas,
    selectedRespondente,
    selectedCommunication,
    selectedLiteracy,
    selectedAssessmentType,
    selectedSignalIds,
    timeBudget,
  ]);

  useEffect(() => {
    let alive = true;
    loadNeuropsychRegistry<Row>()
      .then((data) => {
        const parsed: ScaleEntry[] = [];
        for (const row of data.escalas || []) {
          // Fail-closed por LINHA: dado ilegível sai do ranking em silêncio
          // zero — o gate de release já reprova o catálogo antes do deploy;
          // aqui é só cinto de segurança contra um JSON servido divergente.
          try {
            parsed.push(rowToScale(row));
          } catch {
            /* linha excluída */
          }
        }
        if (parsed.length < 100) throw new Error("registro incompleto");
        if (alive) {
          setWorld(unique([...noCostWorldScales, ...parsed]));
          setStatus("ok");
        }
      })
      .catch(() => {
        if (alive) setStatus("fallback");
      });
    return () => {
      alive = false;
    };
  }, []);

  // Dedup de instrumento: uma escala mundial (world-*) que duplica um instrumento
  // já presente no app (mesmo nome — ex.: SDQ, M-CHAT-R/F, Vanderbilt, SCARED…) é
  // redundante. A versão do app é a canônica; a cópia mundial sai do catálogo do
  // filtro para não contar/aparecer o mesmo instrumento duas vezes.
  const dedupedWorld = useMemo(() => {
    const appNames = new Set(CORE_FILTERABLE_CATALOG.map((s) => norm(s.name)));
    return world.filter(
      (s) => !(s.id.startsWith("world-") && appNames.has(norm(s.name))),
    );
  }, [world]);

  // Somente aplicações completas: fichas e referências sem preenchimento no app
  // não entram no filtro.
  const catalog = useMemo(
    () => unique([...CORE_FILTERABLE_CATALOG, ...dedupedWorld]).filter(opensInApp).filter(isFullApp),
    [dedupedWorld],
  );

  // Preferências antigas guardavam um destino; só o catálogo atual decide
  // o nome, o destino e a disponibilidade de cada atalho.
  const shortcutCatalog = useMemo(() => new Map(catalog.flatMap(scale => {
    const route = resolveAppRoute(scale);
    return route ? [[scale.id, { scale, route }] as const] : [];
  })), [catalog]);
  const favoriteLinks = favorites.flatMap(id => {
    const item = shortcutCatalog.get(id);
    return item ? [item] : [];
  });
  const recentLinks = recents.flatMap(({ id }) => {
    const item = shortcutCatalog.get(id);
    return item ? [item] : [];
  });

  // Lacuna 4: semanas de gestação só existem com a flag ligada; desligada, a idade é a de sempre.
  const correctedAgeOn = idadeCorrigidaEnabled(import.meta.env?.VITE_IDADE_CORRIGIDA);
  const [gestationalWeeks, setGestationalWeeks] = useState("");
  const resolvedAge = useMemo(
    () => {
      const base = resolveFilterAge(exactAge, selectedAge, search, faixasEtarias);
      return correctedAgeOn ? applyCorrectedFilterAge(base, gestationalWeeks) : base;
    },
    [exactAge, selectedAge, search, correctedAgeOn, gestationalWeeks],
  );
  const effectiveAgeRange = useMemo(
    () =>
      resolvedAge.status === "exact"
        ? { id: "exact", label: resolvedAge.label, min: resolvedAge.ageMonths!, max: resolvedAge.ageMonths! }
        : resolvedAge.status === "band"
          ? faixasEtarias.find((age) => age.id === selectedAge) ?? null
          : null,
    [resolvedAge, selectedAge],
  );
  const effectiveAgeOptions = effectiveAgeRange ? [effectiveAgeRange] : [];
  const visibleQueixas = useMemo(
    () => filterComplaintOptions(queixas, complaintSearch, selectedQueixas),
    [complaintSearch, selectedQueixas],
  );

  const hasSearch =
    resolvedAge.status !== "unspecified" ||
    search.trim().length >= 2 ||
    selectedQueixas.length > 0 ||
    Boolean(selectedAge) ||
    Boolean(selectedRespondente) ||
    Boolean(selectedCommunication) ||
    Boolean(selectedLiteracy) ||
    Boolean(selectedAssessmentType) ||
    selectedSignalIds.length > 0 ||
    timeBudget !== null;

  // === MOTOR CLÍNICO (advancedFilterLogic) — fonte ÚNICA de verdade ===
  const filterContext = useMemo<FilterContext>(() => {
    const inferredQueixas =
      selectedQueixas.length === 0 ? inferComplaintIds(search, queixas) : [];
    return {
      queixas: selectedQueixas.length > 0 ? selectedQueixas : inferredQueixas,
      // Contrato do motor: ageMonths é SOMENTE idade exata. Em modo faixa fica nulo;
      // o ponto médio da faixa (resolvedAge.ageMonths) nunca vira idade de validação.
      ageMonths: resolvedAge.status === "exact" ? resolvedAge.ageMonths : null,
      ageBand: resolvedAge.ageBand,
      ageInputInvalid: resolvedAge.status === "invalid",
      respondente: selectedRespondente ?? null,
      isVerbal:
        selectedCommunication === "verbal"
          ? true
          : selectedCommunication === "nonverbal"
            ? false
            : null,
      isLiterate:
        selectedLiteracy === "literate"
          ? true
          : selectedLiteracy === "preliterate"
            ? false
            : null,
      assessmentUse:
        selectedAssessmentType === "diagnostic"
          ? "diagnostico"
          : selectedAssessmentType === "monitoring"
            ? "monitorizacao"
            : null,
      selectedSignals: selectedSignalIds,
    };
  }, [
    selectedQueixas,
    resolvedAge,
    selectedRespondente,
    selectedCommunication,
    selectedLiteracy,
    selectedAssessmentType,
    selectedSignalIds,
    search,
  ]);

  // Novo perfil (idade, queixa, respondente, sinais…) = nova busca: as trocas manuais
  // do pódio anterior não valem para ele.
  useEffect(() => {
    setPodiumExcluded([]);
  }, [filterContext]);

  // Candidatos seguros, já ordenados por pertinência clínica. PODE SER VAZIO.
  const safeRanking = useMemo(
    () => {
      if (!hasSearch) return { matches: [], searchUnmatched: false, searchKnown: false, searchHits: new Map() as SearchHitMap };
      return rankSafely(catalog, filterContext, search, timeBudget);
    },
    [catalog, filterContext, search, hasSearch, timeBudget],
  );
  const refinedMatches = safeRanking.matches;
  const searchUnmatched = safeRanking.searchUnmatched;
  const searchKnown = safeRanking.searchKnown;
  const searchHits = safeRanking.searchHits;

  // Intenção lida do texto livre (respondente, tempo, finalidade, comunicação,
  // alfabetização). Só vira filtro com um toque da pessoa.
  const queryIntent = useMemo(() => parseFilterQueryIntent(search), [search]);
  // Polaridade das menções de queixa no texto: negado/passado/familiar NÃO
  // entram na busca e são explicados; incerto (dúvida/suspeita) só entra com
  // a confirmação da pessoa. Sem queixa inferida não há o que explicar.
  const complaintMentions = useMemo(
    () => (selectedQueixas.length === 0 ? analyzeComplaintMentions(search, queixas) : []),
    [search, selectedQueixas],
  );
  const excludedMentions = complaintMentions.filter((m) => m.status === "negated" || m.status === "past" || m.status === "family");
  const uncertainMentions = complaintMentions.filter((m) => m.status === "uncertain");
  const pendingIntents = useMemo(() => {
    const items: Array<{ id: string; label: string; apply: () => void }> = [];
    if (queryIntent.respondent && selectedRespondente !== queryIntent.respondent) {
      const respondent = queryIntent.respondent;
      items.push({ id: `resp-${respondent}`, label: INTENT_LABEL[respondent], apply: () => setSelectedRespondente(respondent) });
    }
    if (queryIntent.timeBudgetMinutes && timeBudget !== queryIntent.timeBudgetMinutes) {
      const minutes = queryIntent.timeBudgetMinutes;
      items.push({ id: `tempo-${minutes}`, label: `Até ${minutes} min`, apply: () => setTimeBudget(minutes) });
    }
    if (queryIntent.assessmentType && selectedAssessmentType !== queryIntent.assessmentType) {
      const type = queryIntent.assessmentType;
      items.push({ id: `tipo-${type}`, label: type === "monitoring" ? "Monitorização/seguimento" : "Avaliação diagnóstica", apply: () => setSelectedAssessmentType(type) });
    }
    if (queryIntent.communication && selectedCommunication !== queryIntent.communication) {
      const value = queryIntent.communication;
      items.push({ id: `com-${value}`, label: value === "nonverbal" ? "Criança não-verbal" : "Criança verbal", apply: () => setSelectedCommunication(value) });
    }
    if (queryIntent.literacy && selectedLiteracy !== queryIntent.literacy) {
      const value = queryIntent.literacy;
      items.push({ id: `alf-${value}`, label: value === "preliterate" ? "Pré-alfabetizada" : "Alfabetizada", apply: () => setSelectedLiteracy(value) });
    }
    // Sinais lidos do texto para as queixas ativas (selecionadas ou inferidas).
    // Aplicar marca a queixa-mãe junto — sinal órfão não existe no filtro.
    for (const signal of inferSignalIds(search, filterContext.queixas)) {
      if (selectedSignalIds.includes(signal.id)) continue;
      items.push({
        id: `sinal-${signal.id}`,
        label: `Sinal: ${signal.label}`,
        apply: () => {
          setSelectedQueixas((prev) => (prev.includes(signal.queixaId) ? prev : [...prev, signal.queixaId]));
          setSelectedSignalIds((prev) => (prev.includes(signal.id) ? prev : [...prev, signal.id]));
        },
      });
    }
    return items;
  }, [queryIntent, selectedRespondente, timeBudget, selectedAssessmentType, selectedCommunication, selectedLiteracy, search, filterContext.queixas, selectedSignalIds]);

  // Candidatos seguros SEM a busca livre: base do autocompletar (o que a
  // pessoa pode encontrar sem sair do perfil clínico atual).
  const safeCandidates = useMemo(
    () => filterScalesWithClinicalRescue(unique(catalog), filterContext).filter((m) => !m.isBroadbandFallback).map((m) => m.scale),
    [catalog, filterContext],
  );
  const autocompleteItems = useMemo<AutocompleteItem<ScaleEntry>[]>(
    () =>
      buildAutocomplete(search, safeCandidates, catalog, queixas.map((q) => ({ id: q.id, label: q.label, terms: q.parentHint ? [q.parentHint] : [] })), {
        limit: 8,
        formatAge: (scale) => formatScaleAgeRange(scale.ageMin, scale.ageMax),
      }),
    [search, safeCandidates, catalog],
  );
  const acVisible = acOpen && autocompleteItems.length > 0 && search.trim().length >= 2;
  const selectAutocomplete = (item: AutocompleteItem<ScaleEntry>) => {
    softTick();
    setAcOpen(false);
    setAcIndex(-1);
    if (item.kind === "queixa" && item.complaintId) {
      const id = item.complaintId;
      setSelectedQueixas((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setSearch("");
      return;
    }
    setSearch(item.label);
  };

  // "Você quis dizer": só quando a busca não reconheceu o termo.
  const searchSuggestions = useMemo(() => {
    if (!search.trim() || !searchUnmatched || searchKnown) return [];
    return suggestSearchCorrections(catalog, search, queixas.map((q) => ({ id: q.id, label: q.label })));
  }, [catalog, search, searchUnmatched, searchKnown]);
  const podiumPool = useMemo(
    () => refinedMatches.filter((m) => !podiumExcluded.includes(m.scale.id)),
    [refinedMatches, podiumExcluded],
  );
  const specificChoice = useMemo(() => {
    const context = resolveSpecificClinicalContext(filterContext, specificPurpose);
    // Sem finalidade explícita, mantém o comportamento e a ordenação anteriores.
    // Seguimento/monitorização explícitos passam pelas mesmas regras de segurança
    // do ranking: o perfil geral (pré-consulta) pode não admitir esses instrumentos.
    const pool = context !== filterContext && context.selectedSignals?.length &&
      context.respondente && context.ageMonths != null && !isAcuteRiskContext(context)
      ? rankSafely(catalog, context, search, timeBudget).matches.filter(m => !podiumExcluded.includes(m.scale.id))
      : podiumPool;
    return selectSpecificClinicalChoices(pool.filter(m => opensAsUsableTool(m.scale)), context);
  }, [podiumPool, filterContext, specificPurpose, catalog, search, timeBudget, podiumExcluded]);
  const refinedById = useMemo(
    () => new Map(podiumPool.map((m) => [m.scale.id, m])),
    [podiumPool],
  );

  // Contagens vivas por faceta ("e se eu escolher isto?"), pelo MESMO motor.
  const facetCounts = useMemo(() => {
    if (!hasSearch) return null;
    return computeFilterFacetCounts(catalog, filterContext, {
      respondentes: FILTER_RESPONDENT_OPTIONS,
      faixas: faixasEtarias,
      timeBudget,
    });
  }, [catalog, filterContext, hasSearch, timeBudget]);
  // A curadoria usa a mesma idade resolvida pelo motor: idade exata, ou faixa.
  const curatedAgeMonths = filterContext.ageMonths;
  const curatedAgeBand = filterContext.ageBand ?? null;
  const activeQueixas = filterContext.queixas;
  const rankedPool = useMemo(
    () => refinedMatches.map((m) => m.scale),
    [refinedMatches],
  );
  const sortedPool = useMemo(() => {
    if (sortMode === "relevancia") return rankedPool;
    const pool = [...rankedPool];
    if (sortMode === "favoritos") return [...pool.filter((s) => favoriteSet.has(s.id)), ...pool.filter((s) => !favoriteSet.has(s.id))];
    if (sortMode === "nome") return pool.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sortMode === "rapidas") {
      const minutes = (s: ScaleEntry) => parseScaleMinutes(s.tempo)?.max ?? Number.POSITIVE_INFINITY;
      return pool.sort((a, b) => minutes(a) - minutes(b) || a.name.localeCompare(b.name, "pt-BR"));
    }
    // "idade": faixa mais justa = menor amplitude entre as que cobrem a idade.
    return pool.sort((a, b) => a.ageMax - a.ageMin - (b.ageMax - b.ageMin) || a.name.localeCompare(b.name, "pt-BR"));
  }, [rankedPool, sortMode, favoriteSet]);
  // Expansion belongs only to this filtered result set, not future searches.
  const [catalogPreview, setCatalogPreview] = useState<{ pool: typeof rankedPool; limit: number } | null>(null);
  const previewGrid = useRef<HTMLDivElement>(null);
  const firstNewPreviewIndex = useRef<number | null>(null);
  const previewVisibleCount = Math.min(sortedPool.length, catalogPreview?.pool === rankedPool
    ? catalogPreview.limit : CATALOG_PREVIEW_BATCH);
  const previewRemaining = sortedPool.length - previewVisibleCount;
  useEffect(() => {
    const index = firstNewPreviewIndex.current;
    firstNewPreviewIndex.current = null;
    if (index !== null) {
      previewGrid.current?.querySelectorAll<HTMLAnchorElement>("[data-preview-scale-id]")[index]?.focus();
    }
  }, [previewVisibleCount]);

  function expandCatalogPreview() {
    firstNewPreviewIndex.current = previewVisibleCount;
    setCatalogPreview({ pool: rankedPool, limit: previewVisibleCount + CATALOG_PREVIEW_BATCH });
  }

  const hasSafeResults = refinedMatches.length > 0;
  const acuteRiskContext = isAcuteRiskContext(filterContext);
  const socialMindDiscovery = matchSocialMindDiscovery({ ...filterContext, acuteRisk: acuteRiskContext, timeBudget }, search);
  const queixaLabelOf = (id: string) => queixas.find((q) => q.id === id)?.label ?? id;
  // Diagnóstico do vazio: qual restrição elimina mais e quantos voltariam.
  const emptyDiagnosis = useMemo(() => {
    if (!hasSearch || hasSafeResults) return null;
    return diagnoseEmptyResult(catalog, filterContext, {
      timeBudget,
      queixaLabel: queixaLabelOf,
      respondentLabel: (id) => RESPONDENT_SHORT[id] ?? id,
    });
  }, [catalog, filterContext, hasSearch, hasSafeResults, timeBudget]);
  // Resultado veio do fallback de triagem ampla (sem instrumento específico).
  const usingBroadbandFallback =
    refinedMatches.length > 0 &&
    refinedMatches.every((m) => m.isBroadbandFallback);

  // Ranking clínico curado (clinicalRanking) para a queixa primária + idade.
  // É a FONTE de verdade do pódio: define explicitamente quem é ouro/prata/bronze
  // por idade×queixa. Cai para null quando não há queixa selecionada.
  const curatedTiers = useMemo(
    () =>
      selectCuratedTiers(
        activeQueixas,
        curatedAgeMonths,
        refinedById,
        selectedRespondente,
        curatedAgeBand,
      ),
    [activeQueixas, curatedAgeMonths, curatedAgeBand, selectedRespondente, refinedById],
  );

  // === PÓDIO: score-ordered, curated tiers as soft tiebreaker, quality threshold ≥60 ===
  const podiumDetail = useMemo(
    () =>
      selectPodiumDetailed(hasSafeResults ? podiumPool : [], curatedTiers, {
        selectedQueixas: activeQueixas,
        ageMonths: curatedAgeMonths,
        selectedSignals: selectedSignalIds,
        ageBand: curatedAgeBand,
      }),
    [
      podiumPool,
      hasSafeResults,
      curatedTiers,
      activeQueixas,
      curatedAgeMonths,
      curatedAgeBand,
      selectedSignalIds,
    ],
  );
  const auditedPodium = podiumDetail.podium;
  // Explicação do trio e lacunas honestas (papel, encaixe etário, sinais e teto).
  const podiumAudit = useMemo(
    () =>
      auditPodium({
        podium: podiumDetail,
        candidates: podiumPool,
        selectedQueixas: activeQueixas,
        selectedSignals: selectedSignalIds,
        selection: { exactAge: curatedAgeMonths, ageBand: curatedAgeBand },
        queixaLabel: (id) => queixas.find((q) => q.id === id)?.label ?? id,
        signalLabel: (id) => getFilterSignalLabels(activeQueixas, [id])[0] ?? id,
      }),
    [podiumDetail, podiumPool, activeQueixas, selectedSignalIds, curatedAgeMonths, curatedAgeBand],
  );

  // Síntese clínica referencia o Ouro do pódio directamente (elimina divergência).
  const clinicalRecommendation = useMemo(
    () => generateContextualRecommendation(refinedMatches, auditedPodium.ouro),
    [refinedMatches, auditedPodium],
  );

  // Ouro veio da tabela curada? Então mostramos o racional clínico específico.
  const podium = auditedPodium;
  const isCuratedOuro = Boolean(
    curatedTiers?.ouro && podium.ouro?.scale.id === curatedTiers.ouro,
  );
  const ranking = [
    rec(
      "Ouro",
      podium.ouro,
      isCuratedOuro
        ? curatedTiers!.reason
        : "Melhor instrumento para idade, queixa, finalidade e respondente.",
      "from-amber-500 via-yellow-600 to-red-800",
    ),
    rec(
      "Prata",
      podium.prata,
      "Complementar: domínio ou modo de aplicação diferente do Ouro.",
      "from-slate-400 via-slate-500 to-slate-700",
    ),
    rec(
      "Bronze",
      podium.bronze,
      "Apoio secundário ou triagem breve adicional.",
      "from-orange-500 via-amber-700 to-stone-800",
    ),
    rec(
      "Teste Direto",
      podium.direct,
      "Instrumento aplicado diretamente com a criança.",
      "from-blue-600 via-indigo-700 to-slate-950",
    ),
    rec(
      "Questionário Escolar",
      podium.school,
      "Questionário respondido por professor/contexto escolar.",
      "from-emerald-600 via-teal-700 to-slate-950",
    ),
  ];
  const qualitativeReportText = hasSafeResults
    ? buildQualitativeFilterReport({
        ranking,
        refinedMatches,
        clinicalRecommendation,
        selectedQueixas: activeQueixas,
        ageLabel: resolvedAge.label,
        selectedRespondente,
        selectedAssessmentType,
        selectedSignalIds,
        usingBroadbandFallback,
      })
    : "";
  const qualitativeReportParagraphs = qualitativeReportText
    .split(/\n\n+/)
    .filter(Boolean);

  // Texto pronto para o laudo — pódio recomendado + contexto do filtro.
  // Cálculo direto (barato) para não depender do array `ranking` recriado a cada render.
  const recommendationText = ((): string => {
    if (!hasSafeResults) return "";
    const ageLbl = resolvedAge.label;
    const queixasLbl = activeQueixas.length
      ? activeQueixas
          .map((id) => queixas.find((q) => q.id === id)?.label ?? id)
          .join(", ")
      : "não especificada";
    const respLbl = selectedRespondente ?? "qualquer";
    const lines = ranking
      .filter((r) => r.hasScale)
      .map(
        (r) =>
          `• ${r.slot}${r.clinicalTier ? ` (${r.clinicalTier})` : ""}: ${r.title}${r.source ? ` — ${r.source}` : ""}`,
      );
    return [
      "Recomendação de escalas — NeuroPed",
      `Idade: ${ageLbl} · Queixa(s): ${queixasLbl} · Respondente: ${respLbl}`,
      "",
      ...lines,
      "",
      "Relato qualitativo por extenso",
      qualitativeReportText,
      "",
      "Gerado pelo Filtro Clínico Inteligente — triagem de apoio; não substitui o julgamento clínico.",
    ].join("\n");
  })();

  const copyRecommendation = () => {
    if (!recommendationText) return;
    softTick();
    haptic.select();
    navigator.clipboard?.writeText(recommendationText).then(
      () => {
        setCopiedRec(true);
        setTimeout(() => setCopiedRec(false), 1800);
      },
      () => {
        /* clipboard indisponível — best-effort */
      },
    );
  };

  // Linhas estruturadas para exportação (PDF/CSV) — só escalas que abrem, com
  // os mesmos qualificadores clínicos exibidos nos cards.
  const medalOf = (slotLabel: string): MedalAudit | undefined => {
    const key = PODIUM_SLOT_KEY[slotLabel as Slot];
    return key ? podiumAudit.medals.find((m) => m.slot === key) : undefined;
  };
  const exportRows: FilterExportRow[] = ranking
    .filter((r) => r.hasScale && r.scale)
    .map((r) => {
      const s = r.scale!;
      return {
        slot: r.slot,
        clinicalTier: r.clinicalTier ?? "",
        name: s.name,
        fullName: s.fullName,
        ageRange: formatRecommendationAgeRange(s.ageMin, s.ageMax),
        respondente: s.respondente.join(" · "),
        validacaoBrasil: s.validacaoBrasil ?? "",
        tempo: s.tempo ?? "",
        scoringCutoff: getScaleScoringDisplay(s),
        fonte: s.fonte ?? "",
        reason: r.reason ?? "",
        papel: medalOf(r.slot)?.roleLabel ?? "",
        compatibilidadeEtaria: medalOf(r.slot)?.ageFitLabel ?? "",
      };
    });

  const buildExportMeta = (): FilterExportMeta => ({
    age: resolvedAge.label,
    queixas: activeQueixas.length
      ? activeQueixas
          .map((id) => queixas.find((q) => q.id === id)?.label ?? id)
          .join(", ")
      : "não especificada",
    respondente: selectedRespondente ?? "qualquer",
    generatedAtLabel: new Date().toLocaleDateString("pt-BR"),
    qualitativeReport: qualitativeReportText,
    lacunas: podiumAudit.gaps.map((gap) => gap.message),
  });

  const exportCsv = () => {
    if (!exportRows.length) return;
    softTick();
    haptic.select();
    downloadBlob(
      "neuroped-recomendacao-escalas.csv",
      "text/csv;charset=utf-8",
      buildFilterCsv(buildExportMeta(), exportRows),
    );
  };

  const exportPdf = async () => {
    if (!exportRows.length) return;
    softTick();
    haptic.select();
    try {
      const bytes = await buildFilterPdf(buildExportMeta(), exportRows);
      downloadBlob(
        "neuroped-recomendacao-escalas.pdf",
        "application/pdf",
        bytes,
      );
    } catch {
      /* exportação best-effort — não quebra a página */
    }
  };

  // Pool comparável = escalas preenchíveis do pódio, deduplicadas. Permite
  // comparar, p.ex., SCARED-pais × SCARED-criança — só instrumentos aplicáveis.
  const comparablePool: ScaleEntry[] = (() => {
    const seen = new Set<string>();
    const out: ScaleEntry[] = [];
    for (const r of ranking)
      if (r.hasScale && r.scale && !seen.has(r.scale.id)) {
        seen.add(r.scale.id);
        out.push(r.scale);
      }
    return out;
  })();
  const comparing = compareIds
    .map((id) => comparablePool.find((s) => s.id === id))
    .filter(Boolean) as ScaleEntry[];
  const toggleCompare = (id: string) => {
    softTick();
    haptic.select();
    setCompareIds((cur) =>
      cur.includes(id)
        ? cur.filter((x) => x !== id)
        : cur.length >= 3
          ? cur
          : [...cur, id],
    );
  };
  // Linhas do quadro comparativo — mesmos qualificadores clínicos dos cards.
  const COMPARE_ATTRS: { label: string; get: (s: ScaleEntry) => string }[] = [
    {
      label: "Faixa etária",
      get: (s) =>
        formatRecommendationAgeRange(s.ageMin, s.ageMax),
    },
    { label: "Respondente", get: (s) => s.respondente.join(" · ") },
    {
      label: "⏱️ Tempo",
      get: (s) => (s.tempo && s.tempo !== "—" ? s.tempo : "—"),
    },
    { label: "🇧🇷 Validação BR", get: (s) => s.validacaoBrasil || "—" },
    { label: "Interpretação / corte", get: (s) => getScaleScoringDisplay(s) || "—" },
    { label: "Licença", get: (s) => licenseChip(s)?.label || "—" },
    {
      label: "Aplicação",
      get: (s) =>
        isFullApp(s) ? "Preenchível no app" : "Ficha técnica / referência",
    },
    { label: "Fonte", get: (s) => s.fonte || "—" },
  ];

  const toggleQueixa = (id: string) => {
    softTick();
    haptic.select();
    setSelectedQueixas((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  };

  // Sugestão de co-ocorrência (comorbidade): ao marcar uma queixa, sugere marcar
  // TAMBÉM outra que costuma vir junto (ex.: autismo → sensorial). Agrega as
  // companheiras de todas as queixas marcadas, tira as já selecionadas, e mostra
  // as 3 mais comuns como chips clicáveis. Ajuda o pai/mãe a não perder o quadro
  // associado que quase sempre acompanha a queixa principal.
  const suggestedCompanions = useMemo(() => {
    if (selectedQueixas.length === 0) return [] as typeof queixas;
    const selected = new Set(selectedQueixas);
    const seen = new Set<string>();
    const out: typeof queixas = [];
    for (const qid of selectedQueixas) {
      for (const compId of QUEIXA_COOCORRENCIA[qid] || []) {
        if (selected.has(compId) || seen.has(compId)) continue;
        const cat = queixas.find((q) => q.id === compId);
        if (cat) {
          seen.add(compId);
          out.push(cat);
        }
      }
    }
    return out.slice(0, 3);
  }, [selectedQueixas]);

  const clearAll = () => {
    softTap();
    haptic.tap();
    clearFilterSessionState();
    setPrivateReportFilters(false);
    setReportInputVersion(value => value + 1);
    setSearch("");
    setExactAge({ years: "", months: "" });
    setComplaintSearch("");
    setSelectedAge(null);
    setSelectedQueixas([]);
    setSelectedRespondente(null);
    setSelectedCommunication(null);
    setSelectedLiteracy(null);
    setSelectedAssessmentType(null);
    setSpecificPurpose(null);
    setSelectedSignalIds([]);
    setTimeBudget(null);
    setSortMode("relevancia");
    setCompareIds([]);
  };

  // Resumo dos filtros aplicados (visão única + remoção individual).
  const appliedFilters: Array<{ id: string; label: string; remove: () => void }> = [];
  if (search.trim()) appliedFilters.push({ id: "busca", label: `“${search.trim()}”`, remove: () => setSearch("") });
  if (resolvedAge.status === "exact" || resolvedAge.status === "band") {
    appliedFilters.push({
      id: "idade",
      label: `Idade: ${resolvedAge.label}`,
      remove: () => {
        setExactAge({ years: "", months: "" });
        setSelectedAge(null);
      },
    });
  }
  for (const queixaId of selectedQueixas) {
    appliedFilters.push({ id: `queixa-${queixaId}`, label: queixaLabelOf(queixaId), remove: () => toggleQueixa(queixaId) });
  }
  if (selectedRespondente) {
    appliedFilters.push({ id: "resp", label: `Responde: ${RESPONDENT_SHORT[selectedRespondente] ?? selectedRespondente}`, remove: () => setSelectedRespondente(null) });
  }
  if (selectedCommunication) {
    appliedFilters.push({ id: "com", label: selectedCommunication === "verbal" ? "Verbal" : "Não-verbal", remove: () => setSelectedCommunication(null) });
  }
  if (selectedLiteracy) {
    appliedFilters.push({ id: "alf", label: selectedLiteracy === "literate" ? "Alfabetizada" : "Pré-alfabetizada", remove: () => setSelectedLiteracy(null) });
  }
  if (selectedAssessmentType) {
    appliedFilters.push({ id: "tipo", label: selectedAssessmentType === "diagnostic" ? "Diagnóstico" : "Monitorização", remove: () => setSelectedAssessmentType(null) });
  }
  if (selectedSignalIds.length) {
    appliedFilters.push({ id: "sinais", label: `${selectedSignalIds.length} ${selectedSignalIds.length === 1 ? "sinal" : "sinais"}`, remove: () => setSelectedSignalIds([]) });
  }
  if (timeBudget) appliedFilters.push({ id: "tempo", label: `Até ${timeBudget} min`, remove: () => setTimeBudget(null) });

  const filterVisualPilot = import.meta.env.VITE_FILTER_VISUAL_PILOT === "1";

  return (
    <div
      className="page-enter container-filtro filter-260-shell pb-4 sm:pb-8"
      data-filter-visual-pilot={filterVisualPilot ? "on" : undefined}
    >
      {/* Full-width header — premium calmo (consistente com a Home) */}
      <header data-filter-pilot-header className="relative overflow-hidden rounded-[2rem] border border-border/60 bg-gradient-to-b from-primary/[0.06] via-card/40 to-card/20 p-5 sm:p-7 shadow-sm backdrop-blur mb-4 sm:mb-5">
        <div
          aria-hidden="true"
          data-filter-pilot-glow
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br from-primary/15 to-chart-2/10 blur-3xl"
        />
        <div className="relative flex items-center gap-3.5 sm:gap-4">
          <div className="filter-260-iconbox flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/15 shadow-sm">
            <Filter
              className="h-[20px] w-[20px] sm:h-[22px] sm:w-[22px]"
              strokeWidth={1.9}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
              {filterVisualPilot ? "Escalas · apoio à decisão" : "Ranking clínico"}
            </p>
            <h1
              className="mt-0.5 text-2xl sm:text-[30px] leading-tight tracking-[-0.01em] text-foreground"
              style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
            >
              Filtro Clínico Inteligente
            </h1>
            <p className="mt-1 text-[13px] sm:text-sm leading-relaxed text-muted-foreground">
              {flashMode
                ? "Triagem rápida sem cadastro: informe idade e queixa para receber o ranking imediato."
                : filterVisualPilot
                  ? "Encontre instrumentos compatíveis com a idade, a queixa e quem vai responder."
                  : `Cruze idade, queixa, respondente e contexto${dedupedWorld.length ? ` — incluindo ${dedupedWorld.length} escalas mundiais sem custo` : ""}.`}
            </p>
          </div>
        </div>
      </header>

      <RoteiroAmandaPanel />

      {flashMode && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/25 dark:text-amber-100">
          Modo efêmero — saia da tela e os dados somem
        </div>
      )}

      {/* Métricas — faixa fina com divisores (consistente com a Home) */}
      <section
        className="mb-4 sm:mb-6 flex divide-x divide-border/50 overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-card/70 to-card/30 shadow-sm"
        aria-label="Métricas do filtro"
      >
        <div className="flex-1 px-3.5 py-3 sm:px-4 transition-colors hover:bg-muted/30">
          <div className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {catalog.length}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Filtráveis
          </p>
        </div>
        <div className="flex-1 px-3.5 py-3 sm:px-4 transition-colors hover:bg-muted/30">
          <div className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {dedupedWorld.length}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Mundiais
          </p>
        </div>
        <div className="flex-1 px-3.5 py-3 sm:px-4 transition-colors hover:bg-muted/30">
          <div className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {catalog.filter((s) => s.licencaUso === "livre").length}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Gratuitas
          </p>
        </div>
      </section>

      {/* Two-column grid: Controls (left) + Results (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 auto-rows-max">
        {/* LEFT COLUMN — Controls (Sticky on Desktop) */}
        <div
          className={
            hasSearch
              ? "lg:col-span-1 space-y-3 sm:space-y-4 lg:sticky lg:top-5 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto"
              : "lg:col-span-3 space-y-3 sm:space-y-4"
          }
        >
          <FilterReportInput key={reportInputVersion} onApply={signals => {
            setPrivateReportFilters(true);
            setSearch("");
            setSelectedQueixas([...new Set(signals.map(signal => signal.queixaId))]);
            setSelectedSignalIds(signals.map(signal => signal.id));
          }} />
          {privateReportFilters && <p role="status" className="text-sm text-muted-foreground">
            Sinais revisados aplicados. Confira a idade e o respondente para a escolha por sinais específicos.
          </p>}
          {/* Search & Filters */}
          <section className="space-y-2 sm:space-y-3 rounded-[1.5rem] border border-border/70 bg-card/80 p-3 sm:p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setAcOpen(true);
                  setAcIndex(-1);
                }}
                onFocus={() => setAcOpen(true)}
                onBlur={() => {
                  // Espera o clique numa opção (mousedown já selecionou) antes de fechar.
                  if (acBlurTimer.current) window.clearTimeout(acBlurTimer.current);
                  acBlurTimer.current = window.setTimeout(() => setAcOpen(false), 120);
                }}
                onKeyDown={(e) => {
                  if (acVisible && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End")) {
                    e.preventDefault();
                    setAcIndex((current) => moveActiveIndex(current, autocompleteItems.length, e.key as "ArrowDown" | "ArrowUp" | "Home" | "End"));
                    return;
                  }
                  if (e.key === "Enter" && acVisible && acIndex >= 0 && autocompleteItems[acIndex]) {
                    e.preventDefault();
                    selectAutocomplete(autocompleteItems[acIndex]);
                    return;
                  }
                  if (e.key === "Escape") {
                    if (acVisible) {
                      e.preventDefault();
                      setAcOpen(false);
                      setAcIndex(-1);
                      return;
                    }
                    if (search) {
                      e.preventDefault();
                      setSearch("");
                    }
                  }
                }}
                role="combobox"
                aria-expanded={acVisible}
                aria-controls="filter-autocomplete-listbox"
                aria-autocomplete="list"
                aria-activedescendant={acVisible && acIndex >= 0 ? `filter-ac-option-${acIndex}` : undefined}
                autoComplete="off"
                aria-label={
                  flashMode
                    ? "Idade e queixa para triagem sem cadastro"
                    : "Buscar por medicação, queixa ou nome da escala"
                }
                placeholder={
                  flashMode
                    ? "Ex.: 7 anos, não dorme, crise, desatenção..."
                    : "Ex.: mchat, snap, 5 anos não fala, pais, 10 min…"
                }
                className="h-9 sm:h-11 rounded-2xl pl-10 pr-10 text-sm"
                data-testid="input-search"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Limpar busca"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {acVisible && (
                <ul
                  id="filter-autocomplete-listbox"
                  role="listbox"
                  aria-label="Sugestões de busca"
                  data-testid="filter-autocomplete"
                  className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-border bg-popover p-1 shadow-lg"
                >
                  {autocompleteItems.map((item, index) => {
                    const active = index === acIndex;
                    const tone =
                      item.kind === "queixa"
                        ? "text-primary"
                        : item.kind === "fora_do_perfil"
                          ? "text-muted-foreground"
                          : item.kind === "correcao"
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-foreground";
                    return (
                      <li
                        key={item.id}
                        id={`filter-ac-option-${index}`}
                        role="option"
                        aria-selected={active}
                        data-testid="filter-autocomplete-option"
                        data-kind={item.kind}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          selectAutocomplete(item);
                        }}
                        onMouseEnter={() => setAcIndex(index)}
                        className={`cursor-pointer rounded-xl px-3 py-2 text-left ${active ? "bg-primary/10" : "hover:bg-muted/60"}`}
                      >
                        <p className={`text-sm font-bold ${tone}`}>
                          {item.kind === "queixa" ? "Marcar queixa: " : item.kind === "correcao" ? "Você quis dizer: " : ""}
                          <HighlightedText text={item.label} terms={item.highlight} />
                        </p>
                        {item.detail && <p className="text-[11px] text-muted-foreground line-clamp-1">{item.detail}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {pendingIntents.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-primary/20 bg-primary/5 px-2.5 py-2"
                data-testid="filter-query-intents"
                role="group"
                aria-label="Entendido da busca; toque para aplicar"
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                  Entendi da busca
                </span>
                {pendingIntents.map((intent) => (
                  <button
                    key={intent.id}
                    type="button"
                    onClick={() => {
                      softTick();
                      intent.apply();
                    }}
                    className="rounded-full border border-primary/40 bg-background px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-primary-foreground"
                  >
                    + {intent.label}
                  </button>
                ))}
                {pendingIntents.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      softTap();
                      pendingIntents.forEach((intent) => intent.apply());
                    }}
                    className="ml-auto text-[11px] font-black text-primary underline-offset-2 hover:underline"
                  >
                    Aplicar tudo
                  </button>
                )}
              </div>
            )}

            {(excludedMentions.length > 0 || uncertainMentions.length > 0) && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-muted/40 px-2.5 py-2"
                data-testid="filter-mention-notes"
                role="group"
                aria-label="O que foi entendido do texto e o que ficou fora da busca"
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Entendi do texto
                </span>
                {excludedMentions.map((mention) => (
                  <span key={mention.id} className="text-[11px] text-muted-foreground">
                    {mention.label}: {mention.explanation}
                  </span>
                ))}
                {uncertainMentions.map((mention) => (
                  <button
                    key={mention.id}
                    type="button"
                    title={mention.explanation}
                    onClick={() => {
                      softTick();
                      setSelectedQueixas((prev) => (prev.includes(mention.id) ? prev : [...prev, mention.id]));
                    }}
                    className="rounded-full border border-dashed border-primary/50 bg-background px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-primary-foreground"
                  >
                    + Confirmar: {mention.label}
                  </button>
                ))}
              </div>
            )}

            {searchSuggestions.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 text-[11px]"
                data-testid="filter-search-suggestions"
                role="group"
                aria-label="Sugestões de correção da busca"
              >
                <span className="font-semibold text-muted-foreground">Você quis dizer</span>
                {searchSuggestions.map((suggestion) => (
                  <button
                    key={`${suggestion.kind}-${suggestion.label}`}
                    type="button"
                    onClick={() => {
                      softTick();
                      if (suggestion.kind === "queixa" && suggestion.id) {
                        setSearch("");
                        setSelectedQueixas((prev) => (prev.includes(suggestion.id!) ? prev : [...prev, suggestion.id!]));
                      } else {
                        setSearch(suggestion.label);
                      }
                    }}
                    className="rounded-full border border-border bg-background px-2.5 py-1 font-bold text-foreground transition hover:border-primary/50"
                  >
                    {suggestion.label}
                    {suggestion.kind === "queixa" ? " (queixa)" : ""}
                  </button>
                ))}
              </div>
            )}

            {!hasSearch && (
              <div className="space-y-1.5 sm:space-y-2">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  ✨ Sugestões rápidas
                </p>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {QUICK_STARTS.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => {
                        softTap();
                        haptic.tap();
                        setExactAge({ years: "", months: "" });
                        setSelectedAge(q.age);
                        setSelectedQueixas(q.queixas);
                      }}
                      className="group flex items-center gap-1.5 rounded-2xl border border-border bg-background px-2.5 py-1.5 text-xs font-bold transition hover:border-primary/50 hover:bg-primary/5 active:scale-[0.97]"
                    >
                      <span
                        aria-hidden="true"
                        className="text-sm leading-none transition-transform group-hover:scale-110"
                      >
                        {q.emoji}
                      </span>
                      <span className="text-foreground">{q.label}</span>
                      <span className="text-[10px] font-medium text-muted-foreground">
                        · {q.sub}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Idade da criança
                </p>
                <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground sm:hidden" aria-hidden="true">
                  Deslize →
                </span>
              </div>
              <FilterAgeInputs value={exactAge} resolved={resolvedAge}
                onChange={(value) => { setExactAge(value); setSelectedAge(null); }}
                gestationalWeeks={correctedAgeOn ? { value: gestationalWeeks, onChange: setGestationalWeeks } : undefined} />
              <div className="np-horizontal-chips flex gap-1 sm:gap-2 overflow-x-auto pb-1" data-testid="age-band-scroll" aria-label="Faixas etárias; deslize horizontalmente para ver todas">
                {faixasEtarias.map((age) => (
                  <button
                    key={age.id}
                    type="button"
                    aria-pressed={selectedAge === age.id}
                    aria-label={chipName(age.label, facetCounts?.faixa[age.id], `Faixa etária ${age.label}`)}
                    onClick={() => {
                      setExactAge({ years: "", months: "" });
                      setSelectedAge((v) => (v === age.id ? null : age.id));
                    }}
                    className={`shrink-0 rounded-2xl border px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-bold transition ${selectedAge === age.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                  >
                    {age.label}
                    <CountBadge n={facetCounts?.faixa[age.id]} />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground truncate">
                    O que você observa · sintomas
                  </p>
                  {isCuratedOuro && podium.ouro && (
                    <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-[9px] sm:text-[10px] font-bold text-amber-900 dark:text-amber-200 whitespace-nowrap">
                      🧠 1ª linha: {podium.ouro.scale.name}
                    </span>
                  )}
                </div>
                {hasSearch && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearAll}
                    // No celular o rótulo é ocultado e sobrava um botão só de
                    // ícone, sem nome acessível (axe: button-name, crítico).
                    aria-label="Limpar sintomas selecionados"
                    className="h-6 sm:h-7 gap-1 px-2 text-xs"
                  >
                    <RotateCcw className="h-3 sm:h-3.5 w-3 sm:w-3.5" />{" "}
                    <span className="hidden sm:inline">limpar</span>
                  </Button>
                )}
              </div>
              <Input value={complaintSearch} onChange={(event) => setComplaintSearch(event.target.value)}
                aria-label="Localizar queixa ou sintoma" data-testid="filter-complaint-search"
                placeholder="Localizar: sono, fala, cefaleia, irritabilidade…"
                className="h-10 rounded-xl text-sm" maxLength={120} />
              <p className="text-xs text-muted-foreground" data-testid="filter-complaint-help">
                Marque uma ou mais queixas. Resultados específicos correspondem a pelo menos uma delas;
                complementos de triagem ampla são identificados separadamente. As marcadas continuam visíveis.
              </p>
              {visibleQueixas.length === 0 && (
                <p role="status" className="text-xs text-muted-foreground">Nenhuma queixa encontrada. Tente outro termo.</p>
              )}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 sm:grid-cols-3 lg:grid-cols-4" data-testid="filter-complaint-options">
                {visibleQueixas.map((q) => {
                  const sel = selectedQueixas.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      aria-pressed={sel}
                      onClick={() => toggleQueixa(q.id)}
                      className={`rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1.5 sm:py-2 text-left text-xs font-bold transition flex items-center gap-1.5 sm:gap-2 min-h-9 sm:min-h-auto ${sel ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"}`}
                    >
                      {q.emoji && (
                        <span
                          aria-hidden="true"
                          className="shrink-0 text-sm sm:text-base leading-none"
                        >
                          {q.emoji}
                        </span>
                      )}
                      {/* Sem truncate: rótulo POR EXTENSO + dica em linguagem de pai/mãe
                  (o que a criança faz), pra um leigo escolher a queixa certa. */}
                      <span className="min-w-0 flex flex-col">
                        <span className="whitespace-normal break-words text-[10px] sm:text-xs leading-tight">
                          {q.label}
                        </span>
                        {q.parentHint && (
                          <span
                            className={`whitespace-normal break-words text-[9px] sm:text-[10px] font-medium leading-tight ${sel ? "text-primary-foreground" : "text-muted-foreground"}`}
                          >
                            {q.parentHint}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              {suggestedCompanions.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-1.5 pt-1"
                  aria-label="Queixas que costumam vir junto"
                >
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    💡 Costuma vir junto:
                  </span>
                  {suggestedCompanions.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => toggleQueixa(q.id)}
                      aria-label={`Adicionar também a queixa ${q.label}`}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary transition hover:-translate-y-0.5 hover:bg-primary/20"
                    >
                      {q.emoji && <span aria-hidden="true">{q.emoji}</span>}
                      {q.label}
                      <span aria-hidden="true" className="text-primary/70">
                        ＋
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Quem responde
              </p>
              <div className="flex gap-1 sm:gap-2 overflow-x-auto pb-1">
                <button
                  key="crianca"
                  type="button"
                  aria-pressed={selectedRespondente === "teste_direto_crianca"}
                  aria-label={chipName("Direto", facetCounts?.respondente.teste_direto_crianca, "Direto — respondente: criança (teste direto preenchível)")}
                  onClick={() =>
                    setSelectedRespondente((v) =>
                      v === "teste_direto_crianca"
                        ? null
                        : "teste_direto_crianca",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedRespondente === "teste_direto_crianca" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">🧒</span>{" "}
                  <span className="hidden sm:inline">Direto</span>
                  <CountBadge n={facetCounts?.respondente.teste_direto_crianca} />
                </button>
                <button
                  key="pais"
                  type="button"
                  aria-pressed={selectedRespondente === "pais"}
                  aria-label={chipName("Pais", facetCounts?.respondente.pais, "Respondente: pais ou cuidador")}
                  onClick={() =>
                    setSelectedRespondente((v) =>
                      v === "pais" ? null : "pais",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedRespondente === "pais" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">👨‍👩‍👧</span>{" "}
                  <span className="hidden sm:inline">Pais</span>
                  <CountBadge n={facetCounts?.respondente.pais} />
                </button>
                <button
                  key="professor"
                  type="button"
                  aria-pressed={selectedRespondente === "professor"}
                  aria-label={chipName("Escola", facetCounts?.respondente.professor, "Respondente: professor ou escola")}
                  onClick={() =>
                    setSelectedRespondente((v) =>
                      v === "professor" ? null : "professor",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedRespondente === "professor" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">👨‍🏫</span>{" "}
                  <span className="hidden sm:inline">Escola</span>
                  <CountBadge n={facetCounts?.respondente.professor} />
                </button>
                <button
                  key="clinico"
                  type="button"
                  aria-pressed={selectedRespondente === "clinico"}
                  aria-label={chipName("Clínico", facetCounts?.respondente.clinico, "Respondente: clínico (observação direta)")}
                  onClick={() =>
                    setSelectedRespondente((v) =>
                      v === "clinico" ? null : "clinico",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedRespondente === "clinico" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">👨‍⚕️</span>{" "}
                  <span className="hidden sm:inline">Clínico</span>
                  <CountBadge n={facetCounts?.respondente.clinico} />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Comunicação
              </p>
              <div className="flex gap-1 sm:gap-2 overflow-x-auto pb-1">
                <button
                  key="verbal"
                  type="button"
                  aria-pressed={selectedCommunication === "verbal"}
                  aria-label={chipName("Fala", facetCounts?.comunicacao.verbal, "Fala — comunicação: criança verbal")}
                  onClick={() =>
                    setSelectedCommunication((v) =>
                      v === "verbal" ? null : "verbal",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedCommunication === "verbal" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">🗣️</span>{" "}
                  <span className="hidden sm:inline">Fala</span>
                  <CountBadge n={facetCounts?.comunicacao.verbal} />
                </button>
                <button
                  key="nonverbal"
                  type="button"
                  aria-pressed={selectedCommunication === "nonverbal"}
                  aria-label={chipName("Não-Verbal", facetCounts?.comunicacao.nonverbal, "Comunicação: criança não-verbal")}
                  onClick={() =>
                    setSelectedCommunication((v) =>
                      v === "nonverbal" ? null : "nonverbal",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedCommunication === "nonverbal" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">🤐</span>{" "}
                  <span className="hidden sm:inline">Não-Verbal</span>
                  <CountBadge n={facetCounts?.comunicacao.nonverbal} />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Alfabetização
              </p>
              <div className="flex gap-1 sm:gap-2 overflow-x-auto pb-1">
                <button
                  key="literate"
                  type="button"
                  aria-pressed={selectedLiteracy === "literate"}
                  aria-label={chipName("Alfabetizada", facetCounts?.alfabetizacao.literate, "Alfabetização: criança alfabetizada")}
                  onClick={() =>
                    setSelectedLiteracy((v) =>
                      v === "literate" ? null : "literate",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedLiteracy === "literate" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">📖</span>{" "}
                  <span className="hidden sm:inline">Alfabetizada</span>
                  <CountBadge n={facetCounts?.alfabetizacao.literate} />
                </button>
                <button
                  key="preliterate"
                  type="button"
                  aria-pressed={selectedLiteracy === "preliterate"}
                  aria-label={chipName("Pré-Alfab.", facetCounts?.alfabetizacao.preliterate, "Pré-Alfab. — alfabetização: criança pré-alfabetizada")}
                  onClick={() =>
                    setSelectedLiteracy((v) =>
                      v === "preliterate" ? null : "preliterate",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedLiteracy === "preliterate" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">👶</span>{" "}
                  <span className="hidden sm:inline">Pré-Alfab.</span>
                  <CountBadge n={facetCounts?.alfabetizacao.preliterate} />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Tipo de avaliação
              </p>
              <div className="flex gap-1 sm:gap-2 overflow-x-auto pb-1">
                <button
                  key="diagnostic"
                  type="button"
                  aria-pressed={selectedAssessmentType === "diagnostic"}
                  aria-label={chipName("Diagnóstico", facetCounts?.finalidade.diagnostic, "Tipo de avaliação: diagnóstico")}
                  onClick={() =>
                    setSelectedAssessmentType((v) =>
                      v === "diagnostic" ? null : "diagnostic",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedAssessmentType === "diagnostic" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">🔍</span>{" "}
                  <span className="hidden sm:inline">Diagnóstico</span>
                  <CountBadge n={facetCounts?.finalidade.diagnostic} />
                </button>
                <button
                  key="monitoring"
                  type="button"
                  aria-pressed={selectedAssessmentType === "monitoring"}
                  aria-label={chipName("Monitorização", facetCounts?.finalidade.monitoring, "Tipo de avaliação: monitorização")}
                  onClick={() =>
                    setSelectedAssessmentType((v) =>
                      v === "monitoring" ? null : "monitoring",
                    )
                  }
                  className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 sm:gap-2 whitespace-nowrap ${selectedAssessmentType === "monitoring" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                >
                  <span aria-hidden="true">📊</span>{" "}
                  <span className="hidden sm:inline">Monitorização</span>
                  <CountBadge n={facetCounts?.finalidade.monitoring} />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Tempo disponível
              </p>
              <div
                className="flex gap-1 sm:gap-2 overflow-x-auto pb-1"
                role="group"
                aria-label="Tempo disponível para aplicar"
                data-testid="filter-time-budget"
              >
                {TIME_BUCKETS.map((bucket) => (
                  <button
                    key={bucket.id}
                    type="button"
                    aria-pressed={timeBudget === bucket.minutes}
                    aria-label={chipName(bucket.label, facetCounts?.tempo[bucket.id], `Tempo disponível: ${bucket.label}`)}
                    onClick={() => {
                      softTick();
                      setTimeBudget((v) => (v === bucket.minutes ? null : bucket.minutes));
                    }}
                    className={`shrink-0 rounded-xl sm:rounded-2xl border px-2 sm:px-3 py-1 sm:py-2 text-xs font-bold transition min-h-8 sm:min-h-10 flex items-center gap-1 whitespace-nowrap ${timeBudget === bucket.minutes ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40"}`}
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {bucket.label}
                    <CountBadge n={facetCounts?.tempo[bucket.id]} />
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Instrumentos sem tempo aferido continuam visíveis, sinalizados.
              </p>
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-border/50">
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Disponibilidade no app
              </p>
              <p className="text-[10px] leading-relaxed text-muted-foreground" data-testid="filter-availability-note">
                <span aria-hidden="true">✅</span> Somente instrumentos que abrem e são preenchidos integralmente dentro do app.
              </p>
            </div>
          </section>

          {/* Mascote Inteligente — muda com padrão detectado */}
          {!hasSearch && (
            <div className="flex justify-center mt-4">
              <Mascote
                contexto="home"
                size="md"
                fala="Conte a idade e os sinais observados. Eu ajudo a organizar as opções mais adequadas."
              />
            </div>
          )}

          {/* Sintomas populares — aparece assim que uma queixa é marcada (não exige
          idade). Muitos sinais em linguagem de pai/mãe, tocáveis, estilo Lovable. */}
          {selectedQueixas.length >= 1 && (
            <div className="mt-4">
              <PopularSymptomPicker
                selectedQueixas={selectedQueixas}
                selectedSignalIds={selectedSignalIds}
                onToggle={(signalId) => {
                  softTick();
                  haptic.select();
                  setSelectedSignalIds((prev) =>
                    prev.includes(signalId)
                      ? prev.filter((x) => x !== signalId)
                      : [...prev, signalId],
                  );
                }}
                onClear={() => {
                  softTap();
                  haptic.tap();
                  setSelectedSignalIds([]);
                }}
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN — Results (lg:col-span-2) */}
        {hasSearch && (
          <section className="space-y-3 lg:col-span-2">
            {acuteRiskContext && (
              <div
                className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-950 dark:border-red-800 dark:bg-red-950/35 dark:text-red-100"
                role="alert"
              >
                <p className="font-black">
                  Priorize a segurança antes de qualquer escala.
                </p>
                <p className="mt-1 leading-relaxed">
                  Se houver perigo imediato, tentativa em curso ou risco de a
                  pessoa se machucar, não a deixe sozinha: acione o SAMU 192 ou
                  procure um serviço de emergência. O ranking é apenas apoio e
                  não substitui avaliação clínica imediata.
                </p>
              </div>
            )}
            <div data-filter-pilot-results className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  {filterVisualPilot ? "Resultados do filtro" : "saída obrigatória"}
                </p>
                <h2
                  className="text-xl text-foreground"
                  style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
                >
                  Recomendações por prioridade clínica
                </h2>
                {filterVisualPilot && (
                  <p className="np-filter-pilot-feedback" aria-hidden="true">
                    <span
                      key={hasSafeResults ? refinedMatches.length : "empty"}
                      data-testid="filter-pilot-result-mark"
                      data-matched={hasSafeResults ? "yes" : "no"}
                    />
                    {hasSafeResults
                      ? `${refinedMatches.length} ${refinedMatches.length === 1 ? "escala compatível" : "escalas compatíveis"}`
                      : "Nenhuma escala para este recorte"}
                  </p>
                )}
              </div>
              {hasSafeResults && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyRecommendation}
                    className="gap-1.5"
                    aria-label="Copiar recomendação para o laudo"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {copiedRec ? "Copiado!" : "Copiar"}
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportPdf}
                    className="gap-1.5"
                    aria-label="Exportar recomendação em PDF"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">PDF</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportCsv}
                    className="gap-1.5"
                    aria-label="Exportar recomendação em CSV (Excel)"
                  >
                    <Table className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">CSV</span>
                  </Button>
                </div>
              )}
            </div>
            {specificChoice.state !== "inactive" && (
              <details open={privateReportFilters || undefined} data-testid="filter-specific-choice" className="space-y-2 rounded-2xl border border-border bg-card p-3 text-sm">
                <summary className="cursor-pointer font-semibold">Escolha por sinais específicos</summary>
                <p className="text-muted-foreground">Esta seleção exige correspondência direta com os sinais marcados. O pódio geral continua separado.</p>
                {specificChoice.state === "needs_age" ? <p>Informe a idade exata para confirmar a faixa de aplicação.</p> :
                  specificChoice.state === "needs_respondent" ? <p>Escolha quem vai responder para confirmar a modalidade.</p> : <>
                  <label className="block text-sm" htmlFor="filter-specific-purpose">
                    Finalidade da escolha por sinais
                  </label>
                  <select id="filter-specific-purpose" value={specificPurpose ?? ""}
                    onChange={event => {
                      const value = event.target.value;
                      setSpecificPurpose(value === "triagem" || value === "monitorizacao" || value === "seguimento" ? value : null);
                    }}
                    className="max-w-full rounded-lg border border-border bg-background px-2 py-1 text-sm">
                    <option value="">Usar finalidade do filtro geral</option>
                    <option value="triagem">Triagem</option>
                    <option value="monitorizacao">Monitorização</option>
                    <option value="seguimento">Seguimento</option>
                  </select>
                  {specificChoice.choices.length > 0 ? <ol className="list-decimal space-y-1 pl-5">
                    {specificChoice.choices.map(({match, signals, questions}) => {
                      const route = resolveAppRoute(match.scale);
                      return <li key={match.scale.id}>
                        {route ? <Link href={route} className="font-semibold underline">{match.scale.name}</Link> : <strong>{match.scale.name}</strong>}
                        {" · "}{questions} itens · cobertura direta: {signals.map(id=>getFilterSignalLabels(activeQueixas,[id])[0] ?? id).join(", ")}.
                      </li>;
                    })}
                  </ol> : <p>Nenhum instrumento aplicável com cobertura direta confirmada neste perfil.</p>}
                  <p data-testid="filter-specific-gap">Sinais sem cobertura direta na seleção: {specificChoice.uncovered.map(id=>getFilterSignalLabels(activeQueixas,[id])[0] ?? id).join(", ") || "nenhum"}. {specificChoice.questionCount} itens no total.</p>
                </>}
              </details>
            )}
            {usingBroadbandFallback && (
              <div
                className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100"
                role="note"
              >
                Sem instrumento <strong>específico</strong> validado para esta
                combinação nesta idade. Mostrando <strong>triagem ampla</strong>{" "}
                apropriada à idade (instrumentos reais) — use como rastreio
                inicial, não como avaliação específica.
              </div>
            )}
            <p className="sr-only" role="status" aria-live="polite">
              {hasSafeResults
                ? `${refinedMatches.length} escala${refinedMatches.length === 1 ? "" : "s"} segura${refinedMatches.length === 1 ? "" : "s"} encontrada${refinedMatches.length === 1 ? "" : "s"} para este perfil.`
                : "Nenhuma escala segura para este perfil. Refine idade, queixa ou respondente."}
            </p>

            {appliedFilters.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                data-testid="filter-applied-chips"
                role="group"
                aria-label="Filtros aplicados"
              >
                {filterVisualPilot && <span className="np-filter-pilot-criteria-label">Critérios ativos</span>}
                {appliedFilters.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      softTick();
                      chip.remove();
                    }}
                    aria-label={`Remover filtro ${chip.label}`}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground transition hover:border-destructive/50 hover:text-destructive"
                  >
                    {chip.label}
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            {/* Termo de busca sem correspondência: os resultados vêm dos
            filtros estruturados — dizer isso evita que um erro de digitação
            pareça ter produzido resultados "da busca". */}
            {hasSafeResults && searchUnmatched && (
              <p
                role="status"
                data-testid="filter-search-unmatched"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold text-amber-900 dark:text-amber-100"
              >
                {searchKnown
                  ? <>Termo “{search.trim()}” existe no catálogo de escalas, mas os instrumentos que casam não são seguros para este perfil (idade, queixa, respondente). O ranking abaixo vem dos filtros estruturados, não da busca.</>
                  : <>Termo “{search.trim()}” não reconhecido no catálogo de escalas — o ranking abaixo vem dos filtros estruturados (idade, queixa, respondente), não da busca.</>}
              </p>
            )}

            {/* Síntese clínica do motor de filtragem avançada */}
            {refinedMatches.length > 0 && (
              <div
                className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5 p-3 sm:p-4"
                data-testid="filter-safe-results-summary"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                  síntese clínica
                </p>
                <p className="mt-1 text-sm font-bold text-foreground">
                  {clinicalRecommendation}
                </p>
              </div>
            )}

            {/* Recomendações OPB Estruturadas (queixa única) — derivadas do ranking
            clínico curado; só aparecem quando o trio inteiro já passou pelo
            motor clínico para este perfil. */}
            {(() => {
              if (!hasSafeResults || activeQueixas.length !== 1) return null;
              const queixaId = activeQueixas[0];
              const rule = getClinicalTiers(queixaId, curatedAgeMonths);
              if (!rule || !rule.prata || !rule.bronze) return null;

              // Não contorna idade, respondente, licença nem bloqueios clínicos:
              // uma escala curada só entra no OPB se estiver no resultado refinado.
              const resolveScale = (id: string) => refinedById.get(id)?.scale;
              const sOuro = resolveScale(rule.ouro);
              const sPrata = resolveScale(rule.prata);
              const sBronze = resolveScale(rule.bronze);
              if (!sOuro || !sPrata || !sBronze) return null;

              const refNote = (s: ScaleEntry) => {
                if (opensAsUsableTool(s)) return "";
                return " · Abre como recurso complementar ou ficha, não como escala de itens preenchível aqui.";
              };

              const queixaLabel =
                queixas.find((q) => q.id === queixaId)?.label ?? queixaId;
              const ageRangeLabel = effectiveAgeRange
                ? effectiveAgeRange.label
                : `${rule.ageMin}–${rule.ageMax} meses`;

              const recommendations: QueixaAgeRecommendations = {
                queixa: queixaId,
                ageRange: ageRangeLabel,
                ageMin: rule.ageMin,
                ageMax: rule.ageMax,
                ouro: buildOPB(
                  "ouro",
                  sOuro,
                  rule.reason + refNote(sOuro),
                  queixaLabel,
                ),
                prata: buildOPB(
                  "prata",
                  sPrata,
                  OPB_WHY.prata + refNote(sPrata),
                  queixaLabel,
                ),
                bronze: buildOPB(
                  "bronze",
                  sBronze,
                  OPB_WHY.bronze + refNote(sBronze),
                  queixaLabel,
                ),
              };

              return (
                <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 sm:p-6">
                  <OPBRecommendationCards recommendations={recommendations} />
                </div>
              );
            })()}

            {/* Plano de avaliação em fases — leitura operacional do pódio
            auditado (herdeiro honesto do antigo showcase BLOCO 3): mesmas
            escalas já aprovadas pelo motor, com ordem de aplicação e orçamento
            de tempo real do catálogo. */}
            {hasSafeResults && <AssessmentPlanCard podium={podium} />}

            {socialMindDiscovery && (
              <SocialMindEntry months={socialMindDiscovery.months} mode={socialMindDiscovery.mode} />
            )}

            {/* Testes Diretos / para Pais — só quando o motor achou escala segura.
            Coerência: não sugerir testes quando a saída é "nenhuma escala segura". */}
            {hasSafeResults && (
              <>
                <DirectTestsRecommender
                  selectedQueixas={activeQueixas}
                  selectedAge={effectiveAgeRange?.id ?? null}
                  faixasEtarias={effectiveAgeOptions}
                />
                <ParentTestsRecommender
                  selectedQueixas={activeQueixas}
                  selectedAge={effectiveAgeRange?.id ?? null}
                  faixasEtarias={effectiveAgeOptions}
                />
              </>
            )}

            {hasSafeResults && (
              <div className="flex items-center gap-2.5 px-0.5 pt-1">
                <span className="text-lg" aria-hidden="true">
                  🎯
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                    Pódio clínico para este perfil
                  </p>
                  <p className="text-[12px] leading-snug text-muted-foreground">
                    Priorizado por idade, queixa e respondente. Cada card mostra{" "}
                    <strong className="text-foreground">
                      🇧🇷 validação no Brasil
                    </strong>
                    , <strong className="text-foreground">⏱️ tempo</strong> e{" "}
                    <strong className="text-foreground">
                      🎯 ponto de corte
                    </strong>{" "}
                    quando disponíveis — toque para abrir.
                  </p>
                </div>
              </div>
            )}

            {!hasSafeResults ? (
              <Card className="border-2 border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
                <CardContent className="space-y-3 p-5 text-sm text-amber-900 dark:text-amber-100">
                  <div className="flex items-start gap-3 font-bold">
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                    <span>{resolvedAge.status === "invalid" ? resolvedAge.message : SAFE_EMPTY_MESSAGE}</span>
                  </div>
                  {emptyDiagnosis && emptyDiagnosis.acuteRisk && (
                    <p className="text-xs font-semibold" data-testid="filter-empty-acute">
                      Contexto de risco agudo: o filtro não completa com instrumentos de outro domínio. Conduza avaliação de segurança presencial.
                    </p>
                  )}
                  {emptyDiagnosis && !emptyDiagnosis.acuteRisk && !emptyDiagnosis.invalidAge && emptyDiagnosis.hints.length > 0 && (
                    <div className="space-y-1.5" data-testid="filter-empty-diagnosis">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em]">
                        O que mais restringe — toque para ajustar
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {emptyDiagnosis.hints.slice(0, 5).map((hint) => {
                          const apply = () => {
                            softTick();
                            switch (hint.dimension) {
                              case "respondente":
                                setSelectedRespondente(null);
                                break;
                              case "sinais":
                                setSelectedSignalIds([]);
                                break;
                              case "finalidade":
                                setSelectedAssessmentType(null);
                                break;
                              case "comunicacao":
                                setSelectedCommunication(null);
                                break;
                              case "alfabetizacao":
                                setSelectedLiteracy(null);
                                break;
                              case "tempo":
                                setTimeBudget(null);
                                break;
                              case "queixa":
                                if (hint.keepQueixa) setSelectedQueixas([hint.keepQueixa]);
                                break;
                              case "idade":
                                document.getElementById("filter-age-years")?.focus();
                                break;
                            }
                          };
                          return (
                            <button
                              key={`${hint.dimension}-${hint.keepQueixa ?? ""}`}
                              type="button"
                              onClick={apply}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-background/80 px-2.5 py-1 text-[11px] font-bold text-amber-900 transition hover:border-amber-600 dark:text-amber-100"
                            >
                              {hint.label}
                              <span className="rounded-full bg-amber-200/70 px-1.5 text-[10px] font-black tabular-nums text-amber-950 dark:bg-amber-800/60 dark:text-amber-50">
                                +{hint.countIfRelaxed}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {emptyDiagnosis && emptyDiagnosis.safetyBlocked.length > 0 && (
                    <p className="text-xs" data-testid="filter-empty-safety">
                      Bloqueados por segurança (não relaxáveis):{" "}
                      {emptyDiagnosis.safetyBlocked.map((b) => `${b.reason} (${b.count})`).join(" · ")}
                    </p>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
              {podiumExcluded.length > 0 && (
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px]" data-testid="filter-podium-swapped">
                  <span>
                    Pódio recalculado sem {podiumExcluded.length} escala(s) trocada(s) por você.
                  </span>
                  <button
                    type="button"
                    onClick={() => setPodiumExcluded([])}
                    className="inline-flex min-h-7 items-center rounded-md border border-border px-2 font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                  >
                    Restaurar pódio sugerido
                  </button>
                </div>
              )}
              {podiumAudit.gaps.length > 0 && (
                <div
                  className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
                  data-testid="filter-podium-gaps"
                >
                  <strong>Lacunas e avisos do trio:</strong>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {podiumAudit.gaps.map((gap, index) => (
                      <li key={gap.kind + "-" + index}>
                        {gap.message}
                        {gap.alternativeId && (() => {
                          const scale = podiumPool.find((match) => match.scale.id === gap.alternativeId)?.scale;
                          if (!scale) return null;
                          const route = resolveAppRoute(scale) ?? "/generic-scale/" + scale.id;
                          return (
                            <Link
                              href={route}
                              onClick={() => rememberOpened(scale, route)}
                              data-testid="filter-signal-alternative"
                              className="ml-1 font-semibold underline underline-offset-2"
                            >
                              Abrir alternativa fora do trio
                            </Link>
                          );
                        })()}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="filter-260-grid">
                {ranking.map((item) => {
                  const reasons = item.hasScale
                    ? getRecommendationReasons(
                        item.scale,
                        activeQueixas,
                        effectiveAgeRange,
                      )
                    : [];
                  const ctaLabel = !item.hasScale
                    ? "—"
                    : item.implementationStatus === "complete" ||
                        (item.scale && opensAsUsableTool(item.scale))
                      ? "Abrir aplicação"
                      : "Abrir uso interno";
                  const cardInner = (
                    <Card
                      data-testid={item.hasScale ? "filter-result-card" : undefined}
                      data-scale-id={item.scale?.id}
                      data-age-min={item.scale?.ageMin}
                      data-age-max={item.scale?.ageMax}
                      className={`filter-260-card group h-full border-border/70 bg-card/90 transition-all duration-200 ${item.hasScale ? "cursor-pointer hover:border-primary/40 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0" : "opacity-70"} ${item.tier ? `tier-${item.tier}` : ""}`}
                    >
                      <CardContent className="filter-260-card-content">
                        <div className="filter-260-medalrow flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={`filter-260-medal ${item.tier ? `medal-${item.tier}` : "medal-direto"}`}
                          >
                            <span aria-hidden="true">
                              {slotEmoji(item.slot)}
                            </span>{" "}
                            {item.slot}
                          </Badge>
                          {item.clinicalTier && (
                            <Badge
                              variant="secondary"
                              className="filter-260-badge text-[10px]"
                            >
                              {item.clinicalTier}
                            </Badge>
                          )}
                          {item.confidence !== null && (
                            <span
                              className="inline-block rounded-full border border-border bg-muted/50 px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground"
                              title="Aderência ao perfil informado — combina a força do casamento clínico (idade, queixa, respondente) com quantos filtros você preencheu. NÃO é sensibilidade/especificidade do instrumento."
                            >
                              {item.confidence}% aderência
                            </span>
                          )}
                          {(() => {
                            const lc = licenseChip(item.scale);
                            return lc ? (
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${lc.cls}`}
                              >
                                {lc.label}
                              </span>
                            ) : null;
                          })()}
                          {(() => {
                            const bv = brValidationChip(item.scale);
                            return bv ? (
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${bv.cls}`}
                              >
                                {bv.label}
                              </span>
                            ) : null;
                          })()}
                          {(() => {
                            const t = timeChip(item.scale);
                            return t ? (
                              <span className="inline-block rounded-full border border-border bg-muted/50 px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                                ⏱️ {t}
                              </span>
                            ) : null;
                          })()}
                        </div>
                        {item.warnings.length > 0 && (
                          <div className="rounded-lg border border-red-300 bg-red-50 px-2 py-1.5 text-[11px] font-bold leading-snug text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                            {item.warnings.map((w) => (
                              <p key={w}>{w}</p>
                            ))}
                          </div>
                        )}
                        <div className="filter-260-head">
                          <div
                            className={`filter-260-symbol bg-gradient-to-br ${item.tone}`}
                          >
                            {icon(item.slot)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="filter-260-title group-hover:text-primary">
                              {item.hasScale ? (
                                <Link
                                  href={item.route}
                                  className="inline-flex min-h-6 items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                >
                                  {item.title}
                                </Link>
                              ) : (
                                item.title
                              )}
                            </h3>
                            <p className="filter-260-subtitle">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        {reasons.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {reasons.map((r) => (
                              <Badge
                                key={r}
                                variant="secondary"
                                className="filter-260-badge text-[10px]"
                              >
                                {r}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {!item.hasScale && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                            <strong>Por que vazio:</strong>{" "}
                            {emptySlotReason(item.slot, {
                              hasQueixa: selectedQueixas.length > 0,
                              hasAge: Boolean(effectiveAgeRange),
                              respondente: selectedRespondente,
                              communication: selectedCommunication,
                            })}
                          </div>
                        )}
                        {item.hasScale && (
                          <div className="filter-260-evidence">
                            <strong>Motivo:</strong> {item.reason}
                          </div>
                        )}
                        {item.hasScale && (() => {
                          const medal: MedalAudit | undefined = podiumAudit.medals.find(
                            (m) => m.slot === PODIUM_SLOT_KEY[item.slot as Slot],
                          );
                          if (!medal) return null;
                          return (
                            <>
                              <div className="filter-260-evidence" data-testid="medal-role">
                                <strong>{medal.roleLabel}:</strong> {medal.addsLabel}
                              </div>
                              <div className="filter-260-why" data-testid="medal-practical">
                                <strong>Quem responde:</strong> {medal.respondentLabel} ·{" "}
                                <strong>Tempo:</strong> {medal.timeLabel} ·{" "}
                                <strong>Idade:</strong> {medal.ageFitLabel} ·{" "}
                                <strong>Itens:</strong> {medal.questionCountLabel}
                              </div>
                            </>
                          );
                        })()}
                        {item.hasScale && item.clinicalReason && (
                          <div className="filter-260-evidence">
                            <strong>Por que ranqueou:</strong>{" "}
                            {item.clinicalReason}
                          </div>
                        )}
                        {item.hasScale && (
                          <div className="filter-260-why">
                            <strong>Estado:</strong> {item.state}
                          </div>
                        )}
                        {item.scale && getScaleScoringDisplay(item.scale) && (
                          <div className="filter-260-source line-clamp-2">
                            <strong>Interpretação / corte:</strong>{" "}
                            {getScaleScoringDisplay(item.scale)}
                          </div>
                        )}
                        {item.source && (
                          <div className="filter-260-source">
                            <strong>Fonte:</strong> {item.source}
                          </div>
                        )}
                        {(() => {
                          const pm = pubmedRef(item.scale);
                          return pm ? (
                            <div className="filter-260-source">
                              <a
                                href={pm.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-6 items-center font-bold text-primary underline underline-offset-2 hover:opacity-80"
                              >
                                📄 Estudo (PubMed {pm.pmid})
                              </a>
                            </div>
                          ) : null;
                        })()}
                        <div className="mt-auto flex items-center justify-between text-xs font-bold text-primary">
                          {item.hasScale && item.scale && !flashMode && (
                            <button
                              type="button"
                              onClick={() => toggleFavorite(item.scale!.id)}
                              aria-pressed={favoriteSet.has(item.scale.id)}
                              aria-label={`${favoriteSet.has(item.scale.id) ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${item.scale.name}`}
                              data-testid="filter-favorite-toggle"
                              className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                            >
                              <Star className={`h-4 w-4 ${favoriteSet.has(item.scale.id) ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden="true" />
                            </button>
                          )}
                          {item.hasScale && item.scale && ["Ouro", "Prata", "Bronze"].includes(item.slot) && (
                            <button
                              type="button"
                              data-testid="medal-swap"
                              onClick={() => {
                                const id = item.scale!.id;
                                setPodiumExcluded((prev) => (prev.includes(id) ? prev : [...prev, id]));
                              }}
                              className="mr-2 inline-flex min-h-6 items-center rounded-md border border-border px-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                            >
                              Trocar esta escala
                            </button>
                          )}
                          {item.hasScale ? (
                            <Link
                              href={item.route}
                              onClick={() => item.scale && rememberOpened(item.scale, item.route)}
                              className="inline-flex min-h-6 items-center gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                            >
                              <span>{ctaLabel}</span>
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          ) : (
                            <span>{ctaLabel}</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                  // O card possui links internos (aplicação e PubMed). Um Link
                  // envolvendo todo o card criava <a> dentro de <a>, quebrando
                  // DOM, teclado e o clique no estudo externo.
                  return (
                    <div key={item.slot} className="block h-full">
                      {cardInner}
                    </div>
                  );
                })}
              </div>
              </>
            )}

            {/* Comparação lado a lado — 2 a 3 escalas recomendadas, atributo a
            atributo (idade, respondente, tempo, validação BR, corte, licença). */}
            {hasSafeResults && comparablePool.length >= 2 && (
              <section className="space-y-2.5 rounded-2xl border border-border/70 bg-card/60 p-3 sm:p-4">
                <div className="flex items-center gap-2.5 px-0.5">
                  <span className="text-lg" aria-hidden="true">
                    ⚖️
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      Comparar lado a lado
                    </p>
                    <p className="text-[12px] leading-snug text-muted-foreground">
                      Escolha 2 a 3 escalas para comparar atributo a atributo
                      (ex.: versão dos pais × da criança).
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {comparablePool.map((s) => {
                    const on = compareIds.includes(s.id);
                    const disabled = !on && compareIds.length >= 3;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleCompare(s.id)}
                        disabled={disabled}
                        aria-pressed={on}
                        className={`rounded-2xl border px-2.5 py-1.5 text-xs font-bold transition ${on ? "border-primary bg-primary text-primary-foreground shadow-sm" : disabled ? "cursor-not-allowed border-border bg-muted/40 text-muted-foreground/60" : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"}`}
                      >
                        {on ? "✓ " : ""}
                        {s.name}
                      </button>
                    );
                  })}
                  {compareIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        softTap();
                        haptic.tap();
                        setCompareIds([]);
                      }}
                      className="rounded-2xl border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-muted-foreground transition hover:border-primary/40"
                    >
                      limpar
                    </button>
                  )}
                </div>
                {comparing.length >= 2 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                      <thead>
                        <tr>
                          <th className="w-28 border-b border-border/60 px-2 py-2 align-bottom text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Atributo
                          </th>
                          {comparing.map((s) => (
                            <th
                              key={s.id}
                              className="border-b border-border/60 px-2 py-2 align-bottom"
                            >
                              <span className="block font-black leading-tight text-foreground">
                                {s.name}
                              </span>
                              <span className="block text-[10px] font-medium leading-tight text-muted-foreground line-clamp-2">
                                {s.fullName}
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {COMPARE_ATTRS.map((attr) => (
                          <tr key={attr.label} className="align-top">
                            <td className="border-b border-border/40 px-2 py-1.5 text-[11px] font-semibold text-muted-foreground">
                              {attr.label}
                            </td>
                            {comparing.map((s) => (
                              <td
                                key={s.id}
                                className="border-b border-border/40 px-2 py-1.5 text-[11px] leading-snug text-foreground"
                              >
                                {attr.get(s)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-0.5 text-[11px] italic text-muted-foreground">
                    Selecione pelo menos 2 escalas acima para ver o quadro
                    comparativo.
                  </p>
                )}
              </section>
            )}

            {hasSafeResults && qualitativeReportParagraphs.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-primary/20 bg-card/70 p-4 sm:p-5">
                <div className="flex items-start gap-2.5">
                  <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      relato qualitativo final
                    </p>
                    <h3 className="text-sm font-black text-foreground">
                      Interpretação por extenso do pódio
                    </h3>
                  </div>
                </div>
                <div className="space-y-2.5 text-[12px] leading-relaxed text-foreground">
                  {qualitativeReportParagraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </section>
            )}

            <Card className="border-amber-200/70 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20">
              <CardContent className="p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
                <strong>Leitura prudente:</strong>{" "}
                o filtro mostra apenas instrumentos preenchíveis no app.{" "}
                O filtro organiza opções e não substitui avaliação clínica.
              </CardContent>
            </Card>
          </section>
        )}

        {!hasSearch && (
          <section className="lg:col-span-2 space-y-5">
            {!flashMode && favoriteLinks.length > 0 && (
              <div
                className="rounded-2xl border border-amber-300/60 bg-amber-50/40 p-3 dark:border-amber-800/60 dark:bg-amber-950/20"
                data-testid="filter-favorites"
              >
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                  Favoritos
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {favoriteLinks.map(({ scale, route }) => (
                    <Link
                      key={scale.id}
                      href={route}
                      onClick={() => rememberOpened(scale, route)}
                      className="rounded-full border border-amber-300/70 bg-background px-2.5 py-1 text-[11px] font-bold text-foreground transition hover:border-amber-500"
                    >
                      {scale.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {!flashMode && recentLinks.length > 0 && (
              <div
                className="rounded-2xl border border-border/70 bg-card/70 p-3"
                data-testid="filter-recents"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Abertos recentemente
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      clearFilterRecents();
                      setRecents([]);
                    }}
                    className="text-[11px] font-bold text-muted-foreground underline-offset-2 hover:underline"
                    aria-label="Limpar instrumentos recentes"
                  >
                    limpar
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentLinks.map(({ scale, route }) => (
                    <Link
                      key={scale.id}
                      href={route}
                      onClick={() => rememberOpened(scale, route)}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground transition hover:border-primary/50"
                    >
                      {scale.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-3">
              <Card className="border-dashed">
                <CardContent className="space-y-2 p-4">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <h2 className="text-sm font-black text-foreground">
                    Só o que abre pra usar
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    O filtro mostra apenas escalas que abrem como ferramenta
                    aplicável — itens preenchíveis e cálculo de escore. Nada de
                    ficha que só dá pra ler.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-dashed">
                <CardContent className="space-y-2 p-4">
                  <School className="h-5 w-5 text-primary" />
                  <h2 className="text-sm font-black text-foreground">
                    Escola aparece
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    O bloco escolar prioriza instrumentos com professor como
                    respondente.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-dashed">
                <CardContent className="space-y-2 p-4">
                  <ShieldAlert className="h-5 w-5 text-primary" />
                  <h2 className="text-sm font-black text-foreground">
                    Licença visível
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Escalas restritas não têm itens protegidos reproduzidos. O
                    app sinaliza a licença e, quando disponível, oferece
                    adaptação autoral ou encaminha para a fonte oficial.
                  </p>
                </CardContent>
              </Card>
            </div>
            <Card className="border border-primary/20 bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5 p-5 sm:p-6">
              <CardContent className="space-y-5 p-0">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="text-4xl sm:text-5xl">🧠</div>
                  <div className="flex-1">
                    <h3 className="font-black text-foreground">
                      Como usar o Filtro em 4 passos
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Combine os critérios à esquerda e o filtro monta o ranking
                      de escalas para você. 😉
                    </p>
                  </div>
                </div>

                {/* Passo a passo ilustrado */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/70 p-3">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      1️⃣
                    </span>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <span className="text-base" aria-hidden="true">
                        🎂
                      </span>{" "}
                      Escolha a{" "}
                      <strong className="text-foreground">idade</strong> da
                      criança.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/70 p-3">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      2️⃣
                    </span>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <span className="text-base" aria-hidden="true">
                        🩺
                      </span>{" "}
                      Marque a{" "}
                      <strong className="text-foreground">queixa</strong> e os
                      sintomas observados.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/70 p-3">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      3️⃣
                    </span>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <span className="text-base" aria-hidden="true">
                        🙋
                      </span>{" "}
                      Diga{" "}
                      <strong className="text-foreground">
                        quem vai responder
                      </strong>{" "}
                      (criança, pais, escola ou clínico).
                    </p>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/70 p-3">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      4️⃣
                    </span>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <span className="text-base" aria-hidden="true">
                        👆
                      </span>{" "}
                      <strong className="text-foreground">
                        Toque na escala
                      </strong>{" "}
                      recomendada para abri-la.
                    </p>
                  </div>
                </div>

                {/* Legenda didática das medalhas */}
                <div className="rounded-2xl border border-border/60 bg-background/70 p-3 sm:p-4">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                    Como ler o ranking 🏅
                  </p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                    <li>
                      <span aria-hidden="true">🥇</span>{" "}
                      <strong className="text-foreground">Ouro</strong> — a
                      escala principal, que melhor responde à sua dúvida.
                    </li>
                    <li>
                      <span aria-hidden="true">🥈</span>{" "}
                      <strong className="text-foreground">Prata</strong> —
                      complementa e detalha o que o Ouro não cobre.
                    </li>
                    <li>
                      <span aria-hidden="true">🥉</span>{" "}
                      <strong className="text-foreground">Bronze</strong> — uma
                      perspectiva adicional, quando ainda restam dúvidas.
                    </li>
                  </ul>
                </div>

                {/* Aviso prudente, em tom acolhedor */}
                <p className="flex items-start gap-2 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:text-amber-100">
                  <span aria-hidden="true">💡</span>
                  <span>
                    O filtro <strong>organiza e sugere</strong> instrumentos —
                    ele nunca substitui a avaliação clínica nem fecha
                    diagnóstico sozinho.
                  </span>
                </p>
              </CardContent>
            </Card>
          </section>
        )}
      </div>

      {/* Catálogo resumido — Full Width */}
      <section className="rounded-3xl border border-border/70 bg-card/70 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              prévia do catálogo filtrado
            </p>
            <h2 className="text-sm font-black text-foreground" aria-live="polite">
              {sortedPool.length === 0 ? "Nenhum resultado neste recorte" :
                `${previewVisibleCount} de ${sortedPool.length} ${sortedPool.length === 1 ? "resultado" : "resultados"} neste recorte`}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <span className="hidden sm:inline">Ordenar</span>
              <select
                value={sortMode}
                onChange={(event) => {
                  setSortMode(event.target.value as SortMode);
                  setCatalogPreview(null);
                }}
                aria-label="Ordenar resultados"
                data-testid="filter-sort-mode"
                className="h-8 rounded-xl border border-border bg-background px-2 text-xs font-bold text-foreground"
              >
                {(Object.keys(SORT_LABEL) as SortMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {SORT_LABEL[mode]}
                  </option>
                ))}
              </select>
            </label>
            <Link
              href="/escalas-neuropsiquiatria"
              className="text-xs font-bold text-primary"
            >
              Ver catálogo mundial
            </Link>
          </div>
        </div>
        <div id="filter-catalog-preview-grid" ref={previewGrid} className="filter-260-grid compact">
          {sortedPool.slice(0, previewVisibleCount).map((s) => {
            const visual = getScaleVisual(s);
            const Icon = visual.Icon;
            const hit = searchHits.get(s.id);
            const highlightTerms = hit ? highlightTermsOf(hit) : [];
            const minutes = parseScaleMinutes(s.tempo);
            const compactReasons = getRecommendationReasons(s, activeQueixas, effectiveAgeRange).slice(0, 2);
            const isFavorite = favoriteSet.has(s.id);
            return (
              <div key={s.id} className="relative">
              {!flashMode && (
                <button
                  type="button"
                  onClick={() => toggleFavorite(s.id)}
                  aria-pressed={isFavorite}
                  aria-label={`${isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${s.name}`}
                  data-testid="filter-favorite-toggle"
                  className="absolute right-2 top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/80 text-muted-foreground transition hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <Star className={`h-4 w-4 ${isFavorite ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden="true" />
                </button>
              )}
              <Link
                href={resolveAppRoute(s) ?? `/generic-scale/${s.id}`}
                onClick={() => rememberOpened(s, resolveAppRoute(s) ?? `/generic-scale/${s.id}`)}
                data-preview-scale-id={s.id}
                className="filter-260-card compact block rounded-2xl border border-border/70 bg-background/70 transition-all duration-200 cursor-pointer hover:border-primary/30 hover:bg-background hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
              >
                <div className="filter-260-card-content compact">
                  <div className="filter-260-head">
                    <div
                      className={`filter-260-symbol small bg-gradient-to-br ${visual.tone}`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="filter-260-title small">
                            <HighlightedText text={s.name} terms={highlightTerms} />
                          </p>
                          <p className="filter-260-subtitle line-clamp-2">
                            <HighlightedText text={s.fullName} terms={highlightTerms} />
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge variant="outline" className="filter-260-badge">
                            {isFullApp(s)
                              ? "Aplicação completa"
                              : "Ficha técnica"}
                          </Badge>
                          <Badge variant="outline" className="filter-260-badge">
                            {visual.label}
                          </Badge>
                          {s.id.startsWith("world-") && (
                            <Badge
                              variant="outline"
                              className="filter-260-badge"
                            >
                              mundial
                            </Badge>
                          )}
                          {(() => {
                            const lc = licenseChip(s);
                            return lc ? (
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${lc.cls}`}
                              >
                                {lc.label}
                              </span>
                            ) : null;
                          })()}
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        {s.respondente.join(" · ")} ·{" "}
                        {Math.round(s.ageMin / 12)}–{Math.round(s.ageMax / 12)}{" "}
                        anos
                        {minutes ? ` · ${minutes.min === minutes.max ? minutes.min : `${minutes.min}–${minutes.max}`} min` : " · tempo não aferido"}
                      </p>
                      {compactReasons.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1" data-testid="filter-compact-reasons">
                          {compactReasons.map((reason) => (
                            <span key={reason} className="rounded-full border border-border/70 bg-muted/40 px-1.5 py-0.5 text-[9.5px] font-semibold text-muted-foreground">
                              {reason}
                            </span>
                          ))}
                        </div>
                      )}
                      {hit && hit.details.length > 0 && (
                        <p className="mt-1 text-[10.5px] italic text-primary/80" data-testid="filter-match-reason">
                          {describeSearchHit(hit)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
              </div>
            );
          })}
        </div>
        {previewRemaining > 0 && (
          <div className="mt-4 flex justify-center">
            <Button type="button" variant="outline" aria-controls="filter-catalog-preview-grid" onClick={expandCatalogPreview}>
              Mostrar mais {Math.min(previewRemaining, CATALOG_PREVIEW_BATCH)}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
