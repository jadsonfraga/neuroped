import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BRINCAMENTE_NOTICE, BRINCAMENTE_OUTCOMES, MAX_BRINCA_NOTE, MAX_BRINCA_SECONDS,
  releasedBrincaActivities, type BrincaActivity, type BrincaOutcome, type BrincaSession,
} from "../../../../shared/brincamente";
import "./brincamente.css";

type Props = {
  enabled: boolean;
  ageMonths: number;
  releasedIds: readonly string[];
  onSave: (session: BrincaSession) => Promise<void>;
};

/** The host must provide release IDs from the authenticated child's server session. */
export function BrincaMente({ enabled, ageMonths, releasedIds, onSave }: Props) {
  if (!enabled) return null;
  return <PlayPanel key={JSON.stringify([ageMonths, releasedIds])}
    activities={releasedBrincaActivities(ageMonths, releasedIds)} onSave={onSave} />;
}

function PlayPanel({ activities, onSave }: { activities: BrincaActivity[]; onSave: Props["onSave"] }) {
  const [id, setId] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const activity = activities.find(a => a.id === id);
  useEffect(() => {
    if (moveFocus.current && !id) { heading.current?.focus(); moveFocus.current = false; }
  }, [id]);
  return <section className="bm-panel" aria-label="BrincaMente">
    {activity ? <Activity key={id} activity={activity} onSave={onSave} onExit={() => {
      moveFocus.current = true;
      setId("");
    }} /> : <>
      <h2 tabIndex={-1} ref={heading}>BrincaMente</h2>
      <p>{BRINCAMENTE_NOTICE}</p>
      {activities.length === 0 ? <p>Nenhuma brincadeira liberada. Fale com a equipe se precisar de ajuda.</p> :
        <><p>Escolha uma brincadeira liberada pela equipe. Um adulto acompanha do começo ao fim.</p>
          <ul className="bm-activities">{activities.map(a => <li key={a.id}>
            <button type="button" onClick={() => setId(a.id)}>{a.title}</button>
          </li>)}</ul></>}
    </>}
  </section>;
}

function Activity({ activity, onSave, onExit }: {
  activity: BrincaActivity; onSave: Props["onSave"]; onExit: () => void;
}) {
  const [phase, setPhase] = useState<"guide" | "play" | "record" | "saved">("guide");
  const [round, setRound] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [selection, setSelection] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<BrincaOutcome | "">("");
  const [seconds, setSeconds] = useState("");
  const [observation, setObservation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const item = activity.rounds[round];
  const isMemory = activity.group === "memoria-visual";
  useEffect(() => { heading.current?.focus(); }, [phase, round]);

  useEffect(() => { if (reveal) choices.current?.focus(); }, [reveal]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !outcome) return;
    const duration = seconds === "" ? null : Number(seconds);
    if (duration !== null && (!Number.isInteger(duration) || duration < 0 || duration > MAX_BRINCA_SECONDS)) {
      setError("Informe um tempo em segundos de 0 a 3.600 ou deixe em branco.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      await onSave({ activityId: activity.id, outcome, engagementSeconds: duration, observation: observation.trim() });
      setPhase("saved");
    } catch {
      setError("O registro não foi confirmado. Seu relato continua aqui. Tente novamente.");
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }

  return <>
    <h2 tabIndex={-1} ref={heading}>{phase === "record" ? "Registro da família" :
      phase === "saved" ? "Registro recebido" : activity.title}</h2>
    {phase === "guide" && <>
      <p>{BRINCAMENTE_NOTICE}</p>
      <h3>Guia do adulto</h3>
      <dl>
        <dt>Como apresentar</dt><dd>{activity.guide.present}</dd>
        <dt>O que observar</dt><dd>{activity.guide.observe}</dd>
        <dt>Quando parar</dt><dd>{activity.guide.whenToStop}</dd>
        <dt>Como elogiar</dt><dd>{activity.guide.praise}</dd>
        <dt>Sem tela</dt><dd>{activity.guide.withoutScreen}</dd>
      </dl>
      <button type="button" onClick={() => setPhase("play")}>Começar a brincar</button>
      <button type="button" onClick={() => setPhase("record")}>Registrar sem começar</button>
      <button type="button" onClick={onExit}>Voltar às brincadeiras</button>
    </>}
    {phase === "play" && <>
      <p>{item.prompt}</p>
      {(!isMemory || !reveal) && <p className="bm-model"><span aria-hidden="true">{item.stimulus.symbol}</span> {item.stimulus.label}</p>}
      {isMemory && !reveal && <button type="button" onClick={() => setReveal(true)}>Esconder o modelo e mostrar as escolhas</button>}
      {(!isMemory || reveal) && <>
        <div ref={choices} tabIndex={-1} className="bm-targets" role="group" aria-label="Escolhas da brincadeira">
          {item.options.map((o, i) => <button type="button" key={o.label} aria-pressed={selection === i}
            onClick={() => setSelection(i)}><span aria-hidden="true">{o.symbol}</span>{o.label}</button>)}
        </div>
        <p className="bm-feedback" role="status">{selection === null ? "" : "Obrigado por brincar comigo!"}</p>
        <button type="button" onClick={() => {
          if (round + 1 === activity.rounds.length) setPhase("record");
          else { setRound(round + 1); setReveal(false); setSelection(null); }
        }}>{round + 1 === activity.rounds.length ? "Ir para o registro" : "Próxima rodada"}</button>
      </>}
      <button type="button" onClick={() => setPhase("record")}>Parar e registrar</button>
    </>}
    {phase === "record" && <form onSubmit={save}>
      <p>Conte o que aconteceu. Este relato não é uma avaliação.</p>
      <fieldset disabled={saving}>
        <legend>Como foi nesta vez?</legend>
        {BRINCAMENTE_OUTCOMES.map(v => (
          <label className="bm-radio" key={v}><input required type="radio" name="brinca-outcome" value={v}
            checked={outcome === v} onChange={() => setOutcome(v)} /> {v}</label>
        ))}
        <label>Tempo de engajamento em segundos (opcional)
          <input value={seconds} onChange={e => setSeconds(e.target.value)}
            type="number" inputMode="numeric" min={0} max={MAX_BRINCA_SECONDS} step={1} />
        </label>
        <label>Observação livre do adulto (opcional)
          <textarea value={observation} maxLength={MAX_BRINCA_NOTE}
            onChange={e => setObservation(e.target.value)} rows={3} />
        </label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={saving}>{saving ? "Enviando…" : "Enviar registro"}</button>
      <button type="button" disabled={saving} onClick={onExit}>Sair sem enviar</button>
    </form>}
    {phase === "saved" && <button type="button" onClick={onExit}>Voltar às brincadeiras</button>}
  </>;
}
