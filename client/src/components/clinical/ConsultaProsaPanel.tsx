import { useState } from "react";
import { ClipboardCopy, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  aprovarDocumento,
  criarDocumento,
  editarDocumento,
  enviarParaRevisao,
  liberarDocumento,
  podeCopiar,
  validarTextoFamilia,
  type DocumentoConsulta,
  type TipoDocumentoConsulta,
} from "@/lib/consultaProsa";

const rotuloEstado: Record<DocumentoConsulta["estado"], string> = {
  rascunho: "Rascunho",
  revisao: "Em revisão",
  aprovado: "Aprovado",
  liberado: "Liberado manualmente",
};
const rotuloAcao: Record<string, string> = {
  criado: "criado",
  editado: "editado (aprovação invalidada)",
  revisao: "enviado para revisão",
  aprovado: "aprovado",
  liberado: "liberado manualmente",
};

/**
 * Painel do fluxo rascunho → revisão → aprovação → liberação manual.
 * Nada é enviado automaticamente e nenhum PDF é gerado aqui: liberar só
 * destrava a cópia do texto exato aprovado, para o médico usar.
 */
export function ConsultaProsaPanel({ tipo, titulo, descricao, textoInicial, quem, testId }: {
  tipo: TipoDocumentoConsulta;
  titulo: string;
  descricao: string;
  textoInicial: string;
  quem: string;
  testId: string;
}) {
  const agora = () => new Date().toISOString();
  const [doc, setDoc] = useState<DocumentoConsulta>(() => criarDocumento(tipo, textoInicial, quem, agora()));
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const violacoes = tipo === "pos" ? validarTextoFamilia(doc.texto) : [];

  const agir = (fn: (d: DocumentoConsulta) => DocumentoConsulta) => {
    try {
      setDoc((d) => fn(d));
      setErro("");
      setCopiado(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível concluir a ação.");
    }
  };

  async function copiar() {
    if (!podeCopiar(doc)) return;
    try {
      await navigator.clipboard.writeText(doc.texto);
      setCopiado(true);
    } catch {
      setErro("Não foi possível copiar. Selecione o texto aprovado e copie manualmente.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card/80 p-4" data-testid={testId}>
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <FileText aria-hidden="true" className="h-4 w-4" /> {titulo}
      </h2>
      <p className="text-xs leading-relaxed text-muted-foreground">{descricao}</p>
      <p className="text-xs font-semibold" data-testid={`${testId}-estado`}>
        Estado: {rotuloEstado[doc.estado]}
        {doc.aprovacao ? ` · aprovado por ${doc.aprovacao.quem} · hash ${doc.aprovacao.hash}` : ""}
      </p>
      <label className="block text-xs font-semibold" htmlFor={`${testId}-texto`}>Texto (editável; editar invalida a aprovação)</label>
      <textarea
        id={`${testId}-texto`}
        data-testid={`${testId}-texto`}
        rows={10}
        value={doc.texto}
        onChange={(e) => agir((d) => editarDocumento(d, e.currentTarget.value, quem, agora()))}
        className="w-full rounded-md border border-input bg-background p-2 text-sm"
      />
      {violacoes.length > 0 && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-2.5 text-xs text-red-900 dark:border-red-700 dark:bg-red-950/40 dark:text-red-100" data-testid={`${testId}-violacoes`}>
          Validador barrou a liberação: {violacoes.join("; ")}. Corrija promessa de cura/resultado, dose ou diagnóstico novo antes de liberar.
        </p>
      )}
      {erro && <p role="alert" className="text-xs text-red-700" data-testid={`${testId}-erro`}>{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={doc.estado !== "rascunho"} onClick={() => agir((d) => enviarParaRevisao(d, quem, agora()))} data-testid={`${testId}-revisao`}>
          Enviar para revisão
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={doc.estado !== "revisao"} onClick={() => agir((d) => aprovarDocumento(d, quem, agora()))} data-testid={`${testId}-aprovar`}>
          Aprovar texto
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={!podeCopiar(doc) || doc.estado === "liberado"} onClick={() => agir((d) => liberarDocumento(d, quem, agora()))} data-testid={`${testId}-liberar`}>
          Liberar manualmente
        </Button>
        <Button type="button" size="sm" className="gap-2" disabled={!podeCopiar(doc)} onClick={() => void copiar()} data-testid={`${testId}-copiar`}>
          <ClipboardCopy className="h-4 w-4" />{copiado ? "Copiado" : "Copiar texto aprovado"}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Cópia só após aprovação do texto exato. Liberar não envia nada e nenhum PDF é gerado automaticamente.
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer py-1 font-semibold">Trilha do documento</summary>
        <ul className="list-disc pl-5 text-muted-foreground">
          {doc.trilha.map((item, i) => (
            <li key={i}>{rotuloAcao[item.acao] ?? item.acao} · {item.quem} · {new Date(item.quando).toLocaleString("pt-BR")}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
