// Dr. Jadson Eye (laboratório) — contrato estático das travas do módulo:
// consentimento antes da câmera, nada sai do aparelho, "inconclusivo" sem
// sinal e rota registrada. Rodar: node tests/unit/eye-lab-static.test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const page = readFileSync("client/src/pages/eye-lab.tsx", "utf8");
const source = readFileSync("client/src/features/eye-lab/source.ts", "utf8");
const engine = readFileSync("client/src/features/eye-lab/engine.ts", "utf8");
const app = readFileSync("client/src/App.tsx", "utf8");
const known = readFileSync("client/src/security/knownRoutes.ts", "utf8");

// Rota registrada nos dois lugares que o roteador exige.
assert.ok(app.includes('path="/eye-lab"'), "rota /eye-lab ausente em App.tsx");
assert.ok(known.includes('"/eye-lab"'), "rota /eye-lab ausente em knownRoutes.ts");

// Consentimento explícito trava o botão da webcam.
assert.ok(page.includes("checked={consent}"), "checkbox de consentimento ausente");
assert.ok(
  page.includes("disabled={!consent || busy}"),
  "o botão da webcam precisa estar desabilitado sem consentimento",
);

// Câmera só pela fonte, com parada das trilhas ao encerrar.
assert.ok(source.includes("getUserMedia"), "fonte webcam deve usar getUserMedia");
assert.ok(source.includes("getTracks().forEach"), "stop() deve parar as trilhas da câmera");
assert.ok(!page.includes("getUserMedia"), "a página não acessa a câmera diretamente");

// Nada sai do aparelho: sem rede, sem beacon, sem persistência nas fontes/página.
for (const [name, text] of [["página", page], ["fontes", source], ["motor", engine]]) {
  assert.ok(!text.includes("sendBeacon"), `${name}: sendBeacon proibido`);
  assert.ok(!text.includes("localStorage"), `${name}: localStorage proibido`);
  assert.ok(!text.includes("XMLHttpRequest"), `${name}: XHR proibido`);
}

// A trava central: sem sinal, INCONCLUSIVO — no motor e na tela.
assert.ok(engine.includes('"inconclusivo"'), "motor precisa do veredito inconclusivo");
assert.ok(page.includes("INCONCLUSIVO"), "a tela precisa declarar INCONCLUSIVO");
assert.ok(
  engine.includes("SIGNAL_LIMITS"),
  "limiares técnicos de sinal precisam existir e ser declarados",
);

// Fonte sintética existe e é rotulada como demonstração na tela.
assert.ok(source.includes("SyntheticGazeSource"), "fonte sintética ausente");
assert.ok(
  page.includes("FONTE SINTÉTICA"),
  "resultado sintético precisa ser rotulado na tela",
);

// Nenhum escore/diagnóstico: palavras de classificação automática proibidas.
for (const banned of ["diagnóstico de", "escore final", "percentil", "cutoff clínico"]) {
  assert.ok(!page.includes(banned), `a página não pode prometer "${banned}"`);
}

console.log("eye-lab-static ok");
