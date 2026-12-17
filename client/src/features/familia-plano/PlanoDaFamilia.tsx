/**
 * Plano do dia da família (lacunas 3, 20 e 18). Só montado com
 * VITE_PLANO_FAMILIA ligada. Sem login, sem envio, sem nota: missão do dia de
 * "Do som à leitura", rotina visual montada pela família e trilha de leitura
 * da orientação parental. Guardar neste aparelho é escolha da família.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { disorders } from "@/pages/orientacao-parental";
import {
  addPasso,
  alternarFeito,
  etapasDaTrilha,
  feitosDeHoje,
  lerPlano,
  missionById,
  MISSION_COUNT,
  movePasso,
  nextMission,
  PLANO_STORAGE_KEY,
  planoVazio,
  removePasso,
  ROTINA_SUGESTOES,
  type PlanoSalvo,
} from "./plano";
import { isAndroidApp } from "@/lib/androidApp";

function hojeLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function lerGuardado(): PlanoSalvo | null {
  try {
    const raw = window.localStorage.getItem(PLANO_STORAGE_KEY);
    return raw ? lerPlano(raw) : null;
  } catch {
    return null;
  }
}

const TIPO_ROTULO = { faca: "Experimente", evite: "Evite", procure: "Quando procurar a clínica" } as const;

export default function PlanoDaFamilia() {
  const inicial = useMemo(() => lerGuardado(), []);
  const [guardar, setGuardar] = useState(inicial !== null);
  const [plano, setPlano] = useState<PlanoSalvo>(inicial ?? planoVazio());
  const [novoPasso, setNovoPasso] = useState("");
  const [modoCrianca, setModoCrianca] = useState(false);
  const hoje = hojeLocal();
  const feitos = feitosDeHoje(plano, hoje);
  const missao = missionById(plano.missao);
  const tema = disorders.find((d) => d.id === plano.trilha.tema) ?? null;
  const etapas = tema ? etapasDaTrilha(tema) : [];

  useEffect(() => {
    try {
      if (guardar) window.localStorage.setItem(PLANO_STORAGE_KEY, JSON.stringify(plano));
      else window.localStorage.removeItem(PLANO_STORAGE_KEY);
    } catch {
      // Navegador sem armazenamento: o plano continua valendo enquanto a página estiver aberta.
    }
  }, [guardar, plano]);

  return (
    <section className="space-y-4 rounded-[1.4rem] border border-primary/20 bg-card/95 p-4 shadow-sm sm:p-5"
      aria-labelledby="plano-familia-title" data-testid="plano-familia">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">Para hoje</p>
        <h2 id="plano-familia-title" className="mt-1 text-xl font-semibold tracking-tight text-foreground">Plano do dia da família</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Atividades para fazer juntos, sem nota e sem pressa. Elas não substituem consulta, terapia nem a orientação da equipe.
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-border/60 p-3" data-testid="plano-missao">
        <h3 className="text-sm font-semibold">Missão do dia · Do som à leitura</h3>
        {missao && (
          <p className="text-sm">
            Missão {missao.id} de {MISSION_COUNT}: <strong>{missao.title}</strong> <span className="text-muted-foreground">({missao.group})</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {!isAndroidApp() && (
            <Link href="/portal-familia/alfabetizacao" className="inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-semibold text-primary">
              Abrir Do som à leitura
            </Link>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => setPlano((p) => ({ ...p, missao: nextMission(p.missao) }))}>
            Já fizemos: ir para a próxima
          </Button>
          <label className="flex items-center gap-1 text-xs">
            Estamos na missão
            <select className="h-9 rounded-md border bg-background px-2 text-xs" value={plano.missao}
              onChange={(event) => setPlano((p) => ({ ...p, missao: Number(event.target.value) }))}>
              {Array.from({ length: MISSION_COUNT }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        <p className="text-[11px] text-muted-foreground">Na página Do som à leitura, escolha a missão pelo número. Pular ou repetir uma missão é sempre permitido.</p>
      </div>

      <div className="space-y-2 rounded-xl border border-border/60 p-3" data-testid="plano-rotina">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Rotina visual</h3>
          {plano.rotina.length > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setModoCrianca((v) => !v)} aria-pressed={modoCrianca}>
              {modoCrianca ? "Voltar à edição" : "Mostrar para a criança"}
            </Button>
          )}
        </div>
        {plano.rotina.length === 0 && <p className="text-xs text-muted-foreground">Monte os passos do dia na ordem que funciona na sua casa.</p>}
        <ol className={modoCrianca ? "grid gap-3 sm:grid-cols-2" : "space-y-1.5"}>
          {plano.rotina.map((passo, index) => {
            const feito = feitos.includes(passo.id);
            return (
              <li key={passo.id} className={`flex items-center gap-2 rounded-lg border p-2 ${feito ? "bg-primary/10" : ""}`}>
                <button type="button" onClick={() => setPlano((p) => alternarFeito(p, hoje, passo.id))}
                  aria-pressed={feito} className={`flex flex-1 items-center gap-2 text-left ${modoCrianca ? "min-h-16 text-lg" : "min-h-9 text-sm"}`}>
                  <span aria-hidden="true" className={modoCrianca ? "text-3xl" : "text-xl"}>{passo.icon}</span>
                  <span className={feito ? "line-through" : ""}>{passo.label}</span>
                  {feito && <span className="ml-auto text-xs font-semibold text-primary">feito</span>}
                </button>
                {!modoCrianca && (
                  <span className="flex gap-1">
                    <Button type="button" size="sm" variant="ghost" aria-label={`Subir ${passo.label}`} disabled={index === 0}
                      onClick={() => setPlano((p) => ({ ...p, rotina: movePasso(p.rotina, index, -1) }))}>↑</Button>
                    <Button type="button" size="sm" variant="ghost" aria-label={`Descer ${passo.label}`} disabled={index === plano.rotina.length - 1}
                      onClick={() => setPlano((p) => ({ ...p, rotina: movePasso(p.rotina, index, 1) }))}>↓</Button>
                    <Button type="button" size="sm" variant="ghost" aria-label={`Tirar ${passo.label}`}
                      onClick={() => setPlano((p) => ({ ...p, rotina: removePasso(p.rotina, index) }))}>✕</Button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {!modoCrianca && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {ROTINA_SUGESTOES.filter((s) => !plano.rotina.some((p) => p.id === s.id)).map((s) => (
                <button key={s.id} type="button" className="min-h-9 rounded-full border px-3 text-xs"
                  onClick={() => setPlano((p) => ({ ...p, rotina: addPasso(p.rotina, s) }))}>
                  <span aria-hidden="true">{s.icon}</span> {s.label}
                </button>
              ))}
            </div>
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              setPlano((p) => ({ ...p, rotina: addPasso(p.rotina, { id: "meu-passo", icon: "⭐", label: novoPasso }) }));
              setNovoPasso("");
            }}>
              <input aria-label="Escrever um passo" maxLength={40} value={novoPasso} onChange={(event) => setNovoPasso(event.target.value)}
                placeholder="Escreva um passo da sua casa" className="h-9 flex-1 rounded-md border bg-background px-2 text-sm" />
              <Button type="submit" size="sm" variant="outline" disabled={!novoPasso.trim()}>Incluir</Button>
            </form>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">As marcações de feito valem para hoje e recomeçam amanhã.</p>
      </div>

      <div className="space-y-2 rounded-xl border border-border/60 p-3" data-testid="plano-trilha">
        <h3 className="text-sm font-semibold">Trilha dos pais</h3>
        <p className="text-xs text-muted-foreground">Escolha um tema da orientação parental e leia uma etapa por dia. Marque o que já leu e experimentou.</p>
        <select aria-label="Tema da trilha" className="h-9 w-full max-w-sm rounded-md border bg-background px-2 text-sm"
          value={plano.trilha.tema ?? ""} onChange={(event) => setPlano((p) => ({ ...p, trilha: { tema: event.target.value || null, feitas: [] } }))}>
          <option value="">Escolha um tema</option>
          {disorders.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
        </select>
        {tema && (
          <>
            <p className="text-xs font-semibold" role="status">{plano.trilha.feitas.filter((i) => i < etapas.length).length} de {etapas.length} etapas lidas</p>
            <ol className="space-y-1.5">
              {etapas.map((etapa, index) => {
                const lida = plano.trilha.feitas.includes(index);
                return (
                  <li key={`${tema.id}-${index}`} className="rounded-lg border p-2">
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={lida}
                        onChange={() => setPlano((p) => ({
                          ...p,
                          trilha: { ...p.trilha, feitas: lida ? p.trilha.feitas.filter((i) => i !== index) : [...p.trilha.feitas, index] },
                        }))} />
                      <span><strong className="text-xs uppercase text-primary">{TIPO_ROTULO[etapa.tipo]}</strong><br />{etapa.texto}</span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-muted/40 p-3 text-xs">
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-0.5" checked={guardar} onChange={(event) => setGuardar(event.target.checked)} data-testid="plano-guardar" />
          <span>
            Guardar o plano neste aparelho (missão, rotina, tema da trilha e o que já foi marcado). Nada é enviado à clínica.
            Quem usar este aparelho poderá ver. Desmarque para apagar.
          </span>
        </label>
      </div>
    </section>
  );
}
