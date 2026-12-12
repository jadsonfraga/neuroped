import { useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { Link } from "wouter";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { ClipboardList, Tablet } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TabletNeuroBrief } from "@/components/TabletNeuroBrief";
import { TabletMotorGuide } from "@/components/TabletMotorGuide";
import { TabletExamActivity } from "@/components/TabletExamCard";
import { tabletExamCards, tabletReviewLines } from "@/data/assistantTabletExam";
import { ExamWelcome } from "@/components/ExamWelcome";
import { ExamSessionTrail } from "@/components/ExamSessionTrail";
import { ActivityAgeContext } from "@/components/ActivityAgeContext";
import { firstMonthOfExamBand } from "@/data/assistantAgeRouting";
import { AssistantAgeLookup, AssistantFirstAction } from "@/components/AssistantFirstAction";
import { AssistantAccess } from "@/components/AssistantAccess";
import { AssistantScope, ClinicalAssistantCard } from "@/components/ClinicalAssistantCards";
import { ExamResourceChecklist } from "@/components/ExamActivityResources";
import { assistantExamResources } from "@/data/examResources";
import { assistantAgePlaybooks } from "@/data/assistantAgePlaybook";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { assistantObservationLines, emptyAssistantObservation, type AssistantObservation } from "@/lib/assistantObservation";
import { SaveToolToProntuario } from "@/components/SaveToolToProntuario";
import { buildExameViaAssistenteProntuarioItems, EXAME_VIA_ASSISTENTE_PRONTUARIO } from "@/lib/examProntuario";

const ageBands = Object.keys(examExamples);

function ExamModePanel({ standalone, mode, children }: PropsWithChildren<{ standalone: boolean; mode: "presence" | "tablet" }>) {
  return standalone ? <div className="space-y-5">{children}</div>
    : <TabsContent value={mode} className="space-y-5">{children}</TabsContent>;
}

export default function ExameViaAssistente() {
  return <AssistantExamSession />;
}

export function AssistantExamSession({ onReviewText, standaloneTablet = false }: { onReviewText?: (text: string) => void; standaloneTablet?: boolean }) {
  const [mode, setMode] = useState<"presence" | "tablet">(standaloneTablet ? "tablet" : "presence");
  const [years, setYears] = useState("");
  const [band, setBand] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<string, AssistantObservation>>({});
  const age = useRef<HTMLSelectElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const ageLabel = band === null ? "" : ageBands[band];
  const tabletCards = tabletExamCards[ageLabel] ?? [];
  const startingCard = tabletCards[0];
  const activityList = mode === "tablet" ? tabletCards : examExamples[ageLabel];
  const playbooks = assistantAgePlaybooks[ageLabel] ?? [];
  const playbook = playbooks.length === 1 ? playbooks[0] : playbooks.find(item => String(item.years) === years);
  const records = useMemo(() => Object.entries(notes)
    .map(([title, note]) => {
      const lines = assistantObservationLines(note);
      const card = mode === "tablet" ? tabletExamCards[ageLabel]?.find(item => item.title === title) : undefined;
      return { title, lines: card ? tabletReviewLines(card, lines) : lines };
    })
    .filter(({ lines }) => lines.length > 0), [notes, mode, ageLabel]);
  const hasRecords = records.length > 0;
  useSondaExitGuard(standaloneTablet && hasRecords, "Sair apaga as anotações temporárias do Só tablet. Deseja sair mesmo assim?");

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
        <h1 className="text-2xl font-bold">{standaloneTablet ? "Só tablet" : "Exame via assistente"}</h1>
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
        {standaloneTablet && !hasRecords && <AssistantAgeLookup onChoose={label => {
          const index = ageBands.indexOf(label);
          if (index !== -1) { setYears(""); setBand(index); }
        }} />}
      </div>
      {ageLabel && <ActivityAgeContext months={firstMonthOfExamBand(ageLabel)} />}
      {standaloneTablet && startingCard && !hasRecords && <AssistantFirstAction
        age={ageLabel} title={startingCard.title}
        instruction={startingCard.audience === "adult"
          ? "Somente para a equipe: mantenha a tela voltada ao adulto. " + startingCard.prepare
          : "Deixe a criança escolher como participa. " + startingCard.prepare}
        observation={startingCard.observe} action="Abrir primeira proposta" onAction={() => openActivity(0)} /> }
      <Tabs value={mode} activationMode="manual" onValueChange={value => {
        if (!hasRecords && (value === "presence" || value === "tablet")) setMode(value);
      }}>
        {!standaloneTablet && <TabsList aria-label="Modo da aplicação" className="grid w-full grid-cols-2 gap-1 rounded-2xl p-1.5">
          <TabsTrigger value="tablet" disabled={hasRecords}
            className="min-h-12 min-w-0 gap-2 whitespace-normal leading-tight border border-primary/35 bg-primary/10 text-primary data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Tablet aria-hidden="true" className="size-4 shrink-0" /> Só tablet
          </TabsTrigger>
          <TabsTrigger value="presence" disabled={hasRecords} className="min-h-12 min-w-0 gap-2 whitespace-normal leading-tight">
            <ClipboardList aria-hidden="true" className="size-4 shrink-0" /> Roteiro presencial
          </TabsTrigger>
        </TabsList>}
        <ExamModePanel standalone={standaloneTablet} mode={mode}>
          {mode === "tablet" && <p className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground" data-testid="assistant-tablet-scope">
            Não precisa de objetos. Antes dos 2 anos, o tablet orienta somente a equipe; a observação é feita com o cuidador, sem tela para o bebê.
            A partir dos 2 anos, mostre os desenhos, cenas ilustradas e animações breves apenas quando a criança aceitar.
            Uma atividade virtual não substitui a manipulação de objetos nem o exame físico.
          </p>}
          {ageLabel && <section aria-label="Aplicação rápida" data-testid="assistant-quick-start"
            className="space-y-2 rounded-2xl border border-primary/25 bg-primary/5 p-3">
            <h2 className="font-semibold">Aplicação rápida</h2>
            {standaloneTablet && <p className="text-sm font-medium text-primary" role="status">{records.length} de {tabletCards.length} atividades com registro</p>}
            <p className="text-sm text-muted-foreground">{mode === "tablet" ? "Escolha uma atividade. Abra as figuras no cartão, leia o convite e registre apenas o que aconteceu. Não precisa aplicar as duas." : "Escolha uma atividade. No cartão, confira o material, leia o convite e anote o que aconteceu. Não precisa aplicar as duas."}</p>
            <div className="flex flex-wrap gap-2">
              {activityList.map(({ title }, index) => <button key={title} type="button"
                className="min-h-11 rounded-lg border border-primary/30 bg-card px-3 py-2 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => openActivity(index)}>
                  {standaloneTablet && <span aria-hidden="true" className="mr-2 inline-grid size-6 place-items-center rounded-full border border-primary/30 bg-primary/10 text-xs">{index + 1}</span>}
                  Abrir: {title}
                </button>)}
            </div>
          </section>}
          <AssistantScope />
          <p className="text-sm text-muted-foreground">Não informe nome, documento ou contato. As anotações ficam só nesta tela e desaparecem ao sair ou recarregar.</p>
          {hasRecords && <p id="assistant-exam-age-locked" className="text-sm text-muted-foreground">
            Você pode abrir outra atividade desta faixa sem perder a anotação. Para mudar de faixa ou de modo, ou começar a próxima sessão, revise e encerre.
          </p>}
          {band !== null && ageLabel && <>
            {mode === "presence" && !hasRecords && <ExamWelcome ageLabel={ageLabel} />}
            <ExamSessionTrail illustrated key={"trail-" + ageLabel} steps={[
              { id: "prepare", label: "Preparar", target: "assistant-exam-prepare" },
              { id: "activities", label: "Atividades", target: "assistant-exam-activities" },
              { id: "review", label: "Revisar", target: "assistant-exam-review" },
            ]} />
            <section key={mode + ageLabel} aria-labelledby="assistant-exam-activities" className="space-y-3">
              <h2 id="assistant-exam-activities" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">Atividades guiadas · {ageLabel}</h2>
              <p className="text-sm text-muted-foreground">
                Escolha uma proposta. Use o meio habitual de comunicação e respeite pausas ou recusas. Se não houver oportunidade, descreva o contexto sem tirar conclusões.
              </p>
              <div className="space-y-2 rounded-xl border bg-card p-3">
                <h3 id="assistant-exam-prepare" tabIndex={-1} className="scroll-mt-24 text-sm font-semibold">Preparar a atividade</h3>
                {mode === "presence" && <>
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
                </>}
                {mode === "tablet" && <p className="text-sm text-muted-foreground">
                  Deixe o tablet apoiado, com brilho confortável. Sem pontuação, limite de tempo ou obrigação de tocar. Aceite gesto, olhar, fala ou outro meio habitual.
                </p>}
              </div>
              {mode === "tablet" && !standaloneTablet && <>
                <TabletNeuroBrief key={"neuro-" + ageLabel} band={ageLabel} />
                <TabletMotorGuide key={ageLabel} band={ageLabel} />
              </>}
              <AssistantAccess tablet={mode === "tablet"} months={firstMonthOfExamBand(ageLabel)} />
              <div className="space-y-3" ref={cards}>
              {mode === "tablet" ? tabletCards.map(card => <TabletExamActivity key={card.title} card={card}
                note={notes[card.title] ?? emptyAssistantObservation}
                onNote={(field, value) => setNotes(previous => ({
                  ...previous, [card.title]: { ...(previous[card.title] ?? emptyAssistantObservation), [field]: value },
                }))} />) : examExamples[ageLabel]?.map((example, index) => <ClinicalAssistantCard key={example.title} example={example} resource={assistantExamResources[ageLabel][index]}
                canPresent={band >= 8} note={notes[example.title] ?? emptyAssistantObservation}
                onNote={(field, value) => setNotes(previous => ({
                  ...previous, [example.title]: { ...(previous[example.title] ?? emptyAssistantObservation), [field]: value },
                }))} />)}
              </div>
            </section>
            <section aria-labelledby="assistant-exam-review" className="space-y-3 rounded-xl border bg-card p-4">
              <h2 id="assistant-exam-review" tabIndex={-1} className="scroll-mt-24 font-semibold">Revisar e encerrar</h2>
              {hasRecords ? <ul className="space-y-2" aria-label="Observações temporárias">
                {records.map(({ title, lines }) => <li key={title} className="rounded-lg bg-muted/50 p-3 text-sm">
                  <strong>{title}</strong><p className="whitespace-pre-wrap break-words">{lines.join("\n")}</p>
                </li>)}
              </ul> : <p className="text-sm text-muted-foreground">Nenhuma observação registrada.</p>}
              {onReviewText ? <p className="text-sm text-muted-foreground">Comunique os achados à equipe responsável. Em Encerrar, a consulta leva estas notas à revisão do prontuário.</p>
                : <>
                  <p className="text-sm text-muted-foreground">Comunique os achados à equipe responsável. Salve no prontuário do paciente abaixo; o que não for salvo some ao sair.</p>
                  <SaveToolToProntuario {...EXAME_VIA_ASSISTENTE_PRONTUARIO}
                    items={buildExameViaAssistenteProntuarioItems({ ageLabel, mode, records })} />
                </>}
              <button type="button" onClick={finish} className="min-h-11 rounded-lg border border-destructive/40 bg-card px-3 text-sm font-semibold text-destructive">Encerrar e limpar</button>
            </section>
          </>}
        </ExamModePanel>
      </Tabs>
      <nav aria-label="Outra atividade observacional">
        <Link href="/testes-diretos?modo=observacao-social"
          className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={event => {
            if (!standaloneTablet && hasRecords && !window.confirm("Abrir Observação Social e descartar as anotações temporárias desta tela?")) event.preventDefault();
          }}>
          Abrir Observação Social
        </Link>
      </nav>
    </section>
  );
}
