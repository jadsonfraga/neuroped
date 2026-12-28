import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { BookOpen, ExternalLink, Languages, Newspaper } from "lucide-react";
import {
  parseNovidadesPayload,
  formatNovidadeData,
  type NovidadeItem,
  type NovidadesPayload,
  coletaAtrasada,
  coletaLegivel,
} from "@/lib/novidades";

/**
 * Novidades em Neuropediatria — artigos científicos recentes do PubMed,
 * coletados diariamente por robô (scripts/novidades) e traduzidos
 * automaticamente para pt-BR. Conteúdo exclusivamente da fonte, com
 * atribuição e link: nenhum texto clínico autoral, nenhum escore,
 * nenhum diagnóstico, nenhuma promessa terapêutica.
 */

type Estado =
  | { fase: "carregando" }
  | { fase: "pronto"; payload: NovidadesPayload }
  | { fase: "vazio" };

function autoresCurtos(autores: string[]): string {
  if (autores.length === 0) return "";
  if (autores.length <= 3) return autores.join(", ");
  return `${autores.slice(0, 3).join(", ")} et al.`;
}

function CartaoNovidade({ item }: { item: NovidadeItem }) {
  const data = formatNovidadeData(item.dataPublicacao);
  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-3 p-5 pr-14 [overflow-wrap:anywhere] sm:p-6 sm:pr-14 2xl:pr-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {data && <span className="font-semibold uppercase tracking-wide">{data}</span>}
          {item.periodico && (
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {item.periodico}
            </span>
          )}
        </div>

        <h2 className="text-lg font-bold leading-snug">{item.titulo}</h2>
        {item.traduzido && item.tituloOriginal && item.tituloOriginal !== item.titulo && (
          <p className="text-xs italic text-muted-foreground">
            Título original: {item.tituloOriginal}
          </p>
        )}
        {item.autores.length > 0 && (
          <p className="text-sm text-muted-foreground">{autoresCurtos(item.autores)}</p>
        )}


        <div className="flex flex-wrap items-center gap-2 pt-1">
          {item.traduzido ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200">
              <Languages className="h-3 w-3" aria-hidden="true" />
              Tradução automática
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <Languages className="h-3 w-3" aria-hidden="true" />
              Texto original (inglês)
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            Fonte: PubMed
          </span>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Ler na fonte
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        {item.doi && <p className="text-[11px] text-muted-foreground">DOI: {item.doi}</p>}
      </CardContent>
    </Card>
  );
}

/** Quantos artigos aparecem por vez: a lista inteira passava de 30 telas no celular. */
const LOTE_NOVIDADES = 12;

export default function NovidadesNeuropediatriaPage() {
  const [estado, setEstado] = useState<Estado>({ fase: "carregando" });
  const [visiveis, setVisiveis] = useState(LOTE_NOVIDADES);

  useEffect(() => {
    let ativo = true;
    fetch("/data/novidades.json", { headers: { Accept: "application/json" } })
      .then(async (resp) => (resp.ok ? resp.json() : null))
      .then((json) => {
        if (!ativo) return;
        const payload = parseNovidadesPayload(json);
        setEstado(payload.itens.length > 0 ? { fase: "pronto", payload } : { fase: "vazio" });
      })
      .catch(() => {
        if (ativo) setEstado({ fase: "vazio" });
      });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    // pr-14 reserva a lateral dos cartões durante a rolagem. O botão fixo
    // continua acessível sem cobrir títulos, citações ou o link da fonte.
    // pb-28: folga segura no fim da página para o botão flutuante da central
    // de assistência (fixo no canto inferior direito) nunca cobrir o último
    // cartão nem a nota de fonte ao rolar até o fim (rodada 2 mobile, 360px).
    <div className="space-y-6 pb-28">
      <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-chart-2/10 to-transparent p-6 pr-14 [overflow-wrap:anywhere] 2xl:pr-6">
        <div className="mb-2 flex items-center gap-2">
          <Newspaper className="h-6 w-6 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wide text-foreground/80">
            {estado.fase === "pronto" && coletaLegivel(estado.payload.geradoEm)
              ? `Coleta de ${coletaLegivel(estado.payload.geradoEm)}`
              : "Ciência publicada"}
          </span>
        </div>
        <h1 className="text-2xl font-bold">Novidades em Neuropediatria</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Artigos científicos recentes sobre neuropediatria, TEA, TDAH, epilepsia infantil,
          linguagem, aprendizagem e neurodesenvolvimento, coletados no{" "}
          <strong>PubMed</strong>, com títulos traduzidos automaticamente para português. O conteúdo é
          integralmente da fonte, com link para o artigo original — esta página não substitui a
          leitura do estudo completo nem a avaliação do profissional.
        </p>
      </div>

      {estado.fase === "pronto" && coletaAtrasada(estado.payload.geradoEm) && (
        <p role="status" data-testid="novidades-coleta-atrasada" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          Esta lista está atrasada
          {coletaLegivel(estado.payload.geradoEm) ? `: a última coleta foi em ${coletaLegivel(estado.payload.geradoEm)}` : ""}.
          Estudos mais recentes podem não aparecer aqui.
        </p>
      )}

      {estado.fase === "carregando" && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando as novidades mais recentes…
        </p>
      )}

      {estado.fase === "vazio" && (
        <Card>
          <CardContent className="space-y-2 p-6 pr-14 text-center sm:p-10 sm:pr-14 2xl:pr-10">
            <Newspaper className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-base font-bold">Nenhuma novidade por aqui ainda</h2>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              A coleta diária está sendo preparada ou não encontrou artigos novos nos temas
              acompanhados. Tente novamente mais tarde.
            </p>
          </CardContent>
        </Card>
      )}

      {estado.fase === "pronto" && (
        <div className="space-y-4">
          {estado.payload.itens.slice(0, visiveis).map((item) => (
            <CartaoNovidade key={item.pmid || item.url} item={item} />
          ))}
          {visiveis < estado.payload.itens.length && (
            <button
              type="button"
              onClick={() => setVisiveis((atual) => atual + LOTE_NOVIDADES)}
              className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
              data-testid="novidades-mostrar-mais"
            >
              Mostrar mais artigos ({estado.payload.itens.length - visiveis} restantes)
            </button>
          )}
          <p className="pt-2 pr-14 text-center text-xs 2xl:pr-0 text-muted-foreground">
            Fonte: PubMed (NCBI E-utilities). Títulos traduzidos automaticamente;
            prevalece sempre o texto original do artigo.
          </p>
        </div>
      )}
    </div>
  );
}
