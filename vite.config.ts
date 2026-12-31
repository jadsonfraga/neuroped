import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readFile, writeFile } from "node:fs/promises";
import { resolveOfflineShellRoots } from "./scripts/guards/lib/offline-shell-roots.mjs";
import { writePublicShells } from "./scripts/seo/gen-public-shells.mjs";

const publicOutDir = path.resolve(import.meta.dirname, "dist/public");

const entryCoverPhotoFile = "dr-jadson-capa-jaleco-escudo.svg";

function entryCoverPhotoPreload() {
  return {
    name: "neuroped-entry-cover-photo-preload",
    apply: "build" as const,
    // Mesmo motivo do precache: só `writeBundle` garante o manifesto
    // gravado. A foto da capa é um asset com hash no nome, então o
    // preload dela não pode ser escrito à mão no index.html-fonte: ele
    // é injetado aqui, no HTML servido, com a URL final do manifesto —
    // logo após o preload do brasão (caminho público estável, escrito
    // na fonte). Falha fechada: sem a foto no manifesto ou sem a
    // âncora, o build quebra em vez de servir uma capa sem preload.
    async writeBundle() {
      const manifestPath = path.join(publicOutDir, ".vite", "manifest.json");
      const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<
        string,
        { file: string }
      >;
      const photo = Object.entries(manifest).find(([source]) =>
        source.endsWith(entryCoverPhotoFile),
      );
      if (!photo) {
        throw new Error(`Foto da capa ausente no manifesto do build: ${entryCoverPhotoFile}`);
      }
      const indexPath = path.join(publicOutDir, "index.html");
      const html = await readFile(indexPath, "utf8");
      const preload = `<link rel="preload" href="./${photo[1].file}" as="image" type="image/svg+xml">`;
      if (html.includes(preload)) return;
      const anchorStart = html.indexOf("brasao-capa-escura.webp");
      const anchorEnd = anchorStart >= 0 ? html.indexOf(">", anchorStart) : -1;
      if (anchorEnd < 0) {
        throw new Error("index.html do build sem o preload do brasão (âncora do preload da foto).");
      }
      await writeFile(
        indexPath,
        `${html.slice(0, anchorEnd + 1)}\n    ${preload}${html.slice(anchorEnd + 1)}`,
        "utf8",
      );
    },
  };
}

function serviceWorkerPrecacheManifest() {
  return {
    name: "neuroped-service-worker-precache-manifest",
    apply: "build" as const,
    // `writeBundle` só roda depois que todos os artefatos foram gravados.
    // Em Vite/Rolldown, `closeBundle` também é chamado ao encerrar uma tentativa
    // abortada e pode anteceder a criação de `.vite/manifest.json`, tornando o
    // build intermitente. O precache depende do manifesto e deve falhar apenas
    // quando um build efetivamente gravado estiver inconsistente.
    async writeBundle() {
      const manifestPath = path.join(publicOutDir, ".vite", "manifest.json");
      const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<
        string,
        {
          file: string;
          isEntry?: boolean;
          imports?: string[];
          css?: string[];
          assets?: string[];
        }
      >;
      const [appSource, webManifestSource] = await Promise.all([
        readFile(path.resolve(import.meta.dirname, "client", "src", "App.tsx"), "utf8"),
        readFile(path.resolve(import.meta.dirname, "client", "public", "manifest.json"), "utf8"),
      ]);
      const { roots } = resolveOfflineShellRoots({
        appSource,
        webManifest: JSON.parse(webManifestSource),
        buildManifest: manifest,
      });
      const visited = new Set<string>();
      const assets = new Set<string>();

      const includeChunk = (source: string) => {
        if (visited.has(source)) return;
        visited.add(source);
        const chunk = manifest[source];
        if (!chunk) {
          throw new Error(`Chunk ausente no manifesto do build: ${source}`);
        }
        assets.add(`./${chunk.file}`);
        chunk.css?.forEach((file) => assets.add(`./${file}`));
        chunk.assets?.forEach((file) => assets.add(`./${file}`));
        chunk.imports?.forEach(includeChunk);
      };
      roots.forEach(includeChunk);
      const sortedAssets = [...assets].sort();

      if (sortedAssets.length === 0) {
        throw new Error("Build sem shell para o precache offline.");
      }

      await writeFile(
        path.join(publicOutDir, "sw-assets.js"),
        `// GERADO PELO BUILD — não editar.\nself.__NEUROPED_PRECACHE_ASSETS__ = ${JSON.stringify(sortedAssets, null, 2)};\n`,
        "utf8",
      );
    },
  };
}

function publicSeoShells() {
  return {
    name: "neuroped-public-seo-shells",
    apply: "build" as const,
    // Cascas estáticas das páginas públicas (SEO): um HTML por rota pública
    // com título, descrição, canonical e texto legível próprios, gerado do
    // index.html final — depois do preload da foto da capa, para partir do
    // HTML definitivo. Sem casca, buscadores só enxergam a página inicial,
    // porque o app é uma SPA de rotas por hash. Lista e regras em
    // scripts/seo/public-pages.mjs; gerador em gen-public-shells.mjs.
    // Falha fechada: âncora ausente no index.html quebra o build.
    async writeBundle() {
      const indexPath = path.join(publicOutDir, "index.html");
      const indexHtml = await readFile(indexPath, "utf8");
      writePublicShells({ indexHtml, outDir: publicOutDir });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const openAccess = env.VITE_OPEN_ACCESS === "true";
  return {
  plugins: [
    react(),
    serviceWorkerPrecacheManifest(),
    entryCoverPhotoPreload(),
    publicSeoShells(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  // base "./" usa caminhos relativos — funciona no GitHub Pages em qualquer subpath
  // O roteamento é hash-based (wouter + useHashLocation), portanto não precisa de basename absoluto
  base: "./",
  define: {
    __NEUROPED_OPEN_ACCESS__: JSON.stringify(openAccess),
  },
  build: {
    outDir: publicOutDir,
    emptyOutDir: true,
    manifest: true,
    cssMinify: "esbuild",
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll("\\", "/");
          if (!normalizedId.includes("/node_modules/")) return undefined;
          // Só o núcleo React entra no chunk inicial compartilhado. O match
          // exato evita puxar recharts/react-hook-form e bibliotecas tardias.
          if (/\/node_modules\/(?:react|react-dom|scheduler|wouter)\//.test(normalizedId)) {
            return "vendor-react";
          }
          // As demais dependências acompanham suas rotas dinâmicas. Um único
          // mega-vendor forçava PDF, gráficos e polyfills no primeiro acesso.
          return undefined;
        },
      },
    },
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
};
});
