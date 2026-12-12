import { useRef, useState } from "react";
import { Link } from "wouter";
import { Activity, BrainCog } from "lucide-react";
import { AssistantAgeLookup, AssistantFirstAction } from "@/components/AssistantFirstAction";
import { motorGuideForBand } from "@/data/assistantTabletMotor";
import { briefNeuroForBand } from "@/data/assistantTabletNeuro";
import { ActivityAgeContext } from "@/components/ActivityAgeContext";
import { firstMonthOfExamBand } from "@/data/assistantAgeRouting";
import { GuidedSteps } from "@/components/GuidedSteps";
import { Button } from "@/components/ui/button";
import { TabletMotorGuide } from "@/components/TabletMotorGuide";
import { TabletNeuroBrief } from "@/components/TabletNeuroBrief";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { AssistantExamSession } from "@/pages/exame-via-assistente";
import { FamilyActivityBriefFor } from "@/components/family/FamilyActivityBrief";

type ReferenceStep = "prepare" | "observe" | "review";
type Tool = "tablet" | "motor" | "neuro";

function TabletReference({ tool }: { tool: "motor" | "neuro" }) {
  const [band, setBand] = useState("");
  const [stage, setStage] = useState<ReferenceStep>("prepare");
  const stageTitle = useRef<HTMLHeadingElement>(null);
  const ageSelect = useRef<HTMLSelectElement>(null);
  const motor = tool === "motor";
  const Icon = motor ? Activity : BrainCog;
  const motorGuide = motorGuideForBand(band);
  const visibleNeuroDomain = briefNeuroForBand(band)?.find(domain => domain.status !== "presencial");
  const chooseBand = (value: string) => {
    setBand(value);
    setStage("prepare");
  };
  function goTo(step: ReferenceStep) {
    setStage(step);
    requestAnimationFrame(() => {
      const target = step === "prepare" ? ageSelect.current : stageTitle.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center", behavior: "instant" });
      // Em zoom alto as barras fixas reduzem a área realmente visível.
      const header = document.querySelector<HTMLElement>(".np-app-mobile-header");
      const dock = document.querySelector<HTMLElement>('[data-testid="mobile-primary-dock"]');
      const top = header?.getBoundingClientRect().bottom || 0;
      const dockRect = dock?.getBoundingClientRect();
      const bottom = dockRect?.height ? Math.min(window.innerHeight, dockRect.top) : window.innerHeight;
      if (bottom <= top) return;
      const rect = target.getBoundingClientRect();
      const adjustment = rect.height > bottom - top || rect.top < top
        ? rect.top - top
        : Math.max(0, rect.bottom - bottom);
      if (adjustment !== 0) window.scrollBy({ top: adjustment, behavior: "instant" });
    });
  }
  return (
    <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6" data-testid="tablet-reference">
      <header className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-4">
        <Icon className="size-5 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold">{motor ? "Observação Motora" : "Guia Neurológico"}</h1>
        <p className="text-sm text-muted-foreground">{motor
          ? "Roteiro para observar o movimento espontâneo. Não peça esforço adicional."
          : "Limites da observação por tablet. Não substitui exame neurológico presencial."}</p>
      </header>
      <GuidedSteps<ReferenceStep> label="Etapas do guia" active={stage} steps={[
        { id: "prepare", label: "Preparar", hint: "Escolha a faixa etária e deixe a observação acontecer no contexto habitual." },
        { id: "observe", label: "Observar", hint: motor ? "Observe o movimento espontâneo sem pedir esforço." : "Confira o que pode ser observado e o que exige exame presencial.", disabled: !band },
        { id: "review", label: "Revisar limites", hint: "Sem oportunidade de observar não significa incapacidade ou ausência de alteração.", disabled: !band },
      ]} onStep={goTo} />
      <div>
        <label htmlFor="tablet-reference-age" className="block font-semibold">Faixa etária</label>
        <select ref={ageSelect} id="tablet-reference-age" className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3" value={band}
          onChange={event => chooseBand(event.target.value)}>
          <option value="">Escolha a faixa etária</option>
          {Object.keys(examExamples).map(label => <option key={label} value={label}>{label}</option>)}
        </select>
        <AssistantAgeLookup onChoose={chooseBand} />
      </div>
      {band && <ActivityAgeContext months={firstMonthOfExamBand(band)} staffOnly />}
      {band && motor && motorGuide && <AssistantFirstAction age={band} title={motorGuide.title}
        instruction={motorGuide.mode === "spontaneous" ? "Use o tablet apenas como guia da equipe. Não mostre a tela ao bebê." : "Aproveite a atividade em curso. Não peça esforço adicional."}
        observation={motorGuide.observe} action="Ir para o roteiro motor" onAction={() => goTo("observe")} />}
      {band && !motor && visibleNeuroDomain && <AssistantFirstAction age={band} title="O que dá para observar no tablet"
        instruction="Acompanhe a situação habitual, sem manobras. Tônus e cutâneo-plantar não são examinados no tablet."
        observation={visibleNeuroDomain.observe} action="Ir para o guia neurológico" onAction={() => goTo("observe")} />}
      <section className="space-y-2 rounded-xl border bg-card p-3">
        <h2 ref={stageTitle} tabIndex={-1} className="font-semibold">{stage === "review" ? "Revisar limites" : stage === "observe" ? "Observar" : "Preparar a observação"}</h2>
        <p className="text-sm text-muted-foreground">{stage === "review"
          ? motor ? "Se for anotar, descreva lado visível, apoio e contexto. Não registre ausência de habilidade sem oportunidade." : "Tônus e cutâneo-plantar não são examinados no tablet. A íntegra do guia permanece disponível abaixo."
          : stage === "observe" ? "Use o roteiro da faixa abaixo. Encerre se houver desconforto ou recusa." : "Selecione uma faixa. Para bebês, o tablet serve à equipe, não à criança."}</p>
        {stage === "observe" && <Button type="button" variant="outline" onClick={() => goTo("review")}>Avançar à revisão dos limites</Button>}
      </section>
      {band && (motor ? <TabletMotorGuide key={band} band={band} initiallyOpen /> : <TabletNeuroBrief key={band} band={band} initiallyOpen />)}
      <Button asChild variant="outline"><Link href="/so-tablet">Abrir atividades do Só tablet</Link></Button>
    </section>
  );
}

export default function FerramentaTablet({ tool }: { tool: Tool }) {
  if (tool === "tablet") return <><FamilyActivityBriefFor id="so-tablet" /><AssistantExamSession standaloneTablet /></>;
  return <TabletReference key={tool} tool={tool} />;
}
