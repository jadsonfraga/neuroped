import { GenericScale } from "@/components/GenericScale";
import { AlertTriangle } from "lucide-react";
import { eaiDomains, eaiLabels, classifyEai } from "@/data/bateriaJadsonPsiq";

// Derivados dos itens realmente aplicados: o texto dizia 21 itens (máx. 63) e a tela
// sempre teve outro número. Itens, pesos e cortes não mudaram.
const ITEM_COUNT = eaiDomains.reduce((sum, domain) => sum + domain.items.length, 0);
const MAX_SCORE = ITEM_COUNT * (eaiLabels.length - 1);

export default function EaiPage() {
  return (
    <GenericScale config={{
      title: "EAI-NEXUS",
      subtitle: "Escala de Ansiedade Infantil",
      icon: AlertTriangle,
      gradient: "from-amber-500 to-yellow-600",
      instruction: "Para cada item, indique a frequência com que a criança/adolescente apresenta o comportamento descrito.",
      labels: eaiLabels,
      domains: eaiDomains,
      infoBox: `EAINEXUS: ${ITEM_COUNT} itens, domínio único, máximo ${MAX_SCORE} pontos. Pontuações mais altas indicam maior sintomatologia ansiosa. Instrumento autoral — Dr. Jadson Fraga, 2026.`,
      onCalculate: (answers) => {
        const total = eaiDomains[0].items.reduce((sum, _, ii) => sum + (answers[`0-${ii}`] || 0), 0);
        const result = classifyEai(total);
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
