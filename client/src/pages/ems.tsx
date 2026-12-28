import { GenericScale } from "@/components/GenericScale";
import { VolumeX } from "lucide-react";
import { emsDomains, emsLabels, classifyEms } from "@/data/bateriaJadsonPsiq";

// Derivados dos itens realmente aplicados: o texto dizia 16 itens (máx. 48) e a tela
// sempre teve outro número. Itens, pesos e cortes não mudaram.
const ITEM_COUNT = emsDomains.reduce((sum, domain) => sum + domain.items.length, 0);
const MAX_SCORE = ITEM_COUNT * (emsLabels.length - 1);

export default function EmsPage() {
  return (
    <GenericScale config={{
      title: "EMS-NEXUS",
      subtitle: "Escala de Mutismo Seletivo",
      icon: VolumeX,
      gradient: "from-violet-500 to-purple-600",
      instruction: "Para cada item, indique a frequência com que a criança apresenta o comportamento descrito, considerando o contraste entre ambientes familiares e externos.",
      labels: emsLabels,
      domains: emsDomains,
      infoBox: `EMSNEXUS: ${ITEM_COUNT} itens, domínio único, máximo ${MAX_SCORE} pontos. Pontuações mais altas indicam maior probabilidade de mutismo seletivo. Instrumento autoral — Dr. Jadson Fraga, 2026.`,
      onCalculate: (answers) => {
        const total = emsDomains[0].items.reduce((sum, _, ii) => sum + (answers[`0-${ii}`] || 0), 0);
        const result = classifyEms(total);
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
