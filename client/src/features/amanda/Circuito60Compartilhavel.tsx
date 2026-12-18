/**
 * Painel dos textos compartilháveis do Circuito Amanda 60 (lacunas 5 e 19).
 * Só aparece com VITE_CIRCUITO_COMPARTILHAVEL ligada. Primeiro o médico aprova
 * a revisão de uma página; depois cada texto passa por rascunho → revisão →
 * aprovação → liberação. Copiar e baixar só destravam após a liberação do
 * texto exato. Nada é enviado nem guardado no servidor.
 */
import { useState } from "react";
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
} from "@/lib/consultaProsa";
import type { CircuitoSession } from "./circuito60";
import {
  approveDoctorReview,
  doctorReviewApprovalValid,
  renderFamilyVersionText,
  renderProfessionalSummaryText,
  type DoctorReviewApproval,
} from "./circuito60TextosEntrega";

const QUEM = "médico responsável";
const agora = () => new Date().toISOString();

const ESTADO: Record<DocumentoConsulta["estado"], string> = {
  rascunho: "Rascunho",
  revisao: "Em revisão",
  aprovado: "Aprovado (texto exato)",
  liberado: "Liberado para entregar",
};

function TextoCompartilhavel({ titulo, descricao, arquivo, doc, onChange, testId }: {
  titulo: string;
  descricao: string;
  arquivo: string;
  doc: DocumentoConsulta;
  onChange: (doc: DocumentoConsulta) => void;
  testId: string;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const violacoes = validarTextoFamilia(doc.texto);
  const liberado = doc.estado === "liberado" && podeCopiar(doc);
  function agir(acao: (d: DocumentoConsulta) => DocumentoConsulta) {
    try {
      onChange(acao(doc));
      setErro(null);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Ação não concluída.");
    }
  }
  function baixar() {
    const url = URL.createObjectURL(new Blob([doc.texto], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = arquivo;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="space-y-2 rounded-xl border p-3" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">{titulo}</h4>
        <span className="text-xs font-semibold" data-testid={`${testId}-estado`}>{ESTADO[doc.estado]}</span>
      </div>
      <p className="text-xs text-muted-foreground">{descricao}</p>
      <textarea
        aria-label={titulo}
        className="min-h-48 w-full rounded-lg border bg-background p-2 text-sm"
        value={doc.texto}
        onChange={(event) => agir((d) => editarDocumento(d, event.target.value, QUEM, agora()))}
      />
      {violacoes.length > 0 && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          Termo barrado para texto entregue fora do consultório: {violacoes.join("; ")}. Reescreva antes de liberar.
        </p>
      )}
      {erro && <p role="alert" className="text-xs font-semibold text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        {doc.estado === "rascunho" && (
          <Button type="button" size="sm" variant="outline" onClick={() => agir((d) => enviarParaRevisao(d, QUEM, agora()))}>
            Enviar para revisão
          </Button>
        )}
        {doc.estado === "revisao" && (
          <Button type="button" size="sm" onClick={() => agir((d) => aprovarDocumento(d, QUEM, agora()))}>
            Aprovar este texto
          </Button>
        )}
        {doc.estado === "aprovado" && (
          <Button type="button" size="sm" onClick={() => agir((d) => liberarDocumento(d, QUEM, agora()))}>
            Liberar para entregar
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" disabled={!liberado}
          onClick={() => void navigator.clipboard?.writeText(doc.texto)}>
          Copiar
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={!liberado} onClick={baixar}>
          Baixar texto
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Editar volta o texto a rascunho e desfaz a aprovação. Liberar não envia nada: só destrava copiar e baixar.
      </p>
    </section>
  );
}

export function Circuito60Compartilhavel({ session }: { session: CircuitoSession }) {
  const [approval, setApproval] = useState<DoctorReviewApproval | null>(null);
  const [familia, setFamilia] = useState<DocumentoConsulta | null>(null);
  const [profissionais, setProfissionais] = useState<DocumentoConsulta | null>(null);
  const valid = doctorReviewApprovalValid(session, approval);

  function aprovarRevisao() {
    const quando = agora();
    setApproval(approveDoctorReview(session, QUEM, quando));
    // Os rascunhos nascem do estado aprovado; uma nova aprovação recomeça os textos.
    setFamilia(criarDocumento("pos", renderFamilyVersionText(session), QUEM, quando));
    setProfissionais(criarDocumento("pos", renderProfessionalSummaryText(session), QUEM, quando));
  }

  return (
    <div className="space-y-3 rounded-xl border border-primary/30 p-3" data-testid="circuito60-compartilhavel">
      <h3 className="font-semibold">Textos para entregar (só após sua liberação)</h3>
      <p className="text-sm text-muted-foreground">
        A versão para a família e o resumo para outros profissionais saem dos mesmos registros da revisão de uma página,
        sem nota, corte ou conclusão. Primeiro aprove a revisão; depois revise, aprove e libere cada texto.
      </p>
      {!valid && (
        <>
          {approval && (
            <p role="alert" className="text-sm font-semibold" data-testid="circuito60-compartilhavel-invalidada">
              Os registros mudaram depois da sua aprovação. Revise a página de novo e aprove outra vez; os textos anteriores foram descartados.
            </p>
          )}
          <Button type="button" onClick={aprovarRevisao} data-testid="circuito60-aprovar-revisao">
            Revisei a página para o médico e aprovo
          </Button>
        </>
      )}
      {valid && familia && profissionais && (
        <div className="space-y-3">
          <TextoCompartilhavel
            testId="circuito60-texto-familia"
            titulo="Versão para a família"
            descricao="Linguagem simples, do que a criança mostrou hoje. Sem nota e sem diagnóstico."
            arquivo="resumo-da-consulta-familia.txt"
            doc={familia}
            onChange={setFamilia}
          />
          <TextoCompartilhavel
            testId="circuito60-texto-profissionais"
            titulo="Resumo para outros profissionais"
            descricao="Para a família levar à escola ou aos terapeutas. Acrescente identificação só se necessário."
            arquivo="resumo-observacao-profissionais.txt"
            doc={profissionais}
            onChange={setProfissionais}
          />
        </div>
      )}
    </div>
  );
}
