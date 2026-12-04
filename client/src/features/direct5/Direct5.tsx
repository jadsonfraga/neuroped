import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ClinicalReport } from "@/components/ClinicalReport";
import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { roleHasPermission } from "@shared/permissions";
import { DIRECT5_VERSION, tasksForDirect5Age, canRecord, direct5Rows, outcomes, accessOptions, modalities, type Observation, type Task } from "./bank";

const TITLE = "NeuroPed DIRECT-5 Digital";
const EXIT = "Sair descarta o registro observacional não salvo. Deseja sair?";
const blank = (): Observation => ({ outcome: "", access: "", modality: "", taps: [], notes: "", presented: false });

export default function Direct5({ onClose }: { onClose: () => void }) {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = JSON.stringify([user?.id, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <Direct5Session key={scope} onClose={onClose} />;
}

function Visuals({ items }: { items: string[] }) {
  return <div className="flex flex-wrap items-center justify-center gap-4 py-4" aria-label="Estímulo visual">{items.map((item, index) =>
    <span key={index} className="flex min-h-20 min-w-20 items-center justify-center rounded-2xl border bg-card p-3 text-5xl sm:text-6xl">{item}</span>)}</div>;
}

function ChildView({ task, taps, onTap, onBack }: { task: Task; taps: string[]; onTap: (value: string) => void; onBack: () => void }) {
  const [hidden, setHidden] = useState(!task.preview);
  const [paused, setPaused] = useState(false);
  return <section className="fixed inset-0 z-[100] flex flex-col overflow-auto bg-background p-4 text-foreground" aria-label="Tela da criança">
    <div className="flex flex-wrap justify-between gap-2 border-b pb-3">
      <Button type="button" variant="outline" onClick={onBack}>Voltar à aplicadora</Button>
      <Button type="button" variant="outline" onClick={() => setPaused(value => !value)}>{paused ? "Retomar" : "Pausar"}</Button>
    </div>
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 py-5 text-center">
      {paused ? <h2 className="text-2xl font-semibold">Atividade em pausa</h2> : <>
        {!hidden && task.preview ? <>
          <Visuals items={task.preview} />
          <Button type="button" variant="outline" onClick={() => setHidden(true)}>Ocultar estímulo (aplicadora)</Button>
        </> : <>
          <Visuals items={task.stimulus} />
          {task.mode === "touch" && <div className={task.preview ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-3 sm:grid-cols-3"} role="group" aria-label="Alternativas">
            {task.choices.map(choice => <button type="button" key={choice} aria-label={choice} disabled={taps.length >= 24} onClick={() => onTap(choice)} className="min-h-24 rounded-2xl border-2 border-border bg-card px-3 py-4 text-3xl font-semibold focus-visible:outline focus-visible:outline-2 active:bg-muted sm:text-5xl">{task.preview ? "⬜" : choice}</button>)}
          </div>}
          {task.mode === "touch" && taps.length > 0 && <p role="status" className="text-sm text-muted-foreground">{taps.length >= 24 ? "Limite de 24 seleções registrado; devolva o dispositivo à aplicadora." : "Toque registrado. Continue quando desejar."}</p>}
        </>}
      </>}
    </div>
  </section>;
}

function Direct5Session({ onClose }: { onClose: () => void }) {
  const { isAuthenticated, accessMode } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  const canSave = isAuthenticated && accessMode === "remote" && activeClinic?.status === "active" && activeClinic.id === activeClinicId && roleHasPermission(activeClinic.role, "clinical.write");
  const [age, setAge] = useState("");
  const [phase, setPhase] = useState<"setup" | "apply" | "child" | "review">("setup");
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Observation>(blank);
  const [records, setRecords] = useState<Record<string, Observation>>({});
  const [date, setDate] = useState<Date>(() => new Date());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const advancing = useRef(false);
  const months = /^\d{2}$/.test(age) ? Number(age) : NaN;
  const tasks = tasksForDirect5Age(months);
  const task = tasks[index];
  const count = Object.keys(records).length;
  const dirty = phase !== "setup" && !saved;
  useSondaExitGuard(dirty, EXIT);
  function finish() {
    setDate(new Date());
    setPhase("review");
  }
  function record() {
    if (!task || !canRecord(task, draft) || advancing.current) return;
    advancing.current = true;
    setRecords(previous => ({ ...previous, [task.id]: { ...draft, taps: [...draft.taps] } }));
    setDraft(blank());
    if (index + 1 < tasks.length) {
      setIndex(index + 1);
    } else {
      finish();
    }
  }
  function close() {
    if (!saving && (!dirty || window.confirm(EXIT))) onClose();
  }
  const items = direct5Rows(months, records);
  if (phase === "child" && task) return <ChildView key={task.id} task={task} taps={draft.taps} onTap={value => setDraft(previous => ({ ...previous, taps: previous.taps.length < 24 ? [...previous.taps, value] : previous.taps }))} onBack={() => setPhase("apply")} />;
  return <main className="mx-auto max-w-4xl space-y-4 pb-12">
    <div className="space-y-2 rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Avaliação direta · 24–71 meses · {DIRECT5_VERSION}</p>
      <h1 className="text-3xl font-bold">{TITLE}</h1>
      <p className="text-sm text-muted-foreground">Cinco domínios, dez oportunidades por faixa. Registro observacional autoral sem validação psicométrica. Não estabelece diagnóstico.</p>
      <Button type="button" variant="outline" disabled={saving} onClick={close}>Voltar aos testes cognitivos</Button>
    </div>
    {phase === "setup" && <Card><CardContent className="space-y-4 p-5">
      <h2 className="text-xl font-semibold">Preparar a aplicação</h2>
      <label className="block text-sm font-semibold">Idade cronológica (meses completos)<input type="number" inputMode="numeric" min={24} max={71} step={1} value={age} onChange={event => setAge(event.currentTarget.value)} className="mt-2 block min-h-12 w-full rounded-xl border bg-background p-3" /></label>
      {!!age && !tasks.length && <p role="alert">Informe uma idade inteira de 24 a 71 meses.</p>}
      {tasks.length > 0 && <p className="text-sm">Faixa selecionada: {tasks[0].minMonths}–{tasks[0].minMonths + 11} meses.</p>}
      <p className="text-sm text-muted-foreground">Antes de iniciar, confirme acesso visual/auditivo conforme a tarefa, possibilidade de resposta, conforto e segurança física. Leia o convite em voz natural. Não force participação. Nenhum material adicional é exigido.</p>
      <Button type="button" disabled={!tasks.length} onClick={() => { setIndex(0); setPhase("apply"); }}>Iniciar cinco estações</Button>
    </CardContent></Card>}
    {phase === "apply" && task && <Card key={task.id}><CardContent className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{task.domain} · oportunidade {index % 2 + 1} de 2</p><p className="text-sm text-muted-foreground">{count}/{tasks.length} registradas</p></div>
      <h2 className="text-2xl font-bold">{task.title}</h2>
      <div className="rounded-xl border bg-muted/40 p-4"><p className="font-semibold">Convite e procedimento</p><p>{task.prompt}</p></div>
      <div className="rounded-xl border p-4"><p className="font-semibold">O que observar</p><p>{task.criterion}</p><p className="mt-2 text-sm text-muted-foreground">Observe reações espontâneas antes do convite, quando cabível. Ofereça primeiro o convite sem pista extra. Se necessário, faça uma repetição ou demonstração adicional e registre essa mediação. Se não houver acesso ou compreensão suficientes, não interprete como falha.</p></div>
      <Button type="button" onClick={() => { setDraft(previous => ({ ...previous, presented: true })); setPhase("child"); }}>{draft.presented ? "Reapresentar estímulo" : "Abrir tela da criança"}</Button>
      {draft.taps.length > 0 && <p className="break-all text-sm">Seleções em ordem (inclui reapresentações): {draft.taps.join(" → ")}. Descreva separadamente as tentativas e a mediação nas observações.</p>}
      <label className="block text-sm font-semibold">Controle de acesso e compreensão<select value={draft.access} onChange={event => { advancing.current = false; setDraft(previous => ({ ...previous, access: event.target.value })); }} className="mt-1 min-h-12 w-full rounded-lg border bg-background p-2"><option value="">Selecionar</option>{accessOptions.map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="block text-sm font-semibold">Como respondeu?<select value={draft.modality} onChange={event => setDraft(previous => ({ ...previous, modality: event.target.value }))} className="mt-1 min-h-12 w-full rounded-lg border bg-background p-2"><option value="">Selecionar</option>{modalities.filter(value => task.mode === "touch" || value !== modalities[0]).map(value => <option key={value}>{value}</option>)}</select></label>
      <fieldset className="space-y-2"><legend className="text-sm font-semibold">Resultado observado</legend>
        {outcomes.map(value => <label key={value} className="flex min-h-12 items-center gap-2 rounded-xl border p-3 text-sm"><input type="radio" name="direct5-outcome" checked={draft.outcome === value} onChange={() => setDraft(previous => ({ ...previous, outcome: value }))} />{value}</label>)}
      </fieldset>
      <label className="block text-sm font-semibold">Resposta literal, ação, apoio e interferentes<textarea rows={3} maxLength={1000} value={draft.notes} onChange={event => setDraft(previous => ({ ...previous, notes: event.target.value }))} className="mt-1 w-full rounded-lg border bg-background p-3" /></label>
      <p className="text-xs text-muted-foreground">Para tarefas mediadas, ausência de resposta ou apoio adicional, descreva o ocorrido. O registro não transforma recusa em erro.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!canRecord(task, draft)} onClick={record}>Registrar e {index + 1 === tasks.length ? "revisar" : "avançar"}</Button>
        <Button type="button" variant="outline" disabled={!count} onClick={() => { if (window.confirm("Encerrar com as oportunidades registradas? O rascunho atual não será incluído; as demais constarão como não aplicadas.")) finish(); }}>Encerrar parcialmente</Button>
      </div>
    </CardContent></Card>}
    {phase === "review" && <>
      <Card><CardContent className="space-y-3 p-5"><h2 className="text-xl font-semibold">Revisão clínica · {count}/{tasks.length} oportunidades registradas</h2><p className="text-sm text-muted-foreground">Reveja as respostas e interferentes. Não há classificação normativa nem inferência automática. O médico integra estes achados à história, exame e demais avaliações.</p>{items.map(item => <div key={item.id} className="border-t pt-3"><p className="font-semibold">{item.question}</p><p className="whitespace-pre-wrap break-words text-sm">{item.answer}</p></div>)}</CardContent></Card>
      <ClinicalReport scaleName={TITLE} scaleFullName={DIRECT5_VERSION + " · Registro observacional autoral"} patientAge={months + " meses completos"} applicationDate={date} items={items} localExportOnly />
      {canSave && !saved && <SaveToPatient scaleName={TITLE} instrumentVersion={DIRECT5_VERSION} patientAge={months + " meses completos"} applicationDate={date} responses={items} responseItemIds={items.map(item => item.id)} existingPatientsOnly observational onSavePending={setSaving} onSaved={() => { setSaved(true); setSaving(false); }} />}
      {!canSave && <p className="text-sm text-muted-foreground">Salvamento disponível apenas em clínica autenticada com permissão de escrita.</p>}
      {saved && <p role="status" className="font-semibold">Registro salvo no prontuário.</p>}
    </>}
  </main>;
}
