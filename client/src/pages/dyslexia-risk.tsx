import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { DESCRIPTIVE_NOTICE } from "@/lib/descriptiveNotice";
import { CONTROL, DITADO, DITADO_PSEUDO, CF, FLUENCY_TEXT, ICED_FLUENCY_WORD_COUNT, ICED_VERSION, icedFluencyRate, PSEUDO, RAN, WORDS, describeIced, type IcedInput, type Tri } from "@/features/dyslexia-risk/model";
import { buildIcedDocSpec, buildIcedFullRecord, buildIcedSummary, icedInputOf, icedPatientAge, icedResponseItems, ICED_OBSERVATIONS_MAX } from "@/features/dyslexia-risk/report";
import { useToast } from "@/hooks/use-toast";
import { useIssuer } from "@/lib/issuer";
import { issuerCredentials } from "@/lib/issuer";
import { issuerLines } from "@/features/super-neuropad/pdf";
import { formatClinicalDateTime, localIsoDate, parseTypedApplicationDate } from "@/lib/clinicalDate";
import { safeTextFilename } from "@/lib/shareText";
import { clearDraft, readDraft, writeDraft } from "@/features/dyslexia-risk/localDraft";
import "@/styles/super-neuropad-arcade.css";
import "@/styles/dyslexia-risk.css";

const LazyDyslexiaGame = lazy(() => import("@/features/dyslexia-risk/game/DyslexiaGame"));

const LazySaveToPatient = lazy(() =>
  import("@/components/SaveToPatient").then(({ SaveToPatient: Component }) => ({ default: Component })),
);

const KEY = "neuroped-dyslexia-risk-v1";
/** Aba ativa da página: o jogo 5–18 é a entrada padrão; o ICED-8 continua intacto na sua chave. */
const MODE_KEY = "neuroped-dyslexia-risk-mode";
type Mode = "jogo" | "iced";
function initialMode(): Mode {
  try { return localStorage.getItem(MODE_KEY) === "iced" ? "iced" : "jogo"; } catch { return "jogo"; }
}
type GateField = "nome" | "data" | "nasc" | "idade" | "escola" | "anosEsc" | "examinador";
type PersistenceField = "a" | "b" | "c" | "d";
type Phase = "mapa" | "portao" | "escudo" | "transicao" | "palavras" | "pseudo" | "fluencia" | "ditado" | "sons" | "formas" | "familia" | "ponte" | "tesouro";
const WORLDS: { id: Phase; nome: string; emoji: string; fala: string }[] = [
  { id: "portao", nome: "Portão", emoji: "🚪", fala: "Nome, ano e escola." },
  { id: "escudo", nome: "Escudo", emoji: "🛡️", fala: "Bloco 0 antes de pontuar." },
  { id: "palavras", nome: "Vila das Palavras", emoji: "📖", fala: "Cartão A. Sem figura, sem pista." },
  { id: "pseudo", nome: "Floresta Inventada", emoji: "🌲", fala: "Não são palavras de verdade." },
  { id: "fluencia", nome: "Corrida do Parque", emoji: "🏃", fala: "60 segundos. " },
  { id: "ditado", nome: "Caverna do Ditado", emoji: "✏️", fala: "12 + 5. Erro de regra não pontua." },
  { id: "sons", nome: "Templo dos Sons", emoji: "👂", fala: "12 itens. Exemplo não pontua." },
  { id: "formas", nome: "Arena das Formas", emoji: "🔺", fala: "Nomeia a forma, não a cor." },
  { id: "familia", nome: "Árvore", emoji: "🌳", fala: "Só pai, mãe ou irmão." },
  { id: "ponte", nome: "Ponte", emoji: "🌉", fala: "Quatro sim ou zero." },
  { id: "tesouro", nome: "Tesouro", emoji: "💎", fala: "Registro da aplicação." },
];

function blank() {
  return {
    idadeInformada: false, idadeLegadaPendente: false,
    nome: "", data: localIsoDate(), nasc: "", idade: "", ano: "" as "" | "2" | "3" | "outro", escola: "", anosEsc: "", examinador: "",
    controle: Object.fromEntries(CONTROL.map(([k]) => [k, "" as Tri])),
    palavras: WORDS.map(() => ({ ok: false, err: false, prod: "" })),
    pseudo: PSEUDO.map(() => ({ ok: false, err: false, lex: false, prod: "" })),
    flu: { tempo: 0, lidas: 0, erros: 0 },
    ditado: DITADO.map(() => ({ grafia: "", f: false, o: false })),
    ditadoP: DITADO_PSEUDO.map(() => ({ grafia: "", ok: false })),
    cf: CF.map(() => ({ ok: false, err: false })),
    ran: { seg: 0, erros: 0 },
    fam: { pai: "" as Tri, mae: "" as Tri, irmao: "" as Tri, nome: "" },
    pers: { a: "" as Tri, b: "" as Tri, c: "" as Tri, d: "" as Tri, nota: "" },
    fenomeno: "", observacoes: "",
    done: {} as Record<string, boolean>,
  };
}
export default function DyslexiaRiskPage() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [s, setS] = useState(blank);
  const [phase, setPhase] = useState<Phase>("mapa");
  const [cursor, setCursor] = useState(0);
  const [nextWorld, setNextWorld] = useState(0);
  const [child, setChild] = useState(false);
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(false);
  const [savedPatient, setSavedPatient] = useState(false);
  const { toast } = useToast();
  const { issuer } = useIssuer();

  useEffect(() => {
    // Rascunho com validade de 72 h; armazenamento bloqueado começa sessão nova.
    const saved = readDraft<Partial<ReturnType<typeof blank>>>(KEY);
    if (saved && typeof saved === "object") {
      const restored = { ...blank(), ...saved };
      // O formulário antigo gravava "8" mesmo sem preenchimento.
      // Preserve o restante do rascunho sem publicar essa idade como fato.
      if (restored.idade === "8" && restored.idadeInformada !== true) {
        restored.idade = "";
        restored.idadeLegadaPendente = true;
      }
      setS(restored);
    }
  }, []);
  useEffect(() => { writeDraft(KEY, s); }, [s]);
  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode); } catch { /* modo só da sessão */ } }, [mode]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSecs((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (!running || secs < 60) return;
    setRunning(false);
    setS((prev) => ({ ...prev, flu: { ...prev.flu, tempo: 60 } }));
  }, [running, secs]);

  const input: IcedInput = useMemo(() => icedInputOf(s), [s]);
  const result = describeIced(input);
  const words = FLUENCY_TEXT.split(/\s+/);
  const fluencyRate = running ? null : icedFluencyRate(s.flu.lidas, s.flu.erros, s.flu.tempo);

  function stamp(id: string, next: Phase) {
    setS((prev) => ({ ...prev, done: { ...prev.done, [id]: true } }));
    setCursor(0);
    setNextWorld(WORLDS.findIndex((w) => w.id === next));
    setPhase("transicao");
  }

  async function exportPdf() {
    try {
      const { buildDocumentPdf } = await import("@/lib/documentPdf");
      const bytes = await buildDocumentPdf(buildIcedDocSpec(s, result, issuerLines(issuer, issuerCredentials(issuer)), formatClinicalDateTime(new Date())));
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${safeTextFilename(`iced-8-${s.nome || "registro"}`)}.pdf`;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ title: "PDF gerado", description: "Registro clínico ICED-8 baixado." });
    } catch {
      toast({ title: "PDF", description: "Não foi possível gerar o PDF agora; use \u201cCopiar registro completo\u201d.", variant: "destructive" });
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: label, description: "Texto copiado." });
    } catch {
      toast({ title: label, description: "Não foi possível copiar; baixe o PDF.", variant: "destructive" });
    }
  }

  function newApplication() {
    if (!window.confirm("Nova aplicação apaga os registros atuais (depois de salvar/copiar). Continuar?")) return;
    clearDraft(KEY);
    setS(blank());
    setSavedPatient(false);
    setCursor(0);
    setPhase("mapa");
  }

  return (
    <div className="snp drx-page space-y-4" data-testid="dyslexia-risk" data-mode={mode}>
      <header className="snp-panel snp-scanlines snp-sky-bg relative overflow-hidden p-4 sm:p-6">
        <div className="relative flex items-center gap-3">
          <img src="/dr-jadson-shield-badge.webp" alt="Dr. Jadson Fraga" width="256" height="256" decoding="async" className="drx-logo snp-sprite shrink-0 rounded-2xl border-[3px] border-[var(--snp-ink-fixed)]" />
          <div className="min-w-0 text-[var(--snp-stage-text)]">
            <div className="mb-1 flex flex-wrap gap-1.5">
              {mode === "jogo" ? <span className="snp-chip">Jogo · 5 a 18 anos</span> : <span className="snp-chip">ICED-8 · 8 anos</span>}
              <span className="snp-chip">{mode === "jogo" ? "registro lúdico" : "registro operacional"}</span>
              <span className="snp-chip">sem classificação</span>
              <span className="snp-chip">Soli Deo Gloria</span>
            </div>
            <h1 className="snp-pixel snp-title text-xl text-[var(--snp-paper-fixed)] sm:text-3xl">dyslexia risk</h1>
          </div>
        </div>
      </header>
      <div className="drx-modes grid grid-cols-2 gap-2" role="group" aria-label="Modo da aba">
        <button type="button" aria-pressed={mode === "jogo"} className={`snp-btn drx-tap px-3 text-xs ${mode === "jogo" ? "snp-btn--sun" : "snp-btn--paper"}`} onClick={() => setMode("jogo")}>🎮 Jogo 5–18 anos</button>
        <button type="button" aria-pressed={mode === "iced"} className={`snp-btn drx-tap px-3 text-xs ${mode === "iced" ? "snp-btn--sun" : "snp-btn--paper"}`} onClick={() => setMode("iced")}>📋 ICED-8 clínico</button>
      </div>

      {mode === "jogo" && (
        <Suspense fallback={<p className="text-sm font-bold" role="status">Carregando o jogo…</p>}>
          <LazyDyslexiaGame />
        </Suspense>
      )}

      {mode === "iced" && <>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={child} className={`snp-btn px-3 py-2 text-xs ${child ? "snp-btn--grass" : "snp-btn--paper"}`} onClick={() => setChild((v) => !v)}>{child ? "Voltar ao examinador" : "Tela da criança"}</button>
        <button type="button" className="snp-btn snp-btn--sky px-3 py-2 text-xs" onClick={() => setPhase("mapa")}>Mapa</button>
        <ol className="flex flex-wrap gap-1" aria-label="Trilha">
          {WORLDS.map((w, i) => (
            <li
              key={w.id}
              aria-current={phase === w.id ? "step" : undefined}
              title={`${i + 1}. ${w.nome}${s.done[w.id] ? " · concluído" : ""}`}
              className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--snp-ink-fixed)] text-[10px] font-black ${s.done[w.id] ? "bg-[var(--snp-grass)]" : phase === w.id ? "bg-[var(--snp-sun)]" : "bg-white"}`}
            >
              <span aria-hidden="true">{s.done[w.id] ? "★" : i + 1}</span>
              <span className="sr-only">{w.nome}{s.done[w.id] ? " concluído" : ""}</span>
            </li>
          ))}
        </ol>
      </div>

      {phase === "mapa" && (
        <ol className="grid gap-2">
          {WORLDS.map((w, i) => (
            <li key={w.id}>
              <button type="button" className="snp-option flex w-full items-center gap-3 bg-[var(--snp-paper-fixed)] p-3 text-left" onClick={() => { setPhase(w.id); setCursor(0); }}>
                <span className="text-2xl">{s.done[w.id] ? "★" : w.emoji}</span>
                <span><strong className="snp-pixel text-xs">{i + 1}. {w.nome}</strong><br /><small>{w.fala}</small></span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {phase === "transicao" && (
        <section className="snp-panel snp-scanlines snp-panel--sky p-6 text-center">
          <div className="snp-float text-6xl">{WORLDS[nextWorld]?.emoji}</div>
          <h2 className="snp-pixel text-2xl">{WORLDS[nextWorld]?.nome}</h2>
          <p className="font-bold">{WORLDS[nextWorld]?.fala}</p>
          <button type="button" className="snp-btn snp-btn--sun mt-4 px-6 py-3" onClick={() => setPhase(WORLDS[nextWorld].id)}>Entrar na fase</button>
        </section>
      )}

      {phase === "portao" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Portão</h2>
          {([["nome", "Nome completo"], ["data", "Data da aplicação"], ["nasc", "Nascimento"], ["idade", "Idade (anos)"], ["escola", "Tipo de escola"], ["anosEsc", "Escolarização formal (anos)"], ["examinador", "Examinador"]] as const).map(([k, lab]) => (
            <label key={k} className="grid text-sm font-bold">{lab}<input
              className="mt-1 rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1"
              data-testid={`iced-gate-${k}`}
              type={k === "data" || k === "nasc" ? "date" : "text"}
              inputMode={k === "idade" || k === "anosEsc" ? "numeric" : undefined}
              placeholder={k === "idade" ? "informe a idade" : undefined}
              value={s[k as GateField]}
              aria-describedby={k === "idade" && s.idadeLegadaPendente ? "iced-idade-legado" : undefined}
              onChange={(e) => {
                const value = e.target.value;
                setS((prev) => k === "idade"
                  ? { ...prev, idade: value, idadeInformada: !!value.trim(), idadeLegadaPendente: prev.idadeLegadaPendente && !value.trim() }
                  : { ...prev, [k]: value });
              }}
            /></label>
          ))}
          {s.idadeLegadaPendente && <p id="iced-idade-legado" data-testid="iced-idade-legado" className="text-xs font-bold" role="note">O rascunho antigo trazia 8 anos, que era o padrão do formulário. Confira e digite a idade correta. As outras respostas foram mantidas.</p>}
          {!s.idade.trim() && <p className="text-xs font-bold" role="note" data-testid="iced-idade-ausente">Idade não informada: o registro sai como “idade não informada” até você preencher.</p>}
          <label className="grid text-sm font-bold">Ano escolar
            <select className="mt-1 rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.ano} onChange={(e) => setS({ ...s, ano: e.target.value as typeof s.ano })}>
              <option value="">escolher</option><option value="2">2º</option><option value="3">3º</option><option value="outro">outro</option>
            </select>
          </label>
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("portao", "escudo")}>Escudo</button>
        </section>
      )}

      {phase === "escudo" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Bloco 0</h2>
          <p className="text-sm font-semibold">Branco não é “não”.</p>
          {CONTROL.map(([k, lab]) => (
            <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 font-bold">{lab}</span>
              {(["sim", "nao", "nv"] as Tri[]).map((v) => <button type="button" key={v} aria-pressed={s.controle[k] === v} className={`snp-chip ${s.controle[k] === v ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => setS({ ...s, controle: { ...s.controle, [k]: v } })}>{v === "nv" ? "não verificado" : v}</button>)}
            </div>
          ))}
          {result.controlesSemResposta.length > 0 && <p className="rounded-xl border-[3px] border-[var(--snp-sun)] bg-[var(--snp-sun-tint)] p-2 text-sm font-bold" role="status">Sem resposta “sim” ou “não”: {result.controlesSemResposta.join("; ")}.</p>}
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("escudo", "palavras")}>Vila das Palavras</button>
        </section>
      )}

      {phase === "palavras" && (
        <section className="snp-panel p-4 text-center">
          {cursor < 20 ? <>
            <p className="snp-pixel text-xs">{cursor + 1}/20 · lista {WORDS[cursor][1]}</p>
            <p className="my-3 text-5xl font-black">{WORDS[cursor][0]}</p>
            {!child && <input className="w-full rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" placeholder="produção / tipo" value={s.palavras[cursor].prod} onChange={(e) => { const palavras = s.palavras.slice(); palavras[cursor] = { ...palavras[cursor], prod: e.target.value }; setS({ ...s, palavras }); }} />}
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" className="snp-btn snp-btn--grass px-4 py-2" onClick={() => { const palavras = s.palavras.slice(); palavras[cursor] = { ...palavras[cursor], ok: true, err: false }; setS({ ...s, palavras }); setCursor(cursor + 1); }}>Certo</button>
              <button type="button" className="snp-btn snp-btn--berry px-4 py-2" onClick={() => { const palavras = s.palavras.slice(); palavras[cursor] = { ...palavras[cursor], ok: false, err: true }; setS({ ...s, palavras }); setCursor(cursor + 1); }}>Erro fonológico</button>
            </div>
          </> : <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("palavras", "pseudo")}>Floresta inventada</button>}
        </section>
      )}

      {phase === "pseudo" && (
        <section className="snp-panel p-4 text-center">
          {cursor < 16 ? <>
            <p className="snp-pixel text-xs">{cursor + 1}/16</p>
            <p className="my-3 text-5xl font-black">{PSEUDO[cursor]}</p>
            <p className="text-sm font-bold">Estas não são palavras de verdade.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" className="snp-btn snp-btn--grass px-4 py-2" onClick={() => { const pseudo = s.pseudo.slice(); pseudo[cursor] = { ...pseudo[cursor], ok: true, err: false }; setS({ ...s, pseudo }); setCursor(cursor + 1); }}>Certo</button>
              <button type="button" className="snp-btn snp-btn--berry px-4 py-2" onClick={() => { const pseudo = s.pseudo.slice(); pseudo[cursor] = { ...pseudo[cursor], ok: false, err: true }; setS({ ...s, pseudo }); setCursor(cursor + 1); }}>Erro</button>
              <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => { const pseudo = s.pseudo.slice(); pseudo[cursor] = { ...pseudo[cursor], lex: !pseudo[cursor].lex, ok: false, err: true }; setS({ ...s, pseudo }); }}>Lexicalizou</button>
            </div>
          </> : <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("pseudo", "fluencia")}>Corrida do parque</button>}
        </section>
      )}

      {phase === "fluencia" && (
        <section className="snp-panel p-4">
          <h2 className="snp-pixel text-base">O passeio · {ICED_FLUENCY_WORD_COUNT}</h2>
          <p className="text-sm font-semibold">{child ? "Leia em voz alta, do começo, no seu ritmo." : "Toque a última palavra lida. Palavras corretas por minuto = lidas − erros em 60 s."}</p>
          <p className="mt-2 leading-7">{words.map((w, i) => <button type="button" key={i} className={`drx-word ${i < s.flu.lidas ? "read" : ""}`} onClick={() => setS({ ...s, flu: { ...s.flu, lidas: i + 1 } })}>{w} </button>)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="snp-btn snp-btn--sun px-3 py-2" disabled={running} onClick={() => {
              setSecs(0);
              setS((prev) => ({ ...prev, flu: { tempo: 0, lidas: 0, erros: 0 }, done: { ...prev.done, fluencia: false } }));
              setRunning(true);
            }}>{running ? `${secs} s` : "Iniciar 60 s"}</button>
            <button type="button" className="snp-btn snp-btn--paper px-3 py-2" disabled={!running} onClick={() => { setRunning(false); setS((prev) => ({ ...prev, flu: { ...prev.flu, tempo: Math.min(secs, 60) } })); }}>Parar</button>
          </div>
          <label className="mt-2 grid text-sm font-bold">Erros<input type="number" min={0} className="rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.flu.erros} onChange={(e) => setS({ ...s, flu: { ...s.flu, erros: Math.max(0, Number(e.target.value) || 0) } })} /></label>
          <p className="text-sm font-black">Palavras corretas/min {fluencyRate ?? "—"} · ano {s.ano || "não escolhido"}</p>
          {!running && s.flu.tempo > 0 && fluencyRate == null && (
            <p role="status" className="text-sm font-semibold">Amostra incompleta, sem cálculo de fluência. Tempo e marcações mantidos.</p>
          )}
          <button type="button" disabled={running} className="snp-btn snp-btn--sun mt-2 px-4 py-2" onClick={() => stamp("fluencia", "ditado")}>Caverna do ditado</button>
        </section>
      )}

      {phase === "ditado" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Ditado</h2>
          <p className="text-sm">F = fonológico. O = regra, não pontua aos 8 anos.</p>
          {DITADO.map(([alvo, frase], i) => (
            <div key={alvo} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-40 font-bold">{alvo}</span>
              <input className="min-w-28 flex-1 rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.ditado[i].grafia} placeholder={frase} onChange={(e) => { const ditado = s.ditado.slice(); ditado[i] = { ...ditado[i], grafia: e.target.value }; setS({ ...s, ditado }); }} />
              <button type="button" aria-pressed={s.ditado[i].f} className={`snp-chip ${s.ditado[i].f ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => { const ditado = s.ditado.slice(); ditado[i] = { ...ditado[i], f: !ditado[i].f }; setS({ ...s, ditado }); }}>F</button>
              <button type="button" aria-pressed={s.ditado[i].o} className={`snp-chip ${s.ditado[i].o ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => { const ditado = s.ditado.slice(); ditado[i] = { ...ditado[i], o: !ditado[i].o }; setS({ ...s, ditado }); }}>O</button>
            </div>
          ))}
          {DITADO_PSEUDO.slice(0, s.ditadoP.length).map((alvo, i) => (
            <div key={alvo} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-24 font-bold">{alvo}</span>
              <input className="min-w-28 flex-1 rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.ditadoP[i].grafia} onChange={(e) => { const ditadoP = s.ditadoP.slice(); ditadoP[i] = { ...ditadoP[i], grafia: e.target.value }; setS({ ...s, ditadoP }); }} />
              <button type="button" aria-pressed={s.ditadoP[i].ok} className={`snp-chip ${s.ditadoP[i].ok ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => { const ditadoP = s.ditadoP.slice(); ditadoP[i] = { ...ditadoP[i], ok: !ditadoP[i].ok }; setS({ ...s, ditadoP }); }}>certa</button>
            </div>
          ))}
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("ditado", "sons")}>Templo dos sons</button>
        </section>
      )}

      {phase === "sons" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Sons</h2>
          {CF.map((item, i) => (
            <div key={item.cmd} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 font-bold">{"exemplo" in item && item.exemplo ? `Ex.: ${item.exemplo}. ` : ""}{item.cmd} → {item.esp}</span>
              <button type="button" aria-pressed={s.cf[i].ok} className={`snp-chip ${s.cf[i].ok ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => { const cf = s.cf.slice(); cf[i] = { ok: true, err: false }; setS({ ...s, cf }); }}>certo</button>
              <button type="button" aria-pressed={s.cf[i].err} className={`snp-chip ${s.cf[i].err ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => { const cf = s.cf.slice(); cf[i] = { ok: false, err: true }; setS({ ...s, cf }); }}>erro</button>
            </div>
          ))}
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("sons", "formas")}>Arena das formas</button>
        </section>
      )}

      {phase === "formas" && (
        <section className="snp-panel p-4">
          <h2 className="snp-pixel text-base">Formas · 40</h2>
          <p className="text-sm font-semibold">Treino fora do cronômetro. Forma, não cor.</p>
          <div className="drx-shapes my-3">{RAN.map((sh, i) => <i key={i} data-s={sh} />)}</div>
          <label className="grid text-sm font-bold">Tempo (s)<input type="number" min={0} className="rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.ran.seg} onChange={(e) => setS({ ...s, ran: { ...s.ran, seg: Math.max(0, Number(e.target.value) || 0) } })} /></label>
          <label className="grid text-sm font-bold">Erros<input type="number" min={0} className="rounded-xl border-[3px] border-[var(--snp-ink-fixed)] px-2 py-1" value={s.ran.erros} onChange={(e) => setS({ ...s, ran: { ...s.ran, erros: Math.max(0, Number(e.target.value) || 0) } })} /></label>
          <button type="button" className="snp-btn snp-btn--sun mt-2 px-4 py-2" onClick={() => stamp("formas", "familia")}>Árvore</button>
        </section>
      )}

      {phase === "familia" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">1º grau</h2>
          <p className="text-sm">Primo, tio e avô não pontuam. “Não sei” não zera.</p>
          {(["pai", "mae", "irmao"] as const).map((k) => (
            <div key={k} className="flex flex-wrap gap-2 text-sm">
              <span className="w-16 font-bold">{k}</span>
              {(["sim", "nao", "nv"] as Tri[]).map((v) => <button type="button" key={v} aria-pressed={s.fam[k] === v} className={`snp-chip ${s.fam[k] === v ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => setS({ ...s, fam: { ...s.fam, [k]: v } })}>{v}</button>)}
            </div>
          ))}
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("familia", "ponte")}>Ponte</button>
        </section>
      )}

      {phase === "ponte" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Persistência</h2>
          <p className="text-sm">Os quatro precisam ser sim. Zero não é ausência de transtorno.</p>
          {[["a", "Intervenção estruturada"], ["b", "Duração ≥ 3 meses"], ["c", "Frequência ≥ 1×/semana"], ["d", "Dificuldade desproporcional ao ganho"]].map(([k, lab]) => (
            <div key={k} className="flex flex-wrap gap-2 text-sm">
              <span className="min-w-0 flex-1 font-bold">{lab}</span>
              {(["sim", "nao", "nv"] as Tri[]).map((v) => <button type="button" key={v} aria-pressed={s.pers[k as PersistenceField] === v} className={`snp-chip ${s.pers[k as PersistenceField] === v ? "bg-[var(--snp-sun)]" : ""}`} onClick={() => setS({ ...s, pers: { ...s.pers, [k]: v } })}>{v}</button>)}
            </div>
          ))}
          <textarea className="w-full rounded-xl border-[3px] border-[var(--snp-ink-fixed)] p-2" placeholder="qual, com quem, tempo, progresso" value={s.pers.nota} onChange={(e) => setS({ ...s, pers: { ...s.pers, nota: e.target.value } })} />
          <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => stamp("ponte", "tesouro")}>Tesouro</button>
        </section>
      )}

      {phase === "tesouro" && (
        <section className="snp-panel space-y-2 p-4">
          <h2 className="snp-pixel text-base">Registro da aplicação</h2>
          {result.controlesSemResposta.length > 0 && <p className="rounded-xl border-[3px] border-[var(--snp-sun)] bg-[var(--snp-sun-tint)] p-2 text-sm font-bold">Bloco 0 sem resposta “sim” ou “não”: {result.controlesSemResposta.join("; ")}.</p>}
          <p className="text-[11px] font-semibold opacity-80" data-testid="iced-provenance">{DESCRIPTIVE_NOTICE}</p>
          <ul className="space-y-1 text-sm">{result.dominios.map((d) => <li key={d.id}><b>{d.nome}:</b> {d.medida}</li>)}</ul>
          <textarea className="w-full rounded-xl border-[3px] border-[var(--snp-ink-fixed)] p-2" placeholder="Fenômeno observado" value={s.fenomeno} onChange={(e) => setS({ ...s, fenomeno: e.target.value })} />
          <textarea className="mt-2 w-full rounded-xl border-[3px] border-[var(--snp-ink-fixed)] p-2" data-testid="iced-observacoes" aria-label="Observações do examinador (reação da criança, mediação, condições)" placeholder="Observações do examinador: reação da criança, mediação/ajuda, condições do ambiente" maxLength={ICED_OBSERVATIONS_MAX} value={s.observacoes ?? ""} onChange={(e) => setS({ ...s, observacoes: e.target.value.slice(0, ICED_OBSERVATIONS_MAX) })} />
          <p className="text-sm leading-relaxed">{result.frase}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="snp-btn snp-btn--sky px-4 py-2" onClick={() => void copyText(result.frase, "Devolução")}>Copiar devolução</button>
            <button type="button" className="snp-btn snp-btn--sky px-4 py-2" onClick={() => void copyText(buildIcedSummary(s, result, formatClinicalDateTime(new Date())), "Resumo")}>Copiar resumo</button>
            <button type="button" className="snp-btn snp-btn--paper px-4 py-2" onClick={() => void copyText(buildIcedFullRecord(s, result, formatClinicalDateTime(new Date())), "Registro completo")}>Copiar registro completo</button>
            <button type="button" className="snp-btn snp-btn--sun px-4 py-2" onClick={() => void exportPdf()}>Baixar PDF</button>
          </div>
          <Suspense fallback={<p className="text-xs font-bold opacity-70" role="status">Carregando salvar no prontuário…</p>}>
            <LazySaveToPatient
              scaleName="ICED-8 — dyslexia risk"
              responses={icedResponseItems(s, result)}
              patientAge={icedPatientAge(s.idade)}
              applicationDate={parseTypedApplicationDate(s.data) ?? undefined}
              instrumentVersion={ICED_VERSION}
              onSaved={() => setSavedPatient(true)}
            />
          </Suspense>
          <button type="button" className="snp-btn snp-btn--paper px-4 py-2" onClick={newApplication}>Nova aplicação</button>
          {savedPatient && <p className="text-xs font-bold opacity-70" role="status">Salvo no prontuário. "Nova aplicação" libera a tela sem aviso.</p>}
          <p className="text-xs font-bold opacity-70">Fora do registro: compreensão isolada, TDAH, TDL, TEA, ansiedade, inteligência, matemática, motivação. {DESCRIPTIVE_NOTICE}</p>
        </section>
      )}
      </>}
    </div>
  );
}
