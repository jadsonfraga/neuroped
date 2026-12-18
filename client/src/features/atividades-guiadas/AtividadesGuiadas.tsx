import { useCallback, useState } from "react";
import { Link, Redirect, useRoute } from "wouter";
import { Compass, Gamepad2, Sparkles } from "lucide-react";
import { useGuidedCatalogueFilters } from "./CatalogueFilters";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { GUIDED_ACTIVITY_ROUTE, guidedActivities, guidedActivityGroups, guidedActivityHref, getGuidedAgeFit, isGuidedAgeValid, selectGuidedActivities } from "./manifest";

const documents = import.meta.glob<string>("./assets/*.html", {
  eager: true, query: "?raw", import: "default",
});
const scripts = import.meta.glob<string>("./runtime/*.js", { eager: true, query: "?url&no-inline", import: "default" });
const discard = "Sair ou trocar de atividade apaga as observações desta sessão. Deseja continuar?";
const leavesActivity = (href: string, current: string, invalid?: boolean) =>
  !invalid && new URL(href, current).href !== current;
const style = `<style>
:root{color-scheme:light;--np-focus:hsl(211 79% 35%);--np-coach-bg:hsl(209 100% 95%);--np-coach-border:hsl(210 33% 67%);--np-coach-ink:hsl(213 57% 18%);--np-scrim:hsl(213 57% 18% / .53)}
:focus-visible{outline:3px solid var(--np-focus)!important;outline-offset:3px}
button,select,summary{min-height:44px;touch-action:manipulation}
button:not(:disabled):active,[role=button]:not([aria-disabled=true]):active{scale:.96;filter:brightness(.95)}
[data-np-excluded]{display:none!important}
.np-activity-coach{box-sizing:border-box;width:min(100% - 24px,1140px);margin:12px auto;padding:12px 16px;background:var(--np-coach-bg);border:1px solid var(--np-coach-border);border-radius:16px;color:var(--np-coach-ink);font:600 15px/1.45 system-ui,sans-serif}
.np-activity-coach strong{color:inherit}
.np-activity-coach span{font-weight:400}
.np-confirm{max-width:min(28rem,calc(100% - 32px));margin:auto}.np-confirm button{margin:4px 8px 4px 0}.np-confirm::backdrop{background:var(--np-scrim)}
html.np-quiet *,html.np-quiet *::before,html.np-quiet *::after{animation-duration:.001ms!important;transition-duration:.001ms!important;scroll-behavior:auto!important}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;transition-duration:.001ms!important;scroll-behavior:auto!important}}
</style>`;

export default function AtividadesGuiadas() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId, isLoading } = useClinic();
  const [, params] = useRoute(`${GUIDED_ACTIVITY_ROUTE}/:atividade`);
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  if (isLoading) return <p role="status" className="p-6">Verificando a clínica ativa…</p>;
  const legacy = guidedActivities.find(item => item.id === params?.atividade && item.superpowersTabId);
  if (legacy) return <Redirect to={guidedActivityHref(legacy)} replace />;
  return <ActivitySession key={scope + ":" + (params?.atividade ?? "")} activityId={params?.atividade} />;
}

function ActivitySession({ activityId }: { activityId?: string }) {
  const { age, setAge, group, setGroup } = useGuidedCatalogueFilters();
  const [started, setStarted] = useState(false);
  const centerFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frame?.scrollIntoView({ block: "center", behavior: "instant" });
  }, []);
  const months = age === "" ? null : Number(age);
  const validAge = isGuidedAgeValid(months);
  const visible = selectGuidedActivities({ months, group });

  useSondaExitGuard(started, discard, leavesActivity);
  const activity = guidedActivities.find(item => item.id === activityId);
  const raw = activity && documents[`./assets/${activity.id}.html`];
  const script = activity && scripts[`./runtime/${activity.id}.js`];
  const coach = scripts["./runtime/coach.js"];
  const asset = (url: string) => new URL(url, window.location.href).href;
  // Only a catalogue literal can select a document or executable; no URL, data or message from the frame does so.
  const embedded = raw && script && coach && raw
    .replace("<!--NP_ACTIVITY_STYLE-->", style)
    .replace("<!--NP_ACTIVITY_SCRIPT-->", `<script src="${asset(script)}"></script><script src="${asset(coach)}"></script>`);
  return (
    <main className="mx-auto max-w-7xl space-y-5 px-3 pb-28 pt-5 sm:px-6 lg:pb-8" data-testid="guided-activities">
      <header className="rounded-3xl border bg-gradient-to-br from-primary/10 to-card p-5 sm:p-7">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary"><Compass size={18} aria-hidden /> NeuroPed · Estações guiadas</div>
        <h1 className="text-2xl font-bold sm:text-3xl">{activity ? activity.title : "Atividades guiadas"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {activity ? `${activity.age} · ${activity.group} · Proposta experimental, para observação mediada.`
            : `${guidedActivities.length} propostas em abas próprias. Escolha por idade, escolaridade ou o que se quer observar.`}
        </p>
      </header>
      {activityId && !activity && <p role="status">Atividade não encontrada. Escolha uma das abas do catálogo.</p>}
      {activity && (
        <section className="space-y-3 rounded-2xl border bg-card p-4" aria-label="Aplicação">
          <Link href={GUIDED_ACTIVITY_ROUTE} className="inline-flex min-h-11 items-center font-medium text-primary underline">Ver todas as abas</Link>
          {!started && activity.mode && <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">{activity.mode}</p>}
          {!started ? (
            <>
              <ol className="grid gap-2 sm:grid-cols-3">
                <li className="rounded-xl border p-3"><strong>1. Prepare</strong><p className="mt-1 text-sm text-muted-foreground">Escolha a faixa e combine um jeito de pedir pausa.</p></li>
                <li className="rounded-xl border p-3"><strong>2. Apresente</strong><p className="mt-1 text-sm text-muted-foreground">Mostre a cena sem indicar a resposta; aceite gesto, fala ou CAA quando compatíveis.</p></li>
                <li className="rounded-xl border p-3"><strong>3. Observe e revise</strong><p className="mt-1 text-sm text-muted-foreground">Registre o que houve, com qual ajuda e em qual situação.</p></li>
              </ol>
              <p className="text-sm text-muted-foreground">Não inclua nomes ou identificadores. O registro fica só nesta tela e some ao encerrar, recarregar ou trocar de conta ou clínica. Não vai ao prontuário.</p>
              {embedded ? <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground" onClick={() => setStarted(true)}><Gamepad2 size={18} aria-hidden /> Abrir atividade</button>
                : <p role="alert">Material indisponível nesta versão.</p>}
            </>
          ) : (
            <>
              <button type="button" className="min-h-11 rounded-xl border px-4 font-semibold" onClick={() => { if (window.confirm(discard)) setStarted(false); }}>Encerrar sessão</button>
              <iframe
                ref={centerFrame}
                title={activity.title + " · " + activity.age}
                data-testid="guided-activity-frame"
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="block h-[min(78dvh,calc(100dvh-9rem))] min-h-[260px] w-full rounded-xl border bg-white"
                srcDoc={embedded || undefined}
              />
            </>
          )}
        </section>
      )}
      {!started && <nav aria-label="Abas das atividades" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4">
          <label className="flex flex-col gap-1 text-sm font-semibold">Idade em meses completos (opcional)
            <input type="number" min={0} max={1500} step={1} inputMode="numeric" value={age}
              onChange={e => setAge(e.target.value)} className="min-h-11 rounded-lg border bg-background px-3" />
          </label>
          <label className="flex max-w-full flex-col gap-1 text-sm font-semibold">O que você quer observar?
            <select value={group} onChange={e => setGroup(e.target.value)} className="min-h-11 rounded-lg border bg-background px-3">
              <option value="">Todos os objetivos</option>
              {guidedActivityGroups.map(purpose => <option key={purpose}>{purpose}</option>)}
            </select>
          </label>
          {age !== "" && <button type="button" onClick={() => setAge("")} className="min-h-11 rounded-lg border px-3">Limpar idade</button>}
          {group && <button type="button" onClick={() => setGroup("")} className="min-h-11 rounded-lg border px-3">Limpar objetivo</button>}
          <p role="status" className="w-full text-sm text-muted-foreground">
            {!validAge ? "Informe a idade em meses inteiros, entre 0 e 1500." : visible.length === 0 ? "Nenhuma aba para os critérios selecionados." : `${visible.length} de ${guidedActivities.length} abas disponíveis`}
          </p>
        </div>
        {[...new Set(visible.map(item => item.group))].map(group => (
          <section key={group} className="space-y-2" aria-label={group}>
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={17} aria-hidden /> {group}</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visible.filter(item => item.group === group).map(item => (
                <Link key={item.id} href={guidedActivityHref(item)} aria-current={item.id === activityId ? "page" : undefined}
                  className="flex min-h-14 flex-col justify-center rounded-xl border bg-card px-4 py-2 hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary aria-[current=page]:border-primary aria-[current=page]:bg-primary/10">
                  <span className="font-medium">{item.title}</span>
                  <span className="text-sm text-muted-foreground">{item.age}{item.superpowersTabId ? " · Superpowers" : ""}</span>
                  {getGuidedAgeFit(item, months) === "confirm-school-year" && <span className="mt-1 text-xs font-semibold text-primary">Confirme o ano escolar</span>}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </nav>}
    </main>
  );
}
