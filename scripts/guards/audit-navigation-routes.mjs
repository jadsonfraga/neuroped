import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { routePatternMatches } from "./lib/route-matcher.mjs";

const navigationPath = resolve("client/src/data/navigation.ts");
const appPath = resolve("client/src/App.tsx");
const fallbackPath = resolve("client/src/pages/not-found.tsx");

const navigationSource = readFileSync(navigationPath, "utf8");
const appSource = readFileSync(appPath, "utf8");
const fallbackSource = readFileSync(fallbackPath, "utf8");

const hrefs = [...navigationSource.matchAll(/href:\s*["']([^"']+)["']/g)].map(
  (match) => match[1],
);
const appRoutePaths = [
  ...appSource.matchAll(/<Route\b[^>]*\bpath=["']([^"']+)["']/g),
].map((match) => match[1]);
const fallbackHandledPaths = [
  ...fallbackSource.matchAll(/location\s*===\s*["']([^"']+)["']/g),
].map((match) => match[1]);
const routePaths = [...appRoutePaths, ...fallbackHandledPaths];

// Superfícies tratadas explicitamente pelo catch-all também entram em
// routePaths acima.
const missingHrefs = [...new Set(hrefs)].filter(
  (href) => !routePaths.some((routePath) => routePatternMatches(routePath, href)),
);

if (missingHrefs.length > 0) {
  for (const href of missingHrefs) {
    console.error(`❌ Link de navegação sem rota registrada: ${href}`);
  }
  process.exit(1);
}

console.log(
  "✅ Navegação aprovada: todos os itens do menu apontam para rotas registradas.",
);