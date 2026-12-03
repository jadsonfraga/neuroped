import { useState } from "react";
import { Link } from "wouter";
import { Activity, BrainCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabletMotorGuide } from "@/components/TabletMotorGuide";
import { TabletNeuroBrief } from "@/components/TabletNeuroBrief";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { AssistantExamSession } from "@/pages/exame-via-assistente";

type Tool = "tablet" | "motor" | "neuro";

function TabletReference({ tool }: { tool: "motor" | "neuro" }) {
  const [band, setBand] = useState("");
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
      <div>
        <label htmlFor="tablet-reference-age" className="block font-semibold">Faixa etária</label>
        <select id="tablet-reference-age" className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3" value={band}
          onChange={event => setBand(event.target.value)}>
          <option value="">Escolha a faixa etária</option>
          {Object.keys(examExamples).map(label => <option key={label} value={label}>{label}</option>)}
        </select>
      </div>
      {band && (motor ? <TabletMotorGuide key={band} band={band} initiallyOpen /> : <TabletNeuroBrief key={band} band={band} initiallyOpen />)}
      <Button asChild variant="outline"><Link href="/so-tablet">Abrir atividades do Só tablet</Link></Button>
    </section>
  );
}

export default function FerramentaTablet({ tool }: { tool: Tool }) {
  if (tool === "tablet") return <AssistantExamSession standaloneTablet />;
  return <TabletReference key={tool} tool={tool} />;
}
