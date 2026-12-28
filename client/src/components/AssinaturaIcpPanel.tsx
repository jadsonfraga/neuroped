import { getAuthSessionEpoch } from "@/lib/authClient";
import { useEffect, useId, useRef, useState } from "react";
import {
  ShieldCheck,
  FileSignature,
  Loader2,
  Download,
  CheckCircle2,
  AlertTriangle,
  QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClinicalArchiveUnconfirmed, type ArchivedClinicalDocument } from "@/lib/clinicalDocumentsClient";
import { purgeLegacyCertificateCache } from "@/lib/certificateSession";
import {
  canUseCertificateVault,
  forgetCertificate,
  forgetCertificateFromAccount,
  loadCertificate,
  loadCertificateFromAccount,
  saveCertificate,
  saveCertificateToAccount,
  unlockCertificateFromAccount,
  type AccountCertificateEnvelope,
} from "@/lib/certificateVault";
import { isAccountWorkspaceRemoteMode } from "@/lib/accountWorkspace";
import { useAuth } from "@/contexts/AuthContext";
import { buildAppHashUrl } from "@/lib/appUrl";
import type { HealthDocumentMeta } from "@/lib/padesIcp";

export interface ArchivePdfMeta {
  signatureStatus: "unsigned" | "signed";
  signatureType?: string | null;
  signatureAlgorithm?: string | null;
  signerName?: string | null;
  certificateIssuer?: string | null;
  certificateValidUntil?: string | null;
}

interface Props {
  /** Constrói os bytes do PDF do documento a partir do estado atual da página. */
  buildPdf: () => Promise<Uint8Array>;
  /** Nome-base do arquivo (sem extensão). */
  filename: string;
  signerName?: string;
  location?: string;
  reason?: string;
  widgetRect?: number[];
  widgetPageIndex?: number;
  /** Persiste somente os bytes finais e metadados públicos; nunca recebe o .p12. */
  archivePdf?: (bytes: Uint8Array, meta: ArchivePdfMeta) => Promise<void | ArchivedClinicalDocument>;
  /** Documento de saúde: grava os OIDs do VALIDAR/ITI (tipo + CRM/UF) antes de assinar. */
  healthDocument?: HealthDocumentMeta;
  /** Quando presente, a assinatura eletrônica fica bloqueada com este motivo (ex.: regra SNCR). */
  signingBlockedReason?: string | null;
}

function signingErrorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : "";
  return msg || "Falha ao assinar. Confira a senha do certificado e tente novamente.";
}

/**
 * Assinatura digital ICP-Brasil (certificado A1 .p12) processada no navegador.
 * O arquivo é selecionado localmente ou recuperado de um envelope cifrado na
 * conta. Nunca transfere a senha; cada ação explícita pede nova digitação.
 */
export function AssinaturaIcpPanel({ buildPdf, filename, signerName, location, reason, widgetRect, widgetPageIndex, archivePdf, healthDocument, signingBlockedReason }: Props) {
  const uid = useId();
  const [p12, setP12] = useState<ArrayBuffer | null>(null);
  const [p12Name, setP12Name] = useState("");
  // Se o usuário trocar o arquivo .p12 antes do arrayBuffer() anterior resolver,
  // as duas leituras assíncronas correm em paralelo; sem esta trava, a que
  // resolve por último "vence" o setP12 independente de qual foi selecionada
  // por último — a UI podia mostrar o nome do certificado B enquanto os bytes
  // carregados (usados para assinar) eram do certificado A.
  const p12LoadIdRef = useRef(0);
  const [senha, setSenha] = useState("");
  const [cert, setCert] = useState<{ commonName: string; notAfter: Date; issuer: string } | null>(null);
  const [busy, setBusy] = useState<"" | "verify" | "sign" | "plain" | "save">("");
  const [erro, setErro] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [verif, setVerif] = useState<{ hash: string; qr: string; url: string } | null>(null);

  useEffect(() => {
    // Apaga versões anteriores que persistiam a chave privada e a senha.
    void purgeLegacyCertificateCache();
  }, []);

  const { user } = useAuth();
  const vaultAllowed = canUseCertificateVault(user);
  const remoteCertificateVault = isAccountWorkspaceRemoteMode();
  const [rememberCert, setRememberCert] = useState(false);
  const [stored, setStored] = useState(false);
  const [accountCertificate, setAccountCertificate] = useState<AccountCertificateEnvelope | null>(null);

  // No app remoto, recupera apenas o envelope cifrado da conta; o PFX só é
  // desbloqueado localmente após a senha correta. No modo local mantém o cofre do dispositivo.
  useEffect(() => {
    let cancelled = false;
    p12LoadIdRef.current += 1;
    setP12(null);
    setSenha("");
    setAccountCertificate(null);
    setCert(null);
    setStored(false);
    setP12Name("");
    if (!vaultAllowed) {
      setStored(false);
      setAccountCertificate(null);
      return;
    }
    if (remoteCertificateVault) {
      void (async () => {
        try {
          const record = await loadCertificateFromAccount(user);
          if (cancelled) return;
          if (record) {
            setAccountCertificate(record);
            setStored(true);
            setP12Name("Certificado A1 salvo na conta");
            return;
          }
        } catch {
          if (!cancelled) setErro("Cofre da conta indisponível. Recarregue para tentar novamente. Nenhum certificado do dispositivo foi carregado.");
        }
      })();
    } else {
      void loadCertificate(user).then((record) => {
        if (cancelled || !record) return;
        p12LoadIdRef.current += 1;
        setP12(record.p12);
        setP12Name(record.fileName);
        setStored(true);
      }).catch(() => { /* segue com seleção manual */ });
    }
    return () => { cancelled = true; };
  }, [vaultAllowed, remoteCertificateVault, user]);

  async function esquecer() {
    setErro("");
    try {
      // No app remoto remove o envelope da conta e qualquer cópia antiga do aparelho.
      if (remoteCertificateVault) await forgetCertificateFromAccount(user);
      await forgetCertificate(user);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível remover o certificado salvo.");
      return;
    }
    setStored(false);
    setAccountCertificate(null);
    setP12(null);
    setP12Name("");
    setCert(null);
    setSenha("");
    setOkMsg(remoteCertificateVault ? "Certificado removido do cofre da conta." : "Certificado removido deste dispositivo.");
  }

  async function persistirCertificado(bytes: ArrayBuffer, password: string, epoch: number): Promise<string | null> {
    if (!vaultAllowed || !rememberCert || stored) return null;
    try {
      if (remoteCertificateVault) {
        const record = await saveCertificateToAccount(user, bytes, password, epoch);
        if (epoch !== getAuthSessionEpoch()) return null;
        setAccountCertificate(record);
        setP12Name("Certificado A1 salvo na conta");
        setStored(true);
        // Migração concluída: não manter uma segunda cópia no aparelho.
        await forgetCertificate(user).catch(() => undefined);
        return null;
      }
      await saveCertificate(user, bytes, p12Name || "certificado-a1.pfx");
      setStored(true);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Não foi possível memorizar o certificado.";
    }
  }

  async function gerarComprovante(bytes: Uint8Array) {
    try {
      const { sha256Hex } = await import("@/lib/icpSign");
      const hash = await sha256Hex(bytes);
      const url = buildAppHashUrl("/verificar", { h: hash });
      const QRCode = (await import("qrcode")).default;
      const qr = await QRCode.toDataURL(url, { width: 240, margin: 1, errorCorrectionLevel: "M" });
      setVerif({ hash, qr, url });
    } catch {
      /* comprovante é best-effort */
    }
  }

  async function onPickP12(e: React.ChangeEvent<HTMLInputElement>) {
    setErro(""); setOkMsg(""); setCert(null);
    const f = e.target.files?.[0];
    if (!f) return;
    const loadId = ++p12LoadIdRef.current;
    setP12Name(f.name);
    const bytes = await f.arrayBuffer();
    if (loadId !== p12LoadIdRef.current) return;
    setP12(bytes);
    setStored(false);
    setOkMsg("Certificado carregado. Verifique a senha correta para memorizá-lo na conta.");
  }

  async function verificar() {
    if (!p12 && !(remoteCertificateVault && accountCertificate)) {
      setErro("Selecione o arquivo .p12/.pfx ou use o certificado salvo na conta.");
      return;
    }
    if (!senha) { setErro("Informe a senha do certificado."); return; }
    const password = senha;
    setSenha("");
    const epoch = getAuthSessionEpoch();
    let ephemeralPfx: ArrayBuffer | null = null;
    setErro(""); setOkMsg(""); setBusy("verify");
    try {
      const { readP12Info } = await import("@/lib/icpSign");
      const candidate = p12 ?? (ephemeralPfx = await unlockCertificateFromAccount(user, accountCertificate!, password));
      if (epoch !== getAuthSessionEpoch()) return;
      const info = readP12Info(candidate, password);
      setCert({ commonName: info.commonName, notAfter: info.notAfter, issuer: info.issuer });
      const persistenceError = p12 ? await persistirCertificado(candidate, password, epoch) : null;
      if (epoch !== getAuthSessionEpoch()) return;
      setOkMsg(persistenceError
        ? "Senha validada. O certificado continua disponível nesta aba, mas não foi memorizado na conta."
        : (vaultAllowed && rememberCert
          ? (remoteCertificateVault
            ? "Senha validada; certificado memorizado de forma criptografada na conta. A senha não foi enviada nem salva."
            : "Certificado memorizado de forma criptografada neste dispositivo. A senha não foi salva.")
          : "Certificado aberto localmente, sem verificação da cadeia ICP-Brasil. Digite a senha novamente para assinar."));
      if (persistenceError) setErro(persistenceError);
    } catch (error) {
      setErro(signingErrorMessage(error));
      return;
    } finally {
      if (ephemeralPfx) new Uint8Array(ephemeralPfx).fill(0);
      setBusy("");
    }
  }

  async function baixarSemAssinar() {
    setErro(""); setOkMsg(""); setBusy("plain");
    try {
      const { downloadBytes } = await import("@/lib/icpSign");
      const bytes = await buildPdf();
      downloadBytes(bytes, `${filename}.pdf`);
      if (archivePdf) {
        try {
          const archived = await archivePdf(bytes, {
            signatureStatus: "unsigned",
            signatureType: null,
            signatureAlgorithm: null,
            signerName: null,
          });
          setOkMsg(archived?.reconciled ? "PDF baixado e arquivamento confirmado no Prontuário." : "PDF gerado, baixado e arquivado com retenção permanente.");
        } catch (archiveError) {
          setOkMsg(archiveError instanceof ClinicalArchiveUnconfirmed ? "PDF gerado e baixado; arquivamento a conferir." : "PDF gerado e baixado; o arquivamento não foi concluído.");
          setErro(archiveError instanceof Error ? archiveError.message : "Storage indisponível para arquivar o PDF.");
        }
      } else {
        setOkMsg("PDF gerado (sem assinatura).");
      }
      await gerarComprovante(bytes);
    } catch (error) {
      // O gerador recusa com motivo claro (texto não aprovado, QA, registro
      // profissional ausente): mostrar o motivo em vez da falha genérica.
      setErro(error instanceof Error && error.message ? error.message : "Falha ao gerar o PDF do documento.");
    } finally { setBusy(""); }
  }

  async function gerarEAssinar() {
    if (signingBlockedReason) { setErro(signingBlockedReason); return; }
    if (!p12 && !(remoteCertificateVault && accountCertificate)) {
      setErro("Selecione o arquivo .p12/.pfx ou use o certificado salvo na conta.");
      return;
    }
    if (!senha) { setErro("Informe a senha do certificado."); return; }
    const password = senha;
    setSenha("");
    const epoch = getAuthSessionEpoch();
    let ephemeralPfx: ArrayBuffer | null = null;
    setErro(""); setOkMsg(""); setBusy("sign");
    let persistenceError: string | null = null;
    try {
      const { signPdfWithP12, downloadBytes, readP12Info } = await import("@/lib/icpSign");
      const activeP12 = p12 ?? (ephemeralPfx = await unlockCertificateFromAccount(user, accountCertificate!, password));
      if (epoch !== getAuthSessionEpoch()) return;
      const certificateInfo = readP12Info(activeP12, password);
      setCert({ commonName: certificateInfo.commonName, notAfter: certificateInfo.notAfter, issuer: certificateInfo.issuer });
      if (p12) persistenceError = await persistirCertificado(activeP12, password, epoch);
      const pdfBytes = await buildPdf();
      if (epoch !== getAuthSessionEpoch()) return;
      const signed = await signPdfWithP12(pdfBytes, activeP12, password, {
        reason: reason ?? "Assinatura digital ICP-Brasil",
        name: signerName,
        location,
        widgetRect,
        widgetPageIndex,
        healthDocument,
      });
      if (epoch !== getAuthSessionEpoch()) return;
      downloadBytes(signed, `${filename}-assinatura-nao-validada.pdf`);
      if (archivePdf) {
        try {
          await archivePdf(signed, {
            signatureStatus: "signed",
            signatureType: "ICP-Brasil A1 / PAdES",
            signatureAlgorithm: "ETSI.CAdES.detached",
            signerName: certificateInfo.commonName || signerName || null,
            certificateIssuer: certificateInfo.issuer,
            certificateValidUntil: certificateInfo.notAfter.toISOString(),
          });
          setOkMsg("PDF assinado localmente e arquivado; confira a validação independente antes de emitir.");
        } catch (archiveError) {
          setOkMsg("PDF assinado localmente; validação ICP-Brasil e arquivamento não concluídos. Não emitir.");
          setErro(archiveError instanceof Error ? archiveError.message : "Storage indisponível para arquivar o PDF.");
        }
      } else {
        setOkMsg("PDF assinado localmente, sem validação independente. Não emitir antes de validar.");
      }
      if (persistenceError) {
        setOkMsg("PDF assinado localmente, sem validação independente; certificado não memorizado.");
        setErro(persistenceError);
      }
      if (epoch === getAuthSessionEpoch()) await gerarComprovante(signed);
    } catch (error) {
      setErro(signingErrorMessage(error));
      return;
    } finally {
      if (ephemeralPfx) new Uint8Array(ephemeralPfx).fill(0);
      setBusy("");
    }
  }

  return (
    <section className="rounded-2xl border border-amber-300/60 bg-amber-50/60 dark:border-amber-800/50 dark:bg-amber-950/20 p-4 print:hidden">
      <div className="flex items-center gap-2 mb-1">
        <ShieldCheck className="w-5 h-5 text-amber-600" />
        <h3 className="text-sm font-bold text-foreground">Assinatura digital ICP-Brasil (certificado A1)</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Selecione seu certificado <strong>.p12 / .pfx</strong> (A1). A assinatura ocorre localmente.
        Após validar a senha, o administrador pode guardar o PFX cifrado na conta; a senha nunca é enviada ou salva.
      </p>

      {(p12 || accountCertificate) && (
        <div className="mb-3 rounded-lg border border-blue-300 bg-blue-50 p-2 dark:border-blue-800 dark:bg-blue-950/30">
          <p className="flex items-center gap-1.5 text-xs text-blue-800 dark:text-blue-200">
            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
            {stored
              ? (remoteCertificateVault
                ? "Certificado memorizado na conta, protegido por criptografia; a senha não é salva."
                : `Certificado memorizado neste dispositivo (${p12Name}), cifrado; a senha não é salva.`)
              : (p12
                ? "Certificado carregado somente na memória desta aba até validar a senha."
                : "Certificado salvo na conta; informe a senha para desbloqueá-lo.")}
          </p>
          {(stored || accountCertificate) && (
            <button type="button" onClick={() => void esquecer()} className="mt-1 text-[11px] text-red-700 hover:underline" data-testid="button-forget-cert">
              Esquecer certificado salvo
            </button>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          {/* Os dois rótulos abaixo eram <label> soltos, sem htmlFor e sem envolver
              o campo — visualmente corretos, programaticamente desconectados. O de
              senha passava no axe só porque o placeholder serve de nome fraco; o de
              arquivo não tinha nada e ficava sem nome acessível. */}
          <label htmlFor={`${uid}-p12`} className="text-[11px] font-semibold text-muted-foreground">
            Certificado (.p12 / .pfx)
          </label>
          <Input
            id={`${uid}-p12`}
            type="file"
            accept=".p12,.pfx"
            onChange={onPickP12}
            className="text-xs"
            data-testid="input-p12"
          />
          {vaultAllowed && (
            <label className="mt-1 flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" className="h-6 w-6 shrink-0" checked={rememberCert} onChange={(e) => setRememberCert(e.target.checked)} data-testid="checkbox-remember-cert" />
              {remoteCertificateVault
                ? "Memorizar na conta (admin; senha não é enviada nem salva)"
                : "Memorizar neste dispositivo (admin; cifrado; senha não é salva)"}
            </label>
          )}
          {p12Name && (
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{p12Name}</p>
          )}
        </div>
        <div>
          <label htmlFor={`${uid}-p12-senha`} className="text-[11px] font-semibold text-muted-foreground">
            Senha do certificado
          </label>
          <Input
            id={`${uid}-p12-senha`}
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="••••••••"
            className="text-xs"
            data-testid="input-p12-senha"
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </div>
      </div>

      {signingBlockedReason && (
        <div className="mt-3 flex items-start gap-1.5 rounded-lg border border-amber-400 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100" role="status" data-testid="signing-blocked">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>{signingBlockedReason}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={verificar}
          disabled={!!busy || (!p12 && !accountCertificate) || !senha}
        >
          {busy === "verify" ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          Verificar certificado
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={gerarEAssinar}
          disabled={!!busy || (!p12 && !accountCertificate) || !senha || !!signingBlockedReason}
          data-testid="button-sign"
        >
          {busy === "sign" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSignature className="w-4 h-4" />}
          Gerar PDF e assinar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={baixarSemAssinar}
          disabled={!!busy}
        >
          {busy === "plain" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          PDF sem assinar
        </Button>
      </div>

      {cert && (
        <div className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-2.5 text-xs">
          <p className="font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Dados do certificado lidos localmente
          </p>
          <p className="text-emerald-900/80 dark:text-emerald-200/80">Titular: {cert.commonName}</p>
          <p className="text-emerald-900/80 dark:text-emerald-200/80">Emissor: {cert.issuer}</p>
          <p className="text-emerald-900/80 dark:text-emerald-200/80">
            Válido até: {cert.notAfter.toLocaleDateString("pt-BR")}
          </p>
        </div>
      )}
      {erro && (
        <p className="mt-2 text-xs text-red-700 dark:text-red-300 flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5" /> {erro}
        </p>
      )}
      {okMsg && (
        <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> {okMsg}
        </p>
      )}

      {verif && (
        <div className="mt-3 rounded-xl border border-border bg-background/70 p-3">
          <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-primary" /> Comprovante verificável (QR)
          </p>
          <div className="mt-2 flex flex-col sm:flex-row gap-3 items-start">
            <img
              src={verif.qr}
              alt="QR de verificação do documento"
              className="w-32 h-32 rounded-lg border border-border bg-white p-1"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-[11px] text-muted-foreground leading-snug">
                Escaneie para abrir a verificação e confira a integridade do PDF baixado. O QR
                carrega a impressão digital (SHA-256) do documento.
              </p>
              <p className="text-[10px] font-mono break-all text-muted-foreground" data-testid="doc-hash">
                SHA-256: {verif.hash}
              </p>
              <div className="flex flex-wrap gap-2 pt-0.5">
                <a
                  href={verif.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Abrir página de verificação
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = verif.qr;
                    a.download = `${filename}-qr-verificacao.png`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                  }}
                  className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Baixar QR (PNG)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="mt-3 text-[10px] text-muted-foreground leading-snug">
        A assinatura local não comprova cadeia ICP-Brasil, revogação ou vínculo com o médico. Não emita o PDF antes de validação independente. A senha não é persistida; se optar por memorizar, o PFX cifrado permanece no cofre da conta ou do dispositivo.
      </p>
    </section>
  );
}
