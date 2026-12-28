import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { releasedBrincaActivities, type BrincaOutcome } from "../../../../shared/brincamente";
import { cognitivaBands } from "../../../../shared/cognitiva";

/**
 * Painel profissional do BrincaMente, ao lado do Seguimento Online.
 * Duas leituras separadas de propósito:
 *  - liberações (ato operacional: recepção e equipe clínica gerenciam);
 *  - registros da família (leitura clínica: só quem tem clinical.read recebe;
 *    para os demais o servidor responde 403 e a seção nem aparece).
 * Os registros são descritivos — sem nota, sem classificação.
 */

type CatalogItem = {
  id: string;
  title: string;
  group: string;
  level: string;
  fromBand: string;
  toBand: string;
};
type Release = {
  id: string;
  activityId: string;
  status: "active" | "revoked";
  createdAt: string;
  revokedAt: string | null;
};
type Report = {
  id: string;
  activityId: string;
  activityTitle: string;
  outcome: BrincaOutcome;
  engagementSeconds: number | null;
  observation: string;
  createdAt: string;
  source: string;
};

const groupLabels: Record<string, string> = {
  "pareamento-identico": "Pareamento idêntico",
  "pareamento-relacao": "Pareamento por relação",
  "memoria-visual": "Memória visual",
  "atencao-instrucao": "Atenção por instrução",
  emocoes: "Emoções",
  "cores-formas": "Cores e formas",
  "letras-numeros": "Letras e números",
};
const levelLabels: Record<string, string> = {
  "primeiros-passos": "Primeiros passos",
  "mais-escolhas": "Mais escolhas",
};

function bandLabel(bandId: string) {
  return cognitivaBands.find((b) => b.id === bandId)?.label ?? bandId;
}
function activityBandLabel(activity: CatalogItem) {
  return activity.fromBand === activity.toBand
    ? bandLabel(activity.fromBand)
    : `${bandLabel(activity.fromBand)} a ${bandLabel(activity.toBand)}`;
}
function ageText(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${months} meses`;
  const yearsPart = `${years} ${years === 1 ? "ano" : "anos"}`;
  return rest === 0 ? yearsPart : `${yearsPart} e ${rest} ${rest === 1 ? "mês" : "meses"}`;
}

function stamp(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
function duration(seconds: number | null) {
  if (seconds === null) return "tempo não informado";
  if (seconds < 60) return `${seconds} s de engajamento`;
  const min = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${min} min e ${rest} s de engajamento` : `${min} min de engajamento`;
}

type Scope = { clinicId: string; patientId: string };

export function BrincaMenteReception(scope: Scope) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        BrincaMente
      </Button>
      {open && <BrincaMentePanel {...scope} releasesOnly />}
    </div>
  );
}

export function BrincaMentePanel({ clinicId, patientId, releasesOnly = false }: Scope & { releasesOnly?: boolean }) {
  const alive = useRef(true);
  const lock = useRef(false);
  const [disabled, setDisabled] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [activities, setActivities] = useState<CatalogItem[]>([]);
  const [ageMonths, setAgeMonths] = useState<number | null>(null);
  const [releases, setReleases] = useState<Release[]>([]);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const path = "/api/live/brincamente";
  const scope = { clinicId, patientId };
  const query = new URLSearchParams(scope).toString();

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const releasesResponse = await apiRequest("GET", `${path}?${query}&view=releases`);
      const releasesJson = await releasesResponse.json();
      if (!alive.current) return;
      setActivities(releasesJson.data.activities);
      setAgeMonths(typeof releasesJson.data.ageMonths === "number" ? releasesJson.data.ageMonths : null);
      setReleases(releasesJson.data.releases);
      setDisabled(false);
      setLoadError(false);
    } catch (error) {
      if (!alive.current) return;
      if ((error as { status?: number })?.status === 503) {
        setDisabled(true);
        return;
      }
      setLoadError(true);
      return;
    }
    if (releasesOnly) return;
    try {
      const reportsResponse = await apiRequest("GET", `${path}?${query}&view=reports`);
      const reportsJson = await reportsResponse.json();
      if (alive.current) setReports(reportsJson.data.reports);
    } catch {
      // Sem leitura clínica (ex.: recepção): a seção de registros não aparece.
      if (alive.current) setReports(null);
    }
  }, [path, query, releasesOnly]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function act(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      await operation();
    } catch {
      if (alive.current) setStatus("Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.");
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const activeByActivity = new Map(
    releases.filter((r) => r.status === "active").map((r) => [r.activityId, r]),
  );
  const groups = [...new Set(activities.map((a) => a.group))];

  return (
    <section aria-label="BrincaMente" data-testid="brincamente-panel" className="mt-8 rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="text-base font-bold">BrincaMente</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Brincadeiras liberadas para a família fazer em casa, com guia do adulto. Os registros são
        descritivos: contam como foi, sem nota nem classificação.
      </p>

      {disabled && (
        <p className="mt-3 text-sm text-muted-foreground">
          O BrincaMente ainda não foi ligado nesta clínica (chave desligada no servidor).
        </p>
      )}
      {loadError && !disabled && (
        <p className="mt-3 text-sm text-muted-foreground">
          Não foi possível consultar o BrincaMente. Confira a conexão e tente novamente.
        </p>
      )}
      {status && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {status}
        </p>
      )}

      {!disabled && !loadError && (
        <>
          {ageMonths !== null ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Idade da criança: {ageText(ageMonths)}. A família só vê as brincadeiras liberadas
              dentro da faixa dela — liberação fora da faixa é recusada pelo servidor.
            </p>
          ) : (
            <p className="mt-3 text-sm font-medium text-destructive">
              Data de nascimento não cadastrada no prontuário: sem a idade da criança, nenhuma
              liberação apareceria para a família.
            </p>
          )}
          <h4 className="mt-5 text-sm font-semibold">Brincadeiras do catálogo</h4>
          {groups.map((group) => (
            <div key={group} className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {groupLabels[group] ?? group}
              </p>
              <ul className="mt-1 grid gap-2">
                {activities
                  .filter((a) => a.group === group)
                  .map((activity) => {
                    const release = activeByActivity.get(activity.id);
                    const withinBand =
                      ageMonths !== null &&
                      releasedBrincaActivities(ageMonths, [activity.id]).length > 0;
                    return (
                      <li
                        key={activity.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background p-3 text-sm"
                      >
                        <span>
                          <span className="font-medium">{activity.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {levelLabels[activity.level] ?? activity.level}
                            {` · faixa sugerida: ${activityBandLabel(activity)}`}
                            {release ? ` · liberada em ${stamp(release.createdAt)}` : " · não liberada"}
                          </span>
                          {release && !withinBand && (
                            <span className="block text-xs font-medium text-destructive">
                              Fora da faixa atual da criança: a família não vê esta brincadeira.
                            </span>
                          )}
                          {!release && !withinBand && ageMonths !== null && (
                            <span className="block text-xs text-muted-foreground">
                              Fora da faixa desta criança.
                            </span>
                          )}
                        </span>
                        {release ? (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              act(async () => {
                                await apiRequest("PATCH", path, {
                                  ...scope,
                                  action: "revoke_release",
                                  releaseId: release.id,
                                });
                                await refresh();
                              })
                            }
                          >
                            Revogar
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            disabled={busy || !withinBand}
                            onClick={() =>
                              act(async () => {
                                await apiRequest("POST", path, { ...scope, activityIds: [activity.id] });
                                await refresh();
                              })
                            }
                          >
                            Liberar
                          </Button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}

          {!releasesOnly && reports !== null && (
            <div className="mt-6">
              <h4 className="text-sm font-semibold">Registros da família</h4>
              {reports.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Nenhum registro da família ainda.</p>
              ) : (
                <ol className="mt-2 grid gap-3">
                  {reports.map((report) => (
                    <li key={report.id} className="rounded-xl border bg-background p-3 text-sm">
                      <p className="font-medium">
                        {report.activityTitle}{" "}
                        <span className="ml-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          {report.source}
                        </span>
                      </p>
                      <dl className="mt-2 grid gap-1 text-[13px]">
                        <div>
                          <dt className="inline font-semibold">Como foi: </dt>
                          <dd className="inline">{report.outcome}</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold">Engajamento: </dt>
                          <dd className="inline">{duration(report.engagementSeconds)}</dd>
                        </div>
                        {report.observation && (
                          <div>
                            <dt className="inline font-semibold">Observação da família: </dt>
                            <dd className="inline">{report.observation}</dd>
                          </div>
                        )}
                        <div>
                          <dt className="inline font-semibold">Registrado em: </dt>
                          <dd className="inline">{stamp(report.createdAt)}</dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
