/**
 * NeuroPed COGNITIVA — tela da equipe: escolhe o paciente (ou demonstração),
 * mostra as atividades P0 liberadas para a idade, executa e grava o registro
 * de processo no prontuário LIVE cifrado, com comparação longitudinal.
 *
 * Atrás da chave por clínica `cognitiva` (desligada por padrão). Sem a chave,
 * a tela não oferece atividade nenhuma e o servidor recusa a gravação.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { apiRequest, invalidateApiQueries } from "@/lib/queryClient";
import { useClinic } from "@/contexts/ClinicContext";
import { loadProntuarioActiveEvents } from "@/lib/prontuarioActiveEvents";
import {
  COGNITIVA_REVIEW_LABEL,
  COGNITIVA_SCREEN_MIN_MONTHS,
  COGNITIVA_STATUS_LABEL,
  COGNITIVA_VALIDATION,
  COGNITIVA_VERSION,
  cognitivaActivity,
  cognitivaBandForMonths,
  cognitivaCatalog,
  cognitivaNuclei,
  cognitivaNucleusIds,
  cognitivaScreenLevel,
  cognitivaSessionSchema,
  cognitivaSourceReference,
  cognitivaValueText,
  summarizeCognitiva,
  type CognitivaAccessibility,
  type CognitivaNucleus,
  type CognitivaSession,
} from "@shared/cognitiva";
import { buildActivityPlan, type ActivityPlan } from "./plans";
import { ActivityRunner, STOP_REASON_LABEL, type RunnerResult } from "./Runner";
import "./cognitiva.css";

const ICONS: Record<string, string> = {
  "olhar-sorriso": "👶", "caixa-descobertas": "🎁", "brincar-junto": "🧸", "patrulha-espacial": "🛸", "caca-estrelas": "⭐",
  "corrida-iguais": "🏁", "pega-vagalume": "✨", "cidade-movimento": "🚦", "fabrica-pocoes": "🧪", "troca-ceu": "🌗",
  "ilha-tesouro": "🏝️", "cesta-feira": "🧺", "historias-perdidas": "📖", "arquiteto-formas": "🧩", "oficina-robos": "🤖",
  "detetive-social": "🕵️", "ordens-capitao": "🏴‍☠️", "oceano-rimas": "🌊", "ilha-numeros": "🔢", "supermercado": "🛒", "como-fui": "🪞",
};

const CONFOUNDERS = [
  "Sono insuficiente na noite anterior",
  "Medicação em uso no dia",
  "Fome ou desconforto físico",
  "Desregulação ou ansiedade",
  "Ambiente com ruído ou interrupções",
  "Visão ou audição a considerar",
  "Dificuldade motora para tocar",
  "Pouca familiaridade com tela",
  "Idioma, escolaridade ou repertório cultural",
  "Reaplicação recente (efeito de prática)",
];

interface LivePatient { id: string; clinicId?: string; profile?: { name?: string; birthDate?: string | null } }

function monthsBetween(birth: string, today = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - m);
  if (today.getDate() < d) months -= 1;
  return months >= 0 ? months : null;
}

function writeBody(clinicId: string, patientId: string, session: CognitivaSession) {
  const valid = cognitivaSessionSchema.parse(session);
  return {
    clinicId,
    patientId,
    eventType: "observation",
    occurredAt: valid.updatedAt,
    encounterId: `cognitiva-${valid.id}`,
    provenanceKind: "documented",
    provenanceSource: "clinician",
    sourceRecordReference: cognitivaSourceReference(valid),
    payload: { domain: "development", findingStatus: "not_assessed", valueText: cognitivaValueText(valid), cognitiva: valid },
  };
}

function useCognitivaFlag(clinicId: string | null | undefined) {
  const [state, setState] = useState<"loading" | "on" | "off" | "error">("loading");
  useEffect(() => {
    if (!clinicId) { setState("off"); return; }
    let cancelled = false;
    setState("loading");
    apiRequest("GET", `/api/tenants/${encodeURIComponent(clinicId)}/features`)
      .then((response) => response.json())
      .then((body: { features?: Array<{ key: string; enabled: boolean }> }) => {
        if (cancelled) return;
        setState(body.features?.some((feature) => feature.key === "cognitiva" && feature.enabled === true) ? "on" : "off");
      })
      .catch(() => { if (!cancelled) setState("error"); });
    return () => { cancelled = true; };
  }, [clinicId]);
  return state;
}

function SummaryView({ session }: { session: CognitivaSession }) {
  if (session.mode === "observacao_mediada") {
    return (
      <ul className="cg-summary-list">
        {session.observations.map((entry) => <li key={entry.item}><strong>{entry.item}:</strong> {entry.mark.replace("_", " ")}{entry.note ? ` — ${entry.note}` : ""}</li>)}
      </ul>
    );
  }
  const s = summarizeCognitiva(session.trials);
  const cells: Array<[string, string]> = [
    ["Ensaios", String(s.trials)], ["Acertos", String(s.acertos)], ["Erros", String(s.erros)], ["Omissões", String(s.omissoes)],
    ["Respostas indevidas", String(s.indevidas)], ["Inibições corretas", String(s.inibicoesCorretas)],
    ["Tempo médio", s.tempoMedioMs === null ? "—" : `${s.tempoMedioMs} ms`], ["Variabilidade (DP)", s.variabilidadeMs === null ? "—" : `${s.variabilidadeMs} ms`],
    ["Autocorreções", String(s.autocorrecoes)], ["Perseverações", String(s.perseveracoes)], ["Com auxílio", String(s.comAuxilio)],
  ];
  return (
    <div data-testid="cg-summary">
      <dl className="cg-summary-grid">
        {cells.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {s.curva.length > 1 ? (
        <p><strong>Por bloco/tentativa (curva):</strong> {s.curva.map((entry) => `${entry.bloco + 1}: ${entry.acertos}/${entry.ensaios}`).join(" · ")}</p>
      ) : null}
      {s.porRegra.length > 1 ? (
        <p><strong>Antes e depois da mudança de regra:</strong> {s.porRegra.map((entry) => `${entry.fase === 0 ? "regra inicial" : `mudança ${entry.fase}`}: ${entry.acertos}/${entry.ensaios}`).join(" · ")}</p>
      ) : null}
      {s.confianca ? (
        <p><strong>Confiança declarada:</strong> certeza e acerto {s.confianca.certezaAcerto}; certeza e erro {s.confianca.certezaErro}; dúvida e acerto {s.confianca.duvidaAcerto}; dúvida e erro {s.confianca.duvidaErro}{session.prediction ? `; previsão antes: ${session.prediction}` : ""}.</p>
      ) : null}
    </div>
  );
}

export default function Cognitiva() {
  const { activeClinicId } = useClinic();
  const flag = useCognitivaFlag(activeClinicId);
  const [patients, setPatients] = useState<LivePatient[]>([]);
  const [patientsError, setPatientsError] = useState("");
  const [patientId, setPatientId] = useState("");
  const [years, setYears] = useState("");
  const [extraMonths, setExtraMonths] = useState("0");
  const [accessibility, setAccessibility] = useState<CognitivaAccessibility>({ responseMode: "toque", lowStimulation: false, extendedTime: false, audioInstructions: true });
  const [running, setRunning] = useState<{ id: string; plan: ActivityPlan; startedAt: string; level: number } | null>(null);
  const [session, setSession] = useState<CognitivaSession | null>(null);
  const [confounders, setConfounders] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<CognitivaSession[]>([]);
  const [historyState, setHistoryState] = useState<"idle" | "loading" | "error">("idle");
  const [reload, setReload] = useState(0);
  const mounted = useRef(true);
  const pending = useRef<ReturnType<typeof writeBody> | null>(null);
  useEffect(() => () => { mounted.current = false; }, []);

  useEffect(() => {
    if (flag !== "on" || !activeClinicId) return;
    let cancelled = false;
    apiRequest("GET", `/api/live/patients?clinicId=${encodeURIComponent(activeClinicId)}`)
      .then((response) => response.json())
      .then((body: { data?: LivePatient[] }) => { if (!cancelled) setPatients(Array.isArray(body.data) ? body.data : []); })
      .catch(() => { if (!cancelled) setPatientsError("Não foi possível listar os pacientes. Você ainda pode usar a demonstração."); });
    return () => { cancelled = true; };
  }, [flag, activeClinicId]);

  const patient = patients.find((candidate) => candidate.id === patientId);
  const birthMonths = patient?.profile?.birthDate ? monthsBetween(patient.profile.birthDate) : null;
  const invalidExtraMonths = !patientId && extraMonths !== "" && (!/^\d{1,2}$/.test(extraMonths) || Number(extraMonths) > 11);
  const manualMonths = years.trim() === "" || invalidExtraMonths ? null : Number(years) * 12 + Number(extraMonths || 0);
  const ageMonths = patient ? birthMonths : manualMonths;
  const validAge = ageMonths !== null && Number.isInteger(ageMonths) && ageMonths >= 0 && ageMonths <= 239;
  const band = validAge ? cognitivaBandForMonths(ageMonths) : null;

  // Histórico longitudinal do paciente (somente leitura do prontuário).
  useEffect(() => {
    if (flag !== "on" || !activeClinicId || !patientId) { setHistory([]); return; }
    let cancelled = false;
    setHistoryState("loading");
    loadProntuarioActiveEvents(activeClinicId, patientId, async (path) => (await apiRequest("GET", path)).json(), () => cancelled)
      .then(({ data }) => {
        if (cancelled) return;
        const sessions: CognitivaSession[] = [];
        for (const event of data) {
          const raw = (event as { payload?: { cognitiva?: unknown } }).payload?.cognitiva;
          if (event.eventType !== "observation" || raw === undefined) continue;
          const parsed = cognitivaSessionSchema.safeParse(raw);
          if (parsed.success) sessions.push(parsed.data);
        }
        setHistory(sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt)));
        setHistoryState("idle");
      })
      .catch(() => { if (!cancelled) setHistoryState("error"); });
    return () => { cancelled = true; };
  }, [flag, activeClinicId, patientId, reload]);

  const start = (activityId: string) => {
    if (!validAge || ageMonths === null) return;
    const level = cognitivaScreenLevel(ageMonths);
    const seed = Math.floor(Math.random() * 1_000_000);
    setSession(null);
    setMessage("");
    setError("");
    setRunning({ id: activityId, plan: buildActivityPlan(activityId, ageMonths, level, seed), startedAt: new Date().toISOString(), level });
  };

  const finish = useCallback((result: RunnerResult) => {
    if (!running || ageMonths === null || !band) return;
    const meta = cognitivaActivity(running.id)!;
    const built: CognitivaSession = {
      version: COGNITIVA_VERSION,
      validation: COGNITIVA_VALIDATION,
      id: crypto.randomUUID(),
      activityId: running.id,
      ageMonths,
      band: band.id,
      mode: meta.mechanic === "observe" ? "observacao_mediada" : "tela",
      level: meta.mechanic === "observe" ? -1 : running.level,
      accessibility,
      startedAt: running.startedAt,
      updatedAt: new Date().toISOString(),
      revision: 0,
      phase: result.stopReason === "concluida" ? "concluida" : "interrompida",
      stopReason: result.stopReason,
      trials: result.trials,
      observations: result.observations,
      ...(result.prediction ? { prediction: result.prediction } : {}),
      pauses: result.pauses,
      confounders: [],
      professionalNote: "",
    };
    pending.current = null;
    setSession(built);
    setConfounders([]);
    setNote("");
    setRunning(null);
  }, [running, ageMonths, band, accessibility]);

  const save = async () => {
    if (!session || !activeClinicId || !patientId || saving) return;
    // Reenvio após falha de rede usa exatamente o mesmo corpo (idempotente no servidor).
    let body: ReturnType<typeof writeBody>;
    try {
      body = pending.current ?? writeBody(activeClinicId, patientId, { ...session, confounders, professionalNote: note.trim(), updatedAt: new Date().toISOString() });
    } catch {
      setError("O registro não passou na conferência local. Nada foi enviado.");
      return;
    }
    pending.current = body;
    const final = body.payload.cognitiva;
    setSaving(true);
    setError("");
    try {
      const result = (await (await apiRequest("POST", "/api/live/events", body)).json()) as { id?: string };
      if (!result.id) throw new Error("Confirmação ausente");
      pending.current = null;
      if (!mounted.current) return;
      setSession({ ...final, revision: final.revision + 1 });
      setMessage("Gravação confirmada no prontuário.");
      invalidateApiQueries("/api/live/events");
      setReload((value) => value + 1);
    } catch (cause) {
      const status = typeof cause === "object" && cause !== null && "status" in cause ? Number((cause as { status: unknown }).status) : 0;
      if ([400, 403, 404, 409, 413].includes(status)) pending.current = null;
      setError(status === 403
        ? "O servidor recusou: a COGNITIVA está desligada nesta clínica ou seu perfil não grava no prontuário."
        : "Gravação não confirmada. Mantenha a tela aberta e tente novamente; a mesma versão é reenviada sem duplicar.");
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<CognitivaNucleus, typeof cognitivaCatalog[number][]>();
    for (const nucleus of cognitivaNucleusIds) map.set(nucleus, cognitivaCatalog.filter((entry) => entry.nucleus === nucleus));
    return map;
  }, []);

  if (flag === "loading") return <div className="cg-page"><p role="status">Verificando os recursos da clínica…</p></div>;
  if (flag !== "on") {
    return (
      <div className="cg-page" data-testid="cg-disabled">
        <h1 className="cg-h1">NeuroPed COGNITIVA</h1>
        <p className="cg-banner" role="status">
          {flag === "error"
            ? "Não foi possível confirmar se a COGNITIVA está ligada nesta clínica. Por segurança, nada é oferecido."
            : "A bateria COGNITIVA está desligada nesta clínica. Ela é nova, aguarda revisão clínica e só é ligada por decisão do responsável técnico, em Configurações › Recursos da clínica."}
        </p>
        <p className="cg-muted">{COGNITIVA_STATUS_LABEL}</p>
      </div>
    );
  }

  if (running) {
    const meta = cognitivaActivity(running.id)!;
    return (
      <div className="cg-page cg-page-run">
        <h1 className="sr-only">NeuroPed COGNITIVA · {meta.name}</h1>
        <ActivityRunner activity={running.plan} accessibility={accessibility} theme={meta.nucleus} onFinish={finish} onCancel={() => setRunning(null)} />
      </div>
    );
  }

  const sameActivityHistory = session ? history.filter((entry) => entry.activityId === session.activityId && entry.id !== session.id) : [];

  return (
    <div className="cg-page" data-testid="cg-page">
      <header className="cg-hero">
        <h1 className="cg-h1">NeuroPed COGNITIVA <span className="cg-beta">em revisão clínica</span></h1>
        <p>Bateria lúdica de observação neurocognitiva por idade. {COGNITIVA_STATUS_LABEL}.</p>
        <p className="cg-muted">{COGNITIVA_REVIEW_LABEL} Atividades autorais; não reproduzem itens de testes protegidos. A avaliação psicológica formal segue com o profissional habilitado.</p>
      </header>

      {session ? (
        <section className="cg-panel" aria-labelledby="cg-result-title" data-testid="cg-result">
          <h2 id="cg-result-title">Registro: {cognitivaActivity(session.activityId)?.name} · {cognitivaBandForMonths(session.ageMonths)?.label}</h2>
          <p className="cg-muted">{STOP_REASON_LABEL[session.stopReason]} · {COGNITIVA_STATUS_LABEL}</p>
          <SummaryView session={session} />
          <fieldset className="cg-fieldset">
            <legend>Fatores que podem ter influenciado (marque os presentes)</legend>
            <div className="cg-checks">
              {CONFOUNDERS.map((item) => (
                <label key={item}><input type="checkbox" checked={confounders.includes(item)} onChange={() => setConfounders(confounders.includes(item) ? confounders.filter((value) => value !== item) : [...confounders, item])} /> {item}</label>
              ))}
            </div>
          </fieldset>
          <label className="cg-label">Nota do profissional (descritiva)
            <textarea className="cg-input" rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          {patientId ? (
            <div className="cg-row">
              <button type="button" className="cg-big-button" disabled={saving || session.revision > 0} onClick={save}>{session.revision > 0 ? "Gravado no prontuário ✔" : saving ? "Gravando…" : "Gravar no prontuário"}</button>
            </div>
          ) : (
            <p className="cg-banner">Demonstração sem paciente: este registro não é gravado.</p>
          )}
          {message ? <p role="status" className="cg-ok">{message}</p> : null}
          {error ? <p role="alert" className="cg-error">{error}</p> : null}
          {patientId ? (
            <div className="cg-history" data-testid="cg-history">
              <h3>Comparação longitudinal desta atividade</h3>
              {historyState === "loading" ? <p role="status">Lendo o prontuário…</p> : null}
              {historyState === "error" ? <p role="alert">Não foi possível ler o histórico do prontuário.</p> : null}
              {sameActivityHistory.length === 0 && historyState === "idle" ? <p className="cg-muted">Sem aplicações anteriores gravadas desta atividade.</p> : null}
              {sameActivityHistory.length > 0 ? (
                <table className="cg-table">
                  <caption className="cg-muted">Reaplicações próximas podem refletir efeito de prática. Contagens descritivas, sem norma.</caption>
                  <thead><tr><th scope="col">Data</th><th scope="col">Faixa</th><th scope="col">Acertos</th><th scope="col">Erros</th><th scope="col">Omissões</th><th scope="col">Indevidas</th><th scope="col">Tempo médio</th></tr></thead>
                  <tbody>
                    {sameActivityHistory.slice(0, 10).map((entry) => {
                      const s = summarizeCognitiva(entry.trials);
                      return (
                        <tr key={entry.id}>
                          <td>{entry.startedAt.slice(0, 10)}</td><td>{cognitivaBandForMonths(entry.ageMonths)?.label}</td>
                          <td>{s.acertos}</td><td>{s.erros}</td><td>{s.omissoes}</td><td>{s.indevidas}</td><td>{s.tempoMedioMs === null ? "—" : `${s.tempoMedioMs} ms`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : null}
            </div>
          ) : null}
          <button type="button" className="cg-small-button" onClick={() => setSession(null)}>← Voltar às atividades</button>
        </section>
      ) : null}

      {!session ? (
        <>
          <section className="cg-panel" aria-labelledby="cg-setup-title">
            <h2 id="cg-setup-title">1. Quem vai brincar?</h2>
            <div className="cg-form">
              <label className="cg-label">Paciente
                <select className="cg-input" aria-label="Paciente" value={patientId} onChange={(event) => setPatientId(event.target.value)}>
                  <option value="">Demonstração (sem paciente, não grava)</option>
                  {patients.map((entry) => <option key={entry.id} value={entry.id}>{entry.profile?.name ?? "Paciente"}</option>)}
                </select>
              </label>
              {!patientId ? (
                <>
                  <label className="cg-label">Anos completos<input className="cg-input" aria-label="Anos completos" inputMode="numeric" value={years} onChange={(event) => setYears(event.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
                  <label className="cg-label">Meses adicionais<input className="cg-input" aria-label="Meses adicionais" inputMode="numeric" value={extraMonths} aria-invalid={invalidExtraMonths || undefined} aria-describedby={invalidExtraMonths ? "cg-extra-months-error" : undefined} onChange={(event) => setExtraMonths(event.target.value)} /></label>
                </>
              ) : null}
            </div>
            {invalidExtraMonths ? <p id="cg-extra-months-error" role="alert" className="cg-error">Informe de 0 a 11 meses adicionais.</p> : null}
            {patientsError ? <p role="alert" className="cg-error">{patientsError}</p> : null}
            {patientId && birthMonths === null ? <p role="alert" className="cg-error">Este paciente não tem data de nascimento no cadastro. Complete o cadastro para usar a COGNITIVA.</p> : null}
            {band ? <p className="cg-band" data-testid="cg-band">Faixa: <strong>{band.label}</strong>{ageMonths !== null && ageMonths < COGNITIVA_SCREEN_MIN_MONTHS ? " · abaixo de 3 anos: só observação mediada pelo profissional, sem medida em tela." : ""}</p> : null}
            <fieldset className="cg-fieldset">
              <legend>2. Acessibilidade</legend>
              <div className="cg-form">
                <label className="cg-label">Forma de resposta
                  <select className="cg-input" aria-label="Forma de resposta" value={accessibility.responseMode} onChange={(event) => setAccessibility({ ...accessibility, responseMode: event.target.value as CognitivaAccessibility["responseMode"] })}>
                    <option value="toque">Toque na tela</option>
                    <option value="teclado">Teclado (espaço e números)</option>
                    <option value="apontar_adulto_registra">Aponta e o adulto toca</option>
                    <option value="caa">Comunicação alternativa (CAA)</option>
                  </select>
                </label>
                <label><input type="checkbox" checked={accessibility.audioInstructions} onChange={(event) => setAccessibility({ ...accessibility, audioInstructions: event.target.checked })} /> Instrução em voz alta</label>
                <label><input type="checkbox" checked={accessibility.extendedTime} onChange={(event) => setAccessibility({ ...accessibility, extendedTime: event.target.checked })} /> Tempo ampliado (×1,5)</label>
                <label><input type="checkbox" checked={accessibility.lowStimulation} onChange={(event) => setAccessibility({ ...accessibility, lowStimulation: event.target.checked })} /> Baixa estimulação (sem animação)</label>
              </div>
            </fieldset>
          </section>

          <section className="cg-panel" aria-labelledby="cg-activities-title">
            <h2 id="cg-activities-title">3. Escolha a atividade</h2>
            {!band ? <p className="cg-muted">Informe o paciente ou a idade para ver as atividades da faixa.</p> : null}
            {band ? [...grouped.entries()].map(([nucleus, list]) => {
              const available = list.filter((entry) => ageMonths !== null && ageMonths >= entry.minMonths && ageMonths <= entry.maxMonths);
              return (
                <div key={nucleus} className={`cg-nucleus cg-theme-${nucleus}`}>
                  <h3>{cognitivaNuclei[nucleus].label}</h3>
                  {available.length === 0 ? <p className="cg-muted">Nenhuma atividade P0 deste núcleo nesta faixa.</p> : null}
                  <div className="cg-cards">
                    {available.map((entry) => (
                      <button key={entry.id} type="button" className="cg-card" data-activity={entry.id} onClick={() => start(entry.id)}>
                        <span className="cg-card-icon" aria-hidden="true">{ICONS[entry.id]}</span>
                        <span className="cg-card-name">{entry.name}</span>
                        <span className="cg-card-construct">{entry.construct}</span>
                        <span className="cg-card-reuse">{entry.mechanic === "observe" ? "Observação mediada" : "Na tela"} · base: {entry.reuse}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            }) : null}
            <p className="cg-muted">Complementares já existentes no NeuroPed: <Link href="/amanda">Circuito Amanda 60</Link> · <Link href="/direct5">DIRECT-5</Link> · <Link href="/testes-reconhecimento">Reconhecimento Visual</Link> · <Link href="/pragmatica">Pragmática</Link> · <Link href="/testes-cognitivos">Testes cognitivos por faixa etária</Link>.</p>
          </section>
        </>
      ) : null}
    </div>
  );
}
