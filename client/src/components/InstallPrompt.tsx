import { useState, useEffect } from "react";
import { Download, X, Monitor, Share, PlusSquare, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "neuroped:install-dismissed-until";
const DISMISS_DAYS = 30;

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    // iPad moderno se apresenta como Mac com toque.
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari iOS expõe navigator.standalone fora do matchMedia.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function dismissalActive(): boolean {
  try {
    const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    if (dismissalActive()) {
      setDismissed(true);
      return;
    }
    const detected = detectPlatform();
    setPlatform(detected);
    // iOS não dispara beforeinstallprompt: mostra as instruções manuais.
    if (detected === "ios") setShowBanner(true);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };
    window.addEventListener("beforeinstallprompt", handler);

    const installedHandler = () => {
      setInstalled(true);
      setShowBanner(false);
    };
    window.addEventListener("appinstalled", installedHandler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === "accepted") {
      setInstalled(true);
    } else {
      handleDismiss();
      return;
    }
    setDeferredPrompt(null);
    setShowBanner(false);
  }

  function handleDismiss() {
    try {
      localStorage.setItem(
        DISMISS_KEY,
        String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000),
      );
    } catch {
      // Sem persistência, dispensa vale só para esta visita.
    }
    setDismissed(true);
    setShowBanner(false);
  }

  if (installed || dismissed || !showBanner) return null;

  const subtitle =
    platform === "desktop"
      ? "Use como app no seu computador"
      : "Use como app na tela inicial do celular";

  return (
    <div className="fixed bottom-24 left-4 right-4 md:bottom-4 md:left-auto md:right-4 md:w-96 z-50 animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className="bg-card border border-primary/20 rounded-2xl shadow-2xl p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-chart-2 flex items-center justify-center shadow-lg">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Instalar NeuroPed</h2>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dispensar convite de instalação por 30 dias"
            className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {platform === "ios" ? (
          <ol className="space-y-1.5 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <Share className="w-4 h-4 shrink-0" aria-hidden />
              <span>Toque em <strong>Compartilhar</strong> na barra do Safari</span>
            </li>
            <li className="flex items-center gap-2">
              <PlusSquare className="w-4 h-4 shrink-0" aria-hidden />
              <span>Escolha <strong>Adicionar à Tela de Início</strong></span>
            </li>
            <li className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 shrink-0" aria-hidden />
              <span>Confirme em <strong>Adicionar</strong> — o NeuroPed abre como app</span>
            </li>
          </ol>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Monitor className="w-3.5 h-3.5" aria-hidden />
            <span>
              {platform === "android"
                ? "Ícone na tela inicial · Janela própria · Shell principal offline"
                : "Shell e atalhos principais offline · Janela própria · Atalho na área de trabalho"}
            </span>
          </div>
        )}

        <div className="flex gap-2">
          {platform !== "ios" && deferredPrompt ? (
            <Button onClick={handleInstall} size="sm" className="min-h-11 flex-1 gap-2">
              <Download className="w-4 h-4" />
              Instalar Agora
            </Button>
          ) : null}
          <Button onClick={handleDismiss} variant="outline" size="sm" className="min-h-11 flex-1">
            {platform === "ios" ? "Entendi, depois" : "Depois"}
          </Button>
        </div>
      </div>
    </div>
  );
}
