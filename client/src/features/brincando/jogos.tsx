import { useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, Pause, Play, RotateCcw } from "lucide-react";
import {
  ACERTOS_PARA_TERMINAR,
  COLUNAS_MEMORIA,
  PARES_POR_FAIXA,
  PASSOS_RESPIRACAO,
  RODADAS_RESPIRACAO,
  formamPar,
  montarBaralho,
  montarParDeCenas,
  conferirToque,
  opcoesDaSequencia,
  proximoTique,
  sortearSequencia,
  tamanhoDaSequencia,
  type FaixaBrincando,
} from "./jogosLogica";

export type FimDeJogo = { titulo: string; frase: string };

const cartao =
  "rounded-[28px] border-[4px] border-[var(--kids-ink)] bg-white p-5 shadow-[7px_7px_0_var(--kids-ink)] md:p-8";
const pilula =
  "inline-flex min-h-11 items-center gap-2 rounded-full border-[3px] border-[var(--kids-ink)] bg-white px-4 py-2 text-sm font-extrabold shadow-[3px_3px_0_var(--kids-ink)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none disabled:opacity-60";

/** Jogo da memória de verdade: cartas viradas para baixo, achar os pares. */
export function JogoDaMemoria({
  faixa,
  cor,
  onFim,
}: {
  faixa: FaixaBrincando;
  cor: string;
  onFim: (fim: FimDeJogo) => void;
}) {
  const pares = PARES_POR_FAIXA[faixa];
  const [rodada, setRodada] = useState(0);
  const [baralho, setBaralho] = useState(() => montarBaralho(faixa));
  const [abertas, setAbertas] = useState<number[]>([]);
  const [achadas, setAchadas] = useState<Set<string>>(() => new Set());
  const [jogadas, setJogadas] = useState(0);
  const [recado, setRecado] = useState("Toque em duas cartas para encontrar um par.");

  useEffect(() => {
    if (abertas.length !== 2) return;
    const [a, b] = abertas;
    if (formamPar(baralho, a, b)) {
      const figura = baralho[a].figura;
      setAchadas((atual) => new Set(atual).add(figura));
      setRecado(`Achou o par ${figura}!`);
      setAbertas([]);
      return;
    }
    setRecado("Não formou par. Tente lembrar onde cada figura estava!");
    const t = window.setTimeout(() => setAbertas([]), 1000);
    return () => window.clearTimeout(t);
  }, [abertas, baralho]);

  useEffect(() => {
    if (achadas.size !== pares) return;
    const t = window.setTimeout(
      () => onFim({ titulo: "Você encontrou todos os pares!", frase: `Foram ${pares} pares em ${jogadas} tentativas. Quer jogar de novo?` }),
      700,
    );
    return () => window.clearTimeout(t);
  }, [achadas, pares, jogadas, onFim]);

  const virar = (indice: number) => {
    if (abertas.length === 2 || abertas.includes(indice) || achadas.has(baralho[indice].figura)) return;
    if (abertas.length === 1) setJogadas((n) => n + 1);
    setAbertas((atual) => [...atual, indice]);
  };

  const recomecar = () => {
    setRodada((n) => n + 1);
    setBaralho(montarBaralho(faixa));
    setAbertas([]);
    setAchadas(new Set());
    setJogadas(0);
    setRecado("Cartas embaralhadas. Toque em duas para começar!");
  };

  return (
    <section className={cartao} data-testid="brincando-memoria">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-base font-extrabold">Pares encontrados: {achadas.size} de {pares}</p>
        <button type="button" onClick={recomecar} className={pilula}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Embaralhar
        </button>
      </div>
      <div
        className="mx-auto grid max-w-md gap-3"
        style={{ gridTemplateColumns: `repeat(${COLUNAS_MEMORIA[faixa]}, minmax(0, 1fr))` }}
      >
        {baralho.map((carta, indice) => {
          const visivel = abertas.includes(indice) || achadas.has(carta.figura);
          const achada = achadas.has(carta.figura);
          return (
            <button
              key={`${rodada}-${carta.id}`}
              type="button"
              onClick={() => virar(indice)}
              aria-label={visivel ? `Carta ${indice + 1}: ${carta.figura}${achada ? ", par encontrado" : ""}` : `Carta ${indice + 1}, virada para baixo`}
              aria-pressed={visivel}
              className="flex aspect-square items-center justify-center rounded-2xl border-[3px] border-[var(--kids-ink)] text-4xl font-extrabold shadow-[3px_3px_0_var(--kids-ink)] transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none md:text-5xl"
              style={{
                backgroundColor: achada ? "var(--kids-soft-green)" : visivel ? "var(--kids-white)" : cor,
                color: visivel ? "var(--kids-ink)" : "var(--kids-white)",
              }}
            >
              <span aria-hidden="true">{visivel ? carta.figura : "?"}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-5 text-center text-sm font-extrabold text-[var(--kids-muted)]" aria-live="polite">{recado}</p>
    </section>
  );
}

/** Caça aos Erros: duas cenas iguais com algumas figuras trocadas. */
export function CacaAosErros({
  faixa,
  cenaId,
  cor,
  onFim,
}: {
  faixa: FaixaBrincando;
  cenaId: string;
  cor: string;
  onFim: (fim: FimDeJogo) => void;
}) {
  const par = useMemo(() => montarParDeCenas(cenaId, faixa), [cenaId, faixa]);
  const [achadas, setAchadas] = useState<Set<number>>(() => new Set());
  const [dica, setDica] = useState<number | null>(null);
  const [recado, setRecado] = useState("Compare as duas cenas e toque no que mudou.");
  useEffect(() => {
    if (dica === null) return;
    const t = window.setTimeout(() => setDica(null), 2000);
    return () => window.clearTimeout(t);
  }, [dica]);

  useEffect(() => {
    if (achadas.size !== par.posicoes.length) return;
    const t = window.setTimeout(
      () => onFim({ titulo: "Você achou todas as diferenças!", frase: `${par.titulo}: ${par.posicoes.length} diferenças encontradas. Experimente a outra cena!` }),
      700,
    );
    return () => window.clearTimeout(t);
  }, [achadas, par, onFim]);

  const tocar = (posicao: number) => {
    if (achadas.has(posicao)) return;
    if (par.posicoes.includes(posicao)) {
      setAchadas((atual) => new Set(atual).add(posicao));
      setRecado(`Isso! ${par.original[posicao]} virou ${par.mudada[posicao]}.`);
      if (dica === posicao) setDica(null);
      return;
    }
    setRecado("Essa figura está igual nas duas cenas. Olhe de novo!");
  };

  const pedirDica = () => {
    const proxima = par.posicoes.find((p) => !achadas.has(p));
    if (proxima === undefined) return;
    setDica(proxima);
    setRecado("Olhe a figura que está piscando nas duas cenas.");
  };

  const grade = (figuras: string[], nome: string) => (
    <div>
      <p className="mb-2 text-center text-sm font-extrabold uppercase tracking-[0.12em] text-[var(--kids-muted)]">{nome}</p>
      {/* Largura limitada pelo número de colunas (~4,75rem por coluna): no
          celular as duas cenas ficavam com casas de ~130px e a Cena 2 só
          aparecia rolando a tela, o que desmonta a comparação. Assim as duas
          cenas cabem juntas na tela e cada casa continua com mais de 44px. */}
      <div
        className="mx-auto grid w-full gap-2 rounded-2xl border-[3px] border-[var(--kids-ink)] bg-[var(--kids-cream)] p-3"
        style={{ gridTemplateColumns: `repeat(${par.colunas}, minmax(0, 1fr))`, maxWidth: `${par.colunas * 4.75}rem` }}
        data-testid="brincando-diferencas-grade"
      >
        {figuras.map((figura, posicao) => {
          const achada = achadas.has(posicao);
          const piscando = dica === posicao;
          return (
            <button
              key={`${nome}-${posicao}`}
              type="button"
              onClick={() => tocar(posicao)}
              aria-label={`${nome}, posição ${posicao + 1}: ${figura}${achada ? ", diferença encontrada" : ""}`}
              className={`flex aspect-square items-center justify-center rounded-xl border-[3px] bg-white text-3xl md:text-4xl ${piscando ? "animate-pulse motion-reduce:animate-none" : ""}`}
              style={{
                borderColor: achada ? "var(--kids-green-deep)" : piscando ? cor : "transparent",
                backgroundColor: achada ? "var(--kids-soft-green)" : "var(--kids-white)",
                boxShadow: piscando ? `0 0 0 4px ${cor}` : undefined,
              }}
            >
              <span aria-hidden="true">{figura}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className={cartao} data-testid="brincando-diferencas">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-base font-extrabold">
          {par.titulo} · Diferenças: {achadas.size} de {par.posicoes.length}
        </p>
        <button type="button" onClick={pedirDica} className={pilula} disabled={achadas.size === par.posicoes.length}>
          <Lightbulb className="h-4 w-4" aria-hidden="true" /> Uma dica
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 md:gap-5">
        {grade(par.original, "Cena 1")}
        {grade(par.mudada, "Cena 2")}
      </div>
      <p className="mt-5 text-center text-sm font-extrabold text-[var(--kids-muted)]" aria-live="polite">{recado}</p>
    </section>
  );
}

type EstadoRespiracao = { rodada: number; passo: number; restante: number };

/** Respira, herói: balão que enche e esvazia, cinco rodadas. */
export function RespiraHeroi({ cor, onFim }: { cor: string; onFim: (fim: FimDeJogo) => void }) {
  const [rodando, setRodando] = useState(false);
  const [estado, setEstado] = useState<EstadoRespiracao>({ rodada: 1, passo: 0, restante: PASSOS_RESPIRACAO[0].segundos });
  const estadoRef = useRef<EstadoRespiracao>(estado);
  const passo = PASSOS_RESPIRACAO[estado.passo];

  useEffect(() => {
    if (!rodando) return;
    const t = window.setInterval(() => {
      const seguinte = proximoTique(estadoRef.current);
      const novo = { rodada: seguinte.rodada, passo: seguinte.passo, restante: seguinte.restante };
      estadoRef.current = novo;
      setEstado(novo);
      if (seguinte.terminou) {
        window.clearInterval(t);
        setRodando(false);
        onFim({ titulo: "Pausa concluída!", frase: "O corpo agradece. Volte aqui sempre que quiser uma pausa." });
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [rodando, onFim]);

  const cheio = rodando && passo.id === "inspira";

  return (
    <section className={`${cartao} text-center`} data-testid="brincando-respira">
      <p className="text-sm font-extrabold text-[var(--kids-muted)]">
        Rodada {estado.rodada} de {RODADAS_RESPIRACAO} · faça junto com um adulto
      </p>
      <div className="my-6 flex h-64 items-center justify-center" aria-hidden="true">
        <div
          data-testid="respira-balao"
          className="flex items-center justify-center rounded-full border-[4px] border-[var(--kids-ink)] text-6xl shadow-[5px_5px_0_var(--kids-ink)] transition-transform ease-in-out motion-reduce:transition-none"
          style={{
            width: 150,
            height: 150,
            backgroundColor: cor,
            transform: `scale(${cheio ? 1.45 : 1})`,
            // Só a duração fica inline: a propriedade da transição vem da classe,
            // para motion-reduce:transition-none valer (estilo inline vence classe).
            transitionDuration: `${passo.segundos}s`,
          }}
        >
          {passo.figura}
        </div>
      </div>
      <div aria-live="polite">
        <p className="font-[Fredoka,sans-serif] text-3xl font-extrabold">{rodando ? passo.texto : "Pronto para uma pausa?"}</p>
        <p className="mt-1 text-base font-bold text-[var(--kids-muted)]">
          {rodando ? `${passo.detalhe} · ${estado.restante}` : "O balão enche quando o ar entra e esvazia quando o ar sai."}
        </p>
      </div>
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={() => setRodando((r) => !r)} className={pilula}>
          {rodando ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {rodando ? "Pausar" : estado.rodada === 1 && estado.passo === 0 && estado.restante === PASSOS_RESPIRACAO[0].segundos ? "Começar" : "Continuar"}
        </button>
      </div>
    </section>
  );
}

type FaseSequencia = "olhar" | "repetir";

/**
 * Siga a sequência (NOVO): olhar a fileira, esconder quando estiver pronto e
 * repetir a ordem. Sem cronômetro, sem animação obrigatória, sem registro.
 */
export function SigaASequencia({
  faixa,
  cor,
  onFim,
}: {
  faixa: FaixaBrincando;
  cor: string;
  onFim: (fim: FimDeJogo) => void;
}) {
  const opcoes = useMemo(() => opcoesDaSequencia(faixa), [faixa]);
  const [acertos, setAcertos] = useState(0);
  const [fileira, setFileira] = useState(() => sortearSequencia(faixa, tamanhoDaSequencia(faixa, 0)));
  const [fase, setFase] = useState<FaseSequencia>("olhar");
  const [tocadas, setTocadas] = useState<string[]>([]);
  const [recado, setRecado] = useState("Olhe as figuras com calma. Quando guardar a ordem, toque em Já guardei.");

  const novaRodada = (acertosAgora: number) => {
    setFileira(sortearSequencia(faixa, tamanhoDaSequencia(faixa, acertosAgora)));
    setTocadas([]);
    setFase("olhar");
  };

  const tocar = (figura: string) => {
    if (fase !== "repetir") return;
    const resultado = conferirToque(fileira, tocadas, figura);
    if (resultado === "errado") {
      setTocadas([]);
      setFase("olhar");
      setRecado("Quase! Olhe a fileira de novo e tente outra vez.");
      return;
    }
    const proximas = [...tocadas, figura];
    setTocadas(proximas);
    if (resultado === "certo") {
      setRecado(`Isso! Agora a figura ${proximas.length + 1}.`);
      return;
    }
    const acertosAgora = acertos + 1;
    setAcertos(acertosAgora);
    if (acertosAgora >= ACERTOS_PARA_TERMINAR) {
      onFim({ titulo: "Memória de herói!", frase: `Você repetiu ${acertosAgora} fileiras na ordem certa. Quer jogar de novo?` });
      return;
    }
    setRecado("Muito bem! A próxima fileira pode ficar um pouco maior.");
    novaRodada(acertosAgora);
  };

  return (
    <section className={cartao} data-testid="brincando-sequencia">
      <p className="mb-4 text-base font-extrabold">Fileiras certas: {acertos} de {ACERTOS_PARA_TERMINAR}</p>
      <div
        className="mb-5 flex min-h-[5.5rem] flex-wrap items-center justify-center gap-2 rounded-2xl border-[3px] border-[var(--kids-ink)] bg-[var(--kids-cream)] p-3"
        aria-live="polite"
        data-testid="brincando-sequencia-fileira"
      >
        {fileira.map((figura, posicao) => {
          const visivel = fase === "olhar" || posicao < tocadas.length;
          return (
            <span
              key={`${posicao}-${figura}`}
              className="flex h-14 w-14 items-center justify-center rounded-xl border-[3px] bg-white text-3xl"
              style={{ borderColor: posicao < tocadas.length ? "var(--kids-green-deep)" : cor }}
              aria-label={visivel ? `Figura ${posicao + 1}: ${figura}` : `Figura ${posicao + 1}: escondida`}
              role="img"
            >
              <span aria-hidden="true">{visivel ? figura : "❔"}</span>
            </span>
          );
        })}
      </div>
      {fase === "olhar" ? (
        <div className="flex justify-center">
          <button
            type="button"
            className={pilula}
            onClick={() => {
              setFase("repetir");
              setRecado("Agora toque nas figuras na mesma ordem.");
            }}
          >
            <Play className="h-4 w-4" aria-hidden="true" /> Já guardei
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6" role="group" aria-label="Figuras para repetir a ordem">
          {opcoes.map((figura) => (
            <button
              key={figura}
              type="button"
              onClick={() => tocar(figura)}
              aria-label={`Tocar ${figura}`}
              className="flex min-h-16 items-center justify-center rounded-2xl border-[3px] border-[var(--kids-ink)] bg-white text-4xl shadow-[3px_3px_0_var(--kids-ink)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none"
            >
              <span aria-hidden="true">{figura}</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-5 text-center text-sm font-extrabold text-[var(--kids-muted)]" aria-live="polite">{recado}</p>
    </section>
  );
}
