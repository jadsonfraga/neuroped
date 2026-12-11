import { AlertTriangle } from "lucide-react";
import { GenericScale } from "@/components/GenericScale";
import { gad7Score } from "@/lib/dedicatedScaleResults";

const config = {
  title: "GAD-7 Pediátrico",
  subtitle: "Generalized Anxiety Disorder — ≥12 anos, autorrelato, ~2 min",
  icon: AlertTriangle,
  gradient: "from-amber-500 to-yellow-600",
  instruction:
    "Durante as últimas 2 semanas, com que frequência você foi incomodado(a) por algum dos problemas a seguir? Responda os 7 itens com sinceridade.",
  labels: [
    "Nenhuma vez (0)",
    "Vários dias (1)",
    "Mais da metade dos dias (2)",
    "Quase todos os dias (3)",
  ],
  infoBox:
    "Pontos de corte GAD-7: 0–4 = Mínimo, 5–9 = Leve, 10–14 = Moderado, ≥15 = Grave. Pontuação ≥10 sugere necessidade de avaliação clínica complementar. Escala de domínio público validada para adolescentes ≥12 anos.",
  showCalculatedResult: true,
  hideInlineAnswers: true,
  domains: [
    {
      name: "Ansiedade Generalizada",
      color: "text-amber-600 dark:text-amber-400",
      items: [
        "Sentir-se nervoso(a), ansioso(a) ou no limite",
        "Não ser capaz de parar ou controlar preocupações",
        "Preocupar-se demais com diversas coisas",
        "Dificuldade para relaxar",
        "Ficar tão inquieto(a) que é difícil ficar parado(a)",
        "Ficar facilmente irritado(a) ou aborrecido(a)",
        "Sentir medo como se algo terrível pudesse acontecer",
      ],
    },
  ],
  onCalculate: gad7Score,
};

export default function Gad7Page() {
  return <GenericScale config={config} />;
}
