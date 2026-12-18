import { useCallback, useEffect, useRef, useState } from "react";
import { differenceInMonths, parseISO } from "date-fns";
import { Hand, Layers, Pause, Play, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SocialMindEntry } from "@/components/SocialMindEntry";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { apiRequest, invalidateApiQueries } from "@/lib/queryClient";
import {
  appendLabTrial,
  labAtCapacity,
  labReferenceKey,
  labSessionSchema,
  labSummary,
  labTasks,
  newLabSession,
  type LabConfig,
  type LabSession,
  type LabTask,
  type LabTrial,
} from "@shared/cognitive-lab";
import {
  correctFunctionalResponse,
  functionalBandForAge,
  functionalBands,
  functionalCatalog,
  functionalTrial,
  validPlanningMove,
} from "./functionalCatalog";
import { labWriteBody, loadLabSessions } from "./functionalPersistence";
import { CogtesteIdentity, cogtestePresentation } from "./CogtesteIdentity";
import { TimedTasksEntry } from "./TimedTasksEntry";

const field =
  "mt-1 min-h-12 w-full rounded-xl border border-border bg-background px-3 py-2 text-base";
const panel = "rounded-2xl border border-border bg-card p-4 sm:p-6";
const labels: Record<LabTrial["outcome"], string> = {
  correct: "Correta",
  incorrect: "Incorreta",
  omission: "Omissão",
  observed: "Demonstrado nesta oportunidade",
  not_observed: "Não demonstrado nesta oportunidade",
  not_evaluable: "Não avaliável",
};
const sourceLabels = {
  software: "Mensurado pelo software",
  human_observation: "Observação humana",
  family_report: "Relato familiar",
};

export function FunctionalLab({
  clinicId,
  patientId,
  birthDate,
  canReview,
  active = true,
}: {
  clinicId: string;
  patientId: string;
  birthDate?: string | null;
  canReview: boolean;
  active?: boolean;
}) {
  const birthMonths = birthDate
    ? differenceInMonths(new Date(), parseISO(birthDate))
    : NaN;
  const initialAge = birthMonths;
  const [config, setConfig] = useState<LabConfig>({
    ageMonths: initialAge,
    functionalBand: Math.max(0, functionalBandForAge(initialAge)),
    mode: "clinic",
    companion: "",
    conditions: "",
    responseMode: initialAge < 24 ? "physical" : "touch",
    lowStimulation: true,
    reference: true,
    seed: 42,
    initialLevel: 1,
    deadlineMs: 4000,
    advanceAfter: 3,
    reduceAfter: 2,
  });
  const [selected, setSelected] = useState<LabTask>("sensorimotor");
  const [session, setSession] = useState<LabSession | null>(null);
  const [history, setHistory] = useState<LabSession[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<ReturnType<
    typeof labWriteBody
  > | null>(null);
  const [savedRevision, setSavedRevision] = useState<number | null>(null);
  const [stage, setStage] = useState<"idle" | "present" | "answer">("idle");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [response, setResponse] = useState<number[]>([]);
  const [assistance, setAssistance] = useState<LabTrial["assistance"]>("none");
  const [understood, setUnderstood] =
    useState<LabTrial["understood"]>("uncertain");
  const [note, setNote] = useState("");
  const [repeats, setRepeats] = useState(0);
  const [corrections, setCorrections] = useState(0);
  const clock = useRef({
    onset: 0,
    started: 0,
    firstResponse: null as number | null,
  });
  const actions = useRef<NonNullable<LabTrial["actions"]>>([]);
  const traceTruncated = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const current = useRef(session);
  current.current = session;
  const settled = useRef(false);
  const mounted = useRef(true);
  const dirty = !!session && savedRevision !== session.revision;
  useSondaExitGuard(
    dirty || !!pending,
    "Há alterações do Cogteste sem gravação confirmada. Sair pode perder este rascunho. Deseja sair mesmo assim?",
  );
  const task = session ? functionalTrial(session) : null;
  const catalog = functionalCatalog[session?.task ?? selected];
  const frozen = saving || !!pending;
  function trace(
    kind: NonNullable<LabTrial["actions"]>[number]["kind"],
    value: number | null = null,
  ) {
    const elapsedMs = Math.max(
      0,
      Math.round(performance.now() - clock.current.started),
    );
    if (actions.current.length < 80)
      actions.current.push({ kind, value, elapsedMs });
    else traceTruncated.current = true;
    if (kind === "select" && clock.current.firstResponse === null)
      clock.current.firstResponse = Math.max(
        0,
        Math.round(performance.now() - clock.current.onset),
      );
  }

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimers();
    };
  }, [clearTimers]);
  useEffect(() => {
    let cancelled = false;
    setHistoryError("");
    setHistoryLoading(true);
    void loadLabSessions(
      clinicId,
      patientId,
      async (path) => (await apiRequest("GET", path)).json(),
      () => cancelled,
    )
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setHistory([]);
          setHistoryError(
            "Histórico indisponível. Não é possível afirmar que não há avaliações anteriores.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clinicId, patientId, reload]);

  function update(patch: Partial<LabSession>) {
    setSession((s) =>
      s
        ? labSessionSchema.parse({
            ...s,
            ...patch,
            review: patch.review ?? { ...s.review, status: "pending" },
            updatedAt: new Date().toISOString(),
            revision: s.revision + 1,
          })
        : s,
    );
    setMessage("");
  }
  const pause = useCallback(() => {
    clearTimers();
    settled.current = true;
    setStage("idle");
    setResponse([]);
    setHighlight(null);
    setSession((s) =>
      s?.phase === "running"
        ? {
            ...s,
            phase: "paused",
            interruptions: Math.min(100, s.interruptions + 1),
            revision: s.revision + 1,
            updatedAt: new Date().toISOString(),
          }
        : s,
    );
  }, [clearTimers]);
  useEffect(() => {
    if (!active) pause();
  }, [active, pause]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden && current.current?.phase === "running") pause();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("offline", pause);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("offline", pause);
    };
  }, [pause]);

  function settle(values: number[], explicit?: LabTrial["outcome"]) {
    const s = current.current;
    if (!s || s.phase !== "running" || settled.current) return;
    settled.current = true;
    clearTimers();
    const spec = functionalTrial(s);
    const isHuman =
      spec.kind === "physical" ||
      ["pointing", "aac"].includes(s.config.responseMode);
    const outcome =
      explicit ??
      (correctFunctionalResponse(values, spec)
        ? "correct"
        : values.length === 0 && spec.expected.length
          ? "omission"
          : "incorrect");
    const record: LabTrial = {
      index: s.trials.length,
      level: s.level,
      response: values,
      outcome,
      source: isHuman
        ? s.config.mode === "home_report"
          ? "family_report"
          : "human_observation"
        : "software",
      latencyMs:
        isHuman || !values.length
          ? null
          : (clock.current.firstResponse ??
            Math.max(0, Math.round(performance.now() - clock.current.onset))),
      durationMs: Math.max(
        0,
        Math.round(performance.now() - clock.current.started),
      ),
      assistance,
      understood,
      repeats,
      corrections,
      note,
      actions: [...actions.current],
      traceTruncated: traceTruncated.current,
    };
    setSession(appendLabTrial(s, record, new Date().toISOString()));
    setStage("idle");
    setHighlight(null);
    setResponse([]);
    setRepeats(0);
    setCorrections(0);
    setNote("");
    setMessage("");
  }
  const settleRef = useRef(settle);
  settleRef.current = settle;

  function present(repeat = false) {
    if (
      !session ||
      session.phase !== "running" ||
      !task ||
      session.trials.length >= 40 ||
      frozen
    )
      return;
    clearTimers();
    settled.current = false;
    setResponse([]);
    setHighlight(null);
    if (repeat) {
      trace("repeat");
      setRepeats((v) => Math.min(20, v + 1));
      setAssistance("demonstration");
    } else {
      actions.current = [];
      traceTruncated.current = false;
    }
    clock.current = {
      onset: performance.now(),
      started: repeat ? clock.current.started : performance.now(),
      firstResponse: null,
    };
    if (task.kind === "memory") {
      setStage("present");
      const sequence = task.stimulus.split(",").map(Number);
      sequence.forEach((cell, i) => {
        timers.current.push(setTimeout(() => setHighlight(cell), i * 1000));
        timers.current.push(
          setTimeout(() => setHighlight(null), i * 1000 + 700),
        );
      });
      timers.current.push(
        setTimeout(() => {
          clock.current.onset = performance.now();
          setStage("answer");
        }, sequence.length * 1000),
      );
    } else {
      setStage("answer");
      if (task.kind === "attention")
        timers.current.push(
          setTimeout(
            () => settleRef.current([]),
            Math.max(
              1000,
              session.config.deadlineMs - (session.level - 1) * 400,
            ),
          ),
        );
    }
  }

  async function save() {
    if (!session || saving) return;
    let body: ReturnType<typeof labWriteBody>;
    try {
      body = pending ?? labWriteBody(clinicId, patientId, session);
    } catch {
      setError("Pause ou encerre a atividade antes de salvar.");
      return;
    }
    setPending(body);
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = (await (
        await apiRequest("POST", "/api/live/events", body)
      ).json()) as { id?: string };
      if (!result.id) throw new Error("Confirmação ausente");
      if (!mounted.current) return;
      setPending(null);
      setSavedRevision(body.payload.cognitiveLab.revision);
      setMessage("Gravação confirmada no prontuário.");
      setHistoryLoading(true);
      invalidateApiQueries("/api/live/events");
      setReload((v) => v + 1);
    } catch (cause) {
      if (mounted.current) {
        const status =
          typeof cause === "object" && cause !== null && "status" in cause
            ? Number(cause.status)
            : 0;
        if ([400, 403, 404, 409, 413].includes(status)) {
          setPending(null);
          setError(
            "O servidor recusou esta versão. Ela não foi confirmada como salva. Confira os dados, o acesso e o histórico antes de reenviar; mantenha esta tela aberta.",
          );
        } else
          setError(
            "Gravação não confirmada. Mantenha esta tela aberta e tente novamente; a mesma versão será reenviada sem duplicação. Não há cópia persistente no navegador.",
          );
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  function begin() {
    try {
      const s = newLabSession(
        crypto.randomUUID(),
        selected,
        config,
        new Date().toISOString(),
      );
      setSession(s);
      setSavedRevision(null);
      setError("");
      setMessage("");
      setUnderstood("uncertain");
      setAssistance("none");
      setNote("");
      setRepeats(0);
      setCorrections(0);
      setResponse([]);
      setHighlight(null);
      setStage("idle");
    } catch {
      setError(
        "Revise os campos: idade de 12 a 239 meses, acompanhante e parâmetros válidos são obrigatórios.",
      );
    }
  }
  const cells = task ? Array.from({ length: task.grid ** 2 }, (_, i) => i) : [];

  return (
    <section
      aria-label="Cogteste — NeuroPed Cognitive Lab"
      className="cogteste space-y-5"
      data-testid="functional-lab"
    >
      <CogtesteIdentity
        applying={!!session}
        ageMonths={session?.config.ageMonths ?? config.ageMonths}
      />
      {error && (
        <p role="alert" className="rounded-xl border border-destructive p-4">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl border border-primary p-4">
          {message}
        </p>
      )}
      {!session ? (
        <>
          <div>
            <h3 className="cogteste-selection-heading">
              Qual habilidade vamos observar?
            </h3>
            <div
              className="cogteste-card-grid"
              aria-label="Experiências disponíveis"
            >
              {labTasks.map((id) => {
                const presentation = cogtestePresentation[id];
                const Icon = presentation.icon;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected === id}
                    onClick={() => setSelected(id)}
                    className="cogteste-card"
                  >
                    <span
                      className="cogteste-card-icon"
                      data-color={presentation.color}
                      aria-hidden="true"
                    >
                      <Icon size={25} strokeWidth={1.7} />
                    </span>
                    <span className="cogteste-card-copy">
                      <span className="cogteste-card-kicker">
                        {presentation.label}
                      </span>
                      <span className="cogteste-card-title">
                        {functionalCatalog[id].title}
                      </span>
                      <span className="cogteste-card-detail block">
                        {functionalCatalog[id].construct}
                      </span>
                      {selected === id && (
                        <span className="cogteste-card-selected">
                          Selecionada para preparar
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <SocialMindEntry months={Number.isFinite(config.ageMonths) ? config.ageMonths : null} patientId={patientId} />
          <TimedTasksEntry patientId={patientId} ageMonths={birthMonths} canSave={canReview} active={active} />
          <div className={`${panel} grid gap-4 sm:grid-cols-2`}>
            <label>
              Idade cronológica em meses
              <input
                className={field}
                type="number"
                min={12}
                max={239}
                value={
                  Number.isFinite(config.ageMonths) ? config.ageMonths : ""
                }
                onChange={(e) => {
                  const ageMonths = Number(e.target.value);
                  setConfig((c) => ({
                    ...c,
                    ageMonths,
                    functionalBand: Math.max(
                      0,
                      functionalBandForAge(ageMonths),
                    ),
                    responseMode: ageMonths < 24 ? "physical" : c.responseMode,
                  }));
                }}
              />
            </label>
            <label>
              Faixa funcional da proposta
              <select
                className={field}
                value={config.functionalBand}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    functionalBand: Number(e.target.value),
                  })
                }
              >
                {functionalBands.map((b, i) => (
                  <option key={b.age} value={i}>
                    {b.age}
                  </option>
                ))}
              </select>
              <span className="text-sm text-muted-foreground">
                Escolha de tarefa; não é idade mental.
              </span>
            </label>
            <label>
              Contexto da observação
              <select
                className={field}
                value={config.mode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    mode: e.target.value as LabConfig["mode"],
                    responseMode:
                      e.target.value === "home_report"
                        ? "physical"
                        : config.responseMode,
                  })
                }
              >
                <option value="clinic">Consulta presencial</option>
                <option value="home_report">
                  Registro profissional de relato domiciliar
                </option>
              </select>
            </label>
            <label>
              Quem acompanhou (papel, sem nome)
              <input
                className={field}
                maxLength={120}
                value={config.companion}
                placeholder="Ex.: mãe; assistente; médico"
                onChange={(e) =>
                  setConfig({ ...config, companion: e.target.value })
                }
              />
            </label>
            <label>
              Modalidade de resposta
              <select
                className={field}
                disabled={
                  config.ageMonths < 24 || config.mode === "home_report"
                }
                value={config.responseMode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    responseMode: e.target.value as LabConfig["responseMode"],
                  })
                }
              >
                <option value="physical">Atividade física mediada</option>
                <option value="touch">Toque ou mouse</option>
                <option value="keyboard">Teclado</option>
                <option value="pointing">
                  Apontamento registrado pelo adulto
                </option>
                <option value="aac">
                  Comunicação alternativa registrada pelo adulto
                </option>
              </select>
            </label>
            <label>
              Complexidade inicial
              <select
                className={field}
                value={config.initialLevel}
                onChange={(e) =>
                  setConfig({ ...config, initialLevel: Number(e.target.value) })
                }
              >
                {[1, 2, 3, 4].map((v) => (
                  <option key={v} value={v}>
                    Nível {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="sm:col-span-2">
              Condições, idioma, escolaridade e adaptações
              <textarea
                className={field}
                maxLength={1000}
                value={config.conditions}
                onChange={(e) =>
                  setConfig({ ...config, conditions: e.target.value })
                }
              />
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={config.reference}
                onChange={(e) =>
                  setConfig({ ...config, reference: e.target.checked })
                }
              />
              Referência fixa (sem adaptação automática)
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={config.lowStimulation}
                onChange={(e) =>
                  setConfig({ ...config, lowStimulation: e.target.checked })
                }
              />
              Baixa estimulação
            </label>
            <details className="sm:col-span-2">
              <summary className="cursor-pointer py-2 font-semibold">
                Parâmetros rastreáveis
              </summary>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  Semente dos estímulos
                  <input
                    type="number"
                    className={field}
                    min={0}
                    max={999999}
                    value={config.seed}
                    onChange={(e) =>
                      setConfig({ ...config, seed: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Janela de resposta de atenção (ms)
                  <input
                    type="number"
                    className={field}
                    min={1000}
                    max={15000}
                    value={config.deadlineMs}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        deadlineMs: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Acertos independentes para subir
                  <input
                    type="number"
                    className={field}
                    min={2}
                    max={5}
                    value={config.advanceAfter}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        advanceAfter: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Erros consecutivos para reduzir
                  <input
                    type="number"
                    className={field}
                    min={2}
                    max={5}
                    value={config.reduceAfter}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        reduceAfter: Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>
            </details>
            {config.ageMonths < 24 && (
              <p className="sm:col-span-2 font-semibold">
                A tela orienta o adulto. A criança realiza uma atividade física,
                com objetos grandes, seguros e supervisão.
              </p>
            )}
            {config.mode === "home_report" && (
              <p className="sm:col-span-2 text-sm">
                Este fluxo registra o relato trazido à equipe. O envio direto
                pela família no portal ainda não está disponível.
              </p>
            )}
            <Button size="lg" onClick={begin} className="sm:col-span-2">
              Preparar atividade selecionada
            </Button>
          </div>
        </>
      ) : (
        <>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-bold">{catalog.title}</h3>
              <span className="rounded-full bg-muted px-3 py-1 text-sm">
                Nível {session.level} · {session.trials.length}/40 tentativas
              </span>
            </div>
            <p className="mt-2 text-sm">
              {functionalBands[session.config.functionalBand]?.age} ·{" "}
              {session.config.reference
                ? "Referência fixa"
                : "Adaptação determinística"}{" "}
              · versão {session.version}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Pausar descarta apenas a tentativa em andamento e registra a
              interrupção. Salve a pausa para retomar após sair.
            </p>
            {labAtCapacity(session) && (
              <p role="status" className="mt-2 font-semibold">
                Aplicação encerrada no limite de registro. Salve este conjunto
                antes de iniciar outro; isto não indica suficiência clínica.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {["ready", "paused"].includes(session.phase) && (
                <Button
                  disabled={frozen}
                  onClick={() => {
                    update({ phase: "running" });
                    setStage("idle");
                  }}
                >
                  <Play className="mr-2 h-4 w-4" />
                  {session.phase === "paused" ? "Retomar" : "Iniciar"}
                </Button>
              )}
              {session.phase === "running" && (
                <Button variant="outline" onClick={pause}>
                  <Pause className="mr-2 h-4 w-4" />
                  Pausar agora
                </Button>
              )}
              {!["completed", "abandoned"].includes(session.phase) && (
                <Button
                  variant="outline"
                  disabled={frozen}
                  onClick={() => {
                    clearTimers();
                    setStage("idle");
                    update({ phase: "abandoned" });
                  }}
                >
                  Interromper atividade
                </Button>
              )}
              {session.trials.length > 0 &&
                !["completed", "abandoned"].includes(session.phase) && (
                  <Button
                    variant="outline"
                    disabled={frozen || stage !== "idle"}
                    onClick={() => update({ phase: "completed" })}
                  >
                    Concluir aplicação
                  </Button>
                )}
              <Button
                disabled={saving || session.phase === "running"}
                onClick={() => void save()}
              >
                <Save className="mr-2 h-4 w-4" />
                {pending ? "Tentar gravar novamente" : "Salvar no prontuário"}
              </Button>
            </div>
            {session.phase === "paused" && !session.config.reference && (
              <label className="mt-4 block">
                Ajustar complexidade após pausa
                <select
                  className={field}
                  value={session.level}
                  disabled={frozen || session.changes.length >= 100}
                  onChange={(e) => {
                    const level = Number(e.target.value);
                    update({
                      level,
                      changes: [
                        ...session.changes,
                        {
                          afterTrial: session.trials.length,
                          from: session.level,
                          to: level,
                          reason: "manual",
                        },
                      ],
                    });
                  }}
                >
                  {[1, 2, 3, 4].map((v) => (
                    <option key={v} value={v}>
                      Nível {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
          {session.phase === "running" && task && (
            <section className={`${panel} space-y-5`}>
              <p className="text-lg font-semibold">{task.instruction}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  Compreensão das instruções
                  <select
                    className={field}
                    value={understood}
                    onChange={(e) =>
                      setUnderstood(e.target.value as LabTrial["understood"])
                    }
                  >
                    <option value="uncertain">Ainda incerta</option>
                    <option value="yes">Demonstrou compreensão</option>
                    <option value="no">Não demonstrou compreensão</option>
                  </select>
                </label>
                <label>
                  Assistência nesta tentativa
                  <select
                    className={field}
                    value={assistance}
                    onChange={(e) =>
                      setAssistance(e.target.value as LabTrial["assistance"])
                    }
                  >
                    <option value="none">Sem ajuda adicional</option>
                    <option value="instruction">
                      Repetição verbal da instrução
                    </option>
                    <option value="cue">Pista</option>
                    <option value="demonstration">Demonstração</option>
                    <option value="full">Assistência completa</option>
                  </select>
                </label>
              </div>
              {stage === "idle" ? (
                <Button
                  size="lg"
                  disabled={session.trials.length >= 40}
                  onClick={() => present()}
                >
                  Apresentar tentativa
                </Button>
              ) : (
                <>
                  {task.kind === "physical" ? (
                    <div className="rounded-xl bg-muted p-5">
                      <Hand className="mb-3 h-8 w-8" />
                      <p>
                        Realize a proposta fora da tela. Registre a resposta sem
                        transformar ausência de oportunidade em erro.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {(
                          ["observed", "not_observed", "not_evaluable"] as const
                        ).map((outcome) => (
                          <Button
                            key={outcome}
                            variant="outline"
                            onClick={() => settle([], outcome)}
                          >
                            {labels[outcome]}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {["attention", "reasoning"].includes(task.kind) && (
                        <div
                          className={`flex min-h-44 items-center justify-center rounded-2xl border p-5 text-center text-4xl font-bold sm:text-5xl ${session.config.lowStimulation ? "bg-background" : "bg-primary/10"}`}
                          aria-label="Estímulo"
                        >
                          {task.stimulus}
                        </div>
                      )}
                      {["memory", "planning"].includes(task.kind) && (
                        <div
                          className="mx-auto grid w-full max-w-sm gap-2"
                          style={{
                            gridTemplateColumns: `repeat(${task.grid}, minmax(0, 1fr))`,
                          }}
                          aria-label="Tabuleiro"
                        >
                          {cells.map((cell) => (
                            <button
                              key={cell}
                              type="button"
                              aria-label={`Casa ${cell + 1}${task.blocked.includes(cell) ? ", bloqueada" : ""}`}
                              disabled={
                                stage !== "answer" ||
                                task.blocked.includes(cell) ||
                                response.length >= 40
                              }
                              onClick={() => {
                                if (
                                  task.kind === "planning" &&
                                  !validPlanningMove(response, cell, task)
                                ) {
                                  trace("invalid_move", cell);
                                  return;
                                }
                                trace("select", cell);
                                const values = [...response, cell];
                                setResponse(values);
                                if (
                                  task.kind === "memory" &&
                                  values.length === task.expected.length
                                )
                                  settle(values);
                              }}
                              className={`aspect-square min-h-12 rounded-xl border-2 text-xl font-semibold focus-visible:outline focus-visible:outline-4 ${highlight === cell ? "border-primary bg-primary text-primary-foreground" : task.blocked.includes(cell) ? "border-border bg-muted" : "border-border bg-background"}`}
                            >
                              {task.blocked.includes(cell)
                                ? "×"
                                : highlight === cell
                                  ? "●"
                                  : task.kind === "planning" &&
                                      (response.at(-1) ?? 0) === cell
                                    ? "●"
                                    : task.kind === "planning" &&
                                        cell === task.expected[0]
                                      ? "Fim"
                                      : task.waypoint === cell
                                        ? "◇"
                                        : cell + 1}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {task.choices.map((choice, i) => (
                          <Button
                            key={i}
                            size="lg"
                            variant="outline"
                            disabled={stage !== "answer"}
                            className="min-h-16 text-xl"
                            onClick={() => {
                              trace("select", i);
                              settle([i]);
                            }}
                          >
                            {choice}
                          </Button>
                        ))}
                      </div>
                      {task.kind === "planning" && (
                        <>
                          <p className="break-words text-sm">
                            Percurso:{" "}
                            {[0, ...response].map((v) => v + 1).join(" · ")}
                          </p>
                          <Button
                            variant="outline"
                            disabled={!response.length}
                            onClick={() => {
                              trace("undo");
                              setResponse((r) => r.slice(0, -1));
                              setCorrections((v) => Math.min(40, v + 1));
                            }}
                          >
                            Desfazer movimento
                          </Button>
                          <Button
                            className="ml-2"
                            onClick={() => settle(response)}
                          >
                            Confirmar percurso
                          </Button>
                        </>
                      )}
                    </>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={repeats >= 20}
                      onClick={() => present(true)}
                    >
                      Demonstrar / repetir (registrar ajuda)
                    </Button>
                    {task.kind !== "physical" && (
                      <Button
                        variant="outline"
                        onClick={() => settle([], "not_evaluable")}
                      >
                        Não avaliável
                      </Button>
                    )}
                    {task.kind !== "physical" && task.kind !== "attention" && (
                      <Button
                        variant="outline"
                        onClick={() => settle([], "omission")}
                      >
                        Encerrar sem resposta
                      </Button>
                    )}
                  </div>
                </>
              )}
              <label className="block">
                Observação humana desta tentativa (estratégia, autocorreção,
                condições)
                <textarea
                  className={field}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            </section>
          )}
          <section className={`${panel} space-y-4`}>
            <h3 className="text-lg font-bold">Registro multidimensional</h3>
            <p className="text-sm">{labSummary(session)}</p>
            <label className="block">
              Observação humana da aplicação
              <textarea
                disabled={frozen}
                className={field}
                maxLength={1000}
                value={session.humanObservation}
                onChange={(e) => update({ humanObservation: e.target.value })}
              />
            </label>
            <label className="block">
              Relato familiar, separado da observação
              <textarea
                disabled={frozen}
                className={field}
                maxLength={1000}
                value={session.familyReport}
                onChange={(e) => update({ familyReport: e.target.value })}
              />
            </label>
            <details>
              <summary className="cursor-pointer py-2 font-semibold">
                Tentativas e alterações de dificuldade
              </summary>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {[
                        "Tentativa",
                        "Nível",
                        "Fonte",
                        "Resposta",
                        "Latência",
                        "Apoio",
                      ].map((h) => (
                        <th key={h} className="p-2">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {session.trials.map((t) => (
                      <tr key={t.index} className="border-t">
                        <td className="p-2">{t.index + 1}</td>
                        <td className="p-2">{t.level}</td>
                        <td className="p-2">{sourceLabels[t.source]}</td>
                        <td className="p-2">
                          {labels[t.outcome]}
                          {t.note && <p>{t.note}</p>}
                          {!!t.actions?.length && (
                            <details>
                              <summary>Ações registradas</summary>
                              <p className="max-w-xs break-words">
                                {t.actions
                                  .map(
                                    (a) =>
                                      `${a.kind}${a.value === null ? "" : `(${a.value + 1})`} @ ${a.elapsedMs} ms`,
                                  )
                                  .join("; ")}
                              </p>
                              {t.traceTruncated && (
                                <p>
                                  Trilha excedeu 80 ações; registro parcial.
                                </p>
                              )}
                            </details>
                          )}
                        </td>
                        <td className="p-2">
                          {t.latencyMs === null
                            ? "Não mensurada"
                            : `${t.latencyMs} ms`}
                        </td>
                        <td className="p-2">
                          {t.assistance} · {t.repeats} repetições
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="mt-3 space-y-2 text-sm">
                {session.changes.map((change, i) => (
                  <li key={i}>
                    Após tentativa {change.afterTrial}: {change.from} →{" "}
                    {change.to} ({change.reason})
                  </li>
                ))}
              </ul>
            </details>
            {canReview &&
              ["completed", "abandoned"].includes(session.phase) && (
                <div className="space-y-3 border-t pt-4">
                  <label className="block">
                    Interpretação clínica pelo profissional responsável
                    <textarea
                      className={field}
                      disabled={frozen}
                      maxLength={1000}
                      value={session.review.interpretation}
                      onChange={(e) =>
                        update({
                          review: {
                            status: "pending",
                            interpretation: e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                  <Button
                    variant="outline"
                    disabled={frozen || !session.review.interpretation.trim()}
                    onClick={() =>
                      update({
                        review: { ...session.review, status: "reviewed" },
                      })
                    }
                  >
                    Registrar revisão clínica
                  </Button>
                  <p className="text-sm">
                    A revisão fica vinculada ao autor autenticado quando salva.
                    Não envia automaticamente para PRÉ, PANT ou PANTY.
                  </p>
                </div>
              )}
            <Button
              variant="outline"
              disabled={frozen || dirty || session.phase === "running"}
              onClick={() => {
                clearTimers();
                setSession(null);
                setSavedRevision(null);
                setStage("idle");
              }}
            >
              Voltar à seleção após salvar
            </Button>
          </section>
        </>
      )}
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">
          Fundamentação e limites da experiência
        </summary>
        <dl className="mt-4 space-y-3 text-sm">
          {[
            ["Construto", catalog.construct],
            ["Pré-requisitos", catalog.prerequisites],
            ["Confundidores", catalog.confounders],
            ["Fundamentação conceitual", catalog.foundation],
            ["Registro", catalog.recording],
          ].map(([title, value]) => (
            <div key={title}>
              <dt className="font-semibold">{title}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm">
          A fundamentação não valida estas tarefas autorais. Comparações exigem
          parâmetros equivalentes e revisão de contexto, prática, ajuda e
          oportunidades.
        </p>
      </details>
      <section className={`${panel} space-y-3`}>
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <Layers className="h-5 w-5" />
          Histórico funcional
        </h3>
        {historyLoading ? (
          <p role="status">Carregando histórico…</p>
        ) : historyError ? (
          <p role="alert">
            {historyError}{" "}
            <button
              className="underline"
              onClick={() => {
                setHistoryLoading(true);
                setReload((v) => v + 1);
              }}
            >
              Recarregar histórico
            </button>
          </p>
        ) : history.length === 0 ? (
          <p>Nenhuma sessão recuperada do laboratório.</p>
        ) : (
          history.map((s) => (
            <article key={s.id} className="space-y-2 rounded-xl border p-4">
              <h4 className="font-semibold">
                {functionalCatalog[s.task].title}
              </h4>
              <p className="text-sm">
                {new Date(s.startedAt).toLocaleString("pt-BR")} ·{" "}
                {s.config.mode === "clinic"
                  ? "Consulta presencial"
                  : "Relato domiciliar"}{" "}
                ·{" "}
                {s.review.status === "pending"
                  ? "Revisão pendente"
                  : "Revisão registrada"}
              </p>
              <p className="text-sm">{labSummary(s)}</p>
              <p className="text-sm">
                {labReferenceKey(s)
                  ? "Referência fixa íntegra; conferir contexto antes de comparar."
                  : "Sem comparação automática: níveis, apoio ou condições exigem revisão."}
              </p>
              <Button
                variant="outline"
                disabled={!!session}
                onClick={() => {
                  setSession(s);
                  setSavedRevision(s.revision);
                  setStage("idle");
                  setMessage("");
                }}
              >
                {s.phase === "paused"
                  ? "Recuperar para retomada"
                  : "Abrir registro"}
              </Button>
            </article>
          ))
        )}
        <p className="text-sm text-muted-foreground">
          {historyLoading || historyError
            ? "Cobertura ainda não verificável."
            : `Domínios sem sessão recuperada: ${
                labTasks
                  .filter((id) => !history.some((s) => s.task === id))
                  .map((id) => functionalCatalog[id].title)
                  .join("; ") || "todos os cinco possuem registro"
              }.`}
        </p>
        <p className="text-sm text-muted-foreground">
          A integração de linguagem, cognição social, práxias específicas,
          competências pedagógicas e criatividade a este painel ainda está
          pendente.
        </p>
      </section>
    </section>
  );
}
