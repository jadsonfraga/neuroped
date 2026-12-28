// Rodada 2 de correções visuais mobile (Missão 9,0, 2026-12-19) — contrato
// estático dos guardas anti-extravasamento das superfícies públicas em telas
// estreitas (~360px), achados na prova visual do app no ar:
//
// 1. Sobre: o selo do herói ("Neuropediatria infantil em Petrolina") tem
//    whitespace-nowrap por padrão (ui/badge) e a coluna ao lado do escudo
//    não podia encolher — o selo estourava e era cortado na borda direita.
//    Na linha do endereço, o conjunto texto + selo "Principal" também não
//    cabia na caixa estreita e o selo era cortado.
// 2. Planos: "neurodesenvolvimento" no h1 é palavra única longa demais para
//    o cartão em 360px, sem quebra nem hifenização — encostava/estourava a
//    borda direita. O documento é lang="pt-BR", então hyphens-auto hifeniza
//    de verdade e break-words é a rede de segurança.
// 3. Novidades: o botão flutuante da central de assistência (fixo, canto
//    inferior direito, 44px + margens) cobria o fim da página ao rolar até
//    o último cartão. A correção é local: folga segura no fim da página.
// 4. Tour dos pais: o cartão do diálogo não tinha teto de altura — em
//    viewport baixa ele passava do topo da tela e a cena do mascote era
//    cortada. Não há desenho de "espiando" no componente (o mascote vive
//    inteiro dentro das cenas SVG); era extravasamento acidental. O cartão
//    agora é coluna flex com teto de 100dvh e o miolo de texto rola — a
//    cena (shrink-0) nunca é cortada.
//
// Rodar: node tests/unit/mobile-public-overflow-static.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const sobre = read("client/src/pages/sobre.tsx");
const planos = read("client/src/pages/planos.tsx");
const novidades = read("client/src/pages/novidades-neuropediatria.tsx");
const tour = read("client/src/components/ParentTour.tsx");

// --- 1) Sobre: selo do herói pode quebrar dentro da coluna -------------------
const heroBadge = sobre.match(
  /<Badge className="([^"]*)"[^>]*>\s*<Star[^>]*\/>\s*Neuropediatria infantil em Petrolina/s,
);
assert.ok(heroBadge, "o selo do herói do Sobre precisa existir");
assert.match(heroBadge[1], /max-w-full/, "o selo do herói precisa caber na coluna (max-w-full)");
assert.match(
  heroBadge[1],
  /whitespace-normal/,
  "o selo do herói precisa poder quebrar a linha em tela estreita (whitespace-normal)",
);
assert.match(
  sobre,
  /<div className="min-w-0">\s*<Badge className="mb-1 max-w-full/,
  "a coluna de texto do herói precisa de min-w-0 para encolher ao lado do escudo",
);

// --- 1b) Sobre: linha do endereço quebra em vez de cortar o selo -------------
assert.match(
  sobre,
  /<div className="flex flex-wrap items-center gap-2">\s*<MapPin/,
  "a linha do endereço precisa permitir quebra (flex-wrap) em tela estreita",
);
assert.match(
  sobre,
  /<span className="min-w-0 text-sm font-bold text-foreground">\{PUBLIC_IDENTITY\.clinicName\} · \{PUBLIC_IDENTITY\.cityLine\}<\/span>/,
  "o texto da linha do endereço precisa de min-w-0 para encolher sem empurrar o selo",
);

// --- 2) Planos: h1 hifeniza/quebra a palavra longa ---------------------------
const planosH1 = planos.match(
  /<h1 className="([^"]*)">\s*O acompanhamento do neurodesenvolvimento/,
);
assert.ok(planosH1, "o h1 de Planos precisa existir");
assert.match(planosH1[1], /hyphens-auto/, "o h1 de Planos precisa hifenizar (hyphens-auto)");
assert.match(
  planosH1[1],
  /break-words/,
  "o h1 de Planos precisa de overflow-wrap (break-words) como rede de segurança",
);

// --- 3) Novidades: folga segura no fim da página ------------------------------
assert.match(
  novidades,
  /<div className="space-y-6 pb-28">/,
  "Novidades precisa de folga final segura (pb-28) para o botão flutuante de assistência",
);

// --- 4) Tour dos pais: cartão contido na viewport, cena nunca cortada --------
assert.match(
  tour,
  /max-h-\[calc\(100dvh-1\.5rem\)\]/,
  "o cartão da tour precisa de teto de altura ligado à viewport (100dvh)",
);
assert.match(
  tour,
  /pt-stage aspect-\[16\/9\] shrink-0/,
  "a cena da tour (mascote) não pode encolher nem ser cortada (shrink-0)",
);
assert.match(
  tour,
  /<div className="space-y-3 overflow-y-auto p-5">/,
  "o miolo de texto da tour precisa rolar internamente quando a viewport é baixa",
);

console.log("mobile-public-overflow-static: ok");
