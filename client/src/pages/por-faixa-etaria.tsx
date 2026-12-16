/**
 * Por Faixa Etária — ditado e leitura, 5 a 19 anos. Reaproveita o banco e as
 * telas dos Testes Cognitivos por Faixa Etária (features/cognitive-age), sem
 * duplicar conteúdo clínico.
 *
 * Verdade clínica: registro descritivo por item, classificado pelo aplicador na
 * revisão. Nunca escore, percentil, idade equivalente, ponto de corte ou
 * diagnóstico. A vista da criança é neutra: não mostra gabarito, classificação
 * nem contagem. A revisão do aplicador é uma tela própria, aberta de forma
 * explícita, com retorno explícito à vista infantil.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ClinicalReport } from "@/components/ClinicalReport";
import { SaveToPatient } from "@/components/SaveToPatient";
import { BrandMark } from "@/components/BrandAssets";
import { ListenButton } from "@/components/aventura";
import { celebrate } from "@/lib/confetti";
import { softSuccess, softWhoosh } from "@/lib/softSounds";
import { useAuth } from "@/contexts/AuthContext";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { ageProfileLabel, domainLabel, itemsFor, type CognitiveDomain, type CognitiveItem } from "@/features/cognitive-age/bank";
import { BuildBody, SayBody, TapBody, expectedText } from "@/features/cognitive-age/screens";
import { BLOCK_DOMAINS, MAX_AGE, MIN_AGE, isValidAge } from "@/features/reading-dictation-age/config";
import {
  OUTCOMES,
  OUTCOME_LABELS,
  canConcludeReview,
  childFeedbackFor,
  hasSessionProgress,
  summarizeRecords,
  type ItemRecord,
  type Outcome,
} from "@/features/reading-dictation-age/session";
import { ChevronRight, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { FamilyActivityBriefFor } from "@/components/family/FamilyActivityBrief";

interface BlockMeta {
  domain: CognitiveDomain;
  title: string;
  doneLabel: string;
  emoji: string;
  blurb: string;
  surface: string;
  accent: string;
}

const BLOCKS: BlockMeta[] = [
  {
    domain: BLOCK_DOMAINS[0],
    title: "Leitura",
    doneLabel: "Leitura concluída",
    emoji: "📖",
    blurb: "A criança lê em voz alta ou fala. O aplicador registra a resposta e a classifica depois, na revisão.",
    surface: "from-sky-300/40 via-cyan-100/60 to-background dark:from-sky-900/40 dark:via-sky-950/30",
    accent: "text-sky-700 dark:text-sky-300",
  },
  {
    domain: BLOCK_DOMAINS[1],
    title: "Ditado e escrita",
    doneLabel: "Ditado e escrita concluído",
    emoji: "✏️",
    blurb: "A criança monta a palavra ditada com as letras. O aplicador classifica a resposta depois, na revisão.",
    surface: "from-amber-300/40 via-orange-100/60 to-background dark:from-amber-900/40 dark:via-amber-950/30",
    accent: "text-amber-700 dark:text-amber-300",
  },
];

const NATURE =
  "REGISTRO DESCRITIVO — NÃO É ESCORE, PERCENTIL, IDADE EQUIVALENTE NEM DIAGNÓSTICO. Questionário interno autoral (mesmo banco dos Testes Cognitivos por Faixa Etária); não substitui avaliação psicométrica formal. Leitura e conclusão pertencem ao médico.";

const LEAVE_PROMPT = "Sair apaga as respostas desta sessão. Deseja sair mesmo assim?";
const RESTART_PROMPT = "Reiniciar apaga as respostas desta sessão. Deseja continuar?";
const CHANGE_AGE_PROMPT = "Trocar a idade apaga as respostas desta sessão. Deseja continuar?";

/** Só a navegação para fora desta tela com progresso pede confirmação. */
const leavesThisPage = (href: string, current: string, invalid?: boolean) => !invalid && new URL(href, current).href !== current;

type View = "crianca" | "revisao" | "registro";

interface BlockRun {
  meta: BlockMeta;
  items: CognitiveItem[];
  records: ItemRecord[];
  /** Item apresentado agora; igual ao total quando todas as respostas foram dadas. */
  index: number;
  validated: boolean;
}

function newRuns(age: number): BlockRun[] {
  return BLOCKS.map(meta => {
    const items = itemsFor(age, meta.domain);
    return {
      meta,
      items,
      records: items.map(item => ({ id: item.id, kind: item.kind, touch: null, spoken: false, outcome: null })),
      index: 0,
      validated: false,
    };
  });
}

/** Texto do que foi registrado na tela, sem classificação. */
function recordedText(record: ItemRecord): string {
  if (record.touch !== null) return `toque: ${record.touch}`;
  if (record.spoken) return "fala registrada pelo aplicador";
  return "sem registro";
}

export default function PorFaixaEtariaPage() {
  const { user, accessMode, isAuthenticated } = useAuth();
  // Troca de conta ou de sessão invalida a sessão sem perguntar: não é uma escolha do aplicador.
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, getAuthSessionEpoch()]);
  return <SessaoDitado key={scope} />;
}

function SessaoDitado() {
  const [ageInput, setAgeInput] = useState("");
  const [applied, setApplied] = useState<number | null>(null);
  const [runs, setRuns] = useState<BlockRun[]>([]);
  const [current, setCurrent] = useState(0);
  const [view, setView] = useState<View>("crianca");
  const celebratedRef = useRef(false);

  const progress = hasSessionProgress(runs);
  useSondaExitGuard(progress, LEAVE_PROMPT, leavesThisPage);

  const allValidated = runs.length > 0 && runs.every(run => run.validated);
  useEffect(() => {
    if (allValidated && !celebratedRef.current) {
      celebratedRef.current = true;
      celebrate();
    }
    if (!allValidated) celebratedRef.current = false;
  }, [allValidated]);

  const typedAge = parseInt(ageInput, 10);
  const validAge = isValidAge(typedAge);
  const run = runs[current] as BlockRun | undefined;

  function start(age: number) {
    setApplied(age);
    setRuns(newRuns(age));
    setCurrent(0);
    setView("crianca");
  }

  function restart() {
    if (applied === null) return;
    if (progress && !window.confirm(RESTART_PROMPT)) return;
    start(applied);
  }

  function changeAge() {
    if (progress && !window.confirm(CHANGE_AGE_PROMPT)) return;
    setApplied(null);
    setRuns([]);
    setCurrent(0);
    setView("crianca");
  }

  function updateRun(change: (target: BlockRun) => BlockRun) {
    setRuns(previous => previous.map((target, position) => (position === current ? change(target) : target)));
  }

  function answer(patch: Partial<ItemRecord>) {
    updateRun(target => ({
      ...target,
      records: target.records.map((record, position) => (position === target.index ? { ...record, ...patch } : record)),
    }));
  }

  function advance() {
    softWhoosh();
    updateRun(target => ({ ...target, index: target.index + 1 }));
  }

  function classify(position: number, outcome: Outcome | null) {
    updateRun(target => ({
      ...target,
      records: target.records.map((record, index) => (index === position ? { ...record, outcome } : record)),
    }));
  }

  function concludeReview() {
    softSuccess();
    updateRun(target => ({ ...target, validated: true }));
    setView("crianca");
  }

  function nextBlock() {
    softWhoosh();
    setCurrent(position => Math.min(position + 1, runs.length - 1));
  }

  return (
    <div className="space-y-5 pb-8">
      <FamilyActivityBriefFor id="ditado-leitura" />
      <header className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-sky-500/[0.08] via-card/70 to-amber-500/[0.07] p-5 shadow-sm backdrop-blur sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gradient-to-br from-sky-400/25 to-amber-400/10 blur-3xl" />
        <div className="relative flex items-start gap-3">
          <BrandMark size="md" />
          <div className="min-w-0 flex-1">
            <Badge className="mb-2 rounded-full bg-sky-100 text-sky-700 hover:bg-sky-100 dark:bg-sky-950 dark:text-sky-300">
              por faixa etária · {MIN_AGE}–{MAX_AGE} anos
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Por Faixa Etária</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Ditado e leitura no padrão de cada idade, de {MIN_AGE} a {MAX_AGE} anos: a criança lê em voz alta, responde sobre o texto e escreve a palavra ditada. Cada resposta é classificada pelo aplicador depois da aplicação, na revisão. A tela da criança não mostra certo ou errado. Triagem educativa — não substitui avaliação psicométrica formal.
            </p>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="idade-faixa" className="mb-1 block text-xs font-semibold text-muted-foreground">
              Idade da criança (anos)
            </label>
            <Input
              id="idade-faixa"
              inputMode="numeric"
              value={applied !== null ? String(applied) : ageInput}
              readOnly={applied !== null}
              onChange={e => setAgeInput(e.target.value.match(/^\d{0,2}/)?.[0] ?? "")}
              placeholder="ex.: 8"
              className="h-9 w-24"
            />
          </div>
          {applied === null ? (
            <Button size="sm" disabled={!validAge} className="gap-1.5" onClick={() => start(typedAge)}>
              <Play className="h-4 w-4" /> Começar
            </Button>
          ) : (
            <>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={changeAge}>
                Trocar idade
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={restart}>
                <RotateCcw className="h-4 w-4" /> Reiniciar
              </Button>
              <Badge className="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">{ageProfileLabel(applied)}</Badge>
            </>
          )}
        </div>
      </header>

      {applied === null && (
        <div className="space-y-2 rounded-3xl border border-dashed border-border p-8 text-center">
          <div className="text-4xl" aria-hidden="true">
            📖✏️
          </div>
          <p className="text-sm text-muted-foreground">
            Digite a idade ({MIN_AGE}–{MAX_AGE} anos) e toque em <strong>Começar</strong>. Primeiro o bloco de leitura, depois o de ditado e escrita.
          </p>
        </div>
      )}

      {applied !== null && view === "revisao" && run && (
        <ReviewPanel run={run} onClassify={classify} onConclude={concludeReview} onBack={() => setView("crianca")} />
      )}

      {applied !== null && view === "registro" && (
        <RegistryPanel runs={runs} age={applied} onBack={() => setView("crianca")} />
      )}

      {applied !== null && view === "crianca" && run && (
        <section className={`rounded-3xl border border-border/60 bg-gradient-to-br p-4 shadow-sm sm:p-6 ${run.meta.surface}`} aria-labelledby="active-block-title">
          <div className="mb-4 flex items-center gap-3">
            <span className="text-4xl" aria-hidden="true">
              {run.meta.emoji}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Bloco {current + 1} de {runs.length}
              </p>
              <h2 id="active-block-title" className={`text-xl font-black leading-tight sm:text-2xl ${run.meta.accent}`}>
                {run.meta.title}
              </h2>
              <p className="text-xs text-muted-foreground">{run.meta.blurb}</p>
            </div>
          </div>
          {run.validated ? (
            <BlockDone
              run={run}
              nextTitle={runs[current + 1]?.meta.title}
              onNext={nextBlock}
              onRegistry={() => setView("registro")}
            />
          ) : (
            <ItemStage
              run={run}
              age={applied}
              onTouch={value => answer({ touch: value })}
              onSpoken={() => answer({ spoken: true })}
              onAdvance={advance}
              onReview={() => setView("revisao")}
            />
          )}
        </section>
      )}
    </div>
  );
}

// ─────────────────────────────── item apresentado à criança ───────────────────────────────
function ItemStage({
  run,
  age,
  onTouch,
  onSpoken,
  onAdvance,
  onReview,
}: {
  run: BlockRun;
  age: number;
  onTouch: (value: string) => void;
  onSpoken: () => void;
  onAdvance: () => void;
  onReview: () => void;
}) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const total = run.items.length;
  const item = run.items[run.index] as CognitiveItem | undefined;
  const record = run.records[run.index] as ItemRecord | undefined;
  const answered = record !== undefined && (record.touch !== null || record.spoken);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered, run.index]);

  if (!item || !record) {
    return (
      <div className="space-y-3 rounded-2xl border border-dashed p-5 text-center" role="status">
        <p className="text-sm font-semibold">Respostas guardadas. Aguardando a revisão do aplicador.</p>
        <Button size="lg" className="rounded-2xl font-black" onClick={onReview}>
          Abrir revisão do aplicador
        </Button>
      </div>
    );
  }

  const isLast = run.index + 1 >= total;
  const feedback = childFeedbackFor(record);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ol className="flex flex-wrap items-center gap-1.5" aria-label={`Item ${run.index + 1} de ${total}`}>
          {run.items.map((_, position) => {
            const state = position < run.index ? "done" : position === run.index ? "now" : "next";
            return (
              <li
                key={position}
                aria-hidden="true"
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black transition ${
                  state === "done" ? "bg-amber-300 text-amber-950" : state === "now" ? "bg-primary text-primary-foreground ring-4 ring-primary/25" : "bg-muted text-muted-foreground"
                }`}
              >
                {state === "done" ? "✓" : position + 1}
              </li>
            );
          })}
        </ol>
        <Badge variant="outline" className="text-[11px]">
          Item {run.index + 1} de {total}
        </Badge>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-background/80 p-5 shadow-sm sm:p-6">
        <span className="pointer-events-none absolute -right-3 -top-3 text-6xl opacity-15" aria-hidden="true">
          {run.meta.emoji}
        </span>
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          {domainLabel(run.meta.domain, age)} · {item.kind === "say" ? "a criança responde falando" : item.kind === "build" ? "a criança monta com as letras" : "a criança toca na resposta"}
        </p>
        <p className="relative mt-1 whitespace-pre-line text-base font-semibold leading-relaxed text-foreground sm:text-lg">{item.say}</p>
        <ListenButton text={item.say} className="relative mt-3" />
      </div>

      {item.kind === "tap" && <TapBody key={item.id} item={item} selected={record.touch} onPick={onTouch} />}
      {item.kind === "build" && <BuildBody key={item.id} item={item} onDone={placed => onTouch(placed.join(""))} />}
      {item.kind === "build" && !item.show && (
        <details className="text-sm text-muted-foreground" data-testid="idade-dictation-word">
          <summary className="cursor-pointer font-semibold">Palavra a ditar (só o aplicador lê)</summary>
          <p className="mt-1">
            Fale a palavra <strong>{item.target.join("")}</strong> e deixe a criança montar.
          </p>
        </details>
      )}
      {item.kind === "say" && (
        <div className="space-y-3">
          <SayBody item={item} />
          <Button type="button" size="lg" disabled={answered} onClick={onSpoken} className="min-h-14 w-full rounded-3xl text-base font-black sm:w-auto">
            Registrar que a criança falou
          </Button>
        </div>
      )}

      {answered && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-3 dark:border-amber-700 dark:bg-amber-950/30" role="status">
          <span className="text-3xl" aria-hidden="true">
            {feedback.icon}
          </span>
          <span className="text-sm font-bold text-amber-950 dark:text-amber-100">{feedback.text}</span>
          <Button ref={nextRef} size="lg" className="ml-auto gap-1.5 rounded-2xl font-black" onClick={isLast ? onReview : onAdvance}>
            {isLast ? "Abrir revisão do aplicador" : "Próximo item"} <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────── bloco concluído (vista infantil, sem contagem) ───────────────────────────────
function BlockDone({ run, nextTitle, onNext, onRegistry }: { run: BlockRun; nextTitle?: string; onNext: () => void; onRegistry: () => void }) {
  return (
    <div role="status" className={`rounded-3xl border border-border/60 bg-gradient-to-br p-5 text-center shadow-sm sm:p-6 ${run.meta.surface}`}>
      <div className="text-5xl" aria-hidden="true">
        {run.meta.emoji}
      </div>
      <p className={`mt-2 text-lg font-black ${run.meta.accent}`}>{run.meta.doneLabel}</p>
      {nextTitle ? (
        <Button size="lg" className="mt-4 gap-1.5 rounded-2xl font-black" onClick={onNext}>
          Ir para {nextTitle} <ChevronRight className="h-4 w-4" />
        </Button>
      ) : (
        <p className="mt-3 text-sm font-semibold">Avaliação concluída.</p>
      )}
      <div className="mt-4">
        <Button variant="outline" className="gap-1.5 rounded-2xl" onClick={onRegistry}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Registro do aplicador
        </Button>
      </div>
    </div>
  );
}

// ─────────────────────────────── revisão do aplicador (gabarito; não é vista da criança) ───────────────────────────────
function ReviewPanel({
  run,
  onClassify,
  onConclude,
  onBack,
}: {
  run: BlockRun;
  onClassify: (position: number, outcome: Outcome | null) => void;
  onConclude: () => void;
  onBack: () => void;
}) {
  const ready = canConcludeReview(run.records);
  return (
    <section aria-label="Revisão do aplicador" className="space-y-4 rounded-3xl border border-border/60 bg-card p-4 shadow-sm sm:p-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Revisão do aplicador · {run.meta.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Esta tela mostra o gabarito: não deve ser vista pela criança. Classifique cada item pelo que foi observado. O toque na tela ainda não é registro validado.
        </p>
      </div>
      <ol className="space-y-3">
        {run.items.map((item, position) => {
          const record = run.records[position];
          const id = `classificacao-${run.meta.domain}-${position}`;
          return (
            <li key={item.id} className="space-y-2 rounded-2xl border border-border/60 p-3">
              <p className="text-sm font-semibold">Item {position + 1} · {item.say}</p>
              <p className="text-xs text-muted-foreground">
                Gabarito: <strong className="text-foreground">{expectedText(item)}</strong> · Registro: {recordedText(record)}
              </p>
              <label htmlFor={id} className="block text-xs font-semibold">
                Classificação do item {position + 1}
              </label>
              <select
                id={id}
                value={record.outcome ?? ""}
                onChange={event => onClassify(position, event.target.value === "" ? null : (event.target.value as Outcome))}
                className="min-h-11 w-full rounded-xl border bg-background px-3 text-sm"
              >
                <option value="">Escolha o desfecho</option>
                {OUTCOMES.map(outcome => (
                  <option key={outcome} value={outcome}>
                    {OUTCOME_LABELS[outcome]}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!ready} onClick={onConclude} className="rounded-2xl font-black">
          Concluir revisão
        </Button>
        <Button variant="outline" onClick={onBack} className="rounded-2xl">
          Voltar à vista infantil
        </Button>
      </div>
    </section>
  );
}

// ─────────────────────────────── registro do aplicador (contagens descritivas) ───────────────────────────────
function RegistryPanel({ runs, age, onBack }: { runs: BlockRun[]; age: number; onBack: () => void }) {
  const validated = runs.filter(run => run.validated);
  const totals = summarizeRecords(validated.flatMap(run => run.records));
  const pending = summarizeRecords(runs.flatMap(run => run.records)).pendentes;
  const reportItems = validated.flatMap(run =>
    run.items.map((item, position) => {
      const record = run.records[position];
      return {
        question: `[${run.meta.title}] ${item.say}`,
        answer: `${recordedText(record)} · desfecho: ${record.outcome ? OUTCOME_LABELS[record.outcome] : "pendente"} · esperado: ${expectedText(item)}`,
      };
    }),
  );
  return (
    <section aria-label="Registro do aplicador" className="space-y-4 rounded-3xl border border-border/60 bg-card p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">Registro do aplicador · {ageProfileLabel(age)}</h2>
        <Button variant="outline" onClick={onBack} className="rounded-2xl">
          Voltar à vista infantil
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{NATURE}</p>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p>Blocos validados: {validated.length} de {runs.length}</p>
        <p>Itens avaliados: {totals.avaliados}</p>
        <p>Acertos: {totals.acertos}</p>
        <p>Não acertos: {totals.naoAcertos}</p>
        <p>Ausências (fora do denominador): {totals.ausencias}</p>
        <p>Pendentes: {pending}</p>
      </div>
      {reportItems.length > 0 ? (
        <>
          <ClinicalReport
            scaleName="Por Faixa Etária · Ditado e Leitura"
            scaleFullName="Leitura em voz alta, compreensão de texto e ditado/escrita por faixa etária"
            items={reportItems}
            patientAge={ageProfileLabel(age)}
          />
          <SaveToPatient scaleName="Por Faixa Etária · Ditado e Leitura" responses={reportItems} patientAge={ageProfileLabel(age)} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhum bloco validado ainda.</p>
      )}
    </section>
  );
}
