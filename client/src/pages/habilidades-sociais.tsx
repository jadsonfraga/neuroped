import { useRef, useState } from "react";
import { Users } from "lucide-react";
import { AssistantAgeLookup, AssistantFirstAction } from "@/components/AssistantFirstAction";
import { ActivityAgeContext } from "@/components/ActivityAgeContext";
import { firstMonthOfExamBand } from "@/data/assistantAgeRouting";
import { GuidedSteps } from "@/components/GuidedSteps";
import { Button } from "@/components/ui/button";
import { examBands } from "@/data/exame-por-idade";
import { examSocialGuide } from "@/data/examSocialGuide";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { examStatuses, type ExamStatus } from "@/lib/examVisitSession";

type SocialStep = "choose" | "observe" | "review";
export default function HabilidadesSociais() {
  const [stage, setStage] = useState<SocialStep>("choose");
  const [bandId, setBandId] = useState("");
  const [status, setStatus] = useState<ExamStatus | "">("");
  const [note, setNote] = useState("");
  const age = useRef<HTMLSelectElement>(null);
  const observe = useRef<HTMLHeadingElement>(null);
  const review = useRef<HTMLHeadingElement>(null);
  const band = bandId === "" ? undefined : examBands[Number(bandId)];
  const guide = band && examSocialGuide[band.age];
  const hasRecord = Boolean(status || note.trim());
  useSondaExitGuard(hasRecord, "Sair apaga as anotações temporárias de Habilidades Sociais. Deseja sair mesmo assim?");

  function chooseBand(id: string) {
    if (hasRecord) return;
    setBandId(id);
    setStage(id ? "observe" : "choose");
    setStatus("");
    setNote("");
  }

  function focusReview() {
    setStage("review");
    review.current?.scrollIntoView({ block: "start" });
    review.current?.focus({ preventScroll: true });
  }

  function finish() {
    if (hasRecord && !window.confirm("Encerrar e apagar as anotações temporárias de Habilidades Sociais?")) return;
    setStage("choose");
    setBandId("");
    setStatus("");
    setNote("");
    requestAnimationFrame(() => age.current?.focus());
  }

  return (
    <section data-testid="habilidades-sociais" className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-4">
        <Users className="size-5 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold">Habilidades Sociais</h1>
        <p className="text-sm text-muted-foreground">Roteiro de interação por faixa etária. Registre o que foi observado e o apoio necessário, sem escore ou diagnóstico.</p>
      </header>
      <GuidedSteps<SocialStep> label="Etapas de Habilidades Sociais" active={stage} steps={[
        { id: "choose", label: "Escolher faixa", hint: "Abra o roteiro correspondente à idade.", disabled: hasRecord },
        { id: "observe", label: "Observar", hint: "Veja como propor a interação e descreva a resposta, inclusive quando não houve oportunidade.", disabled: !band },
        { id: "review", label: "Revisar", hint: "Confira a observação e o apoio recebido. As notas são temporárias.", disabled: !band },
      ]} onStep={step => {
        if (step === "review") return focusReview();
        setStage(step);
        const target = step === "choose" ? age.current : observe.current;
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "nearest" });
      }} />
      <div>
        <label htmlFor="social-age" className="block font-semibold">Faixa etária</label>
        <select id="social-age" ref={age} value={bandId} disabled={hasRecord} aria-describedby={hasRecord ? "social-age-locked" : undefined}
          onChange={event => chooseBand(event.target.value)}
          className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 disabled:opacity-70">
          <option value="">Escolha a faixa etária</option>
          {examBands.map((item, i) => <option key={item.age} value={i}>{item.age}</option>)}
        </select>
        {!hasRecord && <AssistantAgeLookup onChoose={label => {
          const index = examBands.findIndex(item => item.age === label);
          if (index !== -1) chooseBand(String(index));
        }} />}
      </div>
      {band && <ActivityAgeContext months={firstMonthOfExamBand(band.age)} />}
      {band && guide && !hasRecord && <AssistantFirstAction age={band.age} title="Uma interação por vez"
        instruction={guide.invitation} observation={guide.observation} action="Ir para a observação" onAction={() => {
          setStage("observe");
          observe.current?.focus({ preventScroll: true });
          observe.current?.scrollIntoView({ block: "center", behavior: "instant" });
        }} />}
      {hasRecord && <p id="social-age-locked" className="text-sm text-muted-foreground">Revise e encerre para escolher outra faixa.</p>}
      {band && <>
        <section className="space-y-4 rounded-xl border bg-card p-4">
          <h2 ref={observe} tabIndex={-1} className="text-lg font-semibold">Habilidades sociais · {band.age}</h2>
          <p className="text-sm text-muted-foreground">Registre a interação no contexto em que ocorreu. Aceite fala, gesto, olhar ou CAA.</p>
          {guide && <dl data-testid="exam-social-prompt" className="grid gap-3 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Como propor</dt><dd>{guide.invitation}</dd></div>
            <div><dt className="font-semibold">O que observar</dt><dd>{guide.observation}</dd></div>
          </dl>}
          <label className="block text-sm font-semibold">Como foi observado
            <select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={status}
              onChange={event => setStatus(event.target.value as ExamStatus | "")}>
              <option value="">Sem classificação</option>
              {Object.entries(examStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Observação de habilidades sociais
            <textarea className="mt-1 block w-full rounded-lg border bg-background p-2" value={note} rows={3}
              onChange={event => setNote(event.target.value)}
              placeholder="Descreva o contexto, o comportamento, o que foi relatado e o apoio recebido, se houve." />
          </label>
          <Button type="button" variant="outline" onClick={focusReview}>Revisar habilidades sociais</Button>
        </section>
        <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="social-review">
          <h2 id="social-review" ref={review} tabIndex={-1} className="scroll-mt-24 font-semibold">Revisar e encerrar</h2>
          {hasRecord ? <ul aria-label="Registros de habilidades sociais">
            <li className="rounded-lg bg-muted/50 p-3 text-sm">
              <p>{status ? examStatuses[status] : "Registro sem classificação"}</p>
              {note.trim() && <p className="mt-1 whitespace-pre-wrap break-words">{note.trim()}</p>}
            </li>
          </ul> : <p className="text-sm text-muted-foreground">Nenhum registro nesta sessão.</p>}
          <p className="text-sm text-muted-foreground">Estas notas não são salvas nem enviadas. Transcreva o que for necessário antes de sair ou recarregar.</p>
          <Button type="button" variant="outline" onClick={finish}>Encerrar e limpar</Button>
        </section>
      </>}
    </section>
  );
}
