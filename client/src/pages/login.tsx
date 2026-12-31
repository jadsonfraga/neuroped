import { FormEvent, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ExternalLink, Eye, EyeOff, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react";
import { SafeAssetImage, brandAssets } from "@/components/BrandAssets";
import { BRASAO } from "@/lib/brasaoAssets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { PUBLIC_HOME } from "@/lib/publicRoutes";
import { MEDICAL_URL } from "@/lib/zone";
import { VISITOR_HOME } from "@/security/routeGuardPolicy";
import { VENDA_ABERTA } from "@/lib/vendaAberta";

/**
 * Destino pós-login pedido pelo RouteGuard (`/login?next=...`).
 *
 * O parâmetro só pode devolver o profissional a uma rota interna: qualquer valor
 * absoluto, protocolo-relativo ou com esquema é descartado, para que um link
 * externo nunca use a tela de login como trampolim de redirecionamento.
 */
function safeNextRoute(): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw) return null;
  const candidate = raw.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;
  if (/[:\\]/.test(candidate)) return null;
  if (candidate === "/login") return null;
  return candidate;
}

/** Remove o `next` já consumido para não contaminar as próximas navegações. */
function clearNextParam(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("next")) return;
  url.searchParams.delete("next");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function readableLoginError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/401|credenciais|inválid|invalid/i.test(message)) return "E-mail ou senha não conferem. Verifique os dados e tente novamente.";
  if (/429|rate|muitas tentativas/i.test(message)) return "Muitas tentativas de login. Aguarde alguns minutos antes de tentar novamente.";
  if (/network|fetch|failed|backend|configur/i.test(message)) return "O servidor de autenticação não está disponível neste endereço. Abra a área médica protegida ou tente novamente mais tarde.";
  return "Não foi possível iniciar a sessão. Verifique a conexão e tente novamente.";
}

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { login, completeMfaLogin, isLoading, isAuthenticated, remoteConfigured, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Segunda etapa: senha conferiu numa conta com verificação em duas etapas.
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  // A saída da tela de login é reativa ao estado de sessão, não à conclusão da
  // chamada. Navegar dentro do `handleSubmit` trocava a rota antes de o
  // AuthProvider ter comitado o usuário: o RouteGuard reavaliava a rota clínica
  // como anônima e devolvia para `/login?next=...` — a sessão ficava válida e o
  // profissional preso no formulário. Reagir a `isAuthenticated` elimina a
  // corrida em qualquer ordem de commit.
  useEffect(() => {
    if (!isAuthenticated) return;
    // O visitante só tem as escalas: cai direto no catálogo, ignorando `next`.
    const destination = user?.role === "visitor" ? VISITOR_HOME : (safeNextRoute() ?? "/");
    clearNextParam();
    setLocation(destination);
  }, [isAuthenticated, user?.role, setLocation]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const outcome = await login(email.trim(), password);
      if (outcome.mfaRequired) {
        setPassword("");
        setMfaCode("");
        setUseRecoveryCode(false);
        setMfaToken(outcome.mfaToken);
      }
    } catch (loginError) {
      setError(readableLoginError(loginError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaToken) return;
    setError(null);
    setSubmitting(true);
    try {
      await completeMfaLogin(mfaToken, mfaCode);
    } catch (mfaError) {
      const status = (mfaError as { status?: number }).status;
      const code = (mfaError as { code?: string }).code;
      if (code === "MFA_CHALLENGE_INVALID" || status === 400) {
        setMfaToken(null);
        setError("A etapa do código expirou. Entre com a senha de novo.");
      } else if (status === 429) {
        setError("Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.");
      } else if (status === 401) {
        setMfaCode("");
        setError("Código não confere ou expirou. Use o código atual do aplicativo; após 5 erros, entre com a senha de novo.");
      } else {
        setError("Não foi possível conferir o código. Verifique a conexão e tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function cancelMfa() {
    setMfaToken(null);
    setMfaCode("");
    setError(null);
  }

  return (
    <section className="np-signature-login" data-testid="signature-login">
      <aside className="np-signature-login__brand" aria-label="NeuroPed SDG">
        <div className="np-signature-login__wordmark">
          <SafeAssetImage src={brandAssets.masterShieldFile} alt="" className="np-signature-login__shield" />
          <div><p>NeuroPed</p><span>NEUROPED SDG · SOLI DEO GLORIA</span></div>
        </div>
        <figure className="np-signature-login__portrait">
          <SafeAssetImage src={brandAssets.photography.retratoInstitucional}
            alt="Retrato institucional do Dr. Jadson Fraga" className="np-signature-login__photo" priority />
          <figcaption>
            <strong>Dr. Jadson Fraga</strong>
            <span>Neuropediatra · CRM-PE 25227 · RQE 17756</span>
          </figcaption>
        </figure>
        <div className="np-signature-login__message">
          <h2>Ciência e cuidado.<br />Clareza em cada decisão.</h2>
          <p>Pacientes, avaliações e documentos em um só lugar.</p>
          <span>Um espaço profissional. Cada criança, uma história.</span>
        </div>
        {/* Camada Brasão (2026-12-17): selo monoline dourado (alfa real)
            fechando a coluna da marca — detalhe discreto sobre o marinho. */}
        <img
          src={BRASAO.monolineMarca}
          alt=""
          aria-hidden="true"
          width="512"
          height="512"
          decoding="async"
          className="np-signature-login__brasao"
        />
      </aside>

      <div className="np-signature-login__access flex w-full flex-col items-center justify-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-chart-2 shadow-lg shadow-primary/25">
        <ShieldCheck className="h-7 w-7 text-primary-foreground" strokeWidth={1.75} />
      </div>
      <p className="np-signature-eyebrow">SEU CONSULTÓRIO, ORGANIZADO</p>
      <h1 className="text-xl font-bold text-foreground">Entrar na área profissional</h1>
      <p className="mt-2 max-w-md text-center text-sm leading-relaxed text-muted-foreground">
        Entre para continuar seus atendimentos, avaliações e documentos.
      </p>

      {mfaToken ? (
      <form onSubmit={handleMfaSubmit} className="np-signature-login__form mt-6 w-full max-w-sm space-y-4 rounded-3xl border border-primary/15 bg-card p-5 text-left shadow-xl shadow-primary/5 sm:p-6" data-testid="login-mfa-form">
        <div className="space-y-2">
          <Label htmlFor="login-mfa-code">{useRecoveryCode ? "Código de recuperação" : "Código do aplicativo autenticador"}</Label>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {useRecoveryCode
              ? "Digite um dos códigos de recuperação que você guardou ao ativar a verificação em duas etapas. Cada um vale uma vez."
              : "Abra o aplicativo autenticador do celular e digite os 6 números que aparecem para o NeuroPed."}
          </p>
          <Input
            id="login-mfa-code"
            name="mfa-code"
            type="text"
            inputMode={useRecoveryCode ? "text" : "numeric"}
            autoComplete="one-time-code"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={useRecoveryCode ? 11 : 7}
            required
            autoFocus
            value={mfaCode}
            onChange={(event) => setMfaCode(event.target.value)}
            placeholder={useRecoveryCode ? "xxxxx-xxxxx" : "000000"}
            className="text-center text-lg tracking-[0.3em]"
            data-testid="input-mfa-code"
          />
        </div>
        {error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-xs leading-relaxed text-destructive">{error}</p>}
        <Button type="submit" disabled={submitting || !mfaCode.trim()} className="np-signature-submit w-full gap-2 rounded-xl" data-testid="button-mfa-submit">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          {submitting ? "Conferindo…" : "Confirmar e entrar"}
        </Button>
        <div className="flex flex-col gap-1 text-center">
          <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => { setUseRecoveryCode((value) => !value); setMfaCode(""); setError(null); }} data-testid="toggle-recovery-code">
            {useRecoveryCode ? "Usar o código do aplicativo" : "Não estou com o celular: usar código de recuperação"}
          </button>
          <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={cancelMfa}>
            Voltar e entrar com outra conta
          </button>
        </div>
      </form>
      ) : (
      <form onSubmit={handleSubmit} className="np-signature-login__form mt-6 w-full max-w-sm space-y-4 rounded-3xl border border-primary/15 bg-card p-5 text-left shadow-xl shadow-primary/5 sm:p-6" data-testid="login-form">
        <div className="space-y-2">
          <Label htmlFor="login-email">E-mail profissional ou usuário</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="login-email" name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="pl-9" placeholder="nome@dominio.com ou usuário" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="login-password">Senha</Label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            {showPassword ? (
              <Input id="login-password" name="password" type="text" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="pl-9 pr-12" placeholder="Sua senha" />
            ) : (
              <Input id="login-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="pl-9 pr-12" placeholder="Sua senha" />
            )}
            <button type="button" className="np-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Ocultar caracteres" : "Exibir caracteres"} aria-controls="login-password" aria-pressed={showPassword} data-testid="toggle-password">
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-xs leading-relaxed text-destructive">{error}</p>}
        {!isLoading && !remoteConfigured && (
          <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300">A autenticação profissional não está configurada neste endereço público. Use a área médica protegida ou peça a configuração do backend antes de operar dados clínicos.</p>
        )}
        <Button type="submit" disabled={submitting || isLoading} className="np-signature-submit w-full gap-2 rounded-xl">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          {submitting ? "Entrando…" : "Entrar com segurança"}
        </Button>
      </form>
      )}

      {/* Dois planos de leitura: ações da própria conta em destaque; descoberta
          e saída para famílias em tom rebaixado, separadas por linha-fio —
          quatro links iguais empilhados competiam entre si. */}
      <div className="np-signature-login__links mt-5 flex w-full max-w-sm flex-col gap-1 text-center">
        <a href="#/esqueci-senha" className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline" data-testid="forgot-password-link">
          <KeyRound className="h-4 w-4" aria-hidden="true" /> Esqueci minha senha
        </a>
        {/* Criar conta só com a venda aberta (decisão de 29/12/2026). */}
        {VENDA_ABERTA && (
        <a href="#/cadastro" className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline">
          Criar conta profissional
        </a>
        )}
        <div className="mx-auto my-2 h-px w-24 bg-border" aria-hidden="true" />
        {/* Quem chegou aqui sem conhecer o produto precisa de um caminho que
            não comece pedindo senha. */}
        <a href="#/planos" className="inline-flex items-center justify-center gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground hover:underline" data-testid="pricing-link">
          Conhecer o NeuroPed e os planos
        </a>
        <a href={`#${PUBLIC_HOME}`} className="inline-flex items-center justify-center gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Ir para o conteúdo das famílias
        </a>
        {MEDICAL_URL && (
          <a href={MEDICAL_URL} className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground hover:underline">
            <ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir área médica protegida
          </a>
        )}
      </div>
      </div>
    </section>
  );
}
