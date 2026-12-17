/**
 * Tarefas cronometradas no Cogteste: onda 1 (Go/No-Go, CPT-NP, Span de
 * dígitos, Corsi) e provas novas por faixa, aplicadas dentro do prontuário
 * pela equipe logada.
 *
 * Reaproveita os runners do Cognitive Lab sem a rota legada, sem gravação
 * neste aparelho e sem exportação em arquivo. O resultado é descritivo e vai
 * ao prontuário do próprio paciente pelo SaveToPatient com paciente fixo.
 * Sem norma: não há escore padronizado, percentil, corte nem interpretação.
 */
import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SaveToPatient } from "@/components/SaveToPatient";
import { CognitiveTaskRunner } from "./CognitiveTaskRunner";
import { RanRunner, StopSignalRunner, TimeRunner } from "./NewTaskRunners";
import { SpanTaskRunner } from "./SpanTaskRunner";
import { buildTimedTaskReportItems, TIMED_TASK_NOTICE, TIMED_TASK_REPORT_VERSION } from "./timedTaskReport";
import { isTimedTaskAge, TIMED_TASKS_WAVE_ONE, timedStimulusTask, timedTaskMeta, type WaveOneTask } from "./timedTasksCatalog";
import type { CognitiveSession } from "./types";

export function TimedTasksEntry({
  patientId,
  ageMonths,
  canSave,
  active = true,
}: {
  patientId: string;
  ageMonths: number;
  canSave: boolean;
  active?: boolean;
}) {
  const [selected, setSelected] = useState<WaveOneTask["id"] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const knownAge = Number.isFinite(ageMonths);

  // Sair da aba interrompe a aplicação: tempos cronometrados não continuam
  // com a tela escondida.
  useEffect(() => {
    if (!active && selected) {
      setSelected(null);
      setNotice("A aplicação foi interrompida ao sair da aba. Nada foi salvo; aplique de novo se quiser.");
    }
  }, [active, selected]);

  const current = TIMED_TASKS_WAVE_ONE.find((task) => task.id === selected) ?? null;
  if (current) {
    const meta = timedTaskMeta(current.id);
    const embedded = {
      onExit: () => setSelected(null),
      exitLabel: "Voltar às tarefas cronometradas",
      resultsFooter: (session: CognitiveSession) =>
        canSave ? (
          <div className="space-y-2" data-testid={`salvar-prontuario-${meta.id}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Salvar no prontuário deste paciente
            </p>
            <SaveToPatient
              scaleName={`Cogteste cronometrado · ${meta.name}`}
              instrumentId={`cogteste-cronometrado-${meta.id}`}
              instrumentVersion={TIMED_TASK_REPORT_VERSION}
              responses={buildTimedTaskReportItems(session, meta, knownAge ? ageMonths : null)}
              lockedPatientId={patientId}
              existingPatientsOnly
              observational
            />
          </div>
        ) : null,
    };
    return (
      <div data-testid="timed-task-runner" data-task={current.id}>
        {current.kind === "stimulus" ? (
          <CognitiveTaskRunner task={timedStimulusTask(current.id)!} embedded={embedded} />
        ) : current.kind === "span" ? (
          <SpanTaskRunner variant={current.variant} embedded={embedded} />
        ) : current.kind === "ran" ? (
          <RanRunner embedded={embedded} ageMonths={ageMonths} />
        ) : current.kind === "time" ? (
          <TimeRunner embedded={embedded} />
        ) : (
          <StopSignalRunner embedded={embedded} />
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Tarefas cronometradas"
      className="space-y-3 rounded-2xl border border-border bg-card p-4"
      data-testid="timed-tasks-entry"
    >
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-muted p-2" aria-hidden="true">
          <Timer className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-base font-semibold">Tarefas cronometradas</h3>
          <p className="text-sm text-muted-foreground">
            Atenção, inibição, memória, troca de regra, senso numérico, nomeação rápida e percepção de tempo, aplicadas pela equipe na tela.
          </p>
        </div>
      </div>
      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed">
        {TIMED_TASK_NOTICE}
      </p>
      {notice && (
        <p role="status" className="rounded-xl border border-primary p-3 text-sm">
          {notice}
        </p>
      )}
      {!knownAge && (
        <p className="text-xs text-muted-foreground">
          Sem data de nascimento no cadastro: confira a faixa programada de cada tarefa antes de aplicar.
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {TIMED_TASKS_WAVE_ONE.map((task) => {
          const meta = timedTaskMeta(task.id);
          const outOfRange = knownAge && !isTimedTaskAge(task, ageMonths);
          return (
            <Button
              key={task.id}
              type="button"
              variant="outline"
              className="h-auto flex-col items-start gap-1 whitespace-normal p-3 text-left"
              disabled={outOfRange}
              onClick={() => {
                setNotice(null);
                setSelected(task.id);
              }}
              data-testid={`timed-task-${task.id}`}
            >
              <span className="font-semibold">
                {meta.name}
                {task.isNew && (
                  <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Nova · em revisão clínica
                  </span>
                )}
              </span>
              <span className="text-xs font-normal text-muted-foreground">{meta.domain}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {meta.ageLabel}
                {outOfRange ? " · fora da faixa programada" : ""}
              </span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
