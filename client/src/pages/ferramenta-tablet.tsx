import { useRef, useState } from "react";
import { Link } from "wouter";
import { Activity, BrainCog } from "lucide-react";
import { GuidedSteps } from "@/components/GuidedSteps";
import { Button } from "@/components/ui/button";
import { TabletMotorGuide } from "@/components/TabletMotorGuide";
import { TabletNeuroBrief } from "@/components/TabletNeuroBrief";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { AssistantExamSession } from "@/pages/exame-via-assistente";

type ReferenceStep = "prepare" | "observe" | "review";
type Tool = "tablet" | "motor" | "neuro";

function TabletReference({ tool }: { tool: "motor" | "neuro" }) {
  const [band, setBand] = useState("");
  const [stage, setStage] = useState<ReferenceStep>("prepare");
  const stageTitle = useRef<HTMLHeadingElement>(null);
  const ageSelect = useRef<HTMLSelectElement>(null);
  const motor = tool === "motor";
  const Icon = motor ? Activity : BrainCog;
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
      ]} onStep={step => {
        setStage(step);
        requestAnimationFrame(() => {
          const target = step === "prepare" ? ageSelect.current : stageTitle.current;
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: "center", behavior: "instant" });
        });
      }} />
      <div>
        <label htmlFor="tablet-reference-age" className="block font-semibold">Faixa etária</label>
        <select ref={ageSelect} id="tablet-reference-age" className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3" value={band}
          onChange={event => { setBand(event.target.value); setStage("prepare"); }}>
          <option value="">Escolha a faixa etária</option>
          {Object.keys(examExamples).map(label => <option key={label} value={label}>{label}</option>)}
        </select>
      </div>
      <section className="space-y-2 rounded-xl border bg-card p-3">
        <h2 ref={stageTitle} tabIndex={-1} className="font-semibold">{stage === "review" ? "Revisar limites" : stage === "observe" ? "Observar" : "Preparar a observação"}</h2>
        <p className="text-sm text-muted-foreground">{stage === "review"
          ? motor ? "Se for anotar, descreva lado visível, apoio e contexto. Não registre ausência de habilidade sem oportunidade." : "Tônus e cutâneo-plantar não são examinados no tablet. A íntegra do guia permanece disponível abaixo."
          : stage === "observe" ? "Use o roteiro da faixa abaixo. Encerre se houver desconforto ou recusa." : "Selecione uma faixa. Para bebês, o tablet serve à equipe, não à criança."}</p>
      </section>
      {band && (motor ? <TabletMotorGuide key={band} band={band} initiallyOpen /> : <TabletNeuroBrief key={band} band={band} initiallyOpen />)}
      <Button asChild variant="outline"><Link href="/so-tablet">Abrir atividades do Só tablet</Link></Button>
    </section>
  );
}

export default function FerramentaTablet({ tool }: { tool: Tool }) {
  if (tool === "tablet") return <AssistantExamSession standaloneTablet />;
  return <TabletReference key={tool} tool={tool} />;
}
