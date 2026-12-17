import { brandAssets } from "@/components/BrandAssets";
import "./AreaIllustration.css";

/**
 * Camada B (B3) do Dossiê Visual Premium — ilustração contextual por área-mãe.
 *
 * Faixa visual estreita e puramente decorativa no cabeçalho de áreas-mãe
 * selecionadas, usando somente o inventário de ilustrações já existente.
 * Nunca usar em telas da criança/de resposta nem em telas de trabalho denso.
 */
export type AreaIllustrationArea =
  | "escalas"
  | "neuropsicologia"
  | "multiprofissional"
  | "marcos"
  | "familia";

const AREA_IMAGES: Record<AreaIllustrationArea, string> = {
  escalas: brandAssets.illustrations.childAssessment,
  neuropsicologia: brandAssets.illustrations.heroBrain,
  multiprofissional: brandAssets.illustrations.teamMultiprofessional,
  marcos: brandAssets.illustrations.childDevelopment,
  familia: brandAssets.illustrations.mentalHealthChild,
};

interface AreaIllustrationProps {
  area: AreaIllustrationArea;
  className?: string;
}

export function AreaIllustration({ area, className = "" }: AreaIllustrationProps) {
  return (
    <figure aria-hidden="true" className={`np-area-illustration ${className}`.trim()}>
      <img
        src={AREA_IMAGES[area]}
        alt=""
        loading="lazy"
        className="np-area-illustration-img"
      />
    </figure>
  );
}
