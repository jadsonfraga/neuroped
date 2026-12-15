import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MIN_BACKUP_PASSPHRASE_LENGTH } from "@/lib/encryptedBackup";

/**
 * Senha do backup cifrado (exportar e importar).
 *
 * Só apresenta os campos: a senha fica no estado da tela, vai para
 * encryptBackup/decryptBackup no próprio navegador e não é guardada nem
 * enviada a servidor. Não é senha de conta e não toca a autenticação.
 */
export interface BackupPassphraseDialogProps {
  open: boolean;
  mode: "export" | "import" | undefined;
  passphrase: string;
  confirmation: string;
  error: string | null;
  busy: boolean;
  onPassphraseChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function BackupPassphraseDialog({
  open,
  mode,
  passphrase,
  confirmation,
  error,
  busy,
  onPassphraseChange,
  onConfirmationChange,
  onSubmit,
  onClose,
}: BackupPassphraseDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent data-testid="backup-passphrase-dialog">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>
              {mode === "import"
                ? "Abrir backup cifrado"
                : "Senha do backup cifrado"}
            </DialogTitle>
            <DialogDescription>
              {mode === "import"
                ? "Digite a senha escolhida na exportação. Sem ela, o arquivo não abre."
                : `O arquivo sai cifrado (AES-256) e só abre com esta senha, que não fica guardada em lugar nenhum. Use pelo menos ${MIN_BACKUP_PASSPHRASE_LENGTH} caracteres e guarde a senha separada do arquivo.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="backup-passphrase">
              Senha do backup
            </label>
            <Input
              id="backup-passphrase"
              type="password"
              autoComplete={mode === "import" ? "current-password" : "new-password"}
              value={passphrase}
              onChange={(event) => {
                onPassphraseChange(event.target.value);
              }}
              autoFocus
            />
            {mode === "export" ? (
              <>
                <label className="text-sm font-medium" htmlFor="backup-passphrase-confirm">
                  Repita a senha
                </label>
                <Input
                  id="backup-passphrase-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(event) => {
                    onConfirmationChange(event.target.value);
                  }}
                />
              </>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === "import" ? (
                "Abrir e importar"
              ) : (
                "Exportar cifrado"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
