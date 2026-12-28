// Capa de entrada obrigatória do NeuroPed — contrato estático executável.
// Garante: capa em tela cheia na porta de entrada (raiz), uma vez por sessão
// (sessionStorage), saída só por escolha deliberada ou ESC,
// acessibilidade (diálogo modal, foco no botão, reduced-motion), identidade
// NeuroPed SDG com o lema, e nenhuma promessa proibida.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const data = read("client/src/data/entryCover.ts");
const component = read("client/src/components/EntryCover.tsx");
const brasaoAssets = read("client/src/lib/brasaoAssets.ts");
const css = read("client/src/components/EntryCover.css");
const app = read("client/src/App.tsx");
const all = `${data}\n${component}`;

// --- Identidade: nome, médico, credenciais e lema ---
assert.match(component, /NeuroPed SDG/, "a capa traz a identidade NeuroPed SDG");
assert.match(component, /Dr\. Jadson Fraga/, "a capa traz o nome do Dr. Jadson Fraga");
assert.match(component, /CRM-PE 25227/, "a capa traz o CRM-PE");
assert.match(component, /Soli Deo Gloria/, "a capa traz o lema Soli Deo Gloria");
assert.match(`${component}\n${brasaoAssets}`, /dr-jadson-shield-logo|neuroped-logo|brasao-capa-escura/, "a capa usa a logo do Dr. Jadson Fraga");

// --- Comportamento: uma vez por sessão, saída deliberada ---
assert.match(data, /np_capa_entrada_v1_done/, "chave de sessão versionada");
assert.match(data, /sessionStorage/, "a dispensa é por sessão (sessionStorage)");
assert.match(component, /Sou da família/, "capa oferece entrada direta à família");
assert.match(component, /Sou profissional/, "capa oferece entrada profissional");
assert.match(component, /\/portal-familia/, "família segue ao portal público");
assert.match(app, /!\(enteredAtRoot && !coverDismissed\)/, "roteador aguarda escolha desde o splash");
assert.match(component, /Escape/, "ESC também dispensa a capa");
assert.match(component, /markEntryCoverDismissed/, "dispensar grava a sessão");

// --- Acessibilidade ---
assert.match(component, /role="dialog"/, "a capa é um diálogo");
assert.match(component, /aria-modal="true"/, "o diálogo é modal");
assert.match(component, /focus\(\)|autoFocus/, "o foco vai para o botão ao abrir");
assert.match(css, /prefers-reduced-motion/, "animação respeita prefers-reduced-motion");
assert.match(css, /--splash-bg/, "a capa reaproveita a paleta institucional da abertura");

// --- Montagem: camada aditiva na porta de entrada, depois do splash ---
assert.match(app, /EntryCover/, "o App monta a capa de entrada");
assert.match(app, /splashComplete/, "a capa entra depois do splash, sem disputar com ele");
// Auditoria 23/12/2026, P2: capa e aviso legal não abrem juntos.
assert.match(app, /const coverVisible = splashComplete && legalAccepted && /, "a capa espera o aceite do aviso legal");
assert.match(app, /enteredAtRoot/, "a capa congela a rota de ENTRADA (a raiz redireciona ao login em ~1s)");

// --- Travas: nada de promessa proibida nem serviço encerrado ---
const forbidden = [
  /agend\w* (online|pelo app|aqui)/i,
  /reserve (seu|um|o) hor[aá]rio/i,
  /diagn[oó]stico (garantido|autom[aá]tico|pelo app)/i,
  /\bEEG\b/,
  /Nesplora/i,
  /eletroencefalograma/i,
];
for (const pattern of forbidden) {
  assert.ok(!pattern.test(all), `texto proibido na capa: ${pattern}`);
}

console.log("entry-cover-static: OK (identidade, sessão, acessibilidade e travas conferidos)");
