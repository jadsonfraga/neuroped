import { useReducer, useRef, useState } from "react";
import { Brain, MessageCircle, UsersRound } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { socialMindHref } from "@/data/socialMindDiscovery";
import { AssistantScope, ClinicalAssistantCard } from "@/components/ClinicalAssistantCards";
import { ExamWelcome } from "@/components/ExamWelcome";
import { ExamTeachingAid } from "@/components/ExamTeachingAid";
import { medicalTeaching } from "@/data/examTeachingAids";
import { ExamSessionTrail } from "@/components/ExamSessionTrail";
import { AssistantAccess } from "@/components/AssistantAccess";
import { assistantObservationLines, emptyAssistantObservation, type AssistantObservation } from "@/lib/assistantObservation";
import { ExamResourceChecklist, ExamActivityResources } from "@/components/ExamActivityResources";
import { assistantExamResources, medicalExamResources } from "@/data/examResources";
import { examExamples } from "@/data/clinicalAssistantGuide";
import { useSondaExitGuard as useVolatileExamExitGuard } from "@/hooks/useSondaExitGuard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { examSocialGuide } from "@/data/examSocialGuide";
import { examBands } from "@/data/exame-por-idade";
import { examStatuses, examVisit, initialExam, summarizeExam, type ExamStatus } from "@/lib/examVisitSession";

const featuredExamTab = "min-h-11 gap-2 whitespace-normal rounded-lg border border-primary/20 bg-primary/5 text-center text-foreground hover:bg-primary/10 data-[state=active]:border-primary/60 data-[state=active]:bg-primary/15";

export default function ExamePorIdade() {
  const [tab, setTab] = useState("clinical");
  const [visit, dispatch] = useReducer(examVisit, initialExam);
  const band = visit.band === null ? undefined : examBands[visit.band];
  const review = useRef<HTMLHeadingElement>(null);
  const age = useRef<HTMLSelectElement>(null);
  const records = summarizeExam(visit);
  const [assistantNotes, setAssistantNotes] = useState<Record<string, AssistantObservation>>({});
  const descriptive = Object.entries(assistantNotes).map(([title, note]) => ({ title, lines: assistantObservationLines(note) })).filter(({ lines }) => lines.length);
  const [socialNote, setSocialNote] = useState("");
  const [socialStatus, setSocialStatus] = useState<ExamStatus | "">("");
  const hasSocialRecord = Boolean(socialStatus || socialNote.trim());
  const hasRecords = records.length > 0 || descriptive.length > 0 || hasSocialRecord;
  const socialGuide = band && examSocialGuide[band.age];
  // This hook tracks the mounted route and keeps data in memory only.
  useVolatileExamExitGuard(hasRecords, "Sair apaga as anotações temporárias deste exame. Cancele para revisar sem perder o registro. Deseja sair mesmo assim?");

  function focusReview() {
    review.current?.scrollIntoView({ block: "start" });
    review.current?.focus({ preventScroll: true });
  }

  function finish() {
    if (hasRecords && !window.confirm("Encerrar e apagar as anotações temporárias deste exame? Confira antes se registrou o necessário no prontuário.")) return;
    dispatch({ type: "finish" });
    setTab("clinical");
    setAssistantNotes({});
    setSocialNote("");
    setSocialStatus("");
    requestAnimationFrame(() => age.current?.focus());
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">Exame neurológico e mental</h1>
        <p className="mt-1 text-muted-foreground">Abra a ficha médica ou escolha uma das guias de comunicação e interação social.</p>
      </header>
      <div>
        <label htmlFor="exam-age" className="block font-semibold">Faixa etária</label>
        <select id="exam-age" ref={age} value={visit.band ?? ""} disabled={hasRecords}
          aria-describedby={hasRecords ? "exam-age-locked" : undefined}
          onChange={event => { setAssistantNotes({}); setSocialNote(""); setSocialStatus(""); dispatch({ type: "select", band: event.target.value === "" ? null : Number(event.target.value) }); }}
          className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 disabled:opacity-70">
          <option value="">Escolha a faixa etária</option>
          {examBands.map((item, index) => <option key={item.age} value={index}>{item.age}</option>)}
        </select>
      </div>
      {hasRecords && <p id="exam-age-locked" className="text-sm text-muted-foreground">Faixa vinculada aos registros. Para iniciar outro exame, revise e encerre este.</p>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Seções do exame" className="grid h-auto w-full grid-cols-2 gap-2 sm:grid-cols-4">
          <TabsTrigger value="clinical" className="min-h-11 whitespace-normal text-center">Exame neurológico e mental</TabsTrigger>
          <TabsTrigger value="social" className={featuredExamTab}><UsersRound className="size-4 shrink-0" aria-hidden="true" />Habilidades sociais</TabsTrigger>
          <TabsTrigger value="mind" className={featuredExamTab}><Brain className="size-4 shrink-0" aria-hidden="true" />Social Mind</TabsTrigger>
          <TabsTrigger value="pragmatics" className={featuredExamTab}><MessageCircle className="size-4 shrink-0" aria-hidden="true" />Pragmática</TabsTrigger>
        </TabsList>
        <TabsContent value="clinical" forceMount className="data-[state=inactive]:hidden">
          {band ? <div key={band.age} className="space-y-3">
        {!hasRecords && <ExamWelcome ageLabel={band.age} />}
        <ExamSessionTrail steps={[
          { id: "prepare", label: "Preparar", target: "exam-prepare" },
          { id: "activities", label: "Atividades", target: "exam-simple" },
          { id: "review", label: "Revisar", target: "exam-review" },
        ]} />
        <section aria-labelledby="exam-simple" className="space-y-3">
          <h2 id="exam-simple" tabIndex={-1} className="scroll-mt-24 text-lg font-semibold">Atividades guiadas · {band.age}</h2>
          <AssistantScope />
          <p className="text-sm text-muted-foreground">Escolha uma proposta, sem obrigação de fazer as duas. Aceite gesto, olhar, fala ou o meio de comunicação habitual. Se não der para tentar, anote o contexto, sem concluir que a criança não consegue.</p>
          <div className="space-y-2 rounded-xl border bg-card p-3">
            <h3 id="exam-prepare" tabIndex={-1} className="scroll-mt-24 text-sm font-semibold">Preparar a atividade</h3>
            <ExamResourceChecklist activities={assistantExamResources[band.age]} title="Conferir materiais das atividades guiadas" />
          </div>
          <AssistantAccess />
          {examExamples[band.age]?.map((example, index) => <ClinicalAssistantCard key={example.title} example={example} resource={assistantExamResources[band.age][index]}
            canPresent={visit.band !== null && visit.band >= 8} note={assistantNotes[example.title] ?? emptyAssistantObservation}
            onNote={(field, value) => setAssistantNotes(notes => ({ ...notes, [example.title]: { ...(notes[example.title] ?? emptyAssistantObservation), [field]: value } }))} />)}
        </section>
        <details className="space-y-3 rounded-xl border p-4">
          <summary className="cursor-pointer font-semibold">Abrir ficha médica completa</summary>
          <div className="rounded-xl bg-muted p-4">
            <h2 className="font-semibold">Preparar · {band.age}</h2>
            <p className="mt-1">{band.setup}</p>
            <p className="mt-2 text-sm"><strong>Se precisar adaptar. </strong>{band.adapt}</p>
          </div>
          <ExamResourceChecklist activities={medicalExamResources[band.age]} title="Conferir materiais da ficha médica" />
          <ExamTeachingAid aid={medicalTeaching[band.age]} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Conduzir e registrar</h2>
            <button type="button" onClick={focusReview}
              className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold">Revisar registros ({records.length} de {band.steps.length})</button>
          </div>
          <p className="text-sm text-muted-foreground">Abra o item que pretende examinar. Os demais ficam sem registro, sem marcação de normalidade.</p>
          {band.steps.map((item, index) => {
            const id = band.age + "/" + item.title;
            const entry = visit.records[index];
            return <details key={id} open={index === 0} className="rounded-xl border bg-card px-4">
              <summary className="cursor-pointer py-4 font-semibold">
                <span>{item.title}</span>
                {entry && <span className="ml-2 inline-block text-xs font-medium text-muted-foreground">{entry.status ? examStatuses[entry.status] : "Com anotação"}</span>}
              </summary>
              <div className="mb-3"><ExamActivityResources resource={medicalExamResources[band.age][index]} alreadyRecorded={Boolean(entry)} allowVisual={entry?.status !== "materialsMissing"}
                onMissing={() => dispatch({ type: "record", step: index, status: "materialsMissing" })} /></div>
              <p className="mb-2"><strong>Como examinar. </strong>{item.action}</p>
              <p className="mb-3"><strong>O que observar. </strong>{item.observe}</p>
              <label className="mb-3 block text-sm font-medium">Como foi avaliado · {item.title}
                <select aria-label={"Como foi avaliado · " + item.title} value={entry?.status ?? ""} onChange={event => dispatch({ type: "record", step: index, status: event.target.value as ExamStatus | "" })}
                  className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2">
                  <option value="">Sem classificação</option>
                  {Object.entries(examStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="mb-4 block text-sm">Observação temporária · {item.title}
                <textarea className="mt-1 block w-full rounded-lg border bg-background p-2" rows={2} aria-label={"Observação temporária · " + item.title} value={entry?.note ?? ""}
                  placeholder="Descreva a resposta, o apoio usado ou o limite do que pôde observar."
                  onChange={event => dispatch({ type: "record", step: index, note: event.target.value })} />
              </label>
            </details>;
          })}
        </details>
          </div> : <p className="text-sm text-muted-foreground">Selecione a faixa etária para abrir o roteiro do exame.</p>}
        </TabsContent>
        <TabsContent value="social" className="rounded-xl border bg-card p-4">
          {band ? <div className="space-y-4">
            <h2 className="text-lg font-semibold">Habilidades sociais · {band.age}</h2>
            <p className="text-sm text-muted-foreground">Registre uma interação no contexto em que ocorreu. Aceite fala, gesto, olhar ou CAA. Esta observação não gera escore nem diagnóstico.</p>
            {socialGuide && <dl data-testid="exam-social-prompt" className="grid gap-3 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold">Como propor</dt><dd>{socialGuide.invitation}</dd></div>
              <div><dt className="font-semibold">O que observar</dt><dd>{socialGuide.observation}</dd></div>
            </dl>}
            <label className="block text-sm font-semibold">Como foi observado
              <select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={socialStatus}
                onChange={event => setSocialStatus(event.target.value as ExamStatus | "")}>
                <option value="">Sem classificação</option>
                {Object.entries(examStatuses).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Observação de habilidades sociais
              <textarea className="mt-1 block w-full rounded-lg border bg-background p-2" value={socialNote} rows={3}
                onChange={event => setSocialNote(event.target.value)}
                placeholder="Descreva o contexto, o comportamento, o que foi relatado e o apoio recebido, se houve." />
            </label>
            <button type="button" onClick={focusReview} className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold">Revisar habilidades sociais</button>
          </div> : <p className="text-sm text-muted-foreground">Selecione a faixa etária para abrir o roteiro de Habilidades sociais.</p>}
        </TabsContent>
        <TabsContent value="mind" className="space-y-3 rounded-xl border border-primary/25 bg-card p-4">
          <h2 className="text-lg font-semibold">Social Mind</h2>
          <p className="text-sm text-muted-foreground">Explore tarefas de comunicação social e compreensão de perspectivas. Informe a idade exata em meses no módulo.</p>
          <Button asChild><Link href={socialMindHref()}>Abrir Social Mind</Link></Button>
        </TabsContent>
        <TabsContent value="pragmatics" className="space-y-3 rounded-xl border border-primary/25 bg-card p-4">
          <h2 className="text-lg font-semibold">Pragmática</h2>
          <p className="text-sm text-muted-foreground">Acesse as tarefas de uso da comunicação no contexto, com o domínio Pragmática já selecionado. Informe a idade exata em meses no módulo.</p>
          <Button asChild><Link href={socialMindHref(null, undefined, "pragmatics")}>Abrir Pragmática</Link></Button>
        </TabsContent>
      </Tabs>
      {band && <div className="space-y-3">
        <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="exam-review">
          <h2 id="exam-review" ref={review} tabIndex={-1} className="scroll-mt-24 font-semibold">Revisar e encerrar</h2>
          {descriptive.length > 0 && <div>
            <h3 className="text-sm font-semibold">Observações das atividades guiadas</h3>
            <ul className="space-y-2" aria-label="Observações das atividades guiadas">
              {descriptive.map(({ title, lines }) => <li key={title} className="rounded-lg bg-muted/50 p-3 text-sm"><strong>{title}</strong>
                <p className="whitespace-pre-wrap break-words">{lines.join("\n")}</p></li>)}
            </ul>
          </div>}
          {hasSocialRecord && <div className="space-y-2">
            <h3 className="text-sm font-semibold">Habilidades sociais</h3>
            <ul aria-label="Registros de habilidades sociais">
              <li className="rounded-lg bg-muted/50 p-3 text-sm">
                <p>{socialStatus ? examStatuses[socialStatus] : "Registro sem classificação"}</p>
                {socialNote.trim() && <p className="mt-1 whitespace-pre-wrap break-words">{socialNote.trim()}</p>}
              </li>
            </ul>
          </div>}
          {records.length > 0 ? <ul className="space-y-2" aria-label="Registros do exame">
            {records.map(line => <li key={line.step} className="rounded-lg bg-muted/50 p-3 text-sm">
              <p><strong>{line.step}</strong> · {line.status}</p>
              {line.note && <p className="mt-1 whitespace-pre-wrap break-words">{line.note}</p>}
            </li>)}
          </ul> : <p className="text-sm text-muted-foreground">{descriptive.length || hasSocialRecord ? "Sem registro na ficha médica." : "Nenhum registro neste exame."}</p>}
          <p className="text-sm text-muted-foreground">A síntese mostra apenas registros feitos nesta tela. Transcreva o necessário ao prontuário. O app não salva nem envia essas notas; elas somem ao sair ou recarregar.</p>
          <button type="button" onClick={finish} className="min-h-11 rounded-lg border border-destructive/40 bg-card px-3 text-sm font-semibold text-destructive">Encerrar e limpar</button>
        </section>
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-semibold">Quando aprofundar o exame</summary>
          <p className="mt-2">Se a participação for limitada, ofereça pausa, demonstração ou comunicação alternativa e descreva a limitação. Em alteração aguda de consciência ou déficit focal súbito, interrompa o roteiro e priorize avaliação de urgência.</p>
          <p className="mt-2">Quando houver sofrimento, explore humor, percepção, pensamento e segurança em linguagem compreensível. Diante de risco atual de autoagressão, mantenha supervisão e acione avaliação urgente.</p>
        </details>
      </div>}
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer py-2">Referências e versão do roteiro</summary>
        <p>Roteiro clínico observacional NeuroPed v1.4, sem validação psicométrica. As faixas orientam a abordagem. Os recursos não substituem avaliação presencial, instrumentos clínicos ou testes validados. A interpretação é clínica.</p>
        <ul className="list-disc space-y-1 pl-5 underline">
          <li><a href="https://www.gov.br/saude/pt-br/assuntos/saude-de-a-z/s/saude-da-crianca/saude-da-crianca">Ministério da Saúde · Vigilância do desenvolvimento</a></li>
          <li><a href="https://www.cdc.gov/act-early/resources/milestones-checklist-by-age.html">CDC · Desenvolvimento por idade</a></li>
          <li><a href="https://aci.health.nsw.gov.au/ecat/paediatric/assessment/neurological">NSW Agency for Clinical Innovation · Exame neurológico pediátrico</a></li>
          <li><a href="https://med.stanford.edu/newborns/professional-education/photo-gallery/neuro-reflexes">Stanford Medicine · Exame neurológico do recém-nascido</a></li>
          <li><a href="https://www.rch.org.au/clinicalguide/guideline_index/Mental_state_examination/">Royal Children’s Hospital · Exame do estado mental</a></li>
        </ul>
      </details>
    </section>
  );
}

