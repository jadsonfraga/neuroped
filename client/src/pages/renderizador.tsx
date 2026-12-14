import "@/styles/renderizador.css";
import RenderizadorWindowsBridge from "@/components/RenderizadorWindowsBridge";
import { useState, useRef, useEffect } from "react";
import {
  Upload,
  FileText,
  Download,
  Check,
  ShieldCheck,
  ArrowUpRight,
  RotateCcw,
  ChevronRight,
  LoaderCircle,
  FileCheck2,
} from "lucide-react";
import { createPdfBlob, sample } from "@/lib/renderizador/document.mjs";
import { clearStoredSignature, readStoredSignature, storeSignature } from "@/lib/renderizador/signature-store";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { captureOwnerPdfScope, loadOwnerPdfFacsimile } from "@/lib/ownerPdfFacsimile";
import { prepareSignaturePng } from "@/lib/renderizador/signature-image.mjs";
import { hasUnfilledTableTemplate } from "@/lib/renderizador/table-editor.mjs";
import { structurePastedText, type StructuredText } from "@/lib/renderizador/auto-structure.mjs";
import { auditar5A, motivosParaNaoLiberarPdf, type AprovacaoPant, type Auditoria5A } from "@/lib/laudo/fluxoPant";
type ReleaseArtwork = { image: string; source: "owner_private" | "device_scoped" | "none"; assertSameScope: () => void };

export default function RenderizadorPage() {
  const { user } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = user?.id && activeClinicId ? encodeURIComponent(user.id) + ":" + encodeURIComponent(activeClinicId) : "";
  return <RenderizadorSession key={scope} scope={scope} approverId={user?.id ?? ""} />;
}

function RenderizadorSession({ scope, approverId }: { scope: string; approverId: string }) {
  const [md, setMd] = useState(""),
    [name, setName] = useState(""),
    [patient, setPatient] = useState(""),
    [detail, setDetail] = useState(""),
    [title, setTitle] = useState("Laudo Neuropediátrico"),
    [subtitle, setSubtitle] = useState("Avaliação neuropediátrica"),
    [tab, setTab] = useState("editor"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [url, setUrl] = useState(""),
    [approved, setApproved] = useState(false),
    [reviewPending, setReviewPending] = useState(false),
    [drag, setDrag] = useState(false),
    [manifest, setManifest] = useState<Record<string, unknown> | null>(null),
    [structure, setStructure] = useState<StructuredText | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [bridgeView, setBridgeView] = useState(false);
  // Assinatura manuscrita: guardada só neste aparelho (nunca no repositório
  // nem no servidor) e aplicada apenas na versão definitiva, após o aceite.
  const [signature, setSignature] = useState(() => readStoredSignature(scope));
  const signatureInput = useRef<HTMLInputElement>(null);
  const [signatureNote, setSignatureNote] = useState("");
  async function loadSignature(f?: File) {
    if (!f) return;
    let prepared;
    try {
      // Recorta as margens transparentes e reduz PNG grande; a imagem não sai do navegador.
      prepared = await prepareSignaturePng(f);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar a imagem da assinatura.");
      return;
    }
    // O rascunho nunca leva assinatura: só uma versão definitiva já gerada fica desatualizada.
    if (approved) invalidate();
    setError("");
    setSignature(prepared.dataUrl);
    setSignatureNote(
      prepared.opaque
        ? "A imagem não tem fundo transparente: o fundo dela aparecerá sobre o papel. Prefira um PNG com fundo transparente."
        : "",
    );
    if (!storeSignature(scope, prepared.dataUrl)) setError("A assinatura vale só nesta sessão: o navegador não permitiu guardá-la.");
  }
  function removeSignature() {
    if (approved) invalidate();
    setSignature("");
    setSignatureNote("");
    clearStoredSignature(scope);
  }
  useEffect(() => {
    let active = true;
    fetch(import.meta.env.BASE_URL + "renderizador/brasao.png.json")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((p: { data: string }) => {
        if (active) setLogoPreview("data:image/png;base64," + p.data);
      })
      .catch(() => {
        if (active)
          setError(
            "Não foi possível carregar o brasão. Tente atualizar a página.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const input = useRef<HTMLInputElement>(null);
  const oldUrl = useRef("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      if (oldUrl.current) URL.revokeObjectURL(oldUrl.current);
    },
    [],
  );
  function invalidate() {
    generation.current++;
    setApproved(false);
    setReviewPending(false);
    setUrl("");
    setManifest(null);
    setStructure(null);
    setError("");
  }
  async function load(f?: File) {
    if (!f) return;
    if (!/\.(md|markdown)$/i.test(f.name)) {
      setError("Selecione um arquivo .md ou .markdown.");
      return;
    }
    if (f.size > 2000000) {
      setError("O limite por arquivo é de 2 MB.");
      return;
    }
    invalidate();
    setMd(await f.text());
    setName(f.name);
    setTab("editor");
  }
  function demo() {
    invalidate();
    setMd(sample);
    setName("exemplo-demonstrativo.md");
    setPatient("Documento demonstrativo");
    setDetail("Exemplo sem dados clínicos");
    setTab("editor");
  }
  async function render(released = false, artwork?: ReleaseArtwork, aprovacao?: AprovacaoPant) {
    if (!md.trim() || !patient.trim()) {
      setError("Adicione o texto do laudo e informe o nome para a capa.");
      return;
    }
    // Títulos, listas e tabelas são reconhecidos automaticamente; a função
    // falha fechada se qualquer palavra do texto fosse alterada.
    let prepared: StructuredText;
    try {
      prepared = structurePastedText(md);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Não foi possível estruturar o texto.");
      return;
    }
    if (released && !artwork) {
      setError("A versão definitiva exige revisão e uma sessão confirmada.");
      return;
    }
    // A definitive file may only be requested from an existing, reviewable draft.
    if (released && (!url || approved || manifest?.release_status !== "draft_not_released")) {
      setError("Gere e revise primeiro o PDF de rascunho antes de autorizar a versão definitiva.");
      return;
    }
    // PDF definitivo só após auditoria 5-A e aprovação explícita ligada ao
    // hash do texto revisado; qualquer elo ausente/divergente bloqueia.
    const draftAudit = (manifest?.auditoria_5a ?? null) as Auditoria5A | null;
    if (released) {
      const motivos = motivosParaNaoLiberarPdf({
        markdownSha256Atual: typeof manifest?.markdown_sha256 === "string" ? manifest.markdown_sha256 : null,
        auditoria: draftAudit,
        aprovacao: aprovacao ?? null,
      });
      if (motivos.length) {
        setError("Versão definitiva bloqueada (" + motivos.join(", ") + "). Gere o rascunho, leia a auditoria 5-A e aprove este texto.");
        return;
      }
    }
    const job = ++generation.current;
    setApproved(false);
    if (!released) setReviewPending(false);
    if (!released) {
      setUrl("");
      setManifest(null);
    }
    setBusy(true);
    setError("");
    try {
      const [{ jsPDF }, ...assetsJson] = await Promise.all([
        import("jspdf"),
        ...["regular.ttf", "bold.ttf", "italic.ttf", "brasao.png"].map(async (f) => {
          const r = await fetch(import.meta.env.BASE_URL + "renderizador/" + f + ".json");
          if (!r.ok) throw Error("Não foi possível carregar os recursos visuais.");
          return (await r.json()) as { data: string };
        }),
      ]);
      const [regular, bold, italic, logo] = assetsJson as { data: string }[];
      const acceptedAt = released ? aprovacao!.aprovadoEm : null;
      const meta = { patient: patient.trim(), detail, title, subtitle, releaseStatus: released ? "definitive" as const : "draft" as const, releaseAcceptedAt: acceptedAt };
      artwork?.assertSameScope();
      const signatureApplied = Boolean(released && artwork?.image);
      const blob = createPdfBlob(jsPDF, prepared.markdown, meta, {
        fonts: { normal: regular.data, bold: bold.data, italic: italic.data },
        logo: "data:image/png;base64," + logo.data,
        ...(signatureApplied && artwork ? { signature: artwork.image } : {}),
      });
      const hash = async (b: ArrayBuffer) =>
        Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)))
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("");
      // Compute both hashes before exposing a downloadable or approved PDF.
      const [markdownHash, renderedHash, pdfHash, imageHash] = await Promise.all([
        hash(new TextEncoder().encode(md).buffer as ArrayBuffer),
        hash(new TextEncoder().encode(prepared.markdown).buffer as ArrayBuffer),
        hash(await blob.arrayBuffer()),
        signatureApplied && artwork ? hash(new TextEncoder().encode(artwork.image).buffer as ArrayBuffer) : null,
      ]);
      // O texto aprovado tem de ser, byte a byte, o texto renderizado.
      if (released && markdownHash !== aprovacao!.markdownSha256) {
        throw Error("O texto mudou depois da aprovação (hash divergente). Gere um novo rascunho e aprove novamente.");
      }
      artwork?.assertSameScope();
      if (job !== generation.current) return;
      const nextManifest = {
        template: "PANT Studio 1.0",
        generated_at: new Date().toISOString(),
        markdown_sha256: markdownHash,
        rendered_markdown_sha256: renderedHash,
        auto_structure: {
          mode: prepared.mode,
          headings_detected: prepared.headings,
          tables_converted: prepared.tables,
          list_items_converted: prepared.lists,
          words_preserved: true,
        },
        pdf_sha256: pdfHash,
        metadata: meta,
        release_status: released ? "definitive_after_medical_review" : "draft_not_released",
        medical_acceptance_at: acceptedAt,
        medical_acceptance_by: released ? aprovacao!.aprovadoPor : null,
        approved_markdown_sha256: released ? aprovacao!.markdownSha256 : null,
        // Auditoria 5-A: só aponta, fora do laudo; vale para este hash.
        auditoria_5a: released
          ? draftAudit
          : { executadaEm: new Date().toISOString(), markdownSha256: markdownHash, achados: auditar5A(md) },
        handwritten_signature_applied: signatureApplied,
        handwritten_signature_source: signatureApplied ? artwork?.source : "none",
        handwritten_signature_data_url_sha256: imageHash,
      };
      const nextUrl = URL.createObjectURL(blob);
      if (oldUrl.current) URL.revokeObjectURL(oldUrl.current);
      oldUrl.current = nextUrl;
      setManifest(nextManifest);
      setStructure(prepared);
      setUrl(nextUrl);
      setApproved(released);
      setReviewPending(false);
    } catch (e: unknown) {
      setApproved(false);
      setReviewPending(false);
      setError(
        e instanceof Error ? e.message : "Não foi possível gerar o PDF.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function authorizeReviewedPdf() {
    if (structure && hasUnfilledTableTemplate(structure.markdown)) {
      setError("A prévia contém campos de exemplo. Substitua ou apague esses campos antes de liberar o PDF definitivo.");
      return;
    }
    const assertSameScope = captureOwnerPdfScope();
    const releaseGeneration = generation.current;
    setReviewPending(true);
    setBusy(true);
    setError("");
    try {
      const ownerImage = await loadOwnerPdfFacsimile();
      const selected = ownerImage
        ? (await prepareSignaturePng(new File([ownerImage.bytes], "owner-facsimile", { type: ownerImage.media }), { allowProtectedJpeg: true })).dataUrl
        : signature;
      assertSameScope();
      if (releaseGeneration !== generation.current) return;
      if (!selected && !window.confirm("Nenhuma assinatura manuscrita está cadastrada neste navegador. A versão definitiva sairá só com a linha para assinar à caneta. Gerar assim mesmo?")) return;
      const aprovacao: AprovacaoPant = {
        aprovadoPor: approverId,
        aprovadoEm: new Date().toISOString(),
        markdownSha256: typeof manifest?.markdown_sha256 === "string" ? manifest.markdown_sha256 : "",
      };
      await render(true, { image: selected, source: ownerImage ? "owner_private" : signature ? "device_scoped" : "none", assertSameScope }, aprovacao);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível verificar a imagem manuscrita.");
    } finally {
      setReviewPending(false);
      setBusy(false);
    }
  }

  function downloadDraft() {
    if (!url || approved || busy || manifest?.release_status !== "draft_not_released") return;
    const a = document.createElement("a");
    a.href = url;
    a.download = "PANT_RASCUNHO_NAO_LIBERADO_" + patient.trim().replace(/[^\p{L}\p{N}]+/gu, "_") + ".pdf";
    a.click();
  }
  function download() {
    if (!url || !approved || busy || manifest?.release_status !== "definitive_after_medical_review") return;
    if (!manifest.approved_markdown_sha256 || manifest.approved_markdown_sha256 !== manifest.markdown_sha256) return;
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "PANT_" + patient.trim().replace(/[^\p{L}\p{N}]+/gu, "_") + ".pdf";
    a.click();
  }
  function saveManifest() {
    if (!url || !approved || busy || manifest?.release_status !== "definitive_after_medical_review") return;
    const u = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              ...manifest,
              medical_acceptance_at: manifest?.medical_acceptance_at || new Date().toISOString(),
              review_confirmed: approved,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = u;
    a.download = "PANT_manifesto.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  if (bridgeView) {
    return (
      <div className="mx-auto max-w-6xl space-y-2 p-4">
        <button type="button" className="rounded-lg border px-4 py-2 text-sm font-semibold" onClick={() => setBridgeView(false)}>
          Voltar ao PANT Studio
        </button>
        <RenderizadorWindowsBridge />
      </div>
    );
  }
  return (
    <div className="pant-studio-root">
      <div className="main">
        <section aria-label="Renderizador PANT">
          <div className="heading">
            <div>
              <div className="eyebrow">DO TEXTO AO DOCUMENTO</div>
              <h1>Renderizador</h1>
              <p>
                Cole o texto do laudo ou envie um Markdown e gere o PDF com a identidade SuperNeuroPed.
              </p>
            </div>
            <button type="button" className="text-button" onClick={() => setBridgeView(true)}>
              Ponte ChatGPT / Windows <ChevronRight size={16} />
            </button>
            <button className="text-button" onClick={demo}>
              Conhecer o modelo <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="steps">
            <span className="current">
              <b>1</b> Adicione o conteúdo
            </span>
            <i />
            <span className={url ? "current" : ""}>
              <b>2</b> Revise o documento
            </span>
            <i />
            <span className={approved ? "current" : ""}>
              <b>3</b> Exporte o PDF
            </span>
          </div>
          <div className="studio">
            <section className="editor-card">
              <div className="card-title">
                <div>
                  <span className="square-icon">
                    <FileText size={18} />
                  </span>
                  <h2>Conteúdo do laudo</h2>
                </div>
                <span className="tag">TEXTO OU MARKDOWN</span>
              </div>
              <div className="tabs">
                <button
                  className={tab === "upload" ? "selected" : ""}
                  onClick={() => setTab("upload")}
                >
                  Enviar arquivo
                </button>
                <button
                  className={tab === "editor" ? "selected" : ""}
                  onClick={() => setTab("editor")}
                >
                  Colar ou editar texto
                </button>
              </div>
              {tab === "upload" ? (
                <div
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ")
                      input.current?.click();
                  }}
                  className={"dropzone " + (drag ? "drag" : "")}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    load(e.dataTransfer.files[0]);
                  }}
                  onClick={() => input.current?.click()}
                >
                  <span className="upload-icon">
                    <Upload size={25} />
                  </span>
                  <h3>Solte seu laudo aqui</h3>
                  <p>
                    ou <u>escolha um arquivo</u> no computador
                  </p>
                  <small>.md ou .markdown · até 2 MB</small>
                </div>
              ) : (
                <div className="textarea-wrap">
                  <textarea
                    aria-label="Markdown do laudo"
                    placeholder="Cole o conteúdo integral do laudo (texto do Word, Docs ou Markdown)…"
                    value={md}
                    onChange={(e) => {
                      invalidate();
                      setMd(e.target.value);
                    }}
                    spellCheck={false}
                  />
                  <p className="editor-guidance">Cole o texto do Word, Docs ou de uma planilha. O renderizador organiza títulos, listas e tabelas automaticamente.</p>
                  <div>
                    {name || "Texto colado"}
                    <span>{md.length.toLocaleString("pt-BR")} caracteres</span>
                  </div>
                </div>
              )}
              <input
                ref={input}
                type="file"
                accept=".md,.markdown,text/markdown"
                hidden
                onChange={(e) => load(e.target.files?.[0])}
              />
              <div className="section-label">
                PERSONALIZE A CAPA <span>O corpo do texto é preservado</span>
              </div>
              <label>
                Nome do paciente
                <input
                  value={patient}
                  maxLength={100}
                  placeholder="Nome completo"
                  onChange={(e) => {
                    invalidate();
                    setPatient(e.target.value);
                  }}
                />
              </label>
              <label>
                Informações complementares
                <input
                  value={detail}
                  maxLength={140}
                  placeholder="Idade · data da consulta, conforme o laudo"
                  onChange={(e) => {
                    invalidate();
                    setDetail(e.target.value);
                  }}
                />
              </label>
              <div className="form-grid">
                <label>
                  Título
                  <input
                    value={title}
                    maxLength={70}
                    onChange={(e) => {
                      invalidate();
                      setTitle(e.target.value);
                    }}
                  />
                </label>
                <label>
                  Subtítulo
                  <input
                    value={subtitle}
                    maxLength={100}
                    onChange={(e) => {
                      invalidate();
                      setSubtitle(e.target.value);
                    }}
                  />
                </label>
              </div>
              <div className={"signature-box" + (signature ? "" : " missing")} data-testid="signature-panel">
                <span role="status">
                  {signature ? (
                    <>
                      <img src={signature} alt="Assinatura manuscrita cadastrada neste aparelho" />
                      Assinatura manuscrita cadastrada neste navegador. Entra no fecho, em tamanho 1,5×, só na versão definitiva, depois do seu aceite.
                    </>
                  ) : (
                    <>
                      <strong>Sem assinatura manuscrita neste navegador.</strong> A imagem privada do titular, se configurada, é verificada ao liberar o PDF.
                      Cadastre o PNG da sua assinatura: ela fica guardada apenas neste navegador, nesta conta e nesta clínica.
                    </>
                  )}
                  {signatureNote && <em className="signature-note"> {signatureNote}</em>}
                </span>
                <input
                  ref={signatureInput}
                  type="file"
                  accept="image/png"
                  hidden
                  onChange={(e) => {
                    void loadSignature(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button type="button" className="text-button" disabled={busy} onClick={() => signatureInput.current?.click()}>
                  {signature ? "Trocar assinatura (PNG)" : "Cadastrar assinatura (PNG)"}
                </button>
                {signature && (
                  <button type="button" className="text-button" disabled={busy} onClick={removeSignature}>
                    Remover assinatura
                  </button>
                )}
              </div>
              <div className="render-row">
                <span>
                  <ShieldCheck size={14} /> Processamento local
                </span>
                <button
                  className="primary"
                  disabled={
                    busy || !md.trim() || !patient.trim() || !title.trim()
                  }
                  onClick={() => render()}
                >
                  {busy ? (
                    <LoaderCircle className="spin" size={17} />
                  ) : (
                    <FileCheck2 size={17} />
                  )}{" "}
                  {busy ? "Renderizando…" : "Gerar prévia PDF"}{" "}
                  {!busy && <ChevronRight size={16} />}
                </button>
              </div>
              {structure && url && (
                <p className="editor-guidance" role="status">
                  {structure.mode === "markdown"
                    ? "Marcações do próprio texto respeitadas"
                    : `Estrutura automática: ${structure.headings} título(s)`}
                  {structure.tables ? ` · ${structure.tables} tabela(s) convertida(s)` : ""}
                  {structure.lists ? ` · ${structure.lists} item(ns) de lista` : ""}
                  {" · todas as palavras preservadas. Confira os títulos na prévia."}
                </p>
              )}
              {structure && url && structure.titles.length > 0 && (
                <details className="structure-titles">
                  <summary>Ver os {structure.titles.length} títulos usados no PDF</summary>
                  <ol>
                    {structure.titles.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </details>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
            </section>
            <section className="preview-card">
              <div className="preview-toolbar">
                <div>
                  <span className={"status-dot " + (url ? "ready" : "")} />
                  {url ? busy ? "Gerando versão definitiva…" : approved ? "Versão definitiva liberada" : "PDF pronto para revisão" : "Modelo SuperNeuroPed"}
                </div>
                <span>A4 · RETRATO</span>
              </div>
              <div className={"preview-stage " + (url ? "has-pdf" : "")}>
                {url ? (
                  <iframe
                    title="Prévia integral do PDF"
                    src={url + "#toolbar=1&view=FitH"}
                  />
                ) : (
                  <div className="paper-cover">
                    <div className="cover-border">
                      <img src={logoPreview} alt="Brasão Dr. Jadson Fraga" />
                      <div className="cover-brand">
                        S U P E R N E U R O P E D
                      </div>
                      <h2>{title}</h2>
                      <div className="cover-subtitle">{subtitle}</div>
                      <div className="cover-divider">◇</div>
                      <span className="cover-patient-label">
                        P A C I E N T E
                      </span>
                      <h3>{patient || "Nome do paciente"}</h3>
                      <p>{detail || "Informações da consulta"}</p>
                      <div className="cover-doctor">
                        Dr. Jadson Fraga Araújo Júnior
                        <small>
                          NEUROPEDIATRA · CRM-PE 25.227 · RQE 17.756
                        </small>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="preview-bottom">
                <span>
                  <Check size={14} /> Capa com brasão
                </span>
                <span>
                  <Check size={14} /> Paginação automática
                </span>
                <span>
                  <Check size={14} /> Texto selecionável
                </span>
              </div>
              {url && (
                <div className="export-box">
                  {!approved && (
                    <button className="text-button" disabled={busy} onClick={downloadDraft}>Baixar PDF de rascunho — não liberado</button>
                  )}
                  {(() => {
                    const audit = manifest?.auditoria_5a as Auditoria5A | undefined;
                    if (!audit) return null;
                    return (
                      <div className="clinical-review-note" role="status" aria-label="Auditoria 5-A">
                        <strong>Auditoria 5-A (só aponta; não altera o texto nem entra no laudo):</strong>{" "}
                        {audit.achados.length === 0
                          ? "sem apontamentos mecânicos neste texto. A leitura integral continua sua."
                          : audit.achados.length + " apontamento(s) para a sua decisão antes de aprovar."}
                        {audit.achados.length > 0 && (
                          <ul>
                            {audit.achados.map((a, i) => (
                              <li key={i}><b>{a.codigo}</b> — {a.detalhe} <em>“{a.trecho}”</em></li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })()}
                  <p className="clinical-review-note">O renderizador não valida nem altera a prescrição. Confira a dose por administração, os horários e cada mudança temporal. Ao confirmar abaixo, será gerada uma nova versão definitiva, identificada como revisada.</p>
                  <label className="approval">
                    <input
                      type="checkbox"
                      checked={approved || reviewPending}
                      disabled={busy}
                      onChange={(e) => {
                        if (e.target.checked) {
                          void authorizeReviewedPdf();
                        } else {
                          invalidate();
                        }
                      }}
                    />{" "}
                    Revisei o conteúdo integral, todas as páginas, a auditoria 5-A e cada orientação de dose, horário e mudança temporal. Autorizo esta versão (hash registrado no manifesto) para exportação{signature ? ", com a minha assinatura manuscrita cadastrada neste aparelho." : "; se houver imagem privada do titular, ela será incluída."}
                  </label>
                  <button
                    className="primary"
                    disabled={!approved || busy}
                    onClick={download}
                  >
                    <Download size={17} /> Baixar PDF
                  </button>
                  <button
                    className="text-button"
                    disabled={!approved || busy}
                    onClick={saveManifest}
                  >
                    Baixar manifesto SHA-256
                  </button>
                </div>
              )}
            </section>
          </div>
          <div className="bottom-notes">
            <span>
              <ShieldCheck size={16} /> Seu texto, preservado. Sem reescrita ou
              decisões clínicas automáticas.
            </span>
            <button
              onClick={() => {
                if (md && !window.confirm("Limpar o conteúdo deste documento?"))
                  return;
                invalidate();
                setMd("");
                setName("");
                setPatient("");
                setDetail("");
                setTab("upload");
              }}
            >
              <RotateCcw size={14} /> Novo documento
            </button>
          </div>
          <footer>
            <span>
              PANT STUDIO <b>·</b> SUPERNEUROPED
            </span>
            <span>Soli Deo Gloria</span>
          </footer>
        </section>
      </div>
    </div>
  );
}
