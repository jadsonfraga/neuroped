import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ClipboardCopy, Hourglass, Package, ScrollText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { useToast } from "@/hooks/use-toast";
import { localIsoDate, parseTypedApplicationDate } from "@/lib/clinicalDate";
import {
  TRILHA_DOMAINS, TRILHA_DSM_NOTE, TRILHA_GOLDEN_RULES, TRILHA_HISTORY_PROMPTS, TRILHA_KIT, TRILHA_MARKS,
  TRILHA_SOURCES, TRILHA_STATIONS, TRILHA_STATUS, TRILHA_TEA_INSTRUMENT_ID, TRILHA_TEA_TITLE, TRILHA_TEA_VERSION,
  TRILHA_VARIANTS, buildClosing, buildRecord, buildResponseItems, buildSynthesis, emptyTrilhaState, hasTrilhaDraft, stationDone, trilhaAgeStatus,
  type TrilhaDomainRecord, type TrilhaMark, type TrilhaState, type TrilhaStationRecord, type TrilhaVariant,
} from "@/data/trilhaTea";

/** Casa 0 = preparar; 1–8 = estações; 9 = história; 10 = síntese. */
const PREP = 0;
const HISTORY = 9;
const SYNTH = 10;
const HOUSES = [
  { label: "Preparar", short: "0" },
  ...TRILHA_STATIONS.map((s) => ({ label: s.chip, short: String(s.id) })),
  { label: "História", short: "H" },
  { label: "Síntese", short: "S" },
];

const field = "grid gap-1.5 text-sm font-semibold";

function WaitRing() {
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);
  const start = () => {
    if (timer.current) window.clearInterval(timer.current);
    setLeft(10);
    timer.current = window.setInterval(() => {
      setLeft((v) => {
        if (v === null || v <= 1) { if (timer.current) window.clearInterval(timer.current); return 0; }
        return v - 1;
      });
    }, 1000);
  };
  const pct = left === null ? 0 : (10 - left) / 10;
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 60 60" className="h-14 w-14 shrink-0" aria-hidden="true">
        <circle cx="30" cy="30" r="25" fill="none" className="stroke-muted" strokeWidth="6" />
        <circle cx="30" cy="30" r="25" fill="none" className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
          strokeWidth="6" strokeLinecap="round" strokeDasharray="157" strokeDashoffset={157 * (1 - pct)} transform="rotate(-90 30 30)" />
        <text x="30" y="36" textAnchor="middle" className="fill-foreground text-[18px] font-bold">{left === null ? "10" : left === 0 ? "✓" : left}</text>
      </svg>
      <div>
        <Button type="button" variant="outline" size="sm" onClick={start} data-testid="trilha-wait">
          <Hourglass className="mr-1.5 h-4 w-4" />Contar 10 s de espera
        </Button>
        <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">{left === 0 ? "Tempo dado. Agora, se preciso, convide." : "Dê tempo antes de ajudar."}</p>
      </div>
    </div>
  );
}

function Trail({ house, state, onGo }: { house: number; state: TrilhaState; onGo: (h: number) => void }) {
  const done = (h: number) =>
    h === PREP ? TRILHA_KIT.every((k) => state.kit[k]) :
    h >= 1 && h <= 8 ? stationDone(state, h - 1) :
    h === HISTORY ? Boolean(state.history.family.trim() || state.history.school.trim()) : false;
  return (
    <nav aria-label="Trilha" className="overflow-x-auto pb-2">
      <ol className="relative flex min-w-max items-start gap-1 px-1">
        <span aria-hidden="true" className="absolute left-6 right-6 top-6 h-2 rounded-full bg-muted" />
        {HOUSES.map((h, i) => {
          const cur = i === house;
          const ok = done(i);
          return (
            <li key={h.label} className="relative z-10 flex w-[72px] flex-col items-center gap-1">
              <button type="button" onClick={() => onGo(i)} aria-current={cur ? "step" : undefined}
                aria-label={`${h.short} ${h.label}${ok ? ", registrada" : ""}`}
                className={`grid h-12 w-12 place-items-center rounded-full border-4 text-lg font-extrabold shadow-sm transition-transform motion-reduce:transition-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  cur ? "scale-110 border-primary bg-amber-300 text-slate-900" :
                  ok ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 bg-card text-primary"}`}>
                {ok && !cur ? <Check className="h-6 w-6" strokeWidth={3.5} /> : h.short}
              </button>
              <span className={`text-center text-xs leading-tight ${cur ? "font-bold" : "text-muted-foreground"}`}>{h.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function MarkRow({ id, text, value, onPick }: { id: string; text: string; value?: TrilhaMark; onPick: (m?: TrilhaMark) => void }) {
  return (
    <div className="border-t border-dashed pt-3">
      <p className="mb-2 font-bold">{id} · {text}</p>
      <div role="group" aria-label={`${id} ${text}`} className="grid grid-cols-3 gap-1.5">
        {TRILHA_MARKS.map((m) => {
          const on = value === m.code;
          return (
            <button key={m.code} type="button" aria-pressed={on} onClick={() => onPick(on ? undefined : m.code)}
              data-testid={`trilha-mark-${id}-${m.code}`}
              className={`min-h-[52px] rounded-xl border-2 px-1 py-1 text-sm font-extrabold leading-tight focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary ${
                on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/60"}`}>
              {m.code}<span className={`block text-[11px] font-semibold ${on ? "" : "text-muted-foreground"}`}>{m.short}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const EXIT_PROMPT = "Sair apaga o rascunho aberto nesta tela. Deseja sair mesmo assim?";
const leavesTrilha = (href: string, current: string, invalid?: boolean) =>
  !invalid && new URL(href, current).href !== current;

export default function TrilhaTeaPage() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId, isLoading } = useClinic();
  if (isLoading) return <p role="status" className="p-6">Verificando a clínica ativa…</p>;
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <TrilhaTeaSession key={scope} />;
}

function TrilhaTeaSession() {
  const { toast } = useToast();
  const [initial] = useState<TrilhaState>(() => emptyTrilhaState(localIsoDate()));
  const [state, setState] = useState(initial);
  const [house, setHouse] = useState(PREP);
  const topRef = useRef<HTMLDivElement>(null);

  useSondaExitGuard(hasTrilhaDraft(state, initial), EXIT_PROMPT, leavesTrilha);

  const go = (h: number) => { setHouse(h); topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const setId = (k: keyof TrilhaState["id"], v: string) => setState((s) => ({ ...s, id: { ...s.id, [k]: v } }));
  const setStation = (i: number, patch: Partial<TrilhaStationRecord>) =>
    setState((s) => ({ ...s, stations: s.stations.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const setMark = (id: string, m?: TrilhaMark) => setState((s) => ({ ...s, marks: { ...s.marks, [id]: m } }));
  const setDomain = (id: string, k: keyof TrilhaDomainRecord, v: string) =>
    setState((s) => ({ ...s, domains: { ...s.domains, [id]: { ...s.domains[id], [k]: v } } }));

  const doneCount = TRILHA_STATIONS.filter((_, i) => stationDone(state, i)).length;
  const closing = buildClosing(state);
  const record = useMemo(() => buildRecord(state), [state]);
  const response = useMemo(() => buildResponseItems(state), [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(record);
      toast({ title: "Registro copiado", description: "Cole no prontuário e revise antes de assinar." });
    } catch {
      toast({ title: "Não foi possível copiar", description: "Selecione o texto do registro e copie manualmente.", variant: "destructive" });
    }
  };

  const station = house >= 1 && house <= 8 ? TRILHA_STATIONS[house - 1] : null;
  const sIdx = house - 1;
  const ladder = station ? new Set(station.targets.map((t) => state.marks[t.id])) : new Set();

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6" ref={topRef}>
      <header className="rounded-3xl bg-primary px-5 py-6 text-primary-foreground sm:px-8">
        <p className="text-sm font-semibold opacity-90">Registro observacional · roteiro autoral</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl">OBSERVA-TEA-2A6</h1>
        <p className="text-lg font-bold opacity-95">Trilha de Observação TEA · 2 a 6 anos</p>
        <p className="mt-2 max-w-3xl text-sm opacity-95 sm:text-base">
          Oito casas, uma brincadeira em cada. Prepare, espere, convide e só então modele; marque <b>como</b> o comportamento apareceu.
          Ninguém soma pontos: a trilha organiza o olhar, o diagnóstico continua clínico.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm font-bold">
          <span>{doneCount} de 8 estações registradas</span>
          <span className="h-3 w-40 overflow-hidden rounded-full bg-white/30" aria-hidden="true">
            <span className="block h-full rounded-full bg-amber-300 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(doneCount / 8) * 100}%` }} />
          </span>
        </div>
      </header>

      <Trail house={house} state={state} onGo={go} />

      {house === PREP && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card><CardContent className="space-y-4 p-5">
            <h2 className="text-2xl font-extrabold">Identificação e condições</h2>
            <p className="text-sm text-muted-foreground">Use código, não o nome da criança. Nada desta tela é salvo até você salvar no paciente.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={field}>Código<Input value={state.id.code} onChange={(e) => setId("code", e.target.value)} autoComplete="off" /></label>
              <label className={field}>Idade em meses (24 a 83)<Input inputMode="numeric" data-testid="trilha-idade" aria-invalid={trilhaAgeStatus(state.id.ageMonths) === "fora"} value={state.id.ageMonths} onChange={(e) => setId("ageMonths", e.target.value.replace(/\D/g, ""))} /></label>
              <label className={field}>Data<Input type="date" value={state.id.date} onChange={(e) => setId("date", e.target.value)} /></label>
              <label className={field}>Observador<Input value={state.id.observer} onChange={(e) => setId("observer", e.target.value)} autoComplete="off" /></label>
              <label className={field}>Língua(s)<Input value={state.id.languages} onChange={(e) => setId("languages", e.target.value)} /></label>
              <label className={field}>Comunicação habitual<Input value={state.id.communication} placeholder="fala, gestos, sinais, CAA…" onChange={(e) => setId("communication", e.target.value)} /></label>
              <label className={`${field} sm:col-span-2`}>Cuidador presente<Input value={state.id.caregiver} onChange={(e) => setId("caregiver", e.target.value)} /></label>
            </div>
            {trilhaAgeStatus(state.id.ageMonths) === "fora" && (
              <p role="alert" data-testid="trilha-idade-fora" className="rounded-xl bg-amber-100 p-3 text-sm font-bold text-slate-900 dark:bg-amber-950/40 dark:text-amber-50">
                {state.id.ageMonths} meses está fora da faixa da trilha (2 a 6 anos, de 24 a 83 meses). Confira a idade: o salvamento no paciente fica bloqueado até corrigir.
              </p>
            )}
            <div>
              <p className="mb-2 text-sm font-bold">Variante, pela linguagem e brincadeira, não só pela idade</p>
              <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Variante">
                {TRILHA_VARIANTS.map((v, i) => (
                  <Button key={v} type="button" variant={state.variant === i ? "default" : "outline"} aria-pressed={state.variant === i}
                    onClick={() => setState((s) => ({ ...s, variant: i as TrilhaVariant }))} className="min-h-[48px]">{v}</Button>
                ))}
              </div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Package className="h-6 w-6 text-primary" />Bandeja única</h2>
            <div className="flex flex-wrap gap-2">
              {TRILHA_KIT.map((k) => (
                <label key={k} className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold ${state.kit[k] ? "border-primary bg-primary/10" : "border-border"}`}>
                  <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={Boolean(state.kit[k])}
                    onChange={(e) => setState((s) => ({ ...s, kit: { ...s.kit, [k]: e.target.checked } }))} />{k}
                </label>
              ))}
            </div>
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="mb-2 flex items-center gap-2 font-bold"><ShieldCheck className="h-5 w-5 text-primary" />Cinco regras de ouro</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm">{TRILHA_GOLDEN_RULES.map((r) => <li key={r}>{r}</li>)}</ol>
            </div>
            <Button type="button" className="w-full min-h-[48px]" onClick={() => go(1)}>Começar pela casa 1<ChevronRight className="ml-1 h-4 w-4" /></Button>
          </CardContent></Card>
        </div>
      )}

      {station && (
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <Card><CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-rose-600 text-2xl font-extrabold text-white">{station.id}</span>
              <div><h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">{station.name}</h2><p className="text-sm text-muted-foreground">{station.minutes}</p></div>
            </div>
            <div className="flex flex-wrap gap-1.5">{station.materials.map((m) => <span key={m} className="rounded-full bg-muted px-3 py-1 text-sm font-bold">{m}</span>)}</div>
            <p><b>Faça:</b> {station.setup}</p>
            <blockquote className="rounded-2xl bg-amber-300 px-4 py-3 text-slate-900">
              <span className="block text-xs font-extrabold opacity-75">Fala pronta</span>
              <span className="text-xl font-bold leading-snug">“{station.say}”</span>
            </blockquote>
            <p className="border-l-4 border-primary pl-3"><b className="text-primary">{TRILHA_VARIANTS[state.variant]}:</b> {station.variants[state.variant]}</p>
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-950 dark:bg-rose-950/40 dark:text-rose-100"><b>Cuidado:</b> {station.caution}</p>
            <details className="rounded-xl border px-3 py-2 text-sm">
              <summary className="cursor-pointer font-bold">Se a criança recusar ou não compreender</summary>
              <p className="mt-2">{station.ifRefuses} Não conseguir observar não equivale a encontrar uma dificuldade.</p>
            </details>
            <p className="text-sm text-muted-foreground"><b>O que esta casa mostra:</b> {station.why}</p>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => go(house - 1)}><ChevronLeft className="mr-1 h-4 w-4" />Casa anterior</Button>
              <Button type="button" onClick={() => go(house + 1)}>{house < 8 ? "Próxima casa" : "História e outros ambientes"}<ChevronRight className="ml-1 h-4 w-4" /></Button>
            </div>
          </CardContent></Card>

          <Card><CardContent className="space-y-4 p-5">
            <h3 className="text-xl font-extrabold">Escada de apoio</h3>
            <div className="grid grid-cols-3 gap-2">
              {[["E", "Espere"], ["C", "Convide"], ["A", "Modele"]].map(([code, label], i) => (
                <div key={code} className={`rounded-xl border-2 p-2 text-center text-sm font-bold ${ladder.has(code as TrilhaMark) ? "border-rose-600 bg-rose-50 dark:bg-rose-950/40" : "border-transparent bg-muted"}`}>
                  <span className="block text-xl font-extrabold">{i + 1}</span>{label}
                </div>
              ))}
            </div>
            <WaitRing key={house} />
            {station.targets.map((t) => (
              <MarkRow key={t.id} id={t.id} text={t.text} value={state.marks[t.id]} onPick={(m) => setMark(t.id, m)} />
            ))}
            <label className={field}>Resposta literal (o que fez ou disse)
              <Textarea rows={3} value={state.stations[sIdx].note} onChange={(e) => setStation(sIdx, { note: e.target.value })} />
            </label>
            <label className={field}>Apoio que fez diferença
              <Input value={state.stations[sIdx].support} placeholder="gesto, modelo, CAA, colo do cuidador…" onChange={(e) => setStation(sIdx, { support: e.target.value })} />
            </label>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <legend className="mb-1 font-semibold">Fonte (se divergirem, registre cada uma na nota)</legend>
              {TRILHA_SOURCES.map((src) => (
                <label key={src.id} className="flex min-h-[36px] items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={state.stations[sIdx].sources[src.id]}
                    onChange={(e) => setStation(sIdx, { sources: { ...state.stations[sIdx].sources, [src.id]: e.target.checked } })} />{src.label}
                </label>
              ))}
              <label className="flex min-h-[36px] items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={state.stations[sIdx].pause}
                  onChange={(e) => setStation(sIdx, { pause: e.target.checked })} />Pausa ou adaptação oferecida
              </label>
            </fieldset>
          </CardContent></Card>
        </div>
      )}

      {house === HISTORY && (
        <Card><CardContent className="space-y-4 p-5 sm:p-6">
          <h2 className="text-2xl font-extrabold">História e outros ambientes</h2>
          <p className="text-sm"><b>Pergunte sobre:</b> {TRILHA_HISTORY_PROMPTS[state.variant]} Peça exemplos concretos: em quais condições aparece, desde quando, com que impacto e que apoio funciona.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {([["family", "A família relata"], ["school", "A escola ou creche descreve"], ["loss", "Perda de habilidade antes usada com regularidade"], ["pending", "Ainda não verificado / como verificar"]] as const).map(([k, label]) => (
              <label key={k} className={field}>{label}
                <Textarea rows={4} value={state.history[k]} onChange={(e) => setState((s) => ({ ...s, history: { ...s.history, [k]: e.target.value } }))} />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => go(8)}><ChevronLeft className="mr-1 h-4 w-4" />Casa 8</Button>
            <Button type="button" onClick={() => go(SYNTH)}>Ir à síntese<ChevronRight className="ml-1 h-4 w-4" /></Button>
          </div>
        </CardContent></Card>
      )}

      {house === SYNTH && (
        <div className="space-y-5">
          <Card><CardContent className="space-y-4 p-5 sm:p-6">
            <h2 className="text-2xl font-extrabold">Fechamento</h2>
            <p className="text-sm text-muted-foreground">Montado a partir das marcas. É descrição, não resultado: a quantidade de marcas não confirma nem exclui TEA.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {closing.map((line) => (
                <div key={line.title} className="rounded-2xl bg-muted/60 p-4">
                  <h3 className="mb-1 font-extrabold">{line.title}</h3>
                  {line.items.length ? <ul className="list-disc space-y-0.5 pl-5 text-sm">{line.items.map((x) => <li key={x}>{x}</li>)}</ul>
                    : <p className="text-sm text-muted-foreground">nada marcado</p>}
                </div>
              ))}
            </div>
          </CardContent></Card>

          <Card><CardContent className="space-y-4 p-5 sm:p-6">
            <h2 className="text-2xl font-extrabold">Matriz para a decisão clínica, sem pontuação</h2>
            <p className="text-sm text-muted-foreground">Em cada domínio, uma evidência que sustenta, uma observação que contrasta ou limita, e o que falta esclarecer. Preencha só o que tiver base.</p>
            <div className="space-y-3">
              {TRILHA_DOMAINS.map((d) => (
                <details key={d.id} className="rounded-2xl border p-3">
                  <summary className="cursor-pointer">
                    <span className="font-extrabold">{d.id} · {d.name}</span>
                    <span className="ml-2 text-sm text-muted-foreground">
                      {d.targets.length ? d.targets.map((t) => `${t}: ${state.marks[t] ?? "·"}`).join("  ") : "notas literais e história"}
                    </span>
                  </summary>
                  <p className="mt-2 text-sm text-muted-foreground">{d.where}</p>
                  <div className="mt-2 grid gap-2 md:grid-cols-3">
                    {([["supports", "Sustenta"], ["contrasts", "Contrasta ou limita"], ["missing", "Falta esclarecer"]] as const).map(([k, label]) => (
                      <label key={k} className={field}>{label}
                        <Textarea rows={2} value={state.domains[d.id][k]} onChange={(e) => setDomain(d.id, k, e.target.value)} />
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{TRILHA_DSM_NOTE}</p>
          </CardContent></Card>

          <Card><CardContent className="space-y-4 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-2xl font-extrabold"><ScrollText className="h-6 w-6 text-primary" />Síntese para o prontuário</h2>
            <p className="rounded-2xl bg-amber-100 p-4 text-sm text-slate-900 dark:bg-amber-950/40 dark:text-amber-50">{buildSynthesis(state)}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold">Registro completo</h3>
              <Button type="button" onClick={copy} data-testid="trilha-copy"><ClipboardCopy className="mr-1.5 h-4 w-4" />Copiar registro</Button>
            </div>
            <pre tabIndex={0} className="max-h-96 overflow-auto whitespace-pre-wrap rounded-2xl bg-muted/60 p-4 text-xs" data-testid="trilha-record">{record}</pre>
            {trilhaAgeStatus(state.id.ageMonths) === "fora" ? (
              <p role="alert" data-testid="trilha-save-bloqueado" className="rounded-xl bg-amber-100 p-3 text-sm font-bold text-slate-900 dark:bg-amber-950/40 dark:text-amber-50">
                Idade fora da faixa de 24 a 83 meses. Corrija a idade na casa Preparar para salvar no paciente.
              </p>
            ) : (
              <SaveToPatient
                scaleName={TRILHA_TEA_TITLE}
                responses={response.items}
                responseItemIds={response.ids}
                instrumentId={TRILHA_TEA_INSTRUMENT_ID}
                instrumentVersion={TRILHA_TEA_VERSION}
                observational
                patientAge={state.id.ageMonths ? `${state.id.ageMonths} meses` : undefined}
                applicationDate={parseTypedApplicationDate(state.id.date) ?? undefined}
              />
            )}
            <p className="text-xs text-muted-foreground">{TRILHA_STATUS}. Não reproduz tarefas, códigos ou algoritmos de instrumentos padronizados e não os substitui. Diagnóstico, conduta e liberação do documento exigem revisão médica.</p>
          </CardContent></Card>
        </div>
      )}
    </div>
  );
}
