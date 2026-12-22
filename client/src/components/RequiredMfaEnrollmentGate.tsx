import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { TwoFactorSection } from "@/components/TwoFactorSection";

/**
 * Exibida quando a clínica exige a verificação em duas etapas
 * (AUTH_MFA_REQUIRED) e esta conta ainda não a ativou. O servidor já recusa as
 * demais rotas com MFA_ENROLLMENT_REQUIRED; esta tela só leva à ativação.
 */
export function RequiredMfaEnrollmentGate() {
  const { logout, refreshUser } = useAuth();
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-background p-4" data-testid="required-mfa-gate">
      <div className="w-full max-w-sm rounded-3xl border border-card-border bg-card shadow-xl">
        <div className="border-b border-card-border p-4">
          <h1 className="text-base font-bold">Ative a verificação em duas etapas</h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            A clínica passou a exigir um segundo fator no login. Leva cerca de
            um minuto e só precisa ser feito uma vez neste aparelho autenticador.
          </p>
        </div>
        <TwoFactorSection onEnabled={() => void refreshUser()} />
        <div className="p-4">
          <Button type="button" variant="ghost" className="min-h-11 w-full gap-2" onClick={() => void logout()}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
