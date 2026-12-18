import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const login = read('client/src/pages/login.tsx');
const cockpit = read('client/src/components/clinical/ClinicalCockpit.tsx');
const chrome = read('client/src/components/ProductChrome.tsx');
const layout = read('client/src/components/Layout.tsx');
const app = read('client/src/App.tsx');
const skipNav = read('client/src/components/SkipNav.tsx');
// Consolidação B1 (2026-12-17): product-signature.css virou seção de
// styles/signature-shell.css, sem alteração de conteúdo; o teste lê a seção.
const shellCssAll = read('client/src/styles/signature-shell.css');
const productStart = shellCssAll.indexOf('/* ===== origem: product-signature.css ===== */');
assert.ok(productStart >= 0, 'seção product-signature ausente em signature-shell.css');
const productNext = shellCssAll.indexOf('/* ===== origem:', productStart + 1);
const css = shellCssAll.slice(productStart, productNext === -1 ? undefined : productNext);
const finishCss = read('client/src/styles/app-store-finish.css');
const main = read('client/src/main.tsx');
assert.ok(main.includes('import "./styles/signature-shell.css"'));
assert.ok(css.includes('@media screen'), 'a camada não deve repintar documentos impressos');
for (const value of ['214.47 68.12%', '350.87 60.53%', '41.57 54.04%', '175.34 77.44%']) {
  assert.ok(css.includes(value), `paleta ausente: ${value}`);
}
for (const contract of ['safeNextRoute()', 'clearNextParam()', 'await login(email.trim(), password)', 'data-testid="login-form"', 'autoComplete="current-password"', 'autoComplete="username"', 'data-testid="forgot-password-link"', 'data-testid="pricing-link"', 'Entrar na área profissional']) {
  assert.ok(login.includes(contract), `contrato de entrada removido: ${contract}`);
}
assert.match(login, /\[showPassword, setShowPassword\] = useState\(false\)/, 'senha inicia oculta');
assert.match(login, /\{showPassword \? \(\s*<Input[^\n]*type="text"[^\n]*value=\{password\}[^\n]*\/>\s*\) : \(\s*<Input[^\n]*type="password"[^\n]*value=\{password\}/, 'controle explícito de visibilidade sem credencial nova');
assert.match(login, /aria-pressed=\{showPassword\}/);
assert.match(login, /aria-controls="login-password"/);
assert.match(login, /<button type="button" className="np-password-toggle"/);
assert.ok(cockpit.indexOf('className="np-workspace-context') < cockpit.indexOf('className="np-workspace-support'), 'contexto deve preceder recursos no DOM');
for (const contract of ['cockpit-current-patient', 'cockpit-loading', 'cockpit-empty', 'cockpit-action-prontuario', 'enabled: isRemoteClinical && Boolean(activeClinicId)', 'queryKey: [queryKey]']) {
  assert.ok(cockpit.includes(contract), `contrato clínico removido: ${contract}`);
}
const welcome = cockpit.slice(cockpit.indexOf('<section aria-label="Entrada'), cockpit.indexOf('<nav className="np-workspace-actions"'));
assert.equal((welcome.match(/<SafeAssetImage/g) ?? []).length, 1, 'um retrato discreto, não uma galeria');
assert.ok(!welcome.includes('atendimentoCrianca'), 'sem fotografia infantil no painel autenticado');
assert.ok(!/\b(?:localStorage|sessionStorage|fetch)\s*\./.test(welcome));
assert.ok(css.includes('prefers-reduced-motion'));

assert.ok(skipNav.includes('ProductChrome'), 'chrome de produto deve estar montado no shell global');
assert.ok(skipNav.includes('app-store-finish.css'), 'acabamento final deve carregar no shell global');
assert.ok(chrome.includes('accessMode !== "remote" || isAuthenticated'), 'chrome deve depender da sessão profissional');
assert.ok(chrome.includes('isPublicRoute(path) && path !== "/filtro"'), 'rotas públicas não devem receber chrome clínico');
assert.ok(chrome.includes('className="np-product-utility print:hidden"') && chrome.includes('aria-label="Sessão profissional"'), 'identidade da sessão deve viver em landmark nomeado');
assert.ok(layout.includes('normalizePath(location) !== "/login" && <Link href="/login">'), 'login focado não pode montar um segundo convite de entrada oculto na sidebar');
assert.ok(chrome.includes('data-testid="button-session-enter"'), 'logout deve preservar convite visível ao gate');
assert.ok(chrome.includes('document.getElementById("login-email")?.focus()'), 'convite de entrada deve levar ao campo nominal sem mudar de rota');
assert.ok(!chrome.includes('product-mobile-dock') && !chrome.includes('<nav'), 'ProductChrome não pode duplicar a navegação móvel canônica');
assert.ok(!chrome.includes('product-global-search') && !chrome.includes('openCommandPalette'), 'chrome não deve duplicar a busca canônica da home');
assert.ok(!/\b(?:localStorage|sessionStorage|fetch)\s*\./.test(chrome), 'chrome não pode criar persistência ou transporte clínico');

// Barra inferior removida por ordem do titular (16/12/2026): navegação só
// pela sidebar. O componente e a montagem não podem voltar.
assert.ok(!existsSync(new URL('../../client/src/components/MobilePrimaryDock.tsx', import.meta.url)), 'a barra inferior não pode voltar');
assert.ok(!app.includes('MobilePrimaryDock'), 'o app não pode montar a barra inferior');

assert.ok(finishCss.includes("dr-jadson-shield-logo.svg"), 'marca institucional deve substituir o retrato na navegação');
assert.ok(finishCss.includes("body:has([data-testid='signature-login']) .np-app-sidebar"), 'login deve remover chrome lateral e preservar foco de autenticação');
assert.ok(!finishCss.includes("[data-testid='search-container'] { display: none"), 'busca canônica da home não pode ser escondida');
assert.ok(!finishCss.includes('mobile-primary-dock'), 'acabamento não pode manter regras da barra inferior removida');
assert.ok(!finishCss.includes('.np-product-dock'), 'acabamento não pode manter um segundo dock móvel');
assert.ok(finishCss.includes('.np-product-utility'), 'identidade desktop da sessão ausente');
assert.ok(finishCss.includes('prefers-reduced-motion'), 'acabamento deve respeitar redução de movimento');
console.log('PASS: identidade, login focado, logout gate, sem barra inferior, busca canônica e redução de movimento');
