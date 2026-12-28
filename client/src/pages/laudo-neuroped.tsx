import { useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { dashboardKeyFor } from "@/lib/agendaProvider";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { apiRequest } from "@/lib/queryClient";
import { resolveTodayVisit } from "@/lib/todayVisit";
import type { OperationsDashboard } from "@shared/operations";
import { roleHasPermission } from "@shared/permissions";
import { useEffect, useMemo, useState } from "react";
import { FileText, Printer, RefreshCw, PenSquare, Sparkles, Copy, ClipboardPaste, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/PageHero";
import { brandAssets } from "@/components/BrandAssets";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AssinaturaIcpPanel } from "@/components/AssinaturaIcpPanel";
import { escapeHtml } from "@/lib/htmlEscape";
import { archiveClinicalPdf } from "@/lib/clinicalDocumentsClient";
import { gerarEValidar, type EntradaLaudo } from "@/lib/laudo/gerador";
import { laudoParaTexto } from "@/lib/laudo/paraTexto";
import {
  chaveRascunhoEditorLaudo,
  exigirTextoParaPdf,
  lerRascunhoEditorLaudo,
  serializarRascunhoEditorLaudo,
  textoLaudoDesatualizado,
} from "@/lib/laudo/rascunhoEditor";
import {
  criarAprovacaoEditorPdf,
  criarConfirmacaoEmissaoQa,
  exigirEmissaoQaLiberada,
  exigirPdfEditorLiberado,
  motivosBloqueioEmissaoQa,
  motivosBloqueioPdfEditor,
  papelPodeConfirmarEmissaoQa,
  sha256HexTexto,
  type ConfirmacaoEmissaoQa,
} from "@/lib/laudo/emissaoEditor";
import type { AprovacaoPant, Auditoria5A } from "@/lib/laudo/fluxoPant";
import { validarDoutrina, validarDoutrinaTexto } from "@/lib/laudo/doutrina";
import {
  issuerCityLine,
  issuerCredentials,
  useIssuer,
  type DocumentIssuer,
} from "@/lib/issuer";
import { captureOwnerPdfScope, loadOwnerFacsimileDataUrl, waitForOwnerFacsimileImage, ownerFacsimilePrintMarkup } from "@/lib/ownerPdfFacsimile";
import { dateStamp } from "@/lib/printDocument";
import { readRouteParam } from "@/lib/routeQuery";
import { loadPatientPrefill } from "@/lib/patientPrefillSource";
import { usePatientDataSource } from "@/hooks/usePatientDataSource";

/* ────────────────────────────────────────────────────────────
   Laudo Neuropediátrico — WebUI de geração assistida (embutida)
   Identidade do emissor: fonte única client/src/lib/issuer.ts
   Geração 100% local (sem API externa), com a doutrina PANT:
     CID-10/CID-11 em paralelo · sem perfumaria de IA · sem "(est.)"
──────────────────────────────────────────────────────────── */

const CAMPOS_IDENTIFICACAO: { key: keyof EntradaLaudo; label: string; placeholder: string }[] = [
  { key: "paciente", label: "Nome do paciente", placeholder: "Ex.: Fulano de Tal" },
  { key: "dataNascimento", label: "Data de nascimento", placeholder: "AAAA-MM-DD" },
  { key: "idade", label: "Idade", placeholder: "Ex.: 7 anos" },
  { key: "sexo", label: "Sexo", placeholder: "Ex.: masculino" },
  { key: "cidade", label: "Cidade/UF", placeholder: "Ex.: Petrolina/PE" },
  { key: "dataAvaliacao", label: "Data da avaliação", placeholder: "AAAA-MM-DD" },
  { key: "protocolo", label: "Protocolo", placeholder: "Ex.: nº 2026-0145" },
];

const CAMPOS_CLINICOS: { key: keyof EntradaLaudo; label: string; ajuda: string; placeholder: string }[] = [
  { key: "motivoAvaliacao", label: "Motivo da avaliação", ajuda: "Demanda principal e encaminhamento.", placeholder: "Ex.: encaminhado pela escola para investigação de dificuldade de atenção e aprendizado…" },
  { key: "historiaClinica", label: "História clínica", ajuda: "História clínica geral, familiar, escolar e social.", placeholder: "Ex.: gestação sem intercorrências; parto a termo…" },
  { key: "historiaNeurodesenvolvimento", label: "História do neurodesenvolvimento", ajuda: "Marcos motores, de linguagem e sociais.", placeholder: "Ex.: sentou aos 8 meses, primeiros vocábulos aos 2 anos…" },
  { key: "gestacaoPartoPuerperio", label: "Gestação, parto e puerpério", ajuda: "Antecedentes perinatais.", placeholder: "Ex.: pré-natal com 8 consultas; Apgar 9/10…" },
  { key: "exameClinico", label: "Exame clínico", ajuda: "Estado geral, antropometria, cabeça, marcha etc.", placeholder: "Ex.: bom estado geral, perímetro cefálico no percentil 50…" },
  { key: "exameNeurologico", label: "Exame neurológico", ajuda: "Tônus, reflexos, coordenação, pares cranianos.", placeholder: "Ex.: tônus normal, reflexos presentes e simétricos…" },
  { key: "exameComportamental", label: "Exame comportamental / mental", ajuda: "Interação, atenção, linguagem, comportamento.", placeholder: "Ex.: contato visual fugaz, linguagem ecolálica parcial…" },
  { key: "escalasInstrumentos", label: "Escalas e instrumentos aplicados", ajuda: "Quais escalas/instrumentos foram usados.", placeholder: "Ex.: M-CHAT-R/F, SNAP-IV, avaliação fonoaudiológica…" },
  { key: "escalasResultado", label: "Resultado das escalas", ajuda: "Escores e classificação (números reais apenas).", placeholder: "Ex.: M-CHAT-R/F 6/23 — risco alto; SNAP-IV atenção 2.4…" },
  { key: "documentosAnalisados", label: "Documentos analisados", ajuda: "Laudos anteriores, laudos de outros profissionais.", placeholder: "Ex.: laudo fonoaudiológico de 03/2026; relatório escolar…" },
  { key: "hipoteseDiagnostica", label: "Hipótese / impressão diagnóstica (prosa)", ajuda: "Diagnósticos em prosa; o motor extrai os itens com CID.", placeholder: "Ex.: TEA nível 1 de gravidade (F84.0) associado a TDAH…; ou um por linha." },
  { key: "cid10", label: "CID-10 (paralelo)", ajuda: "Códigos CID-10 separados por ' · ' ou ', '.", placeholder: "Ex.: F84.0 · F90.0" },
  { key: "cid11", label: "CID-11 (paralelo)", ajuda: "Mesma ordem dos CID-10.", placeholder: "Ex.: 6A02.0 · 6A05.2" },
  { key: "conduta", label: "Conduta", ajuda: "Tratamento, medicações (com posologia se houver), encaminhamentos.", placeholder: "Ex.: iniciar metilfenidato; encaminhamento para fonoaudiologia e terapia ocupacional…" },
  { key: "recomendacoes", label: "Recomendações", ajuda: "Orientações à família e à escola.", placeholder: "Ex.: orientações de rotina, adaptações escolares…" },
];

function limpo(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function buildPrintHtml(texto: string, issuer: DocumentIssuer, facsimile?: string | null): string {
  const today = new Date().toLocaleDateString("pt-BR");
  const safeText = escapeHtml(texto.trim() || "Sem conteúdo informado.");
  const esc = escapeHtml;
  const credenciais = issuerCredentials(issuer);
  const emitLinha1 = [issuer.doctorName, credenciais].filter(Boolean).join(" · ");
  const emitLinha2 = [issuer.specialty, issuerCityLine(issuer)].filter(Boolean).join(" · ");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Laudo Médico Neuropediátrico</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&family=Carlito:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:14mm 16mm 18mm 16mm}
:root{--navy:#1E2A4A;--navyd:#0B1024;--bordo:#7A1F2B;--gold:#C9A961;--goldd:#A88844;--teal:#2E7163;
  --ivory:#FBF8F0;--ink:#5B5B6B;--graf:#2C2C3E;--line:#D9D2C2;
  --logo-gold-soft:#F6E7B5;--logo-navy:#101A2D;
  --white:#fff;--gold-deep:#B98A24;--gold-hi:#F4D36C;--note:#888;
  --gold-veil:rgba(201,169,97,.55);--shadow-soft:rgba(0,0,0,.3)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--white);font-family:'Carlito',Arial,sans-serif;font-size:10.5pt;color:var(--graf)}
.head{padding:4.5mm 6mm 4mm;background:linear-gradient(135deg,var(--logo-navy) 0%,var(--navy) 44%,var(--bordo) 100%);
  color:var(--ivory);display:flex;align-items:center;gap:4mm;
  border-radius:2mm;margin-bottom:0;
  box-shadow:inset 0 -1mm 0 var(--gold-veil)}
.head .bk{flex:1 1 auto}
.head .wm{font-family:'Cormorant Garamond',Georgia,serif;font-size:16pt;font-weight:700;
  letter-spacing:.05em;color:var(--white);line-height:1;text-shadow:0 1px 0 var(--shadow-soft)}
.head .tg{font-size:6pt;letter-spacing:.25em;text-transform:uppercase;
  color:var(--logo-gold-soft);margin-top:1mm}
.head .rt{text-align:right}
.head .doc-title{font-family:'Cormorant Garamond',Georgia,serif;font-size:11pt;font-weight:700;
  letter-spacing:.08em;color:var(--white);white-space:nowrap}
.head .emit{font-size:7pt;color:var(--logo-gold-soft);margin-top:1.5mm;line-height:1.5}
.ribbon{height:1.9mm;display:flex;margin-bottom:8mm}
.ribbon i{display:block;height:100%}
.ribbon .g{width:34%;background:linear-gradient(90deg,var(--gold-deep),var(--gold-hi),var(--gold-deep))}
.ribbon .t{width:22%;background:var(--teal)}
.ribbon .b{width:22%;background:var(--bordo)}
.ribbon .n{width:22%;background:var(--navyd)}
.doc-text{font-size:10.5pt;line-height:1.75;white-space:pre-wrap;color:var(--graf)}
.sig-area{margin-top:24pt;border-top:.75pt solid var(--logo-navy);padding-top:8pt;text-align:center}
.sig-nm{font-family:'Cormorant Garamond',Georgia,serif;font-size:11pt;font-weight:600;color:var(--logo-navy)}
.sig-rg{font-size:7pt;color:var(--ink);margin-top:2pt}
.footer{margin-top:18pt;border-top:.4pt solid var(--line);padding-top:6pt;
  font-size:7pt;color:var(--ink);display:flex;justify-content:space-between}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .head{border-radius:0}}
</style>
</head>
<body>
  <div class="head">
    <div class="bk">
      <div class="wm">${esc(issuer.clinicName)}</div>
      <div class="tg">${esc(issuer.specialty)}</div>
    </div>
    <div class="rt">
      <div class="doc-title">Laudo Médico Neuropediátrico</div>
      <div class="emit">${esc(emitLinha1)}${emitLinha2 ? `<br>\n        ${esc(emitLinha2)}` : ""}</div>
    </div>
  </div>
  <div class="ribbon"><i class="g"></i><i class="t"></i><i class="b"></i><i class="n"></i></div>
  <main class="doc-text">${safeText}</main>
  <div class="sig-area">
    ${ownerFacsimilePrintMarkup(facsimile)}
    <div class="sig-nm">${esc(issuer.doctorName)}</div>
    <div class="sig-rg">${esc([credenciais, issuer.specialty].filter(Boolean).join(" — "))}</div>
    <div class="sig-rg" style="margin-top:6pt;font-size:6pt;color:var(--note)">
      Sem assinatura digital nesta versão
    </div>
  </div>
  <div class="footer">
    <span>Emitido em: ${today} — NeuroPed EDJ</span>
    <span>Versão para revisão · sem assinatura digital</span>
  </div>
</body>
</html>`;
}

const ENTRADA_VAZIA: EntradaLaudo = {
  paciente: "",
  dataNascimento: "",
  idade: "",
  sexo: "",
  cidade: "",
  dataAvaliacao: "",
  protocolo: "",
  motivoAvaliacao: "",
  historiaClinica: "",
  historiaNeurodesenvolvimento: "",
  gestacaoPartoPuerperio: "",
  exameClinico: "",
  exameNeurologico: "",
  exameComportamental: "",
  escalasInstrumentos: "",
  escalasResultado: "",
  documentosAnalisados: "",
  hipoteseDiagnostica: "",
  cid10: "",
  cid11: "",
  conduta: "",
  recomendacoes: "",
  diagnosticos: [],
};

export default function LaudoNeuropedPage() {
  useHashLocation();
  useSearch();
  const patientId = readRouteParam("patientId") || null;
  const appointmentId = readRouteParam("appointmentId");
  const clinicId = readRouteParam("clinicId");
  const { user, isAuthenticated, accessMode } = useAuth();
  const { activeClinicId, activeClinic, isLoading } = useClinic();
  const sessionEpoch = getAuthSessionEpoch();
  const linked = Boolean(appointmentId || clinicId);
  const canCheck = Boolean(linked && appointmentId && patientId && clinicId && clinicId === activeClinicId
    && isAuthenticated && accessMode === "remote" && user?.id && !isLoading
    && activeClinic?.id === clinicId && activeClinic.status === "active"
    && roleHasPermission(activeClinic.role, "clinical.write"));
  const agenda = useQuery<OperationsDashboard>({
    queryKey: ["consulta-de-hoje", user?.id, activeClinicId, sessionEpoch, appointmentId],
    queryFn: async () => (await apiRequest("GET", dashboardKeyFor(null))).json(),
    enabled: canCheck,
    staleTime: 0,
    gcTime: 0,
  });
  const appointment = canCheck && !agenda.isError
    && resolveTodayVisit(agenda.data, appointmentId, { clinicId: activeClinicId, userId: user?.id }, patientId);
  if (linked && (isLoading || (canCheck && agenda.isPending))) return <p role="status">Conferindo vínculo do atendimento…</p>;
  if (linked && !appointment) return <div role="alert">
    <p>Não foi possível confirmar o vínculo do laudo com este atendimento.</p>
    <Link href="/agenda" className="underline">Voltar à agenda</Link>
  </div>;

  const scope = JSON.stringify([user?.id, sessionEpoch, activeClinicId, patientId, appointmentId]);
  return <LaudoNeuropedForm key={scope} patientId={patientId} sessionEpoch={sessionEpoch}
    userId={user?.id ?? null} clinicId={activeClinicId ?? null}
    papelUsuario={activeClinic?.role ?? null}
    appointment={appointment ? { id: appointment.id, clinicId } : undefined} />;
}

function LaudoNeuropedForm({ patientId, sessionEpoch, userId, clinicId, papelUsuario, appointment }: {
  patientId: string | null;
  sessionEpoch: ReturnType<typeof getAuthSessionEpoch>;
  userId: string | null;
  clinicId: string | null;
  papelUsuario: string | null;
  appointment?: { id: string; clinicId: string };
}) {
  const { issuer } = useIssuer();
  // Rascunho local do editor, amarrado a este vínculo (usuário + clínica +
  // paciente + atendimento): antes, campos e texto viviam só em memória e
  // qualquer recarregamento ou perda de sessão apagava o laudo em elaboração.
  const chaveRascunho = useMemo(
    () => chaveRascunhoEditorLaudo({
      usuarioId: userId,
      clinicaId: clinicId,
      pacienteId: patientId,
      atendimentoId: appointment?.id ?? null,
    }),
    [userId, clinicId, patientId, appointment?.id],
  );
  const [rascunhoInicial] = useState(() => {
    try {
      return lerRascunhoEditorLaudo(window.localStorage.getItem(chaveRascunho));
    } catch {
      return null;
    }
  });
  const [entrada, setEntrada] = useState<EntradaLaudo>(() => rascunhoInicial?.entrada ?? ENTRADA_VAZIA);
  const [texto, setTexto] = useState(() => rascunhoInicial?.texto ?? "");
  const [recuperadoEm, setRecuperadoEm] = useState<string | null>(() => {
    if (!rascunhoInicial) return null;
    const temConteudo = rascunhoInicial.texto.trim().length > 0
      || Object.values(rascunhoInicial.entrada).some((v) => typeof v === "string" && v.trim().length > 0);
    return temConteudo ? rascunhoInicial.salvoEm : null;
  });
  const [salvoEm, setSalvoEm] = useState("");
  const [entradaDaGeracao, setEntradaDaGeracao] = useState<EntradaLaudo | null>(null);
  const [editando, setEditando] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [copiado, setCopiado] = useState(false);

  // Gate de emissão do PDF (decisão do titular, 2026-12-20): o mesmo gate
  // do Renderizador — auditoria 5-A executada sobre o texto + aprovação
  // explícita ligada ao SHA-256 dele. O hash acompanhado é o do texto
  // aparado, que é exatamente o texto que entra no PDF.
  const [auditoriaEditor, setAuditoriaEditor] = useState<Auditoria5A | null>(null);
  const [aprovacaoEditor, setAprovacaoEditor] = useState<AprovacaoPant | null>(null);
  const [hashTextoAtual, setHashTextoAtual] = useState<string | null>(null);
  const [erroEmissao, setErroEmissao] = useState("");

  useEffect(() => {
    let cancelado = false;
    const timer = setTimeout(() => {
      const limpo = texto.trim();
      if (!limpo) {
        setHashTextoAtual(null);
        return;
      }
      sha256HexTexto(limpo)
        .then((h) => {
          if (!cancelado) setHashTextoAtual(h);
        })
        .catch(() => {
          if (!cancelado) setHashTextoAtual(null);
        });
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [texto]);

  const motivosPdf = motivosBloqueioPdfEditor({
    textoSha256Atual: hashTextoAtual,
    auditoria: auditoriaEditor,
    aprovacao: aprovacaoEditor,
  });
  const pdfLiberado = motivosPdf.length === 0;

  // A emissão preserva o QA da geração e também exige avaliar o texto atual,
  // inclusive quando foi colado ou recuperado. A exceção do titular permanece
  // vinculada ao hash, papel e registro de violações.
  const [qaDaGeracao, setQaDaGeracao] = useState<{ aprovado: boolean; violacoes: string[] } | null>(null);
  const [confirmacaoQa, setConfirmacaoQa] = useState<ConfirmacaoEmissaoQa | null>(null);
  const [erroQa, setErroQa] = useState("");
  const qaDoTexto = useMemo(() => (texto.trim() ? validarDoutrinaTexto(texto.trim()) : null), [texto]);
  const qaAprovado = qaDaGeracao?.aprovado === false || qaDoTexto?.aprovado === false
    ? false : (qaDoTexto?.aprovado ?? qaDaGeracao?.aprovado ?? null);
  const violacoesQa = [...new Set([...(qaDaGeracao?.violacoes ?? []), ...(qaDoTexto?.violacoes ?? [])])];
  const motivosQa = motivosBloqueioEmissaoQa({
    qaAprovado,
    textoSha256Atual: hashTextoAtual,
    confirmacao: confirmacaoQa,
  });
  const emissaoQaLiberada = motivosQa.length === 0;
  const podeConfirmarQa = papelPodeConfirmarEmissaoQa(papelUsuario);

  const confirmarEmissaoQa = async () => {
    if (!userId) {
      setErroQa("Sessão sem usuário identificado: não é possível registrar a confirmação.");
      return;
    }
    try {
      const confirmacao = await criarConfirmacaoEmissaoQa({
        texto: exigirTextoParaPdf(texto),
        violacoes: violacoesQa,
        confirmadoPor: userId,
        papel: papelUsuario,
      });
      setConfirmacaoQa(confirmacao);
      setErroQa("");
    } catch (error) {
      setErroQa(error instanceof Error ? error.message : "Não foi possível registrar a confirmação.");
    }
  };

  const aprovarTextoParaPdf = async () => {
    if (!userId) {
      setErroEmissao("Sessão sem usuário identificado: não é possível registrar a aprovação.");
      return;
    }
    try {
      const { auditoria, aprovacao } = await criarAprovacaoEditorPdf({
        texto: exigirTextoParaPdf(texto),
        aprovadoPor: userId,
      });
      setAuditoriaEditor(auditoria);
      setAprovacaoEditor(aprovacao);
      setErroEmissao("");
    } catch (error) {
      setErroEmissao(error instanceof Error ? error.message : "Não foi possível registrar a aprovação.");
    }
  };

  const { source: patientSource, ready: patientSourceReady } = usePatientDataSource();

  // Aberto a partir de um paciente, o laudo já nasce identificado. Antes, o
  // `patientId` só era usado nos metadados do documento salvo: quem vinha da
  // ficha do paciente redigitava nome e data de nascimento — justamente os
  // campos em que um erro de digitação compromete o documento. A receita C1 já
  // fazia isso; o laudo estava fora do padrão.
  //
  // Só preenche campo VAZIO: conteúdo já digitado nunca é sobrescrito.
  useEffect(() => {
    if (!patientId || !patientSourceReady) return;
    let cancelled = false;
    loadPatientPrefill(patientId, patientSource)
      .then((patient) => {
        if (cancelled) return;
        if (!patient.name) return;
        setEntrada((current) => ({
          ...current,
          paciente: current.paciente || patient.name,
          dataNascimento: current.dataNascimento || patient.birthDate || "",
          cid10: current.cid10 || patient.diagnosisCode || "",
        }));
      })
      .catch(() => {
        // Sem backend alcançável o laudo continua totalmente preenchível à mão.
      });
    return () => {
      cancelled = true;
    };
  }, [patientId, patientSource, patientSourceReady]);

  // Salvamento automático do rascunho neste aparelho (só neste navegador e
  // só neste vínculo). Editor vazio apaga o rascunho salvo — é o que faz
  // "Limpar" e "Descartar rascunho" limparem também o armazenamento.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const temConteudo = texto.trim().length > 0
          || Object.values(entrada).some((v) => typeof v === "string" && v.trim().length > 0);
        if (!temConteudo) {
          window.localStorage.removeItem(chaveRascunho);
          setSalvoEm("");
          return;
        }
        window.localStorage.setItem(chaveRascunho, serializarRascunhoEditorLaudo(entrada, texto));
        setSalvoEm(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      } catch {
        /* armazenamento indisponível: o editor segue só em memória */
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [entrada, texto, chaveRascunho]);

  const descartarRascunho = () => {
    setEntrada(ENTRADA_VAZIA);
    setTexto("");
    setShowPreview(false);
    setEntradaDaGeracao(null);
    setRecuperadoEm(null);
    setAuditoriaEditor(null);
    setAprovacaoEditor(null);
    setErroEmissao("");
    setQaDaGeracao(null);
    setConfirmacaoQa(null);
    setErroQa("");
  };

  const textoDesatualizado = textoLaudoDesatualizado(entrada, entradaDaGeracao);

  const configurado = useMemo(() => {
    return (
      limpo(entrada.paciente).length > 1 &&
      (limpo(entrada.hipoteseDiagnostica).length > 2 ||
        limpo(entrada.motivoAvaliacao).length > 2 ||
        limpo(entrada.conduta).length > 2)
    );
  }, [entrada]);

  const resultado = useMemo(() => {
    if (!configurado) return null;
    return gerarEValidar(entrada);
  }, [entrada, configurado]);

  const handleChange = (key: keyof EntradaLaudo) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setEntrada((prev) => ({ ...prev, [key]: e.target.value }));

  const handleGerar = () => {
    if (!resultado) return;
    const textoIntegral = laudoParaTexto(resultado.laudo);
    setTexto(textoIntegral);
    // Fotografia dos campos que geraram este texto: se os campos mudarem
    // depois, o editor avisa que o texto (e o PDF) ficou desatualizado.
    setEntradaDaGeracao(entrada);
    // Veredito do QA desta geração, fixado para a trava de emissão:
    // regenerar (ou limpar) zera a confirmação anterior do titular.
    setQaDaGeracao({
      aprovado: resultado.qa.startsWith("APROVADO"),
      violacoes: validarDoutrina(resultado.laudo).violacoes,
    });
    setConfirmacaoQa(null);
    setErroQa("");
    setEditando(false);
    setShowPreview(true);
  };

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* clipboard indisponível */
    }
  };

  const [printError, setPrintError] = useState("");

  const handlePrint = async () => {
    setPrintError("");
    try {
      // Gate de emissão (decisão 2026-12-20): sem aprovação explícita do
      // titular ligada ao hash do texto atual, nenhum PDF — nem o da
      // impressão. A conferência é feita sobre o texto aparado, o mesmo
      // que entra no documento.
      await exigirPdfEditorLiberado({
        texto: exigirTextoParaPdf(texto),
        auditoria: auditoriaEditor,
        aprovacao: aprovacaoEditor,
      });
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : "Não foi possível preparar o PDF.");
      return;
    }
    try {
      // Trava de QA (decisão 2026-12-20): com o QA de doutrina reprovado,
      // imprimir/salvar só prossegue com a confirmação explícita do
      // titular, registrada e ligada ao hash do texto atual.
      await exigirEmissaoQaLiberada({
        texto: exigirTextoParaPdf(texto),
        qaAprovado,
        confirmacao: confirmacaoQa,
      });
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : "Não foi possível preparar o PDF.");
      return;
    }
    const win = window.open("", "_blank");
    if (!win) { setPrintError("Impressão bloqueada pelo navegador."); return; }
    win.opener = null;
    try {
      const assertSameScope = captureOwnerPdfScope();
      const image = await loadOwnerFacsimileDataUrl();
      assertSameScope();
      win.document.write(buildPrintHtml(texto, issuer, image));
      win.document.close();
      await waitForOwnerFacsimileImage(win.document);
      assertSameScope();
      await new Promise(resolve => setTimeout(resolve, 400));
      assertSameScope();
      if (!win.closed) { win.focus(); win.print(); }
    } catch (error) {
      win.close();
      setPrintError(error instanceof Error ? error.message : "Não foi possível preparar o PDF.");
    }
  };

  const filename = `laudo-neuroped-${dateStamp()}`;

  const aprovado = resultado?.qa.startsWith("APROVADO");
  const aprovadoLabel = resultado
    ? resultado.qa.startsWith("APROVADO")
      ? "QA de doutrina: APROVADO — CID-10/CID-11 em paralelo, sem perfumaria de IA."
      : resultado.qa.replace("REPROVADO:", "QA de doutrina — corrigir antes de emitir:")
    : "";

  return (
    <div className="space-y-5 pb-8">
      <PageHero
        icon={FileText}
        eyebrow="documento clínico"
        title="Laudo Neuropediátrico"
        subtitle={appointment
          ? "Revise e guarde um rascunho privado no prontuário deste atendimento."
          : "Geração assistida embutida (100% local, sem API externa): preencha os dados clínicos, gere o laudo na estrutura PANT com QA automático de doutrina, revise e emita com assinatura ICP-Brasil."}
        gradient="from-primary to-chart-2"
      >
        <div className="flex flex-wrap gap-2">
          {appointment && patientId && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/prontuario?${new URLSearchParams({ patientId, appointmentId: appointment.id })}`}>
                Voltar ao prontuário do atendimento
              </Link>
            </Button>
          )}
          <Button onClick={() => setEditando((v) => !v)} variant={editando ? "default" : "outline"} size="sm" className="gap-2">
            <ClipboardPaste className="h-4 w-4" />
            {editando ? "Preenchendo" : "Voltar ao preenchimento"}
          </Button>
          <Button onClick={handleGerar} disabled={!configurado} size="sm" className="gap-2">
            <Sparkles className="h-4 w-4" /> Gerar laudo
          </Button>
          <Button onClick={() => setShowPreview((v) => !v)} variant="outline" size="sm" className="gap-2" disabled={!texto}>
            <FileText className="h-4 w-4" />
            {showPreview ? "Fechar prévia" : "Visualizar"}
          </Button>
          {!appointment && (
            <Button onClick={handlePrint} size="sm" className="gap-2" disabled={!texto}>
              <Printer className="h-4 w-4" /> Imprimir / Salvar PDF
            </Button>
          )}
          {printError && <span className="text-sm text-destructive" role="alert">{printError}</span>}
          <Button variant="secondary" size="sm" className="gap-2" onClick={() => {
            const temConteudo = texto.trim().length > 0
              || Object.values(entrada).some((v) => typeof v === "string" && v.trim().length > 0);
            if (temConteudo && !window.confirm("Limpar todos os campos e o texto do laudo? O rascunho salvo neste aparelho também será apagado.")) return;
            descartarRascunho();
          }}>
            <RefreshCw className="h-4 w-4" /> Limpar
          </Button>
        </div>
      </PageHero>

      {/* Foto do autor apenas na interface da aba — nunca entra no texto,
          na prévia nem no PDF do laudo. */}
      <div className="flex items-center gap-3 px-1" data-testid="laudo-autor">
        <img
          src={brandAssets.photography.escrevendoMarinho}
          alt="O médico escrevendo à mesa do consultório, com documentos ao lado"
          width="720"
          height="720"
          loading="lazy"
          decoding="async"
          className="h-12 w-12 shrink-0 rounded-2xl object-cover object-top ring-1 ring-border"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Editor do {issuer.doctorName || "médico responsável"} · Neuropediatria — o texto gerado aqui é
          sempre revisado por ele antes de qualquer emissão.
        </p>
      </div>

      {recuperadoEm && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          <span>
            Rascunho recuperado deste aparelho (salvo em {new Date(recuperadoEm).toLocaleString("pt-BR")}).
            Ele fica guardado só neste navegador, neste vínculo de paciente/atendimento.
          </span>
          <Button variant="ghost" size="sm" onClick={descartarRascunho}>
            Descartar rascunho
          </Button>
        </div>
      )}
      {!recuperadoEm && salvoEm && (
        <p role="status" className="text-xs text-muted-foreground">
          Rascunho salvo automaticamente neste aparelho às {salvoEm}.
        </p>
      )}

      {/* ── Preenchimento clínico (editor guiado) ─────────────── */}
      {editando && (
        <section className="rounded-2xl border border-border/70 bg-card/80 p-4 sm:p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-foreground">1 · Identificação do paciente</h2>
            <p className="mt-1 text-xs text-muted-foreground">Dados da capa do laudo. Preencha ao menos o nome.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CAMPOS_IDENTIFICACAO.map((c) => (
                <div key={c.key} className="space-y-1">
                  <Label htmlFor={`id-${c.key}`} className="text-xs">{c.label}</Label>
                  <Input
                    id={`id-${c.key}`}
                    value={entrada[c.key] as string}
                    onChange={handleChange(c.key)}
                    placeholder={c.placeholder}
                    // Calendário nas datas; um rascunho antigo em outro formato segue visível como texto.
                    type={c.placeholder === "AAAA-MM-DD" && /^(\d{4}-\d{2}-\d{2})?$/.test(entrada[c.key] as string) ? "date" : "text"}
                    data-testid={`input-${c.key}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-foreground">2 · Conteúdo clínico</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Texto livre: o motor preserva literalmente o que você escrever e compõe a prosa clínica ao redor. Preencha o que tiver; campos vazios recebem prosa neutra para revisão.
            </p>
            <div className="mt-3 space-y-3">
              {CAMPOS_CLINICOS.map((c) => (
                <div key={c.key} className="space-y-1">
                  <Label htmlFor={`cl-${c.key}`} className="text-xs">
                    {c.label}
                    <span className="ml-2 font-normal text-muted-foreground">{c.ajuda}</span>
                  </Label>
                  <Textarea
                    id={`cl-${c.key}`}
                    value={entrada[c.key] as string}
                    onChange={handleChange(c.key)}
                    placeholder={c.placeholder}
                    className="min-h-16 resize-y font-mono text-xs leading-relaxed"
                    data-testid={`textarea-${c.key}`}
                  />
                </div>
              ))}
            </div>
          </div>

          {!texto.trim() && configurado && resultado && (
            <div
              className={`rounded-xl border p-4 text-sm ${aprovado ? "border-emerald-400/60 bg-emerald-50/60 text-emerald-900" : "border-amber-400/70 bg-amber-50/70 text-amber-900"}`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {aprovado ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                {aprovadoLabel}
              </div>
              {!aprovado && (
                <pre className="mt-2 whitespace-pre-wrap text-xs">{resultado.qa.replace("REPROVADO:", "")}</pre>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Emissão do PDF: aprovação do titular ligada ao hash ──
          Decisão de 2026-12-20: o PDF do Editor passa pelo mesmo gate do
          Renderizador (auditoria 5-A + aprovação explícita com hash). */}
      <section className="rounded-2xl border border-border/70 bg-card/80 p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">Emissão do PDF — aprovação do titular</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Mesmo gate do Renderizador: imprimir/salvar e o PDF do painel de assinatura só são gerados
            depois da aprovação explícita do titular ligada ao hash (SHA-256) do texto atual, com a
            auditoria 5-A executada sobre ele. Se o texto mudar depois da aprovação, o hash muda e o
            PDF volta a ficar bloqueado.
          </p>
        </div>
        {pdfLiberado ? (
          <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4" />
            Texto aprovado para PDF por {aprovacaoEditor?.aprovadoPor} em{" "}
            {aprovacaoEditor ? new Date(aprovacaoEditor.aprovadoEm).toLocaleString("pt-BR") : ""} ·
            hash {aprovacaoEditor?.markdownSha256.slice(0, 12)}…
          </p>
        ) : (
          <div className="space-y-2">
            <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-amber-900">
              <AlertCircle className="h-4 w-4" />
              PDF ainda não liberado: {motivosPdf.join(", ")}.
            </p>
            <Button onClick={aprovarTextoParaPdf} size="sm" className="gap-2" disabled={!texto.trim() || !userId}>
              <CheckCircle2 className="h-4 w-4" /> Aprovar este texto para PDF
            </Button>
          </div>
        )}
        {erroEmissao && (
          <p role="alert" className="text-sm text-destructive">{erroEmissao}</p>
        )}
        {auditoriaEditor && auditoriaEditor.markdownSha256 === hashTextoAtual && auditoriaEditor.achados.length > 0 && (
          <div className="rounded-lg border border-amber-400/70 bg-amber-50/70 p-3 text-xs text-amber-900">
            <p className="font-semibold">Auditoria 5-A deste texto (só aponta; nunca altera o laudo):</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {auditoriaEditor.achados.map((a, i) => (
                <li key={i}>{a.codigo} — {a.detalhe} Trecho: “{a.trecho}”</li>
              ))}
            </ul>
          </div>
        )}
        {qaAprovado === false && (
          <div className="space-y-2 rounded-lg border border-amber-400/70 bg-amber-50/70 p-3">
            <p className="text-xs font-semibold text-amber-900">
              QA de doutrina reprovado neste laudo — a emissão (imprimir, gerar ou assinar o PDF) exige a
              confirmação explícita do titular, registrada com quem confirmou, o papel, o instante e o
              texto (hash) confirmado.
            </p>
            {violacoesQa.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900">
                {violacoesQa.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            )}
            {emissaoQaLiberada && confirmacaoQa ? (
              <p role="status" className="text-xs text-emerald-900">
                Emissão com QA reprovado confirmada por {confirmacaoQa.confirmadoPor} ({confirmacaoQa.papel}) em{" "}
                {new Date(confirmacaoQa.confirmadoEm).toLocaleString("pt-BR")} · hash{" "}
                {confirmacaoQa.textoSha256.slice(0, 12)}…
              </p>
            ) : (
              <div className="space-y-2">
                <p role="status" className="text-xs text-amber-900">
                  Emissão bloqueada por esta trava: {motivosQa.join(", ")}.
                </p>
                {podeConfirmarQa ? (
                  <Button onClick={confirmarEmissaoQa} size="sm" className="gap-2" disabled={!texto.trim() || !userId}>
                    <AlertCircle className="h-4 w-4" /> Confirmar emissão com QA reprovado
                  </Button>
                ) : (
                  <p className="text-xs text-amber-900">
                    Seu papel atual não pode confirmar esta emissão: só o titular (médico responsável ou
                    administração clínica, com permissão clínica de escrita) confirma — a confirmação da
                    recepção não conta.
                  </p>
                )}
              </div>
            )}
            {erroQa && (
              <p role="alert" className="text-sm text-destructive">{erroQa}</p>
            )}
          </div>
        )}
      </section>

      {/* ── Assinatura ICP-Brasil — bloco em destaque ─────────── */}
      <section
        className="rounded-3xl border-2 p-5 sm:p-6"
        style={{
          borderColor: "hsl(var(--chart-4) / 0.5)",
          background: "linear-gradient(135deg, hsl(var(--chart-4) / 0.06), hsl(var(--chart-5) / 0.04))",
        }}
      >
        <div className="flex items-center gap-2 mb-4">
          <PenSquare className="h-5 w-5" style={{ color: "hsl(var(--chart-4))" }} />
          <h2 className="text-base font-bold" style={{ color: "hsl(var(--chart-4))" }}>
            Assinatura Eletrônica ICP-Brasil
          </h2>
        </div>
        <AssinaturaIcpPanel
          filename={filename}
          signerName={issuer.doctorName || undefined}
          location={issuerCityLine(issuer) || undefined}
          reason="Laudo Neuropediatrico"
          healthDocument={{ kind: "relatorio", credentialsLine: issuer.credentialsLine }}
          signingBlockedReason={appointment ? "O laudo deste atendimento será arquivado como rascunho privado." : undefined}
          archivePdf={async (bytes, meta) => {
            if (appointment && getAuthSessionEpoch() !== sessionEpoch) {
              throw new Error("A sessão do atendimento mudou. Reabra o laudo pelo prontuário.");
            }
            return archiveClinicalPdf({
              bytes,
              filename,
              documentType: "laudo",
              title: "Laudo Médico Neuropediátrico",
              patientId,
              appointment,
              signatureStatus: meta.signatureStatus,
              signatureType: meta.signatureType,
              signatureAlgorithm: meta.signatureAlgorithm,
              signerName: meta.signerName,
              certificateIssuer: meta.certificateIssuer,
              certificateValidUntil: meta.certificateValidUntil,
              metadata: {
                patientId,
                source: "laudo-neuroped",
                textLength: texto.trim().length,
                emissaoPdf: aprovacaoEditor
                  ? {
                      aprovadoPor: aprovacaoEditor.aprovadoPor,
                      aprovadoEm: aprovacaoEditor.aprovadoEm,
                      textoSha256: aprovacaoEditor.markdownSha256,
                    }
                  : null,
                emissaoQaReprovado: qaAprovado === false && confirmacaoQa
                  ? {
                      confirmadoPor: confirmacaoQa.confirmadoPor,
                      papel: confirmacaoQa.papel,
                      confirmadoEm: confirmacaoQa.confirmadoEm,
                      textoSha256: confirmacaoQa.textoSha256,
                      violacoes: confirmacaoQa.violacoes,
                    }
                  : null,
              },
            });
          }}
          buildPdf={async () => {
            // Falha fechada nos dois modos: sem texto integral não há PDF —
            // nem o "sem assinar", nem o assinado. Antes, fora do atendimento
            // o painel gerava um PDF com "Sem conteudo informado." no corpo.
            const textoFinal = exigirTextoParaPdf(texto);
            // Gate de emissão (decisão 2026-12-20): mesmo gate do
            // Renderizador — sem aprovação+hash do texto atual, sem PDF,
            // nos dois modos (com ou sem atendimento vinculado).
            await exigirPdfEditorLiberado({
              texto: textoFinal,
              auditoria: auditoriaEditor,
              aprovacao: aprovacaoEditor,
            });
            // Trava de QA (decisão 2026-12-20): idem à impressão — QA
            // reprovado exige a confirmação registrada do titular, nos
            // dois modos do painel (com ou sem assinatura).
            await exigirEmissaoQaLiberada({
              texto: textoFinal,
              qaAprovado,
              confirmacao: confirmacaoQa,
            });
            const { buildDocumentPdf } = await import("@/lib/documentPdf");
            return buildDocumentPdf({
              includeOwnerFacsimile: !appointment,
              title: "Laudo Medico Neuropediatrico",
              subtitle: appointment ? "Rascunho privado do atendimento" : undefined,
              credentials: [
                [issuer.doctorName, issuerCredentials(issuer)].filter(Boolean).join(" - "),
                issuer.specialty,
              ].filter(Boolean),
              clinicName: issuer.clinicName,
              motto: issuer.motto,
              sections: [
                { heading: "Conteudo integral do laudo", body: textoFinal },
              ],
              footer: appointment ? "Rascunho sem assinatura. Uso restrito ao prontuário." :
                "Documento emitido eletronicamente pela plataforma NeuroPed EDJ. Quando assinado, " +
                "contem assinatura digital ICP-Brasil em padrao PAdES-BES com certificado A1 (.p12/.pfx), " +
                "anexada ao proprio PDF e conferivel em validador oficial.",
            });
          }}
        />
      </section>

      {/* ── Texto integral do laudo (revisão + emissão) ───────── */}
      <section className="rounded-2xl border border-border/70 bg-card/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-foreground">Texto integral do laudo</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Revise e ajuste o texto antes de imprimir ou assinar. O gerador produz a versão inicial; tudo é editável.
            </p>
          </div>
          <Button variant="ghost" size="sm" className="gap-2" onClick={handleCopiar} disabled={!texto}>
            {copiado ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiado ? "Copiado" : "Copiar"}
          </Button>
        </div>
        {textoDesatualizado && texto.trim().length > 0 && (
          <p role="alert" className="rounded-lg border border-amber-400/70 bg-amber-50/70 p-3 text-xs text-amber-900">
            Os campos clínicos mudaram depois da última geração. O texto abaixo — e qualquer PDF gerado dele —
            ainda corresponde à geração anterior: gere o laudo novamente ou ajuste o texto antes de imprimir ou assinar.
          </p>
        )}
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={
            editando
              ? "Preencha os campos clínicos acima e clique em \"Gerar laudo\"."
              : "Cole aqui o laudo médico completo, já com todos os dados do paciente…"
          }
          className="min-h-[520px] resize-y font-mono text-sm leading-relaxed"
          data-testid="textarea-laudo-integral"
        />
        {qaDoTexto && (
          <p role="status" className={qaAprovado ? "text-sm font-semibold text-emerald-900 dark:text-emerald-300" : "text-sm font-semibold text-destructive"}>
            QA de doutrina do texto atual: {qaAprovado ? "APROVADO" : "REPROVADO"}
          </p>
        )}
      </section>

      {showPreview && texto && (
        <div className="rounded-2xl border border-border bg-card/80 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/60">
            <span className="text-sm font-semibold">Pré-visualização</span>
            <Button variant="ghost" size="sm" onClick={() => setShowPreview(false)}>✕</Button>
          </div>
          <iframe
            srcDoc={buildPrintHtml(appointment ? `Rascunho privado do atendimento\n\n${texto}` : texto, issuer)}
            className="w-full"
            style={{ height: "680px", border: "none" }}
            title="Laudo Preview"
          />
        </div>
      )}
    </div>
  );
}
