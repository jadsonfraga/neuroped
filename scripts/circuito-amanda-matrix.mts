/**
 * Gera docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md a partir do motor do circuito
 * (buildRoute sobre o plano Amanda existente). Determinístico: sem relógio, sem rede.
 * Uso: node --import tsx scripts/circuito-amanda-matrix.mts [--check]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CIRCUITO_DOMAINS, CIRCUITO_FLAG, buildRoute, circuitoDomainLabels, type CircuitoDomain,
} from "../client/src/features/amanda/circuito60";

export const MATRIX_PATH = "docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md";
/** Primeiro mês de cada uma das 17 faixas (faixa 1 e 2 separadas pela escolha neonatal). */
const BANDS: { months: number; neonatal: "" | "early" | "later" }[] = [
  { months: 0, neonatal: "early" }, { months: 0, neonatal: "later" }, { months: 3, neonatal: "" }, { months: 6, neonatal: "" },
  { months: 9, neonatal: "" }, { months: 12, neonatal: "" }, { months: 15, neonatal: "" }, { months: 18, neonatal: "" },
  { months: 24, neonatal: "" }, { months: 36, neonatal: "" }, { months: 48, neonatal: "" }, { months: 60, neonatal: "" },
  { months: 72, neonatal: "" }, { months: 108, neonatal: "" }, { months: 144, neonatal: "" }, { months: 180, neonatal: "" },
  { months: 216, neonatal: "" },
];

/** Proposta descritiva por domínio: só o que a estação precisaria definir; nenhum marco, critério ou norma. */
const PROPOSALS: Record<CircuitoDomain, string> = {
  linguagem: "estação mediada de linguagem receptiva/expressiva adequada à faixa (convite literal, apoio permitido e desfechos observáveis a definir pelo médico), ou promover a substituição já existente de linguagem (DIRECT-5) a etapa padrão quando houver.",
  social: "estação não verbal de atenção compartilhada e turnos, mediada pela aplicadora ou pelo cuidador, sem tela para a criança; roteiro, tentativas e sinais de parada a definir pelo médico.",
  cognicao: "estação mediada com objeto real da caixa (permanência, causa-efeito ou classificação conforme a faixa), sem estímulo digital abaixo de 24 meses; critérios observáveis a definir pelo médico.",
  "motor-grosso": "estação ativa curta com espaço livre (equilíbrio, deslocamento, lançar/receber ou ritmo conforme a faixa), respeitando apoio habitual e segurança; tarefas e desfechos a definir pelo médico.",
  "motor-fino": "estação com material simples da caixa (preensão, encaixe, desenho em papel, recorte ou escrita conforme a faixa), com alternativa caseira; tarefas e desfechos a definir pelo médico.",
};

export function renderCircuitoMatrix(): string {
  const out = [
    "# Circuito Amanda 60 · matriz por faixa e domínio", "",
    "Arquivo gerado por `scripts/circuito-amanda-matrix.mts` a partir de `buildRoute` (rota padrão, todos os recursos disponíveis). Não editar à mão.",
    "Roteiro observacional autoral e experimental: sem escore, norma, percentil, corte, classificação ou idade equivalente. Esta matriz não valida conteúdo clínico.",
    `Flag por clínica \`${CIRCUITO_FLAG}\`: desligada por padrão; somente o titular da clínica liga em Configurações → Recursos. Desligada, \`/amanda\` é a Amanda atual sem mudança.`, "",
    "Domínio deriva da atividade de origem (curadoria de navegação para revisão médica): interação → social; linguagem → linguagem; visual, aprendizagem e raciocínio → cognição/conhecimento; Observação Motora → motricidade grossa; cartões motores por lista fechada (`CIRCUITO_MOTOR_CARDS`).", "",
    "| Faixa | Minutos ativos + transições | Linguagem | Interação social | Cognição/conhecimento | Motricidade grossa | Motricidade fina |",
    "|---|---:|---|---|---|---|---|",
  ];
  const gaps: string[] = [];
  const swaps: string[] = [];
  for (const band of BANDS) {
    const route = buildRoute({ months: band.months, neonatal: band.neonatal });
    if (!route) throw new Error(`Sem rota para ${band.months} meses (${band.neonatal || "-"})`);
    const cells = CIRCUITO_DOMAINS.map((domain) => {
      const stations = route.stations.filter((s) => s.domain === domain && s.status === "ativa");
      if (!stations.length) {
        gaps.push(`- **${route.band} · ${circuitoDomainLabels[domain]}:** aguardando decisão clínica do Dr. Jadson. Proposta para aprovar, corrigir ou rejeitar: ${PROPOSALS[domain]}`);
        return "⏳ aguardando decisão clínica";
      }
      return stations.map((s) => `${s.title} (${s.source}, ${s.minutes} min${s.essential ? ", âncora" : ", aprofundamento"})`).join("; ");
    });
    out.push(`| ${route.band} | ${route.plannedMinutes} + ${route.transitionMinutes} | ${cells.join(" | ")} |`);
    for (const sub of route.substitutions) {
      swaps.push(`- **${route.band}:** etapa \`${sub.slot}\` pode virar “${sub.title}” (${sub.source}${sub.domain ? `, ${circuitoDomainLabels[sub.domain]}` : ""}), trocando exatamente uma etapa sem somar tempo.`);
    }
  }
  out.push("", "Âncora = primeira estação ativa do domínio (cobertura mínima antes de aprofundar). Abaixo de 24 meses todas as estações são mediadas, sem tela para o bebê.",
    "", "## Substituições já existentes (opcionais, uma etapa por troca)", "", ...swaps,
    "", "Prancha visual acima de 71 meses continua bloqueada por `AMANDA_PICTURE_SWAP_MAX_MONTHS`.",
    "", "## Lacunas aguardando decisão clínica (fora da rota ativa, nunca na tela da criança)", "", ...gaps,
    "", "## Decisões transversais do Dr. Jadson", "",
    "- Idade corrigida: a rota usa meses completos cronológicos.",
    "- `seededOrder`: ordem de estímulos sem semente persistível; a sessão é temporária.",
    "- TabletExamCard no registro central e curadoria motora (`Mãos no colo` → motricidade fina; `Pés no campo de visão` → motricidade grossa).",
    "- EON `trace`/`assembled`: o circuito não sintetiza toques do EON; registra só o desfecho da assistente.",
    "- Destino do registro, histórico entre sessões, foto/desenho e exportação: sem destino e consentimento definidos, nada é gravado.",
    "- Seleção de criança cadastrada: hoje a entrada é por idade em meses completos, sem identificador.",
    "- Prancha visual de 72 a 239 meses: exige mudar `AMANDA_PICTURE_SWAP_MAX_MONTHS` (hoje 71).",
    "", "## Reversão", "", `Desligar \`${CIRCUITO_FLAG}\` em Configurações, ou reverter o squash. Sem migração; rota, API e banco da Amanda não mudam.`, "");
  return out.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const text = renderCircuitoMatrix();
  if (process.argv.includes("--check")) {
    if (readFileSync(MATRIX_PATH, "utf8") !== text) { console.error(`${MATRIX_PATH} desatualizado`); process.exit(1); }
    console.log(`${MATRIX_PATH} ok`);
  } else {
    writeFileSync(MATRIX_PATH, text);
    console.log(`${MATRIX_PATH} gerado`);
  }
}
