import { GenericScale } from "@/components/GenericScale";
import { UtensilsCrossed } from "lucide-react";
import { etareDomains, etareLabels, classifyEtare } from "@/data/bateriaJadsonPsiq";

// Derivados dos itens realmente aplicados: o texto dizia 19 itens (máx. 57) e a tela
// sempre teve outro número. Itens, pesos e cortes não mudaram.
const ITEM_COUNT = etareDomains.reduce((sum, domain) => sum + domain.items.length, 0);
const MAX_SCORE = ITEM_COUNT * (etareLabels.length - 1);

export default function EtarePage() {
  return (
    <GenericScale config={{
      title: "ETARE-NEXUS",
      subtitle: "Escala de Transtorno Alimentar Restritivo Evitativo",
      icon: UtensilsCrossed,
      gradient: "from-lime-500 to-green-600",
      instruction: "Para cada item, indique a frequência com que a criança/adolescente apresenta o comportamento alimentar descrito.",
      labels: etareLabels,
      domains: etareDomains,
      infoBox: `ETARENEXUS: ${ITEM_COUNT} itens, domínio único, máximo ${MAX_SCORE} pontos. O item 13 (ausência de foco em emagrecer) ajuda a distinguir TARE de anorexia nervosa. Instrumento autoral — Dr. Jadson Fraga, 2026.`,
      onCalculate: (answers) => {
        const total = etareDomains[0].items.reduce((sum, _, ii) => sum + (answers[`0-${ii}`] || 0), 0);
        const result = classifyEtare(total);
        return {
          total,
          totalLabel: `Pontuação Total (máx. ${MAX_SCORE})`,
          classification: result.classification,
          description: result.description,
          color: result.color,
        };
      },
    }} />
  );
}
