import { FormEvent, useCallback, useEffect, useState } from "react";
import { Copy, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/authClient";

/**
 * Verificação em duas etapas (TOTP) da própria conta.
 *
 * Ativar: senha atual → QR para o aplicativo autenticador → primeiro código →
 * códigos de recuperação exibidos uma única vez. Desligar: senha + código.
 * O segredo só existe na tela durante a ativação; nada é guardado no aparelho.
 */

interface MfaStatus {
  enabled: boolean;
  pendingSetup: boolean;
  recoveryCodesRemaining: number;
  required: boolean;
}

type Step =
  | { kind: "idle" }
  | { kind: "password" }
  | { kind: "scan"; secret: string; qr: string | null }
  | { kind: "codes"; codes: string[] }
  | { kind: "disable" };

async function postJson(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const response = await authFetch(path, { method: "POST", body: JSON.stringify(body) });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, data };
}

function errorText(status: number, data: Record<string, unknown>, fallback: string): string {
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.";
  if (typeof data.error === "string" && data.error) return data.error;
  return fallback;
}

export function TwoFactorSection({ onEnabled }: { onEnabled?: () => void }) {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const response = await authFetch("/api/auth/mfa/status");
      if (!response.ok) throw new Error(String(response.status));
      setStatus((await response.json()) as MfaStatus);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  function reset(next: Step = { kind: "idle" }) {
    setStep(next);
    setPassword("");
    setCode("");
    setError(null);
  }

  async function startSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await postJson("/api/auth/mfa/setup", { currentPassword: password });
      if (!result.ok) {
        setError(errorText(result.status, result.data, "Não foi possível iniciar a ativação."));
        return;
      }
      const secret = String(result.data.secret ?? "");
      const uri = String(result.data.otpauthUri ?? "");
      let qr: string | null = null;
      try {
        const QRCode = (await import("qrcode")).default;
        qr = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
      } catch {
        qr = null;
      }
      setPassword("");
      setStep({ kind: "scan", secret, qr });
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await postJson("/api/auth/mfa/activate", { code });
      if (!result.ok) {
        setError(errorText(result.status, result.data, "Código não confere."));
        setCode("");
        return;
      }
      const codes = Array.isArray(result.data.recoveryCodes) ? result.data.recoveryCodes.map(String) : [];
      setCode("");
      setStep({ kind: "codes", codes });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const isRecovery = /[a-z]/i.test(code);
      const result = await postJson(
        "/api/auth/mfa/disable",
        isRecovery ? { currentPassword: password, recoveryCode: code } : { currentPassword: password, code },
      );
      if (!result.ok) {
        setError(errorText(result.status, result.data, "Senha ou código não conferem."));
        setCode("");
        return;
      }
      reset();
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 border-b border-card-border p-4" data-testid="two-factor-section">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Smartphone className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold">Verificação em duas etapas</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Além da senha, o login pede um código de 6 números do aplicativo
            autenticador do celular (Google Authenticator, Microsoft
            Authenticator ou similar).
          </p>
        </div>
      </div>

      {loadError && (
        <p className="text-xs text-muted-foreground">Não foi possível ler o estado agora.</p>
      )}

      {status && step.kind === "idle" && (
        <div className="space-y-2" data-testid="two-factor-status">
          <p className="text-xs">
            {status.enabled ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Ativada
                {` · ${status.recoveryCodesRemaining} códigos de recuperação restantes`}
              </span>
            ) : status.required ? (
              <span className="font-semibold text-amber-700 dark:text-amber-300">Obrigatória nesta clínica e ainda não ativada.</span>
            ) : (
              <span className="text-muted-foreground">Desativada.</span>
            )}
          </p>
          {status.enabled ? (
            !status.required && (
              <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => reset({ kind: "disable" })}>
                Desligar a verificação em duas etapas
              </Button>
            )
          ) : (
            <Button type="button" className="min-h-11 w-full" onClick={() => reset({ kind: "password" })} data-testid="button-mfa-start">
              Ativar a verificação em duas etapas
            </Button>
          )}
        </div>
      )}

      {step.kind === "password" && (
        <form className="space-y-2" onSubmit={startSetup}>
          <label className="block space-y-1" htmlFor="mfa-current-password">
            <span className="text-xs font-medium">Confirme sua senha atual</span>
            <Input id="mfa-current-password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)} required />
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="min-h-11 flex-1" onClick={() => reset()}>Cancelar</Button>
            <Button type="submit" className="min-h-11 flex-1" disabled={busy || !password}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Continuar"}
            </Button>
          </div>
        </form>
      )}

      {step.kind === "scan" && (
        <form className="space-y-3" onSubmit={confirmCode} data-testid="two-factor-scan">
          <p className="text-xs leading-relaxed">
            1. No aplicativo autenticador, toque em adicionar e leia o QR abaixo.
            Se preferir, digite a chave manualmente.
          </p>
          {step.qr && (
            <img src={step.qr} alt="QR para o aplicativo autenticador" className="mx-auto h-44 w-44 rounded-lg bg-white p-1" />
          )}
          <div className="flex items-center gap-2 rounded-lg border border-card-border p-2">
            <code className="flex-1 break-all text-[11px]" data-testid="two-factor-secret">{step.secret.replace(/(.{4})/g, "$1 ").trim()}</code>
            <Button type="button" variant="ghost" size="icon" aria-label="Copiar chave"
              onClick={() => void navigator.clipboard?.writeText(step.secret)}>
              <Copy className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <label className="block space-y-1" htmlFor="mfa-first-code">
            <span className="text-xs font-medium">2. Digite o código de 6 números que o aplicativo mostra</span>
            <Input id="mfa-first-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code}
              onChange={(event) => setCode(event.target.value)} required className="text-center tracking-[0.3em]" />
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="min-h-11 flex-1" onClick={() => reset()}>Cancelar</Button>
            <Button type="submit" className="min-h-11 flex-1" disabled={busy || !code.trim()} data-testid="button-mfa-confirm">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Ativar"}
            </Button>
          </div>
        </form>
      )}

      {step.kind === "codes" && (
        <div className="space-y-3" data-testid="two-factor-recovery-codes">
          <p className="text-xs leading-relaxed">
            Ativada. Guarde estes códigos de recuperação num lugar seguro, fora
            do celular. Cada um permite entrar uma vez se você perder o
            aparelho. Eles não serão mostrados de novo.
          </p>
          <ul className="grid grid-cols-2 gap-1 rounded-lg border border-card-border p-2 font-mono text-xs">
            {step.codes.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="min-h-11 flex-1"
              onClick={() => void navigator.clipboard?.writeText(step.codes.join("\n"))}>
              Copiar códigos
            </Button>
            <Button type="button" className="min-h-11 flex-1" onClick={() => { reset(); onEnabled?.(); }}>
              Já guardei
            </Button>
          </div>
        </div>
      )}

      {step.kind === "disable" && (
        <form className="space-y-2" onSubmit={disable}>
          <label className="block space-y-1" htmlFor="mfa-disable-password">
            <span className="text-xs font-medium">Senha atual</span>
            <Input id="mfa-disable-password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)} required />
          </label>
          <label className="block space-y-1" htmlFor="mfa-disable-code">
            <span className="text-xs font-medium">Código do aplicativo ou de recuperação</span>
            <Input id="mfa-disable-code" autoComplete="one-time-code" value={code}
              onChange={(event) => setCode(event.target.value)} required />
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="min-h-11 flex-1" onClick={() => reset()}>Cancelar</Button>
            <Button type="submit" variant="destructive" className="min-h-11 flex-1" disabled={busy || !password || !code}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Desligar"}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-xs leading-relaxed text-destructive">{error}</p>
      )}
    </section>
  );
}
