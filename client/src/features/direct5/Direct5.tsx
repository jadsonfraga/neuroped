import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useRef, useState } from "react";
import { adultHoldHint, useAdultHold, useEscapeHold } from "@/hooks/useAdultHold";
import { Link } from "wouter";
import { Brain, Eye, Hand, MessageCircle, Users, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivityAgeContext, ActivityPath } from "@/components/ActivityAgeContext";
import { Card, CardContent } from "@/components/ui/card";
import { ClinicalReport } from "@/components/ClinicalReport";
import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { useSpeech } from "@/hooks/useSpeech";
import { roleHasPermission } from "@shared/permissions";
import { DIRECT5_VERSION, direct5Stations, tasksForDirect5Age, pendingDirect5Tasks, canRecord, direct5Rows, outcomes, accessOptions, modalities, type Direct5Domain, type Observation, type Task } from "./bank";

const TITLE = "NeuroPed DIRECT-5 Digital";
const EXIT = "Sair descarta o registro observacional não salvo. Deseja sair?";
const blank = (): Observation => ({ outcome: "", access: "", modality: "", taps: [], notes: "", presented: false });
const stationIcons = [Hand, Users, Brain, MessageCircle, Eye];

export default function Direct5() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = JSON.stringify([user?.id, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <Direct5Session key={scope} />;
}

function Visuals({ items, fixedPositions = false }: { items: string[]; fixedPositions?: boolean }) {
  return <div className={fixedPositions ? "grid grid-cols-2 gap-3 py-4" : "flex flex-wrap items-center justify-center gap-3 py-4"} aria-label="Estímulo visual">
    {items.map((item, index) => <span key={index} className="flex min-h-20 min-w-16 items-center justify-center rounded-2xl border bg-card p-3 text-4xl sm:text-6xl">{item}</span>)}
  </div>;
}

export function Direct5ChildView({ task, taps, onTap, onBack, onPauseChange, adultHold = false, rule }: { task: Task; taps: string[]; onTap: (value: string) => void; onBack: () => void; onPauseChange?: (paused: boolean) => void; adultHold?: boolean; rule?: { current: 1 | 2; onNext: () => void } }) {
  const [hidden, setHidden] = useState(!task.preview);
  const [paused, setPaused] = useState(false);
  const hintId = useId();
  const back = useAdultHold(onBack, adultHold);
  const pause = useAdultHold(() => { setPaused(!paused); onPauseChange?.(!paused); }, adultHold);
  const advanceRule = useAdultHold(() => rule?.onNext(), adultHold);
  // Escape com a mesma proteção do botão quando a Amanda abre (item 16):
  // toque pausa e avisa; fechar exige segurar Escape por 1 segundo.
  const escape = useEscapeHold(onBack, adultHold, () => { setPaused(true); onPauseChange?.(true); });
  const heading = useRef<HTMLHeadingElement>(null);
  // Voz para a criança (1 a 6 anos): lê exatamente o enunciado exibido; nada é dito sobre acerto ou erro.
  const { supported: voiceSupported, speaking, speak, cancel } = useSpeech();
  const cueText = !hidden && task.preview ? "Veja em que lugar a figura apareceu. Espere a aplicadora esconder a figura." : task.childCue;
  useEffect(() => cancel, [cancel, task.id]);
  useEffect(() => { if (paused) cancel(); }, [paused, cancel]);
  const lastTap = taps.length > 0 ? taps[taps.length - 1] : null;
  return <Dialog.Root open>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[100] bg-background" />
      <Dialog.Content data-testid="direct5-child" className="fixed inset-0 z-[101] flex flex-col overflow-auto bg-background p-4 text-foreground" aria-describedby={undefined}
        onInteractOutside={event => event.preventDefault()}
        onEscapeKeyDown={event => { event.preventDefault(); setPaused(true); onPauseChange?.(true); }}
        onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus(); }}
        onCloseAutoFocus={event => event.preventDefault()}>
        <div className="sticky top-0 z-10 flex flex-wrap justify-between gap-2 border-b bg-background pb-3">
          <Button type="button" variant="outline" aria-describedby={adultHold ? hintId : undefined} {...back.props}>Voltar à aplicadora</Button>
          <Button type="button" variant="outline" aria-describedby={adultHold ? hintId : undefined} {...pause.props}>{paused ? "Retomar" : "Pausar"}</Button>
        </div>
        {adultHold && <p id={hintId} aria-live="polite" className="pt-2 text-xs text-muted-foreground">{escape.tapped
          ? "Para voltar, segure Esc ou o botão “Voltar à aplicadora” por 1 segundo."
          : adultHoldHint(back.state !== "idle" ? back.state : pause.state !== "idle" ? pause.state : advanceRule.state)}</p>}
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 py-5 text-center">
          <Dialog.Title ref={heading} tabIndex={-1} className="text-2xl font-semibold">{paused ? "Atividade em pausa" : "Sua vez"}</Dialog.Title>
          {!paused && <ActivityPath label="Passos da oportunidade" steps={["Ver ou ouvir", "Sua vez", "Devolver a tela"]} current={!hidden && task.preview ? 0 : 1} />}
          {/* A cor de cada regra é dita pela aplicadora; escrita na tela, viraria pista visual permanente para a criança. */}
          {!paused && rule && <p role="status" data-testid="direct5-rule" className="font-semibold">Regra {rule.current}</p>}
          {!paused && rule?.current === 1 && taps.length < 24 && <Button type="button" variant="outline" aria-describedby={adultHold ? hintId : undefined} {...advanceRule.props}>Iniciar segunda regra</Button>}
          {!paused && <p data-testid="direct5-child-cue" className="mx-auto max-w-lg rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 text-base font-semibold sm:text-xl">
            {cueText}
          </p>}
          {!paused && voiceSupported && <Button type="button" variant="outline" size="lg" data-testid="direct5-ouvir" className="mx-auto min-h-12 rounded-full px-6 text-base" aria-label="Ouvir o enunciado" onClick={() => speak(cueText, 0.8)}>{speaking ? "🔊 Falando…" : "🔊 Ouvir"}</Button>}
          {!paused && (!hidden && task.preview ? <>
            <Visuals items={task.preview} fixedPositions />
            <Button type="button" variant="outline" onClick={() => setHidden(true)}>Ocultar estímulo (aplicadora)</Button>
          </> : <>
            {!task.preview && task.stimulus.length > 0 && <Visuals items={task.stimulus} />}
            {task.mode === "touch" && <div className={task.preview ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-3 sm:grid-cols-3"} role="group" aria-label="Alternativas">
              {task.choices.map(choice => <button data-testid="direct5-choice" type="button" key={choice} aria-label={choice} disabled={taps.length >= 24} onClick={() => onTap(choice)} data-last-tap={lastTap === choice ? "true" : undefined} className={`min-h-24 min-w-0 rounded-2xl border-2 bg-card px-2 py-4 text-3xl font-semibold transition-transform focus-visible:outline focus-visible:outline-2 active:scale-95 active:bg-muted sm:text-5xl ${lastTap === choice ? "border-primary ring-2 ring-primary/40" : "border-border"}`}>{task.preview ? "⬜" : choice}</button>)}
            </div>}
            {task.mode === "touch" && taps.length > 0 && <p role="status" className="text-sm text-muted-foreground">{taps.length >= 24 ? "Limite de 24 seleções registrado; devolva o dispositivo à aplicadora." : "Toque registrado. Continue quando desejar."}</p>}
          </>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function Direct5Session() {
  const { isAuthenticated, accessMode } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  const canSave = isAuthenticated && accessMode === "remote" && activeClinic?.status === "active" && activeClinic.id === activeClinicId && roleHasPermission(activeClinic.role, "clinical.write");
  const [age, setAge] = useState("");
  const [phase, setPhase] = useState<"setup" | "stations" | "apply" | "child" | "review">("setup");
  const [queue, setQueue] = useState<readonly Task[]>([]);
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Observation>>({});
  const [records, setRecords] = useState<Record<string, Observation>>({});
  const [date, setDate] = useState<Date>(() => new Date());
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [conductedBy, setConductedBy] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const lastRecorded = useRef<string | null>(null);
  const months = /^\d{2}$/.test(age) ? Number(age) : NaN;
  const tasks = tasksForDirect5Age(months);
  const task = queue[index];
  const draft = task ? drafts[task.id] ?? blank() : blank();
  const count = Object.keys(records).length;
  const pending = pendingDirect5Tasks(months, records);
  const dirty = phase !== "setup" && !saved;
  useSondaExitGuard(dirty, EXIT);

  function editDraft(update: Partial<Observation> | ((previous: Observation) => Observation)) {
    if (!task) return;
    setDrafts(previous => {
      const current = previous[task.id] ?? blank();
      return { ...previous, [task.id]: typeof update === "function" ? update(current) : { ...current, ...update } };
    });
  }
  function start(domain?: Direct5Domain) {
    if (saved || saving) return;
    const next = pendingDirect5Tasks(months, records, domain);
    if (!next.length) return;
    setQueue(next);
    setIndex(0);
    setFull(domain === undefined);
    setStartedAt(previous => previous ?? new Date());
    setPhase("apply");
  }
  function finish() {
    setDate(new Date());
    setPhase("review");
  }
  function requestReview() {
    if (!count) return;
    if (Object.keys(drafts).length && !window.confirm("O relatório inclui apenas oportunidades registradas; rascunhos não concluídos ficam como não aplicados. Revisar agora?")) return;
    finish();
  }
  function record() {
    if (!task || !canRecord(task, draft) || lastRecorded.current === task.id || records[task.id]) return;
    lastRecorded.current = task.id;
    setRecords(previous => ({ ...previous, [task.id]: { ...draft, taps: [...draft.taps] } }));
    setDrafts(previous => {
      const next = { ...previous };
      delete next[task.id];
      return next;
    });
    if (index + 1 < queue.length) setIndex(index + 1);
    else if (full) finish();
    else setPhase("stations");
  }
  function newSession() {
    if (saving || (dirty && !window.confirm(EXIT))) return;
    setAge("");
    setQueue([]);
    setIndex(0);
    setFull(false);
    setDrafts({});
    setRecords({});
    setSaved(false);
    setSaving(false);
    setStartedAt(null);
    lastRecorded.current = null;
    setPhase("setup");
  }
  const items = direct5Rows(months, records);

  if (phase === "child" && task) return <Direct5ChildView key={task.id} task={task} taps={draft.taps}
    onTap={value => editDraft(previous => ({ ...previous, taps: previous.taps.length < 24 ? [...previous.taps, value] : previous.taps }))}
    onBack={() => setPhase("apply")} adultHold />;

  return <section data-testid="direct5-workspace" className="mx-auto max-w-5xl space-y-4 pb-12">
    <header className="space-y-3 rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Avaliação direta · 24–71 meses · {DIRECT5_VERSION}</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{TITLE}</h1>
      <p className="max-w-3xl text-sm text-muted-foreground">Cinco estações, dez oportunidades por faixa. Registro observacional autoral sem validação psicométrica. Não estabelece diagnóstico.</p>
      {phase !== "setup" && <div className="space-y-1"><p className="text-sm font-medium"><span>{months} meses</span> · <span>{count} de 10 oportunidades registradas</span></p><progress className="h-2 w-full accent-primary" aria-label="Progresso de registros, não é medida de desempenho" value={count} max={10} /></div>}
      {!saving && <Link href="/testes-cognitivos" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">Voltar aos testes cognitivos</Link>}
    </header>

    {(phase === "setup" || phase === "stations") && <>
      {phase === "setup" && <Card><CardContent className="space-y-4 p-5">
        <h2 className="text-xl font-semibold">Preparar a aplicação</h2>
        <label className="block text-sm font-semibold">Idade cronológica (meses completos)<input type="number" inputMode="numeric" min={24} max={71} step={1} value={age} onChange={event => setAge(event.currentTarget.value)} className="mt-2 block min-h-12 w-full rounded-xl border bg-background p-3" /></label>
        <label className="block text-sm font-semibold">Quem conduz (opcional)<input type="text" maxLength={80} autoComplete="off" value={conductedBy} onChange={event => setConductedBy(event.currentTarget.value)} className="mt-2 block min-h-12 w-full rounded-xl border bg-background p-3" data-testid="direct5-conducted-by" /></label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Atalhos de idade">
          {[24,36,48,60].map(value => <Button key={value} type="button" variant="outline" onClick={() => setAge(String(value))}>{value / 12} anos exatos</Button>)}
        </div>
        {!!age && !tasks.length && <p role="alert">Informe uma idade inteira de 24 a 71 meses.</p>}
        {tasks.length > 0 && <><p className="text-sm">Faixa selecionada: {tasks[0].minMonths}–{tasks[0].minMonths + 11} meses.</p><ActivityAgeContext months={months} /></>}
        <p className="text-sm text-muted-foreground">Confirme acesso visual/auditivo, forma de resposta, conforto e segurança física. Leia os convites em voz natural. Não force participação. O tablet apresenta todos os estímulos; os movimentos corporais e a interação real são observados presencialmente.</p>
        <Button type="button" disabled={!tasks.length} onClick={() => start()}>Iniciar cinco estações</Button>
      </CardContent></Card>}

      {tasks.length > 0 && <>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Estações do desenvolvimento</h2><span className="text-sm text-muted-foreground">2 oportunidades por estação</span></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {direct5Stations.map((station, i) => {
            const stationTasks = tasks.filter(item => item.domain === station.domain);
            const completed = stationTasks.filter(item => Boolean(records[item.id])).length;
            const Icon = stationIcons[i];
            return <Card key={station.domain} data-testid="direct5-station" className="overflow-hidden rounded-2xl"><CardContent className="space-y-3 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon aria-hidden="true" className="h-6 w-6" /></div>
                <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estação {i + 1} · {station.name}</p><h3 className="text-lg font-bold">{station.domain}</h3><p className="text-sm text-muted-foreground">{station.focus}</p></div>
              </div>
              <ul className="space-y-2 text-sm">{stationTasks.map(item => <li key={item.id} className="flex items-center gap-2">{records[item.id] ? <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /> : <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border border-primary/50" />}<span>{item.title}{records[item.id] ? " — registrado" : drafts[item.id] ? " — em preparação" : ""}</span></li>)}</ul>
              <Button type="button" variant={completed === 2 ? "outline" : "default"} className="w-full min-h-12" disabled={completed === 2} onClick={() => start(station.domain)}>{completed === 2 ? "Estação registrada" : "Aplicar estação"}</Button>
            </CardContent></Card>;
          })}
        </div>
      </>}
      {phase === "stations" && <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!pending.length} onClick={() => start()}>Aplicar oportunidades restantes</Button>
        <Button type="button" variant="outline" disabled={!count} onClick={requestReview}>Revisar e encerrar</Button>
        <Button type="button" variant="ghost" onClick={newSession}>Nova sessão</Button>
      </div>}
    </>}

    {phase === "apply" && task && <Card key={task.id} data-testid="direct5-task"><CardContent className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{task.domain} · oportunidade {tasks.filter(item => item.domain === task.domain).findIndex(item => item.id === task.id) + 1} de 2</p><span className="text-sm text-muted-foreground">{index + 1} de {queue.length} nesta sequência</span></div>
      <h2 className="text-2xl font-bold">{task.title}</h2>
      <ActivityPath label="Condução da oportunidade" steps={["Preparar", "Apresentar", "Registrar"]} current={draft.presented ? 2 : 0} />
      <div className="rounded-xl border bg-muted/40 p-4"><p className="font-semibold">Convite e procedimento</p><p>{task.prompt}</p>
        <p className="mt-2 text-sm text-muted-foreground">{task.mode === "touch"
          ? "A criança pode tocar nas alternativas ou indicar a escolha para você."
          : "Use a tela como apoio. A resposta pode acontecer com a pessoa ao lado ou fora da tela."}</p></div>
      <div className="rounded-xl border p-4"><p className="font-semibold">O que observar</p><p>{task.criterion}</p><p className="mt-2 text-sm text-muted-foreground">Observe reações espontâneas antes do convite, quando cabível. Se necessário, repita ou demonstre uma vez e registre a mediação. Se acesso ou compreensão não forem suficientes, não interprete como falha.</p></div>
      <Button type="button" className="min-h-12 w-full sm:w-auto" onClick={() => { editDraft({ presented: true }); setPhase("child"); }}>{draft.presented ? "Reapresentar estímulo" : "Abrir tela da criança"}</Button>
      {draft.taps.length > 0 && <p className="break-words text-sm">Seleções em ordem (inclui reapresentações): {draft.taps.join(" → ")}. Descreva separadamente as tentativas e a mediação.</p>}
      <label className="block text-sm font-semibold">Controle de acesso e compreensão<select value={draft.access} onChange={event => editDraft({ access: event.target.value })} className="mt-1 min-h-12 w-full rounded-lg border bg-background p-2"><option value="">Selecionar</option>{accessOptions.map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="block text-sm font-semibold">Como respondeu?<select value={draft.modality} onChange={event => editDraft({ modality: event.target.value })} className="mt-1 min-h-12 w-full rounded-lg border bg-background p-2"><option value="">Selecionar</option>{modalities.filter(value => task.mode === "touch" || value !== modalities[0]).map(value => <option key={value}>{value}</option>)}</select></label>
      <fieldset className="space-y-2"><legend className="text-sm font-semibold">Resultado observado</legend><p className="text-xs text-muted-foreground">Classifique a demonstração da habilidade descrita no critério, não apenas a existência de uma resposta.</p>
        {outcomes.map(value => <label key={value} className="flex min-h-12 items-center gap-2 rounded-xl border p-3 text-sm"><input type="radio" name="direct5-outcome" checked={draft.outcome === value} onChange={() => editDraft({ outcome: value })} />{value}</label>)}
      </fieldset>
      <label className="block text-sm font-semibold">Resposta literal, ação, apoio e interferentes<textarea rows={3} maxLength={1000} value={draft.notes} onChange={event => editDraft({ notes: event.target.value })} className="mt-1 w-full rounded-lg border bg-background p-3" /></label>
      <p className="text-xs text-muted-foreground">Descreva respostas mediadas, ausência de resposta, apoio ou interrupção. O registro não transforma recusa em erro.</p>
      <div className="flex flex-wrap gap-2">
        <Button data-testid="direct5-register" type="button" disabled={!canRecord(task, draft)} onClick={record}>Registrar e {index + 1 === queue.length ? (full ? "revisar" : "voltar às estações") : "avançar"}<ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" /></Button>
        <Button type="button" variant="outline" onClick={() => setPhase("stations")}>Voltar às estações</Button>
        <Button type="button" variant="ghost" disabled={!count} onClick={requestReview}>Encerrar parcialmente</Button>
      </div>
    </CardContent></Card>}

    {phase === "review" && <>
      <Card data-testid="direct5-review"><CardContent className="space-y-4 p-5"><h2 className="text-xl font-semibold">Revisão clínica · {count}/{tasks.length} oportunidades registradas</h2><p className="text-sm text-muted-foreground">Confira respostas, interferentes e oportunidades não aplicadas. Não há classificação normativa nem inferência automática. O médico integra os achados à história, exame e demais avaliações.</p>
        {items.map((item, i) => <div key={item.id} data-testid={i > 0 ? "direct5-report-item" : undefined} className="border-t pt-3"><p className="font-semibold">{item.question}</p><p className="whitespace-pre-wrap break-words text-sm">{item.answer}</p></div>)}
      </CardContent></Card>
      <ClinicalReport scaleName={TITLE} scaleFullName={DIRECT5_VERSION + " · Registro observacional autoral"} patientAge={months + " meses completos"} applicationDate={date} items={items} localExportOnly session={{ startedAt: startedAt ?? undefined, conductedBy, completed: count, planned: tasks.length }} />
      {canSave && !saved && <SaveToPatient scaleName={TITLE} instrumentVersion={DIRECT5_VERSION} patientAge={months + " meses completos"} applicationDate={date} responses={items} responseItemIds={items.map(item => item.id)} existingPatientsOnly observational onSavePending={setSaving} onSaved={() => { setSaved(true); setSaving(false); }} />}
      {!canSave && <p className="text-sm text-muted-foreground">Salvamento disponível apenas em clínica autenticada com permissão de escrita.</p>}
      {saved && <p role="status" className="font-semibold">Registro salvo no prontuário.</p>}
      <div className="flex flex-wrap gap-2">
        {!saved && <Button type="button" variant="outline" disabled={saving} onClick={() => setPhase("stations")}>Voltar às estações</Button>}
        <Button type="button" disabled={saving} onClick={newSession}>Nova sessão</Button>
      </div>
    </>}
  </section>;
}
