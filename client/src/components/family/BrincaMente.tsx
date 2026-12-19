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
  freezeUnconfirmed?: boolean;
};

/** The host must provide release IDs from the authenticated child's server session. */
export function BrincaMente({ enabled, ageMonths, releasedIds, onSave, freezeUnconfirmed = false }: Props) {
  if (!enabled) return null;
  return <PlayPanel key={JSON.stringify([ageMonths, releasedIds])}
    activities={releasedBrincaActivities(ageMonths, releasedIds)} onSave={onSave} freezeUnconfirmed={freezeUnconfirmed} />;
}

function BrincaIllustration() {
  return <svg className="bm-illustration" width="128" height="96" viewBox="0 0 128 96" fill="none" aria-hidden="true">
    <path className="bm-art-trail" d="M6 75c17 12 34 13 51 1s39-6 62 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 6" />
    <rect className="bm-art-block" x="13" y="27" width="45" height="45" rx="13" transform="rotate(-12 35 49)" />
    <circle className="bm-art-moon" cx="83" cy="38" r="26" />
    <path className="bm-art-spark" d="M82 20l4 12 12 4-12 4-4 12-4-12-12-4 12-4 4-12Z" />
    <path className="bm-art-detail" d="M26 46h.1m14-2h.1M28 53q7 6 13-2m67 9v14m-7-7h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function PlayPanel({ activities, onSave, freezeUnconfirmed }: {
  activities: BrincaActivity[]; onSave: Props["onSave"]; freezeUnconfirmed: boolean;
}) {
  const [id, setId] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const activity = activities.find(a => a.id === id);
  useEffect(() => {
    if (moveFocus.current && !id) { heading.current?.focus(); moveFocus.current = false; }
  }, [id]);
  return <section className="bm-panel" aria-label="BrincaMente">
    {activity ? <Activity key={id} activity={activity} onSave={onSave} freezeUnconfirmed={freezeUnconfirmed} onExit={() => {
      moveFocus.current = true;
      setId("");
    }} /> : <>
      <header className="bm-hero">
        <div>
          <p className="bm-kicker">Portal das Famílias</p>
          <h2 tabIndex={-1} ref={heading}>BrincaMente</h2>
          <p className="bm-hero-copy">Um momento para brincar juntos.</p>
        </div>
        <BrincaIllustration />
      </header>
      <p className="bm-notice">{BRINCAMENTE_NOTICE}</p>
      {activities.length === 0 ? <p>Nenhuma brincadeira liberada. Fale com a equipe se precisar de ajuda.</p> :
        <><h3>Brincadeiras liberadas</h3>
          <p className="bm-intro">Um adulto acompanha do começo ao fim.</p>
          <ul className="bm-activities">{activities.map(a => <li key={a.id}>
            <button type="button" onClick={() => setId(a.id)}><span>{a.title}</span><span aria-hidden="true" className="bm-chevron">›</span></button>
          </li>)}</ul></>}
    </>}
  </section>;
}

function Activity({ activity, onSave, onExit, freezeUnconfirmed }: {
  activity: BrincaActivity; onSave: Props["onSave"]; onExit: () => void; freezeUnconfirmed: boolean;
}) {
  const [phase, setPhase] = useState<"guide" | "play" | "record" | "saved">("guide");
  const [round, setRound] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [selection, setSelection] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<BrincaOutcome | "">("");
  const [seconds, setSeconds] = useState("");
  const [observation, setObservation] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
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
      setUnconfirmed(true);
      setError(freezeUnconfirmed
        ? "O envio ainda não foi confirmado. Seu relato está nesta tela. Tente novamente para confirmar o mesmo envio."
        : "O registro não foi confirmado. Seu relato continua aqui. Tente novamente.");
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }

  return <>
    <header className="bm-step-head">
      <p className="bm-kicker">{phase === "guide" ? "Antes de brincar" : phase === "play" ? "Hora de brincar" : "Seu relato"}</p>
      <h2 tabIndex={-1} ref={heading}>{phase === "record" ? "Registro da família" :
        phase === "saved" ? "Registro recebido" : activity.title}</h2>
    </header>
    {phase === "guide" && <>
      <p className="bm-notice">{BRINCAMENTE_NOTICE}</p>
      <h3>Guia do adulto</h3>
      <dl className="bm-guide">
        <dt>Como apresentar</dt><dd>{activity.guide.present}</dd>
        <dt>O que observar</dt><dd>{activity.guide.observe}</dd>
        <dt>Quando parar</dt><dd>{activity.guide.whenToStop}</dd>
        <dt>Como elogiar</dt><dd>{activity.guide.praise}</dd>
        <dt>Sem tela</dt><dd>{activity.guide.withoutScreen}</dd>
      </dl>
      <div className="bm-actions">
        <button className="bm-primary" type="button" onClick={() => setPhase("play")}>Começar a brincar</button>
        <button type="button" onClick={() => setPhase("record")}>Registrar sem começar</button>
        <button type="button" onClick={onExit}>Voltar às brincadeiras</button>
      </div>
    </>}
    {phase === "play" && <>
      <p className="bm-prompt">{item.prompt}</p>
      {(!isMemory || !reveal) && <p className="bm-model"><span aria-hidden="true">{item.stimulus.symbol}</span> {item.stimulus.label}</p>}
      {isMemory && !reveal && <button className="bm-primary" type="button" onClick={() => setReveal(true)}>Esconder o modelo e mostrar as escolhas</button>}
      {(!isMemory || reveal) && <>
        <div ref={choices} tabIndex={-1} className="bm-targets" role="group" aria-label="Escolhas da brincadeira">
          {item.options.map((o, i) => <button type="button" key={o.label} aria-pressed={selection === i}
            onClick={() => setSelection(i)}><span aria-hidden="true">{o.symbol}</span>{o.label}</button>)}
        </div>
        <p className="bm-feedback" role="status">{selection === null ? "" : "Obrigado por brincar comigo!"}</p>
        <button className="bm-primary" type="button" onClick={() => {
          if (round + 1 === activity.rounds.length) setPhase("record");
          else { setRound(round + 1); setReveal(false); setSelection(null); }
        }}>{round + 1 === activity.rounds.length ? "Ir para o registro" : "Próxima rodada"}</button>
      </>}
      <button type="button" onClick={() => setPhase("record")}>Parar e registrar</button>
    </>}
    {phase === "record" && <form onSubmit={save}>
      <p>Conte o que aconteceu. Este relato não é uma avaliação.</p>
      <fieldset disabled={saving || (unconfirmed && freezeUnconfirmed)}>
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
      <div className="bm-actions">
        <button className="bm-primary" type="submit" disabled={saving}>{saving ? "Enviando…" : "Enviar registro"}</button>
        <button type="button" disabled={saving || (unconfirmed && freezeUnconfirmed)} onClick={onExit}>Sair sem enviar</button>
      </div>
    </form>}
    {phase === "saved" && <button type="button" onClick={onExit}>Voltar às brincadeiras</button>}
  </>;
}
