import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ExamWelcome } from "@/components/ExamWelcome";
import { ExamSessionTrail } from "@/components/ExamSessionTrail";
import { AssistantAccess } from "@/components/AssistantAccess";
import { AssistantScope, ClinicalAssistantCard } from "@/components/ClinicalAssistantCards";
import { ExamResourceChecklist } from "@/components/ExamActivityResources";
import { assistantExamResources } from "@/data/examResources";
import { assistantAgePlaybooks } from "@/data/assistantAgePlaybook";
import { AssistantTabletTask } from "@/components/AssistantTablet";
import { tabletTasks } from "@/data/assistantTablet";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { assistantObservationLines, emptyAssistantObservation, type AssistantObservation } from "@/lib/assistantObservation";

const ageBands = Object.keys(examExamples);

export default function ExameViaAssistente() {
  return <AssistantExamSession />;
}

export function AssistantExamSession({ onReviewText }: { onReviewText?: (text: string) => void }) {
  const [tablet, setTablet] = useState(false);
  const [years, setYears] = useState("");
  const [band, setBand] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<string, AssistantObservation>>({});
  const age = useRef<HTMLSelectElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const ageLabel = band === null ? "" : ageBands[band];
  const playbooks = assistantAgePlaybooks[ageLabel] ?? [];
  const playbook = playbooks.length === 1 ? playbooks[0] : playbooks.find(item => String(item.years) === years);
  const records = useMemo(() => Object.entries(notes)
    .map(([title, note]) => ({ title, lines: assistantObservationLines(note) }))
    .filter(({ lines }) => lines.length > 0), [notes]);
  const hasRecords = records.length > 0;

  useEffect(() => {
    if (onReviewText) onReviewText(records.map(({title,lines}) => [title,...lines].join("\n")).join("\n\n"));
  }, [onReviewText, records]);

  function openActivity(index: number) {
    const card = cards.current?.querySelectorAll<HTMLDetailsElement>(":scope > details")[index];
    if (!card) return;
    card.open = true;
    card.querySelector("summary")?.focus({ preventScroll: true });
    card.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function finish() {
    if (hasRecords && !window.confirm("Encerrar e apagar as observações temporárias desta atividade?")) return;
    setNotes({});
    setBand(null);
    setYears("");
    requestAnimationFrame(() => age.current?.focus());
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6" data-testid="assistant-exam-guide">
      <header>
        <h1 className="text-2xl font-bold">Exame via assistente</h1>
        <p className="mt-1 text-muted-foreground">Guia de brincadeiras e observação por faixa etária. Não é ficha médica nem teste diagnóstico.</p>
      </header>
      <div>
        <label htmlFor="assistant-exam-age" className="block font-semibold">Faixa etária</label>
        <select id="assistant-exam-age" ref={age} value={band ?? ""} disabled={hasRecords}
          aria-describedby={hasRecords ? "assistant-exam-age-locked" : undefined}
          onChange={event => {
            setNotes({});
            setYears("");
            setBand(event.target.value === "" ? null : Number(event.target.value));
          }}
          className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 disabled:opacity-70">
          <option value="">Escolha a faixa etária</option>
          {ageBands.map((label, index) => <option key={label} value={index}>{label}</option>)}
        </select>
      </div>
      <button type="button" aria-pressed={tablet}
        className="min-h-12 rounded-xl border border-primary/30 bg-card px-4 text-sm font-semibold aria-pressed:bg-primary/10"
        onClick={() => setTablet(!tablet)}>Modo tablet sem objetos</button>
      {tablet && <p className="rounded-xl border bg-card p-3 text-sm">Use apenas o tablet e a mediação habitual. Para menores de dois anos, a tela fica com a equipe. Tônus, reflexos, força e outras manobras físicas não são avaliados aqui.</p>}
      {ageLabel && !tablet && <section aria-label="Aplicação rápida" data-testid="assistant-quick-start"
        className="space-y-2 rounded-2xl border border-primary/25 bg-primary/5 p-3">
        <h2 className="font-semibold">Aplicação rápida</h2>
        <p className="text-sm text-muted-foreground">Escolha uma atividade. No cartão, confira o material, leia o convite e anote o que aconteceu. Não precisa aplicar as duas.</p>
        <div className="flex flex-wrap gap-2">
          {examExamples[ageLabel].map(({ title }, index) => <button key={title} type="button"
            className="min-h-11 rounded-lg border border-primary/30 bg-card px-3 py-2 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => openActivity(index)}>Abrir: {title}</button>)}
        </div>
      </section>}
      <AssistantScope />
      <p className="text-sm text-muted-foreground">Não informe nome, documento ou contato. As anotações ficam só nesta tela e desaparecem ao sair ou recarregar.</p>
      {hasRecords && <p id="assistant-exam-age-locked" className="text-sm text-muted-foreground">
        Você pode abrir outra atividade desta faixa sem perder a anotação. Para mudar de faixa ou começar a próxima sessão, revise e encerre.
      </p>}
      {band !== null && ageLabel && <>
        {!tablet && <>
        {!hasRecords && <ExamWelcome ageLabel={ageLabel} />}
        <ExamSessionTrail illustrated key={"trail-" + ageLabel} steps={[
          { id: "prepare", label: "Preparar", target: "assistant-exam-prepare" },
          { id: "activities", label: "Atividades", target: "assistant-exam-activities" },
          { id: "review", label: "Revisar", target: "assistant-exam-review" },
        ]} />
        <section key={ageLabel} aria-labelledby="assistant-exam-activities" className="space-y-3">
          <h2 id="assistant-exam-activities" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">Atividades guiadas · {ageLabel}</h2>
          <p className="text-sm text-muted-foreground">
            Escolha uma proposta. Use o meio habitual de comunicação e respeite pausas ou recusas. Se não houver oportunidade, descreva o contexto sem tirar conclusões.
          </p>
          <div className="space-y-2 rounded-xl border bg-card p-3">
            <h3 id="assistant-exam-prepare" tabIndex={-1} className="scroll-mt-24 text-sm font-semibold">Preparar a atividade</h3>
            <ExamResourceChecklist activities={assistantExamResources[ageLabel]} title="Conferir materiais das atividades guiadas" />
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-3" data-testid="assistant-age-playbook">
              <h4 className="font-semibold">Roteiro da equipe · {playbook?.years ? playbook.years + " anos" : ageLabel}</h4>
              {playbooks.length > 1 && <div>
                <label htmlFor="assistant-exam-years" className="block text-sm font-semibold">Idade em anos completos</label>
                <select id="assistant-exam-years" className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={years}
                  disabled={hasRecords} aria-describedby={hasRecords ? "assistant-exam-age-locked" : undefined}
                  onChange={event => setYears(event.target.value)}>
                  <option value="">Escolha para ver o roteiro específico</option>
                  {playbooks.map(item => <option key={item.years} value={item.years ?? ""}>{item.years} anos</option>)}
                </select>
              </div>}
              {playbook ? <>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="font-semibold">1. Por onde começar</dt><dd>{playbook.start}</dd></div>
                  <div><dt className="font-semibold">2. Como adaptar</dt><dd>{playbook.adapt}</dd></div>
                  <div><dt className="font-semibold">3. Exemplo de nota, não copiar</dt><dd>{playbook.note}</dd></div>
                  <div><dt className="font-semibold">4. O que não concluir</dt><dd>{playbook.limit}</dd></div>
                </dl>
                <p className="text-xs text-muted-foreground">Roteiro de observação, não meta de desenvolvimento. Adapte ao modo de comunicação, ao acesso e à disposição da pessoa.</p>
              </> : <p className="text-sm text-muted-foreground">A idade detalha o roteiro; as atividades da faixa continuam disponíveis sem escolher o ano.</p>}
            </div>
          </div>
          <AssistantAccess />
          <div className="space-y-3" ref={cards}>
          {examExamples[ageLabel]?.map((example, index) => <ClinicalAssistantCard key={example.title} example={example} resource={assistantExamResources[ageLabel][index]}
            canPresent={band >= 8} note={notes[example.title] ?? emptyAssistantObservation}
            onNote={(field, value) => setNotes(previous => ({
              ...previous, [example.title]: { ...(previous[example.title] ?? emptyAssistantObservation), [field]: value },
            }))} />)}
          </div>
        </section>
        </>}
        {tablet && <section aria-label="Atividades no tablet" className="space-y-3" key={"tablet-" + ageLabel}>
          <h2 className="text-lg font-semibold">Atividades sem objetos · {ageLabel}</h2>
          <p className="text-sm text-muted-foreground">Abra uma atividade. Nenhum toque, traço ou vídeo vira nota automaticamente.</p>
          {tabletTasks[ageLabel]?.map(task => {
            const title = "Tablet · " + task.title;
            return <AssistantTabletTask key={task.id} task={task} note={notes[title] ?? emptyAssistantObservation}
              onNote={(field,value) => setNotes(previous => ({
                ...previous, [title]: { ...(previous[title] ?? emptyAssistantObservation), [field]:value },
              }))}/>;
          })}
        </section>}
        <section aria-labelledby="assistant-exam-review" className="space-y-3 rounded-xl border bg-card p-4">
          <h2 id="assistant-exam-review" tabIndex={-1} className="scroll-mt-24 font-semibold">Revisar e encerrar</h2>
          {hasRecords ? <ul className="space-y-2" aria-label="Observações temporárias">
            {records.map(({ title, lines }) => <li key={title} className="rounded-lg bg-muted/50 p-3 text-sm">
              <strong>{title}</strong><p className="whitespace-pre-wrap break-words">{lines.join("\n")}</p>
            </li>)}
          </ul> : <p className="text-sm text-muted-foreground">Nenhuma observação registrada.</p>}
          <p className="text-sm text-muted-foreground">Comunique os achados à equipe responsável. O app não salva nem envia este registro.</p>
          <button type="button" onClick={finish} className="min-h-11 rounded-lg border border-destructive/40 bg-card px-3 text-sm font-semibold text-destructive">Encerrar e limpar</button>
        </section>
      </>}
      <nav aria-label="Outra atividade observacional">
        <Link href="/testes-diretos?modo=observacao-social"
          className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={event => {
            if (hasRecords && !window.confirm("Abrir Observação Social e descartar as anotações temporárias desta tela?")) event.preventDefault();
          }}>
          Abrir Observação Social
        </Link>
      </nav>
    </section>
  );
}
