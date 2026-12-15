import { ActivityAgeContext } from "@/components/ActivityAgeContext";
import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type RefObject } from "react";
import { useSearch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Brain, ChevronDown,
  ClipboardList, Eye, ListFilter, MessageCircle, MonitorPlay, SlidersHorizontal,
} from "lucide-react";
import { AssistantFirstAction } from "@/components/AssistantFirstAction";
import { brandAssets } from "@/components/BrandAssets";
import { GuidedSteps } from "@/components/GuidedSteps";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { getAuthSessionEpoch } from "@/lib/authClient";
import {
  ageBands, bank, childTask, controlLabels, domainLabels, modalityLabels, normalizeEntry, outcomeLabels,
  profileLanguageLabels, rankTasks, recommendNext, subdomainLabels,
  SOCIAL_MIND_VERSION, tasksForAge, type AssessmentEntry, type PatientProfile, type TaskFilters,
} from "./bank";
import { SceneArt, SocialMindChild, type SensoryPreferences } from "./SocialMindChild";
import { SocialMindReport } from "./SocialMindReport";
import { PragmaticScenes } from "./PragmaticScenes";
import { pragmaticScenesEnabled } from "./pragmaticScenes";
import { mergeChildChoice } from "./reportRows";
import { leavesSocialMindRoute, readSocialMindRouteParam } from "./routeParams";
import "./SocialMind.css";

type Task = (typeof bank)[number];
type Outcome = AssessmentEntry["outcome"];
type ControlResult = AssessmentEntry["controlResults"][number];
type Modality = AssessmentEntry["modality"];
type Screen = "setup" | "apply" | "child" | "review";
type Draft = Omit<AssessmentEntry, "outcome"> & { outcome: Outcome | "" };
type SavedRecord = { entry: AssessmentEntry; revision: number };

const complexityLabels = {
  1: "Fundamental", 2: "Elementar", 3: "Intermediária", 4: "Avançada", 5: "Complexa",
} as const;
const languageLabels = {
  initial: profileLanguageLabels.initial,
  functional: profileLanguageLabels.functional,
  extended: profileLanguageLabels.extended,
};
const initialProfile: PatientProfile = { support: "unknown", language: "unknown" };
const initialSensory: SensoryPreferences = { low: false, motion: false, sound: false };
const minAge = ageBands[0].minMonths;
const maxAge = ageBands[ageBands.length - 1].maxMonths;

function parseMonths(value: string) {
  if (!/^\d{1,3}$/.test(value)) return null;
  const months = Number(value);
  return months >= minAge && months <= maxAge ? months : null;
}

function createDraft(task: Task, profile: PatientProfile): Draft {
  const modality = profile.modality && task.modalities.includes(profile.modality) ? profile.modality : task.modalities[0];
  return {
    taskId: task.id, outcome: "", modality, response: "", mediation: "", interference: "", notes: "",
    controlResults: task.controls.map(() => "not-tested"),
  };
}

function createHandoffCode() {
  const digits = new Uint8Array(6);
  crypto.getRandomValues(digits);
  return Array.from(digits, (digit) => String(digit % 10)).join("");
}

function Field({ label, children, help, className = "" }: {
  label: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
  help?: string;
  className?: string;
}) {
  const id = useId();
  const descriptionId = help ? `${id}-help` : undefined;
  return (
    <div className={`sm-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, "aria-describedby": descriptionId })}
      {help && <small id={descriptionId}>{help}</small>}
    </div>
  );
}

function Options({ labels }: { labels: Readonly<Record<string, string>> }) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

function TaskBadge({ task }: { task: Task }) {
  const Icon = task.domain === "pragmatics" ? MessageCircle : Brain;
  return <span className={`sm-domain-badge sm-domain-badge--${task.domain}`}><Icon aria-hidden="true" />{subdomainLabels[task.subdomain]}</span>;
}

export function SocialMind({ pragmaticsOnly = false }: { pragmaticsOnly?: boolean }) {
  useHashLocation();
  useSearch();
  const rawMonths = readSocialMindRouteParam("months");
  const rawPatientId = readSocialMindRouteParam("patientId");
  const validPatientId = /^[\w-]{1,128}$/.test(rawPatientId);
  const { accessMode, isAuthenticated, user } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = JSON.stringify([accessMode, isAuthenticated, user?.id, activeClinicId, getAuthSessionEpoch(), rawPatientId, rawMonths, pragmaticsOnly]);
  const months = parseMonths(rawMonths);
  return (
    <SocialMindSession
      key={scope}
      initialAge={months === null ? "" : String(months)}
      pragmaticsOnly={pragmaticsOnly}
      patientId={validPatientId ? rawPatientId : undefined}
      invalidPatientLink={Boolean(rawPatientId) && !validPatientId}
    />
  );
}

export default SocialMind;

function SocialMindSession({ initialAge, pragmaticsOnly, patientId, invalidPatientLink }: { initialAge: string; pragmaticsOnly: boolean; patientId?: string; invalidPatientLink: boolean }) {
  const [age, setAge] = useState(initialAge);
  const [profile, setProfile] = useState<PatientProfile>(initialProfile);
  const [filters, setFilters] = useState<TaskFilters>({});
  const [screen, setScreen] = useState<Screen>("setup");
  const [selectedId, setSelectedId] = useState<string>();
  const [saved, setSaved] = useState<Record<string, SavedRecord>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sensory, setSensory] = useState<SensoryPreferences>(initialSensory);
  const [filtersOpen, setFiltersOpen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 49rem)").matches);
  const [announcement, setAnnouncement] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [discardDraftId, setDiscardDraftId] = useState<string>();
  const [applicationDate, setApplicationDate] = useState(() => new Date());
  const [savedPatientId, setSavedPatientId] = useState<string>();
  const [savePending, setSavePending] = useState(false);
  const [handoffCode, setHandoffCode] = useState(createHandoffCode);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusPending = useRef(false);

  const months = parseMonths(age);
  const band = months === null ? undefined : ageBands.find((range) => months >= range.minMonths && months <= range.maxMonths);
  const ageTasks = months === null ? [] : tasksForAge(months).filter(task => !pragmaticsOnly || task.domain === "pragmatics");
  const ranked = rankTasks(ageTasks, profile, filters);
  const current = ageTasks.find((task) => task.id === selectedId);
  const currentRecord = current && saved[current.id];
  const currentDraft = current && (drafts[current.id] ?? currentRecord?.entry ?? createDraft(current, profile));
  const currentSimplified = currentDraft?.presentation === "simplified";
  const openRecords = Object.values(saved);
  const entries = openRecords.map(({ entry }) => entry);
  const pendingDrafts = ageTasks.filter((task) => drafts[task.id]);
  const ageLocked = entries.length > 0 || pendingDrafts.length > 0;
  const suggested = ranked.find((task) => !saved[task.id]);
  const currentIndex = ranked.findIndex((task) => task.id === selectedId);
  const previousTask = currentIndex > 0 ? ranked[currentIndex - 1] : undefined;
  const nextTask = ranked[currentIndex + 1];
  const recommendation = current && currentRecord
    ? recommendNext(current, currentRecord.entry, ranked.filter((task) => task.id === current.id || !saved[task.id]), profile)
    : null;
  const recommendedTask = recommendation ? ageTasks.find((task) => task.id === recommendation.taskId) : undefined;
  const reportKey = JSON.stringify(openRecords.map(({ entry, revision }) => [entry.taskId, revision]));
  const editingLocked = savePending || Boolean(savedPatientId);
  useSondaExitGuard(!savedPatientId && (ageLocked || screen === "child"),
    "Sair encerra esta aplicação e remove os registros da tela. Deseja sair mesmo assim?", leavesSocialMindRoute);

  useEffect(() => {
    if (focusPending.current && screen !== "child") {
      heading.current?.focus();
      focusPending.current = false;
    }
  }, [screen, selectedId, applicationDate]);

  function goTo(next: Screen) {
    focusPending.current = next !== screen || focusPending.current;
    setScreen(next);
  }

  function selectTask(task: Task, message?: string) {
    focusPending.current = task.id !== selectedId || focusPending.current;
    setSelectedId(task.id);
    setAnnouncement(message ?? "");
    goTo("apply");
  }

  function editDraft(task: Task, value: Draft) {
    setDrafts((previous) => ({ ...previous, [task.id]: value }));
    setAnnouncement("");
  }

  function updateAge(value: string) {
    if (parseMonths(value) !== months) {
      setSelectedId(undefined);
      setDrafts({});
      setAnnouncement("");
    }
    setAge(value);
  }

  function clearDraft(taskId: string) {
    setDrafts((previous) => {
      const remaining = { ...previous };
      delete remaining[taskId];
      return remaining;
    });
  }

  function saveRecord(task: Task, draft: Draft, outcome: Outcome) {
    const entry = normalizeEntry(task, { ...draft, outcome,
      presentation: outcome === "not-administered" ? undefined : draft.presentation ?? "standard",
    });
    setSaved((previous) => ({
      ...previous,
      [task.id]: { entry, revision: (previous[task.id]?.revision ?? 0) + 1 },
    }));
    clearDraft(task.id);
    setAnnouncement(outcome === "not-administered" ? "Tarefa registrada como não aplicada." : "Registro salvo nesta sessão.");
  }

  function startNewSession() {
    focusPending.current = true;
    setSaved({});
    setDrafts({});
    setProfile(initialProfile);
    setFilters({});
    setSelectedId(undefined);
    setAge(initialAge);
    setSensory(initialSensory);
    setApplicationDate(new Date());
    setSavedPatientId(undefined);
    setSavePending(false);
    setHandoffCode(createHandoffCode());
    setAnnouncement("");
    setConfirmReset(false);
    goTo("setup");
  }

  if (screen === "child" && current && currentDraft && months !== null) {
    return (
      <SocialMindChild
        pragmaticsOnly={pragmaticsOnly}
        task={childTask(current, currentSimplified)}
        months={months}
        sensory={sensory}
        onSensoryChange={setSensory}
        onRelease={(code, { choice, replays }) => {
          if (code !== handoffCode) return false;
          if (choice || replays > 0) {
            editDraft(current, {
              ...currentDraft,
              modality: choice && current.modalities.includes("visual") ? "visual" : currentDraft.modality,
              response: mergeChildChoice(currentDraft.response, choice),
              sceneReplays: ((currentDraft.sceneReplays ?? 0) + replays) || undefined,
            });
          }
          goTo("apply");
          setHandoffCode(createHandoffCode());
          return true;
        }}
      />
    );
  }

  return (
    <section className="sm-workspace" data-testid="social-mind">
      <header className={`sm-hero ${screen === "setup" ? "" : "sm-hero--compact"}`}>
        <div className="sm-hero-content">
          <p className="sm-kicker"><span className="sm-kicker-mark"><Brain aria-hidden="true" /></span> Instrumento observacional NeuroPed</p>
          <h1>{pragmaticsOnly ? "Pragmática" : <>NeuroPed Social Mind <span>2.0</span></>}</h1>
          {screen === "setup" && (
            <>
              <p className="sm-hero-description">{pragmaticsOnly
                ? "Observe como a criança usa e compreende a comunicação no contexto, com tarefas receptivas e expressivas."
                : "Explore a comunicação social e a compreensão de perspectivas com histórias, tarefas diretas e observação mediada."}</p>
              {pragmaticsOnly
                ? <p className="sm-hero-meta"><span><BookOpen aria-hidden="true" /> {minAge} a {maxAge} meses</span></p>
                : <p className="sm-hero-meta"><span><BookOpen aria-hidden="true" /> 176 tarefas diretas</span><span><Eye aria-hidden="true" /> 8 observações precoces</span></p>}
              <img src={brandAssets.photography.selfieBrinquedos} alt="Dr. Jadson Fraga sorrindo junto à mesa com brinquedos" loading="lazy" decoding="async" className="mt-4 h-28 w-24 rounded-3xl object-cover object-top shadow-md" />
            </>
          )}
        </div>
        {screen === "setup" && <SceneArt icon="talk" className="sm-hero-art" />}
      </header>

      <GuidedSteps<Exclude<Screen, "child">> label="Etapas da sessão" active={screen === "child" ? "apply" : screen} onStep={goTo} steps={[
        { id: "setup", label: "Preparar sessão", hint: "Informe a idade, confira como a criança prefere responder e escolha uma tarefa.", disabled: editingLocked },
        { id: "apply", label: "Aplicar tarefa", hint: "Mostre uma proposta por vez. Volte, pause ou encerre se a criança preferir.", disabled: editingLocked || !current },
        { id: "review", label: "Revisar registros (" + entries.length + ")", hint: "Confira o que foi observado e qual apoio foi oferecido antes de concluir.", disabled: !entries.length },
      ]} />
      {invalidPatientLink && <p className="sm-notice" role="alert">O vínculo com o prontuário é inválido. Abra o instrumento a partir do prontuário para recuperar o vínculo.</p>}
      <p role="status" className={announcement ? "sm-notice" : "sr-only"}>{announcement}</p>

      {screen === "setup" && (
        <div className="sm-workbench">
          <div className="sm-side-stack">
            <Card className="sm-card">
              <div className="sm-card-heading"><SlidersHorizontal aria-hidden="true" /><h2 tabIndex={-1} ref={heading}>Perfil da aplicação</h2></div>
              <div className="sm-field-stack">
                <Field label="Idade cronológica em meses" help={ageLocked ? "A idade fica vinculada aos registros e rascunhos desta sessão." : `Use meses completos, de ${minAge} a ${maxAge}.`}>
                  <input
                    type="number" inputMode="numeric" min={minAge} max={maxAge} step={1}
                    value={age} placeholder="Ex. 48" readOnly={ageLocked}
                    aria-invalid={Boolean(age) && months === null}
                    onChange={(event) => updateAge(event.currentTarget.value)}
                  />
                </Field>
                {!!age && months === null && <p className="sm-field-error" role="alert">Informe a idade em meses completos dentro da faixa do instrumento.</p>}
                {band && <p className="sm-age-range"><strong>{band.label}</strong><span>{band.minMonths}–{band.maxMonths} meses</span></p>}
                {band && suggested && !editingLocked && <AssistantFirstAction
                  age={band.label} title={suggested.title}
                  instruction={suggested.kind === "observation"
                    ? "A proposta é mediada pelo cuidador. Use o tablet como guia para a equipe."
                    : "Revise o convite e o apoio disponível antes de abrir a tela da criança."}
                  observation={suggested.skill} action="Usar tarefa sugerida" onAction={() => selectTask(suggested)} />}
                <Field label="Nível de suporte" help="Orienta a ordem das sugestões. Todas as complexidades da faixa continuam disponíveis.">
                  <select value={profile.support} onChange={(event) => setProfile({ ...profile, support: event.currentTarget.value as PatientProfile["support"] })}>
                    <option value="unknown">Não informado</option>
                    <option value="level-1">TEA nível 1</option>
                    <option value="level-2">TEA nível 2</option>
                  </select>
                </Field>
                <Field label="Compreensão linguística demonstrada">
                  <select value={profile.language} onChange={(event) => setProfile({ ...profile, language: event.currentTarget.value as PatientProfile["language"] })}>
                    <Options labels={{ unknown: profileLanguageLabels.unknown, ...languageLabels }} />
                  </select>
                </Field>
                <Field label="Modalidade de resposta preferida">
                  <select value={profile.modality ?? ""} onChange={(event) => setProfile({ ...profile, modality: (event.currentTarget.value || undefined) as Modality | undefined })}>
                    <option value="">Sem preferência</option><Options labels={modalityLabels} />
                  </select>
                </Field>
              </div>
            </Card>
            {pragmaticsOnly && <div role="group" aria-label="Foco da atividade" className="flex flex-wrap gap-2 rounded-xl border bg-card p-3">
              {([["", "Todas"], ["receptive", "Compreensão"], ["expressive", "Expressão"]] as const).map(([value, label]) => (
                <Button key={label} type="button" aria-pressed={(filters.subdomain ?? "") === value}
                  variant={(filters.subdomain ?? "") === value ? "default" : "outline"}
                  onClick={() => setFilters(previous => ({ ...previous, subdomain: value || undefined }))}>{label}</Button>
              ))}
            </div>}
            <Card className="sm-card sm-filter-card">
              <details open={filtersOpen} onToggle={(event) => setFiltersOpen(event.currentTarget.open)}>
                <summary className="sm-card-heading"><h2><ListFilter aria-hidden="true" /> Filtrar tarefas</h2><ChevronDown aria-hidden="true" /></summary>
                <div className="sm-field-stack">
                {!pragmaticsOnly && <Field label="Domínio clínico">
                  <select value={filters.domain ?? ""} onChange={(event) => setFilters({ ...filters, domain: (event.currentTarget.value || undefined) as TaskFilters["domain"], subdomain: undefined })}>
                    <option value="">Todos os domínios</option><Options labels={domainLabels} />
                  </select>
                </Field>}
                <Field label="Subdomínio clínico">
                  <select value={filters.subdomain ?? ""} onChange={(event) => setFilters({ ...filters, subdomain: (event.currentTarget.value || undefined) as TaskFilters["subdomain"] })}>
                    <option value="">Todos os subdomínios</option>
                    {(!filters.domain || filters.domain === "pragmatics") && <Options labels={{ receptive: subdomainLabels.receptive, expressive: subdomainLabels.expressive }} />}
                    {!pragmaticsOnly && (!filters.domain || filters.domain === "theory-of-mind") && <Options labels={{ cognitive: subdomainLabels.cognitive, affective: subdomainLabels.affective }} />}
                  </select>
                </Field>
                <Field label="Complexidade da tarefa">
                  <select value={filters.complexity ?? ""} onChange={(event) => setFilters({ ...filters, complexity: (Number(event.currentTarget.value) || undefined) as TaskFilters["complexity"] })}>
                    <option value="">Todos os graus</option><Options labels={complexityLabels} />
                  </select>
                </Field>
                <Field label="Demanda linguística da tarefa">
                  <select value={filters.language ?? ""} onChange={(event) => setFilters({ ...filters, language: (event.currentTarget.value || undefined) as TaskFilters["language"] })}>
                    <option value="">Todas as demandas</option><Options labels={languageLabels} />
                  </select>
                </Field>
                <Field label="Modalidade de resposta da tarefa">
                  <select value={filters.modality ?? ""} onChange={(event) => setFilters({ ...filters, modality: (event.currentTarget.value || undefined) as TaskFilters["modality"] })}>
                    <option value="">Todas as modalidades</option><Options labels={modalityLabels} />
                  </select>
                </Field>
                </div>
              </details>
            </Card>
          </div>

          <div className="sm-task-stack">
            <section aria-labelledby="social-mind-task-list" className="sm-task-list">
              <div className="sm-list-title"><h2 id="social-mind-task-list">Tarefas da faixa</h2>{band && <span>{ranked.length} de {ageTasks.length}</span>}</div>
              {!band ? (
                <Card className="sm-empty"><span><BookOpen aria-hidden="true" /></span><h3>Informe a idade para começar</h3><p>Há observações mediadas dos 12 aos 23 meses e tarefas diretas dos 24 aos 215 meses.</p></Card>
              ) : ranked.length === 0 ? (
                <Card className="sm-empty"><span><ListFilter aria-hidden="true" /></span><h3>Nenhuma tarefa com estes filtros</h3><Button variant="outline" onClick={() => setFilters({})}>Limpar filtros</Button></Card>
              ) : (
                <ul className="sm-task-grid">
                  {ranked.map((task) => (
                    <li key={task.id}>
                      <Card className="sm-task-card">
                        <TaskBadge task={task} />
                        <h3 id={`${task.id}-name`}>{task.title}</h3>
                        <p>{task.skill}</p>
                        <div className="sm-task-meta"><span>{task.kind === "observation" ? "Observação" : complexityLabels[task.complexity]}</span>{saved[task.id] && <span>Registrada</span>}</div>
                        <Button type="button" variant="outline" aria-describedby={`${task.id}-name`} onClick={() => selectTask(task)}>Selecionar tarefa <ArrowRight aria-hidden="true" /></Button>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {screen === "setup" && pragmaticsOnly && months !== null && band &&
        pragmaticScenesEnabled(import.meta.env?.VITE_PRAGMATICA_CENAS, import.meta.env?.PROD) && (
        <PragmaticScenes months={months} patientId={patientId} />
      )}

      {screen === "apply" && current && currentDraft && (
        <>
          <TaskApplication
            key={current.id}
            heading={heading}
            task={current}
            draft={currentDraft}
            simplified={currentSimplified}
            handoffCode={handoffCode}
            sensory={sensory}
            onSensoryChange={setSensory}
            onSimplifiedChange={(value) => editDraft(current, { ...currentDraft, presentation: value ? "simplified" : "standard" })}
            onEdit={(value) => editDraft(current, value)}
            onSave={(outcome) => saveRecord(current, currentDraft, outcome)}
            onChild={() => goTo("child")}
          />
          <Card className="sm-card sm-adjustments">
            <div className="sm-card-heading"><SlidersHorizontal aria-hidden="true" /><h2>Próxima tarefa</h2></div>
            {recommendation && recommendedTask && (
              <div className="sm-next-recommendation">
                <div><strong>{recommendedTask.title}</strong><p>{recommendation.reason}</p></div>
                <Button type="button" onClick={() => selectTask(recommendedTask, "Sugestão da sessão selecionada.")}>Abrir sugestão <ArrowRight aria-hidden="true" /></Button>
              </div>
            )}
            <div className="sm-button-row">
              {previousTask && <Button type="button" variant="outline" onClick={() => selectTask(previousTask, "Tarefa anterior selecionada manualmente.")}><ArrowUp aria-hidden="true" /> Tarefa anterior da lista</Button>}
              {nextTask && nextTask.id !== current.id && <Button type="button" variant="outline" onClick={() => selectTask(nextTask, "Próxima tarefa selecionada manualmente.")}><ArrowDown aria-hidden="true" /> Próxima tarefa da lista</Button>}
              <Button type="button" variant="ghost" onClick={() => goTo("setup")}><ArrowLeft aria-hidden="true" /> Voltar às tarefas</Button>
            </div>
          </Card>
        </>
      )}

      {screen === "review" && months !== null && (
        <section className="sm-review">
          {pendingDrafts.length > 0 && (
            <Card className="sm-card">
              <div className="sm-card-heading"><ClipboardList aria-hidden="true" /><h2>Rascunhos da sessão</h2></div>
              <p className="sm-notice">Salve ou descarte cada rascunho para liberar o relatório e o registro no prontuário.</p>
              <ul className="sm-records sm-pending-records">
                {pendingDrafts.map((task) => (
                  <li key={task.id}>
                    <strong>{task.title}</strong>
                    <div className="sm-button-row">
                      <Button type="button" variant="outline" onClick={() => selectTask(task)}>Revisar rascunho</Button>
                      <Button type="button" variant="ghost" onClick={() => setDiscardDraftId(task.id)}>Descartar rascunho</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="sm-card">
            <div className="sm-card-heading"><ClipboardList aria-hidden="true" /><h2 tabIndex={-1} ref={heading}>Registros da sessão</h2></div>
            <ul className="sm-records">
              {entries.map((entry) => {
                const task = ageTasks.find((candidate) => candidate.id === entry.taskId);
                if (!task) return null;
                return (
                  <li key={entry.taskId}>
                    <div><strong>{task.title}</strong><p>{outcomeLabels[entry.outcome]}</p></div>
                    {!editingLocked && <Button type="button" variant="outline" onClick={() => selectTask(task)}>Reabrir tarefa</Button>}
                  </li>
                );
              })}
            </ul>
          </Card>
          {!invalidPatientLink && pendingDrafts.length === 0 && <SocialMindReport
            key={reportKey} months={months} entries={entries} patientId={patientId} profile={profile} pragmaticsOnly={pragmaticsOnly}
            applicationDate={applicationDate} savedPatientId={savedPatientId} onSavePending={setSavePending}
            onSaved={(id) => { setSavedPatientId(id); setSavePending(false); }}
          />}
        </section>
      )}

      <footer className="sm-workspace-footer">
        <p>Instrumento autoral, observacional, em desenvolvimento e sem validação psicométrica. <span>{SOCIAL_MIND_VERSION}</span></p>
        {ageLocked && (
          <Button type="button" variant="outline" disabled={savePending} onClick={() => setConfirmReset(true)}>Nova sessão</Button>
        )}
      </footer>
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={startNewSession}
        title="Iniciar nova sessão?"
        description="Os registros desta sessão serão removidos desta tela. Os registros já enviados ao prontuário podem ser consultados pelo histórico do paciente."
        confirmLabel="Iniciar nova sessão"
      />
      <ConfirmDialog
        open={Boolean(discardDraftId)}
        onClose={() => setDiscardDraftId(undefined)}
        onConfirm={() => {
          if (discardDraftId) clearDraft(discardDraftId);
          setDiscardDraftId(undefined);
        }}
        title="Descartar alterações desta tarefa?"
        description="O rascunho será descartado. Se a tarefa já tiver um registro salvo nesta sessão, ele continuará disponível."
        confirmLabel="Descartar alterações"
      />
    </section>
  );
}

function TaskApplication({
  heading, task, draft, simplified, handoffCode, sensory, onSensoryChange, onSimplifiedChange, onEdit, onSave, onChild,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  task: Task;
  draft: Draft;
  simplified: boolean;
  handoffCode: string;
  sensory: SensoryPreferences;
  onSensoryChange: (value: SensoryPreferences) => void;
  onSimplifiedChange: (value: boolean) => void;
  onEdit: (value: Draft) => void;
  onSave: (outcome: Outcome) => void;
  onChild: () => void;
}) {
  const canSkip = !draft.response.trim() && !draft.mediation.trim() && !draft.sceneReplays && draft.controlResults.every((result) => result === "not-tested");
  const outcome = draft.outcome && (draft.outcome !== "not-administered" || canSkip)
    ? normalizeEntry(task, { ...draft, outcome: draft.outcome }).outcome : "";
  const failedControl = draft.controlResults.includes("fail");
  const incompleteControls = draft.controlResults.includes("not-tested");
  const missingResponse = !draft.response.trim();
  const invalidatedPerformance = outcome === "not-evaluable" && draft.outcome !== "not-evaluable";
  const isObservation = task.kind === "observation";
  const usesChildScreen = !isObservation && !task.materials;

  return (
    <div className="sm-application">
      <div className="sm-side-stack">
        <Card className="sm-card sm-clinical-task">
          <TaskBadge task={task} />
          <h2 tabIndex={-1} ref={heading}>{task.title}</h2>
          <p>{task.skill}</p>
          <dl className="sm-task-facts">
            <div><dt>Faixa</dt><dd>{task.minMonths}–{task.maxMonths} meses</dd></div>
            <div><dt>Complexidade</dt><dd>{task.complexity} · {complexityLabels[task.complexity]}</dd></div>
            <div><dt>Pré-requisito linguístico</dt><dd>{languageLabels[task.language]}</dd></div>
            <div><dt>Modalidades</dt><dd>{task.modalities.map((modality) => modalityLabels[modality]).join(", ")}</dd></div>
          </dl>
          <ActivityAgeContext months={task.minMonths} staffOnly={isObservation} />
          {usesChildScreen && (
            <div className="sm-launch-panel">
              <p className="sm-muted">Mostre uma cena por vez. Leia a história e as opções em voz neutra se a criança precisar. Na pergunta, deixe que ela responda do jeito habitual.</p>
              <p className="sm-handoff-code"><span>Código para voltar ao painel</span><strong data-testid="social-mind-handoff-code">{handoffCode}</strong></p>
              <Button type="button" className="sm-child-launch" onClick={onChild}><MonitorPlay aria-hidden="true" /> Abrir tela da criança <ArrowRight aria-hidden="true" /></Button>
            </div>
          )}
          <div className="sm-instruction">
            <h3>{isObservation ? "Orientação para observação mediada" : task.materials ? "Brincadeira mediada fora da tela" : "Convite à criança"}</h3>
            {task.materials && <p><strong>Material</strong> · {task.materials}</p>}
            <p>{simplified ? task.accessibleInstruction : task.instruction}</p>
            <label className="sm-check"><input type="checkbox" checked={simplified} onChange={(event) => onSimplifiedChange(event.currentTarget.checked)} /> Aplicar com linguagem acessível</label>
          </div>
          <details className="sm-disclosure">
            <summary>Sequência de estímulos <ChevronDown aria-hidden="true" /></summary>
            <ol>{task.frames.map((frame, index) => <li key={index}>{frame.scene}</li>)}</ol>
            {!!task.options?.length && <div className="sm-disclosure-content"><h3>Opções de resposta</h3><ul>{task.options.map((option) => <li key={option}>{option}</li>)}</ul></div>}
          </details>
          <details className="sm-disclosure">
            <summary>Critérios clínicos e mediação <ChevronDown aria-hidden="true" /></summary>
            <div className="sm-disclosure-content"><h3>Resposta esperada</h3><p>{task.expected}</p></div>
            <div className="sm-disclosure-content"><h3>Respostas alternativas aceitáveis</h3><p>{task.alternatives}</p></div>
            <div className="sm-disclosure-content"><h3>Orientação de aplicação não verbal</h3><p>{task.mediation}</p></div>
            {!isObservation && !task.options?.length && <div className="sm-disclosure-content"><p>Registre apontamento, gesto, CAA ou ação do participante no painel profissional.</p></div>}
          </details>
        </Card>
        {usesChildScreen && <Card className="sm-card">
          <div className="sm-card-heading"><Eye aria-hidden="true" /><h2>Ajustes da tela da criança</h2></div>
          <div className="sm-field-stack">
            <label className="sm-check"><input type="checkbox" checked={sensory.low} onChange={(event) => onSensoryChange({ ...sensory, low: event.currentTarget.checked })} /> Baixa estimulação</label>
            <label className="sm-check"><input type="checkbox" checked={sensory.motion} disabled={sensory.low} onChange={(event) => onSensoryChange({ ...sensory, motion: event.currentTarget.checked })} /> Ativar animação suave</label>
            <label className="sm-check"><input type="checkbox" checked={sensory.sound} disabled={sensory.low} onChange={(event) => onSensoryChange({ ...sensory, sound: event.currentTarget.checked })} /> Disponibilizar leitura em voz alta</label>
          </div>
        </Card>}
      </div>

      <Card className="sm-card sm-record-card">
        <div className="sm-card-heading"><ClipboardList aria-hidden="true" /><h2>Registro profissional</h2></div>
        <form className="sm-record-form" onSubmit={(event) => { event.preventDefault(); if (outcome) onSave(outcome); }}>
          <fieldset className="sm-controls">
            <legend>Controles de compreensão e aplicação</legend>
            {task.controls.map((control, index) => (
              <div className="sm-control-row" key={`${control.kind}-${index}`}>
                <div><h3>{controlLabels[control.kind]}</h3><p>{control.prompt}</p><p className="sm-muted sm-expected">Critério do controle — {control.expected}</p></div>
                <Field label={`Resultado do controle ${index + 1}`}>
                  <select value={draft.controlResults[index]} onChange={(event) => {
                    const value = event.currentTarget.value as ControlResult;
                    onEdit({ ...draft, controlResults: draft.controlResults.map((result, at) => at === index ? value : result) });
                  }}>
                    <option value="not-tested">Não verificado</option><option value="pass">Atendido</option><option value="fail">Falhou</option>
                  </select>
                </Field>
              </div>
            ))}
          </fieldset>
          {invalidatedPerformance && (
            <p className="sm-notice" role="status">
              {failedControl && "A falha em um controle torna o desempenho desta tarefa não avaliável. "}
              {incompleteControls && "Verifique cada controle antes de interpretar a resposta. "}
              {missingResponse && "Descreva a resposta ou a ação observada antes de interpretar o desempenho."}
            </p>
          )}
          <div className="sm-form-grid">
            <Field label="Resultado da tarefa">
              <select required value={outcome} onChange={(event) => onEdit({ ...draft, outcome: event.currentTarget.value as Draft["outcome"] })}>
                <option value="">Selecionar resultado</option>
                {(Object.entries(outcomeLabels) as [Outcome, string][]).map(([value, label]) => (
                  <option value={value} key={value} disabled={value === "not-administered" && !canSkip}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Modalidade apresentada">
              <select value={draft.modality} onChange={(event) => onEdit({ ...draft, modality: event.currentTarget.value as Modality })}>
                {task.modalities.map((modality) => <option key={modality} value={modality}>{modalityLabels[modality]}</option>)}
              </select>
            </Field>
            <Field label="Resposta apresentada" help="Registre a fala, o gesto, a escolha ou a ação observada. Este campo e os controles atendidos são necessários para interpretar o desempenho." className="sm-form-wide">
              <textarea rows={3} maxLength={1200} value={draft.response} onChange={(event) => onEdit({ ...draft, response: event.currentTarget.value })} />
            </Field>
            <Field label="Mediação e pistas" help={draft.sceneReplays ? "Cenas revistas na tela · " + draft.sceneReplays : undefined}>
              <textarea rows={2} maxLength={1000} placeholder="Ex. repetição neutra ou uso de objetos" value={draft.mediation} onChange={(event) => onEdit({ ...draft, mediation: event.currentTarget.value })} />
            </Field>
            <Field label="Interferentes observados">
              <textarea rows={2} maxLength={1000} placeholder="Ex. ruído, cansaço ou barreira comunicativa" value={draft.interference} onChange={(event) => onEdit({ ...draft, interference: event.currentTarget.value })} />
            </Field>
            <Field label="Observações" className="sm-form-wide">
              <textarea rows={2} maxLength={1500} value={draft.notes} onChange={(event) => onEdit({ ...draft, notes: event.currentTarget.value })} />
            </Field>
          </div>
          <div className="sm-button-row sm-form-actions">
            <Button type="submit" disabled={!outcome}>Salvar registro</Button>
            <Button type="button" variant="outline" disabled={!canSkip} onClick={() => onEdit({ ...draft, outcome: "not-administered" })}>Marcar como não aplicada</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
