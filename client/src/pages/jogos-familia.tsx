/**
 * Versão para os pais do Modo Fácil objetivo (Sonda 10 e OBS-10).
 *
 * Mesmos itens, mesma ordem e mesmo toque da versão da equipe: a tarefa da
 * criança não muda. Muda só o que o adulto vê: orientação "Antes de começar"
 * em linguagem simples e um resultado sem certo/errado, sem contagem de
 * acertos e sem resposta esperada. Quem confere é o médico.
 *
 * As versões originais (/testes-diretos e /avaliacao-pre-consulta-faixa-etaria)
 * continuam intactas. Nada é salvo: sem nome, sem envio, sem gravação.
 */
import { useMemo, useState } from "react";
import EasyGame from "@/components/jogo-facil/EasyGame";
import { buildObjectiveSteps } from "@/components/jogo-facil/ObjectiveStep";
import { OBJECTIVE_MAX_YEARS, objectiveBandForYears, type ObjectiveTool } from "@/components/jogo-facil/objectiveBank";

/** Idade mínima da versão para os pais (anos completos). */
export const FAMILY_MIN_YEARS = 2;
export const FAMILY_MAX_YEARS = OBJECTIVE_MAX_YEARS;

export interface FamilyGameOption {
  tool: ObjectiveTool;
  title: string;
  what: string;
}
export const FAMILY_GAMES: readonly FamilyGameOption[] = [
  { tool: "sonda", title: "Sonda 10 · versão para os pais", what: "10 perguntas curtas na tela, com figuras, letras, leitura, escrita e números, conforme a idade." },
  { tool: "obs10", title: "OBS-10 · versão para os pais", what: "Outras 10 perguntas curtas na tela, do mesmo tipo, conforme a idade." },
];

export const FAMILY_BRIEF = {
  duration: "Cerca de 10 minutos.",
  device: "Tablet ou celular, com som e notificações desligados.",
  prepare: [
    "Escolha um lugar calmo, com a criança sentada à mesa.",
    "Deixe o aparelho carregado e no modo não perturbe.",
    "Leia esta página antes de chamar a criança.",
  ],
  doList: [
    "Leia a pergunta em voz alta, do jeito que está escrita, se a criança ainda não lê ou pedir.",
    "Deixe a criança tocar sozinha na resposta que ela escolher.",
    "Toque em Próximo para seguir para a pergunta seguinte.",
  ],
  dontList: [
    "Não ajude, não aponte e não dê dica.",
    "Não diga se a resposta foi certa ou errada.",
    "Não repita o jogo para treinar, nem antes nem depois da consulta.",
  ],
  pauseAndExit: "Se a criança cansar ou não quiser, pare. Use Pular para a pergunta que ficar sem resposta. Sair da página apaga tudo.",
  after: "No fim, entregue o aparelho ao adulto. Segure o botão para ver o resultado, copie ou baixe e leve à consulta. O médico confere e explica.",
} as const;

export function parseFamilyYears(value: string): number | null {
  if (!/^\d{1,2}$/.test(value.trim())) return null;
  const years = Number(value);
  return years >= FAMILY_MIN_YEARS && years <= FAMILY_MAX_YEARS && objectiveBandForYears(years) ? years : null;
}

function FamilyBrief() {
  return (
    <section data-testid="jogos-familia-brief" aria-labelledby="jogos-familia-brief-title" className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
      <h2 id="jogos-familia-brief-title" className="text-xl font-black">Antes de começar</h2>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-bold">Quem conduz</dt><dd>Um adulto da família, ao lado da criança.</dd></div>
        <div><dt className="font-bold">Tempo</dt><dd>{FAMILY_BRIEF.duration}</dd></div>
        <div className="sm:col-span-2"><dt className="font-bold">Aparelho</dt><dd>{FAMILY_BRIEF.device}</dd></div>
      </dl>
      <h3 className="mt-4 font-bold">Prepare em até 3 passos</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">{FAMILY_BRIEF.prepare.map((t) => <li key={t}>{t}</li>)}</ol>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><h3 className="font-bold">Faça</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{FAMILY_BRIEF.doList.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div><h3 className="font-bold">Não faça</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{FAMILY_BRIEF.dontList.map((t) => <li key={t}>{t}</li>)}</ul></div>
      </div>
      <h3 className="mt-4 font-bold">Pausa e saída</h3>
      <p className="text-sm">{FAMILY_BRIEF.pauseAndExit}</p>
      <h3 className="mt-4 font-bold">Depois</h3>
      <p className="text-sm">{FAMILY_BRIEF.after}</p>
    </section>
  );
}

export default function JogosFamiliaPage() {
  const [tool, setTool] = useState<ObjectiveTool | null>(null);
  const [yearsText, setYearsText] = useState("");
  const [started, setStarted] = useState(false);
  const years = parseFamilyYears(yearsText);
  const game = FAMILY_GAMES.find((g) => g.tool === tool);
  const steps = useMemo(() => (tool && years !== null ? buildObjectiveSteps(tool, years, "jogos-familia-game") : []), [tool, years]);

  return (
    <div data-testid="jogos-familia" className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Versão para os pais</p>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Joguinhos para fazer em casa</h1>
        <p className="mt-1 text-sm text-muted-foreground">As mesmas perguntas que a equipe usa, com orientação para a família. Nada é salvo nem enviado.</p>
      </header>

      {!started && (
        <>
          <FamilyBrief />
          <section aria-labelledby="jogos-familia-setup-title" className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
            <h2 id="jogos-familia-setup-title" className="text-xl font-black">Escolha o jogo e a idade</h2>
            <fieldset className="mt-3 space-y-2">
              <legend className="text-sm font-bold">Jogo indicado pelo médico</legend>
              {FAMILY_GAMES.map((g) => (
                <label key={g.tool} className="flex cursor-pointer items-start gap-3 rounded-2xl border p-3 has-[:checked]:border-primary">
                  <input type="radio" name="jogos-familia-tool" value={g.tool} checked={tool === g.tool} onChange={() => setTool(g.tool)} className="mt-1" data-testid={`jogos-familia-tool-${g.tool}`} />
                  <span><span className="block font-bold">{g.title}</span><span className="block text-sm text-muted-foreground">{g.what}</span></span>
                </label>
              ))}
            </fieldset>
            <label className="mt-4 block text-sm font-bold">
              Idade da criança em anos completos
              <input type="number" inputMode="numeric" min={FAMILY_MIN_YEARS} max={FAMILY_MAX_YEARS} value={yearsText} onChange={(e) => setYearsText(e.target.value)} data-testid="jogos-familia-years" className="mt-1 block w-32 rounded-xl border bg-background px-3 py-2 text-base" />
            </label>
            {yearsText !== "" && years === null && <p role="alert" className="mt-2 text-sm font-semibold text-amber-800 dark:text-amber-200">Informe a idade em anos completos, de {FAMILY_MIN_YEARS} a {FAMILY_MAX_YEARS}.</p>}
            <p className="mt-3 text-xs text-muted-foreground">Não precisa digitar o nome da criança.</p>
            <button
              type="button"
              data-testid="jogos-familia-start"
              disabled={!game || years === null || steps.length === 0}
              onClick={() => setStarted(true)}
              className="mt-4 min-h-12 rounded-2xl bg-primary px-5 font-black text-primary-foreground disabled:opacity-50"
            >
              Li a orientação, chamar a criança
            </button>
          </section>
        </>
      )}

      {started && game && years !== null && (
        <EasyGame
          testid="jogos-familia-game"
          title={game.title}
          ageLabel={`${years} anos`}
          nature=""
          steps={steps}
          objective
          audience="familia"
          onRestart={() => { setStarted(false); setTool(null); setYearsText(""); }}
        />
      )}
    </div>
  );
}
