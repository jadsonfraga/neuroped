import {
  Baby,
  Focus,
  Layers3,
  Route,
  Shapes,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { drJadsonMasterShieldLogo } from "@/assets/drJadsonMasterShieldLogo";
import { LAB_STATUS, type LabTask } from "@shared/cognitive-lab";
import "./cogteste.css";

export const cogtestePresentation: Record<
  LabTask,
  { icon: LucideIcon; color: string; label: string }
> = {
  sensorimotor: { icon: Baby, color: "peach", label: "Explorar juntos" },
  attention: { icon: Focus, color: "mint", label: "Perceber e escolher" },
  memory: { icon: Layers3, color: "lavender", label: "Guardar e reorganizar" },
  planning: { icon: Route, color: "sky", label: "Pensar no caminho" },
  reasoning: { icon: Shapes, color: "rose", label: "Descobrir relações" },
};

/** Branding stays outside the stimulus area; no moving decoration or rewards. */
export function CogtesteIdentity({
  applying,
  ageMonths,
}: {
  applying: boolean;
  ageMonths: number;
}) {
  const showGuide = !applying && Number.isFinite(ageMonths) && ageMonths < 144;
  return (
    <header
      className={`cogteste-identity ${applying ? "cogteste-identity--focused" : ""}`}
    >
      <div className="cogteste-identity__content">
        <div className="cogteste-identity__brand">
          <img
            src={drJadsonMasterShieldLogo}
            width={64}
            height={64}
            alt="Logo Dr. Jadson Fraga — NeuroPed"
            className="cogteste-logo"
          />
          <div>
            <p className="cogteste-eyebrow">NeuroPed · Cognitive Lab</p>
            <h2 className="cogteste-title">Cogteste</h2>
          </div>
        </div>
        <p className="cogteste-intro">
          {applying
            ? "Uma atividade de cada vez. Observe, registre e acolha."
            : "Cada descoberta tem seu tempo."}
        </p>
        {!applying && (
          <p className="cogteste-description">
            Escolha uma experiência para observar como a criança ou o
            adolescente explora, aprende e resolve problemas.
          </p>
        )}
        <p className="cogteste-status">
          <ShieldCheck aria-hidden="true" size={18} />
          {LAB_STATUS}. Não substitui avaliação padronizada ou julgamento
          médico.
        </p>
      </div>
      {showGuide && (
        <div
          className="cogteste-guide"
          aria-hidden="true"
          data-testid="cogteste-welcome-guide"
        >
          <span className="cogteste-guide__halo" />
          <Sparkles className="cogteste-guide__spark" size={22} />
          <img
            src="/dr-jadson-mascot-guide.webp"
            width={640}
            height={640}
            alt=""
            decoding="async"
          />
        </div>
      )}
    </header>
  );
}
