import { writeFileSync } from "node:fs";
import { prepareAmandaPlan } from "../client/src/features/amanda/plan";
import { circuitMatrix } from "../client/src/features/amanda/circuito60";

const months = [0, 1, 3, 6, 9, 12, 15, 18, 24, 36, 48, 60, 72, 108, 144, 180, 216];
const out = [
  "# Circuito Amanda 60 · matriz de curadoria", "",
  "Gerado de `prepareAmandaPlan` e `circuitMatrix`. Roteiro observacional experimental; esta matriz não valida conteúdo clínico.",
  "A flag `VITE_CIRCUITO_AMANDA_60` está desligada por padrão. Ativar apenas após decisão clínica. A Amanda atual permanece na rota `/amanda`.", "",
  "## Inventário preservado", "",
  "Amanda v1.8 já oferece 17 faixas, preparação, EON, DIRECT-5, Reconhecimento Visual, Só tablet, TabletExamCard, pausa, revisão e prévia temporária. A rota `/amanda` e seus contratos de navegação permanecem. Escalas, prontuário, agenda, documentos/PDF, perfis e permissões não são modificados por este incremento. Não foram adicionados API, schema ou IDs persistidos.",
  "A classificação abaixo é apenas leitura da atividade de origem existente. Uma via de resposta por desenho não comprova, por si, observação de motricidade fina. Onde há ambiguidade, o domínio fica pendente.", "",
  "| Faixa | Minutos ativos atuais | Linguagem | Interação social | Cognição/conhecimento | Motricidade grossa | Motricidade fina |", "|---|---:|---|---|---|---|---|",
];
const pending: string[] = [];
const details: string[] = ["", "## Cartões existentes por faixa", "", "Cada linha reproduz o texto da atividade existente; não acrescenta critério clínico. Tempo máximo individual e variação de apoio ainda precisam de decisão clínica.", ""];
for (const month of months) {
  const plan = prepareAmandaPlan(String(month), month === 0 ? "early" : "").plan;
  if (!plan) throw new Error(`Sem plano para ${month} meses`);
  const rows = circuitMatrix(plan);
  details.push(`### ${plan.band}`, "");
  for (const row of rows) {
    for (const activity of row.activities) details.push(
      `- **${row.domain} · ${activity.title}** (${activity.source}; alvo ${activity.minutes} min). Material/preparo: ${activity.material} Convite: ${activity.script} Observe: ${activity.observable} Parada: ${activity.stop}`,
    );
    if (!row.activities.length) details.push(`- **${row.domain}:** ${row.status}; estação não ofertada à criança.`);
  }
  details.push("");
  out.push(`| ${plan.band} | ${plan.minutes} | ${rows.map(row => {
    if (!row.activities.length) {
      pending.push(`- **${plan.band} · ${row.domain}:** aguardando decisão clínica do Dr. Jadson. Proposta para revisão: selecionar uma atividade de origem aprovada, com objetivo observável, material, convite literal, apoio permitido, critério descritivo e regra de parada; até lá, declarar sem oportunidade planejada.`);
      return "Aguardando decisão clínica";
    }
    return row.activities.map(activity => `${activity.title} (${activity.source})`).join("; ");
  }).join(" | ")} |`);
}
out.push(...details, "## Lacunas e proposta para decisão", "", ...pending, "", "## Decisões transversais", "",
  "- Idade corrigida: definir se e quando ajustar a faixa; a implementação atual usa meses completos cronológicos.",
  "- `seededOrder`: decidir se a ordem de estímulos precisa de semente persistível; a sessão continua temporária.",
  "- `TabletExamCard` no registro central: aprovar domínio de origem por cartão antes de usar essa fonte para preencher lacunas.",
  "- EON `trace`/`assembled`: definir proveniência de cada toque antes de sintetizar o registro.",
  "- Evidência persistente, foto e exportação: definir consentimento, destino e conferência médica; continuam indisponíveis.",
  "- Substituição visual de 72–239 meses: requer decisão sobre `AMANDA_PICTURE_SWAP_MAX_MONTHS`; o limite atual é 71.",
  "", "## Rollback", "", "Desligar `VITE_CIRCUITO_AMANDA_60` e republicar o mesmo código. A rota, API e banco existentes não mudam.", "");
writeFileSync("docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md", out.join("\n"));
