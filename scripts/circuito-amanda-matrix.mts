import { writeFileSync } from "node:fs";
import { buildRoute, CIRCUITO_DOMAINS, circuitoDomainLabels } from "../client/src/features/amanda/circuito60";

const months = [0, 1, 3, 6, 9, 12, 15, 18, 24, 36, 48, 60, 72, 108, 144, 180, 216];
const out = [
  "# Circuito Amanda 60 · matriz de curadoria", "",
  "Gerado de `buildRoute`. Roteiro observacional experimental; esta matriz não valida conteúdo clínico.",
  "O piloto do Circuito Amanda 60 está LIGADO em produção desde 2026-12-15 (prova por SHA servido). A Amanda clássica permanece acessível na rota `/amanda`. Desde 2026-12-15 20:00, por decisão expressa do Dr. Jadson, as lacunas da matriz são preenchidas automaticamente com atividades autorais de cobertura (`circuito60Lacunas.ts`), sem escore, corte ou diagnóstico.", "",
  "## Inventário preservado", "",
  "Amanda v1.8 já oferece 17 faixas, preparação, EON, DIRECT-5, Reconhecimento Visual, Só tablet, TabletExamCard, pausa, revisão e prévia temporária. A rota `/amanda` e seus contratos de navegação permanecem. Escalas, prontuário, agenda, documentos/PDF, perfis e permissões não são modificados por este incremento. Não foram adicionados API, schema ou IDs persistidos.",
  "A classificação abaixo é apenas leitura da atividade de origem existente. Uma via de resposta por desenho não comprova, por si, observação de motricidade fina. Onde há ambiguidade, o domínio fica pendente.", "",
  "| Faixa | Minutos ativos atuais | Linguagem | Interação social | Cognição/conhecimento | Motricidade grossa | Motricidade fina |", "|---|---:|---|---|---|---|---|",
];
const pending: string[] = [];
const details: string[] = ["", "## Cartões existentes por faixa", "", "Cada linha reproduz o texto da atividade de origem; as estações de cobertura autoral de lacuna reproduzem o cartão criado em 2026-12-15. Nenhuma linha acrescenta critério clínico, escore ou corte.", ""];
for (const month of months) {
  const route = buildRoute({ months: month, neonatal: month === 0 ? "early" : "" });
  if (!route) throw new Error(`Sem rota para ${month} meses`);
  details.push(`### ${route.band}`, "");
  for (const domain of CIRCUITO_DOMAINS) {
    const label = circuitoDomainLabels[domain];
    const stations = route.stations.filter(station => station.domain === domain);
    for (const activity of stations.filter(station => station.status === "ativa")) details.push(
      `- **${label} · ${activity.title}** (${activity.source}; alvo ${activity.minutes} min). Material/preparo: ${activity.material}. Convite: ${activity.prompt} Observe: ${activity.observe} Parada: ${activity.limit}`,
    );
    if (stations.some(station => station.status === "aguardando-decisao")) details.push(`- **${label}:** aguardando decisão clínica do Dr. Jadson; estação não ofertada à criança.`);
  }
  details.push("");
  out.push(`| ${route.band} | ${route.plannedMinutes} | ${CIRCUITO_DOMAINS.map(domain => {
    const label = circuitoDomainLabels[domain];
    const stations = route.stations.filter(station => station.domain === domain && station.status === "ativa");
    if (!stations.length) {
      pending.push(`- **${route.band} · ${label}:** aguardando decisão clínica do Dr. Jadson. Proposta para revisão: selecionar uma atividade de origem aprovada, com objetivo observável, material, convite literal, apoio permitido, critério descritivo e regra de parada; até lá, declarar sem oportunidade planejada.`);
      return "Aguardando decisão clínica";
    }
    return stations.map(activity => `${activity.title} (${activity.source})`).join("; ");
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
