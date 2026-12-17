import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";

// O App inclui o shell clínico e suas rotas; iniciá-lo após o bootstrap do host
// mantém o primeiro pacote concentrado na proteção de domínio e no feedback visual.
const App = lazy(() => import("./App"));

const UnauthorizedCopyScreen = lazy(() =>
  import("./components/UnauthorizedCopyScreen").then(({ UnauthorizedCopyScreen: Component }) => ({
    default: Component,
  })),
);
import { installChunkRecovery } from "./lib/chunkRecovery";
import { purgeLegacyCertificateCache } from "./lib/certificateSession";
import { completeSncrCallbackIfPresent } from "./lib/sncrClient";
import {
  installClinicalBrowserPersistenceBoundary,
  isClinicalBrowserPersistenceDenied,
} from "./lib/clinicalBrowserPersistencePolicy";
import { isAuthorizedHost, printProprietaryNotice } from "./lib/domainGuard";
import { pathDeepLinkToHash } from "./lib/pathDeepLink";
import { detectAndroidApp } from "./lib/androidApp";
import "./index.css";
import "./styles/proportion-guards.css";
import "./styles/visual-reset.css";
import "./styles/premium-polish-10.css";
import "./styles/flow-os.css";
import "./styles/premium-app-shell-v12.css";
// Fonte única de estilo da sidebar; depois do shell para vencer sem !important.
import "./styles/sidebar-v13.css";
// Perfil touch preserva tamanho de alvo e performance em tablet/coarse pointer.
import "./styles/tablet-coarse-perf.css";
// Direção editorial homogênea Dr. Jadson, sem tocar no núcleo clínico.
import "./styles/brand-signature-v14.css";
// Acabamento de produto: entrada, navegação e área de trabalho; sem regras clínicas.
import "./styles/product-signature.css";
// Movimento com propósito e coerência geométrica — última palavra do acabamento.
import "./styles/motion-coherence-v15.css";

// Instalada antes de qualquer rota clínica: após login remoto, namespaces de PHI
// conhecidos falham fechados inclusive quando código legado usa Storage direto.
installClinicalBrowserPersistenceBoundary();
installChunkRecovery();
void purgeLegacyCertificateCache();
// Callback Gov.br do SNCR: troca session_id por token em memória de sessão e
// restaura a rota clínica de origem. Falhas não derrubam o restante do app.
void completeSncrCallbackIfPresent().catch((error) => {
  console.error("[sncr.callback]", error);
});
// Falha fechado no startup: versões antigas persistiam narrativa clínica do
// filtro. Em LIVE autenticado nem a limpeza toca a chave proibida; o conteúdo
// preexistente fica preservado até logout/limpeza de segurança. Nos modos
// local/offline, a migração/limpeza histórica continua permitida.
if (!isClinicalBrowserPersistenceDenied("np_filtro_state_v1", "remove")) {
  try {
    window.localStorage.removeItem("np_filtro_state_v1");
  } catch {
    /* storage indisponível */
  }
}

try {
  const savedTheme = window.localStorage.getItem("neuroped:theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const useDark =
    savedTheme === "dark" || (savedTheme !== "light" && prefersDark);
  document.documentElement.classList.toggle("dark", useDark);
} catch {
  document.documentElement.classList.toggle(
    "dark",
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
}

// App Android (TWA): marca a aba antes do roteamento; no navegador não liga.
detectAndroidApp();

// Link por caminho (ex.: /agendar?provider=x) vira a rota por hash equivalente
// antes de qualquer decisão de rota; sem isso, a família caía no login.
const deepLinkTarget = pathDeepLinkToHash(window.location);
if (deepLinkTarget) {
  window.history.replaceState(window.history.state, "", deepLinkTarget);
}

if (!window.location.hash) {
  window.location.hash = "#/";
}

printProprietaryNotice();

const hostname = window.location.hostname;
const root = createRoot(document.getElementById("root")!);
const isDevelopmentBuild =
  (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;

if (isAuthorizedHost(hostname, { allowPrivateNetwork: isDevelopmentBuild })) {
    root.render(
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-background p-6 text-sm font-semibold text-muted-foreground" role="status">
            Preparando o NeuroPed…
          </div>
        }
      >
        <App />
      </Suspense>,
    );
} else {
  // Trava de domínio: cópia re-hospedada em endereço não autorizado.
    root.render(
      <Suspense fallback={null}>
        <UnauthorizedCopyScreen host={hostname} />
      </Suspense>,
    );
}
