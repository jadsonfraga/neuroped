import { useState, useEffect } from "react";
import { Download, X, Smartphone, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  INSTALL_DISMISS_KEY,
  detectInstallPlatform,
  isDismissRecent,
  shouldOfferInstall,
  type InstallPlatform,
} from "@/lib/installPromptPolicy";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// No iPhone/iPad não existe evento de instalação: o convite manual só aparece
// depois de um tempo de uso, para não disputar a primeira tela.
const IOS_HINT_DELAY_MS = 20_000;

function readDismissedRecently(): boolean {
  try {
    return isDismissRecent(localStorage.getItem(INSTALL_DISMISS_KEY), Date.now());
  } catch {
    return false;
  }
}

function rememberDismiss() {
  try {
    localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
  } catch {
    // Sem armazenamento: o convite apenas volta na próxima visita.
  }
}

function isStandaloneDisplay(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

function currentHashPath(): string {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  return raw.split("?")[0] || "/";
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<InstallPlatform>("none");
  const [hidden, setHidden] = useState(false);
  const [path, setPath] = useState(() => (typeof window === "undefined" ? "/" : currentHashPath()));

  useEffect(() => {
    if (isStandaloneDisplay()) return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatform("prompt");
    };
    window.addEventListener("beforeinstallprompt", handler);

    const installedHandler = () => {
      setHidden(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", installedHandler);

    const iosTimer = globalThis.setTimeout(() => {
      const detected = detectInstallPlatform({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints ?? 0,
        hasDeferredPrompt: false,
      });
      if (detected === "ios-safari") setPlatform((current) => (current === "none" ? detected : current));
    }, IOS_HINT_DELAY_MS);

    const syncPath = () => setPath(currentHashPath());
    window.addEventListener("hashchange", syncPath);

    return () => {
      globalThis.clearTimeout(iosTimer);
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
      window.removeEventListener("hashchange", syncPath);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === "dismissed") rememberDismiss();
    setDeferredPrompt(null);
    setHidden(true);
  }

  function handleDismiss() {
    rememberDismiss();
    setHidden(true);
  }

  if (hidden) return null;
  if (
    !shouldOfferInstall({
      platform,
      isStandalone: typeof window !== "undefined" && isStandaloneDisplay(),
      dismissedRecently: readDismissedRecently(),
      path,
    })
  ) {
    return null;
  }

  const isIos = platform === "ios-safari";

  return (
    <div
      data-testid="install-prompt"
      role="region"
      aria-label="Instalar NeuroPed"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 animate-in slide-in-from-bottom-4 fade-in duration-300 print:hidden"
    >
      <div className="bg-card border border-primary/20 rounded-2xl shadow-2xl p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-chart-2 flex items-center justify-center shadow-lg">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Instalar NeuroPed</h2>
              <p className="text-xs text-muted-foreground">Abra pela tela inicial do celular, tablet ou computador</p>
            </div>
          </div>
          <button type="button" onClick={handleDismiss} aria-label="Dispensar convite de instalação" className="text-muted-foreground hover:text-foreground -m-1 flex min-h-[44px] min-w-[44px] items-center justify-center p-2">
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIos ? (
          <ol className="space-y-1.5 text-xs text-foreground" aria-label="Como instalar no iPhone ou iPad">
            <li className="flex items-center gap-2">
              <Share className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Toque em <strong>Compartilhar</strong>, na barra do Safari.</span>
            </li>
            <li className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</span>
            </li>
          </ol>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Janela própria · Atalho na tela inicial · Sem rede, mostra o que funciona offline</span>
          </div>
        )}

        <div className="flex gap-2">
          {!isIos && (
            <Button onClick={handleInstall} size="sm" className="flex-1 gap-2 h-11">
              <Download className="w-4 h-4" />
              Instalar Agora
            </Button>
          )}
          <Button onClick={handleDismiss} variant="outline" size="sm" className={isIos ? "flex-1 h-11" : "h-11"}>
            {isIos ? "Entendi" : "Depois"}
          </Button>
        </div>
      </div>
    </div>
  );
}
