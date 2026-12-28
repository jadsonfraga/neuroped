import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { frequencyLabels, type CheckinAnswers, type CheckinFrequency, type CheckinHighlight } from "@shared/followup-checkin";

type Program = {
  id: string; frequency: CheckinFrequency; seizureDiary: boolean;
  status: "active" | "paused" | "revoked"; createdAt: string; nextDueAt: string;
};
type Checkin = {
  id: string; programId: string; submittedAt: string; reviewedAt: string | null;
  answers: CheckinAnswers; highlights: CheckinHighlight[];
};
type Grant = { id: string; url: string; code: string };

const statusLabels: Record<Program["status"], string> = {
  active: "Ativo", paused: "Pausado", revoked: "Revogado",
};
const levelLabels: Record<string, string> = {
  bem: "Bem", mais_ou_menos: "Mais ou menos", mal: "Mal", dificil: "Difícil",
};
const adherenceLabels: Record<string, string> = {
  tomou_tudo: "Tomou tudo como orientado", esqueceu_doses: "Esqueceu dose(s)", nao_tomou: "Não tomou",
};

function stamp(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
function day(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(value));
}

export function FollowupCheckinPanel({ clinicId, patientId }: { clinicId: string; patientId: string }) {
  const alive = useRef(true), lock = useRef(false);
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [frequency, setFrequency] = useState<CheckinFrequency>("weekly");
  const [seizureDiary, setSeizureDiary] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [grant, setGrant] = useState<Grant | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const scope = { clinicId, patientId };
  const path = "/api/live/followup-checkin-programs";
  const query = new URLSearchParams(scope).toString();

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const refresh = useCallback(async () => {
    try {
      const { data } = await (await apiRequest("GET", path + "?" + query)).json();
      if (!alive.current) return;
      setPrograms(data.programs); setCheckins(data.checkins);
    } catch {
      if (alive.current) {
        setPrograms(null);
        setStatus("Não foi possível consultar o seguimento online. Confira a conexão e tente novamente.");
      }
    }
  }, [path, query]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function act(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setStatus("");
    try { await operation(); } catch {
      if (alive.current) setStatus("Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.");
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function reveal(id: string, token: string, code: string) {
    const target = new URL("/seguimento.html", window.location.origin);
    target.hash = token;
    if (alive.current) setGrant({ id, url: target.href, code });
  }

  async function create() {
    await act(async () => {
      const r = await apiRequest("POST", path, { ...scope, frequency, seizureDiary, authorized });
      const value = await r.json();
      reveal(value.data.id, value.token, value.code);
      setAuthorized(false);
      setStatus("Seguimento criado. Nada foi enviado: entregue o link e o código à família pelo canal combinado.");
      await refresh();
    });
  }

  async function change(id: string, action: string, extra?: Record<string, unknown>) {
    await act(async () => {
      const r = await apiRequest("PATCH", path, { ...scope, id, action, ...extra });
      const result = await r.json();
      if (action === "renew") reveal(id, result.token, result.code);
      if (action === "revoke") setGrant((value) => (value?.id === id ? null : value));
      await refresh();
    });
  }

  async function copyLink() {
    if (!grant) return;
    try { await navigator.clipboard.writeText(grant.url); if (alive.current) setStatus("Link copiado. Envie o código por outro canal, separado do link."); }
    catch { if (alive.current) setStatus("Não consegui copiar o link. Selecione e copie manualmente."); }
  }

  const open = programs?.find((p) => p.status === "active" || p.status === "paused") ?? null;

  return (
    <section aria-label="Seguimento online" className="mt-6 rounded-2xl border border-teal-200/70 dark:border-teal-800/50 bg-card p-4 sm:p-6">
      <h3 className="text-base font-bold text-foreground">Seguimento online da família</h3>
      <p className="text-xs text-muted-foreground mt-1">
        A família responde no app, no período combinado, como a criança esteve: sono, comportamento,
        medicação, linguagem/escola e crises (quando ligado). É relato para o seguimento — sem escore
        e sem interpretação automática.
      </p>
      {status && <p role="status" className="text-sm mt-3">{status}</p>}

      {!open && programs !== null && (
        <div className="mt-4 grid gap-3">
          <label className="text-sm">
            Frequência do check-in
            <select className="mt-1 block w-full rounded-md border bg-background p-2" value={frequency}
              onChange={(e) => setFrequency(e.target.value as CheckinFrequency)}>
              <option value="weekly">{frequencyLabels.weekly}</option>
              <option value="biweekly">{frequencyLabels.biweekly}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={seizureDiary} onChange={(e) => setSeizureDiary(e.target.checked)} />
            Incluir diário simples de crises (epilepsia)
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} />
            Confirmo que a família foi orientada e aceitou fazer o seguimento pelo app.
          </label>
          <Button type="button" disabled={busy || !authorized} onClick={create} className="w-fit">
            Criar seguimento e gerar acesso da família
          </Button>
        </div>
      )}

      {open && (
        <div className="mt-4 grid gap-2 text-sm">
          <p>
            <strong>{statusLabels[open.status]}</strong> · {frequencyLabels[open.frequency]}
            {open.seizureDiary ? " · com diário de crises" : ""} · próximo check-in a partir de {day(open.nextDueAt)}
          </p>
          <div className="flex flex-wrap gap-2">
            {open.status === "active" && <Button type="button" variant="outline" disabled={busy} onClick={() => change(open.id, "pause")}>Pausar</Button>}
            {open.status === "paused" && <Button type="button" variant="outline" disabled={busy} onClick={() => change(open.id, "resume")}>Retomar</Button>}
            <Button type="button" variant="outline" disabled={busy}
              onClick={() => change(open.id, "set_frequency", { frequency: open.frequency === "weekly" ? "biweekly" : "weekly" })}>
              Mudar para {open.frequency === "weekly" ? "quinzenal" : "semanal"}
            </Button>
            <Button type="button" variant="outline" disabled={busy}
              onClick={() => change(open.id, "set_seizure_diary", { seizureDiary: !open.seizureDiary })}>
              {open.seizureDiary ? "Desligar diário de crises" : "Ligar diário de crises"}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => change(open.id, "renew")}>Gerar novo acesso</Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => change(open.id, "revoke")}>Revogar acesso</Button>
          </div>
        </div>
      )}

      {grant && (
        <div className="mt-4 rounded-xl border bg-background p-3 text-sm grid gap-2">
          <p><strong>Acesso da família</strong> (mostrado só agora):</p>
          <p className="break-all font-mono text-xs">{grant.url}</p>
          <p>Código separado: <strong className="font-mono">{grant.code}</strong></p>
          <Button type="button" variant="outline" onClick={copyLink} className="w-fit">Copiar o link</Button>
          <p className="text-xs text-muted-foreground">Entregue o link e o código por canais separados. Nada foi enviado automaticamente.</p>
        </div>
      )}

      {checkins.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-semibold">Respostas da família</h4>
          <ol className="mt-2 grid gap-3">
            {checkins.map((item) => (
              <li key={item.id} className="rounded-xl border bg-background p-3 text-sm">
                <p className="font-medium">{stamp(item.submittedAt)}{item.reviewedAt ? ` · visto em ${stamp(item.reviewedAt)}` : " · ainda não visto"}</p>
                {item.highlights.length > 0 && (
                  <ul className="mt-2 grid gap-1" aria-label="Destaques do relato">
                    {item.highlights.map((h) => (
                      <li key={h.kind} className="rounded-md bg-amber-100 dark:bg-amber-900/40 px-2 py-1 text-xs font-semibold">⚠ {h.label}</li>
                    ))}
                  </ul>
                )}
                <dl className="mt-2 grid gap-1 text-[13px]">
                  <div><dt className="inline font-semibold">Sono: </dt><dd className="inline">{levelLabels[item.answers.sono.level]}{item.answers.sono.note ? ` — ${item.answers.sono.note}` : ""}</dd></div>
                  <div><dt className="inline font-semibold">Comportamento e humor: </dt><dd className="inline">{levelLabels[item.answers.comportamento.level]}{item.answers.comportamento.note ? ` — ${item.answers.comportamento.note}` : ""}</dd></div>
                  <div><dt className="inline font-semibold">Medicação: </dt><dd className="inline">{adherenceLabels[item.answers.medicacao.adherence]}
                    {item.answers.medicacao.adherence === "esqueceu_doses" ? ` (${item.answers.medicacao.missedDoses} dose(s))` : ""}
                    {item.answers.medicacao.adverseEffect === "sim" ? ` · efeito percebido: ${item.answers.medicacao.adverseNote ?? ""}` : ""}</dd></div>
                  <div><dt className="inline font-semibold">Linguagem e escola: </dt><dd className="inline">{levelLabels[item.answers.linguagemEscola.level]}{item.answers.linguagemEscola.note ? ` — ${item.answers.linguagemEscola.note}` : ""}</dd></div>
                  {item.answers.crises && (
                    <div><dt className="inline font-semibold">Crises: </dt><dd className="inline">{item.answers.crises.occurred === "sim"
                      ? `${item.answers.crises.count} no período${item.answers.crises.durationNote ? ` · duração: ${item.answers.crises.durationNote}` : ""}`
                      : "nenhuma relatada"}</dd></div>
                  )}
                  {item.answers.observacoes && (
                    <div><dt className="inline font-semibold">Observações: </dt><dd className="inline">{item.answers.observacoes}</dd></div>
                  )}
                </dl>
                {!item.reviewedAt && (
                  <Button type="button" variant="outline" disabled={busy} className="mt-2"
                    onClick={() => act(async () => {
                      await apiRequest("PATCH", path, { ...scope, action: "review_checkin", checkinId: item.id });
                      await refresh();
                    })}>
                    Marcar como visto
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {programs !== null && checkins.length === 0 && (
        <p className="text-sm text-muted-foreground mt-4">Nenhuma resposta da família ainda.</p>
      )}
    </section>
  );
}
