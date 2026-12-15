// Histórico local da BoaConsulta só para a equipe logada (curadoria 15/12/2026).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TICKET_COOKIE,
  TICKET_TTL_SECONDS,
  issueTicket,
  readCookie,
  verifyTicket,
} from "../../functions/api/tools/_boaconsultaHistoryTicket";
import { onRequestGet as ticketEndpoint } from "../../functions/api/tools/boaconsulta-history-ticket";
import { LOGIN_REDIRECT, onRequest as folderGate } from "../../functions/historico-boaconsulta/_middleware";

const SECRET = "segredo-sintetico-de-teste-com-mais-de-32-caracteres";
const OTHER = "outro-segredo-sintetico-de-teste-com-32-caracteres!!";
const now = 1_900_000_000;

// Bilhete: assinatura, validade e domínio próprios.
const ticket = await issueTicket(SECRET, "usuario-sintetico", now);
assert.equal(await verifyTicket(SECRET, ticket, now), true);
assert.equal(await verifyTicket(SECRET, ticket, now + TICKET_TTL_SECONDS), false, "expira em 30 minutos");
assert.equal(await verifyTicket(OTHER, ticket, now), false, "outro segredo não valida");
assert.equal(await verifyTicket(SECRET, ticket.replace(/.$/, (c) => (c === "A" ? "B" : "A")), now), false, "assinatura adulterada");
const [, exp, sub, sig] = ticket.split(".");
assert.equal(await verifyTicket(SECRET, `v1.${Number(exp) + 3600}.${sub}.${sig}`, now), false, "validade esticada");
assert.equal(await verifyTicket(SECRET, null, now), false);
assert.equal(await verifyTicket(SECRET, "eyJhbGciOiJIUzI1NiJ9.e30.x", now), false, "token de API não serve de bilhete");
assert.equal(readCookie(`a=1; ${TICKET_COOKIE}=${ticket}; b=2`, TICKET_COOKIE), ticket);

// Endpoint do bilhete: sem sessão 401, visitante/reader 403, equipe recebe cookie HttpOnly restrito à pasta.
type TicketCtx = Parameters<typeof ticketEndpoint>[0];
const callTicket = (authUser: unknown, secret: string | undefined = SECRET) =>
  ticketEndpoint({
    data: authUser ? { authUser } : {},
    env: { NEUROPED_JWT_SECRET: secret },
    request: new Request("https://neuroped.exemplo/api/tools/boaconsulta-history-ticket"),
  } as unknown as TicketCtx);
assert.equal((await callTicket(null)).status, 401);
assert.equal((await callTicket({ id: "v", role: "visitor" })).status, 401, "visitante não é papel clínico");
assert.equal((await callTicket({ id: "r", role: "reader" })).status, 403);
assert.equal((await callTicket({ id: "p", role: "professional" }, "curto")).status, 503, "segredo ausente falha fechado");
for (const role of ["admin", "professional", "operator"]) {
  const response = await callTicket({ id: `u-${role}`, role });
  assert.equal(response.status, 200, `${role} recebe o bilhete`);
  const cookie = response.headers.get("Set-Cookie") ?? "";
  assert.match(cookie, new RegExp(`^${TICKET_COOKIE}=v1\\.`));
  for (const flag of ["Path=/historico-boaconsulta", "HttpOnly", "SameSite=Strict", "Secure", `Max-Age=${TICKET_TTL_SECONDS}`]) {
    assert.ok(cookie.includes(flag), `cookie sem ${flag}`);
  }
}

// Tranca da pasta: sem bilhete volta ao login; scripts 403; com bilhete serve e reaplica o isolamento.
type GateCtx = Parameters<typeof folderGate>[0];
const served = () => new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } });
const gate = (path: string, cookie?: string, secret: string | undefined = SECRET) =>
  folderGate({
    env: { NEUROPED_JWT_SECRET: secret },
    request: new Request(`https://neuroped.exemplo${path}`, { headers: cookie ? { Cookie: cookie } : {} }),
    next: async () => served(),
  } as unknown as GateCtx);

const anonymousPage = await gate("/historico-boaconsulta/index.html");
assert.equal(anonymousPage.status, 302);
assert.equal(anonymousPage.headers.get("Location"), LOGIN_REDIRECT);
assert.equal((await gate("/historico-boaconsulta/")).status, 302);
assert.equal((await gate("/historico-boaconsulta/history-core.js")).status, 403, "código da ferramenta não sai sem bilhete");
assert.equal((await gate("/historico-boaconsulta/index.html", `${TICKET_COOKIE}=lixo`)).status, 302);
assert.equal((await gate("/historico-boaconsulta/index.html", undefined, "")).status, 503);

const live = await issueTicket(SECRET, "usuario-sintetico");
const ok = await gate("/historico-boaconsulta/index.html", `${TICKET_COOKIE}=${live}`);
assert.equal(ok.status, 200);
assert.match(ok.headers.get("Content-Security-Policy") ?? "", /connect-src 'none'/, "a página continua sem rede");
assert.match(ok.headers.get("Cache-Control") ?? "", /no-store/);

// O app pede o bilhete antes de abrir; o espelho Vercel manda para a origem com a tranca.
const link = readFileSync("client/src/lib/boaconsultaHistoryLink.ts", "utf8");
assert.match(link, /authFetch\(BOACONSULTA_HISTORY_TICKET_API/);
assert.match(link, /rel = "noopener noreferrer"/, "a aba nova não recebe opener nem a página de origem");
const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { redirects?: Array<{ source: string; destination: string }> };
assert.ok(vercel.redirects?.some((r) => r.source.startsWith("/historico-boaconsulta") && r.destination.startsWith("https://neuroped.pages.dev/historico-boaconsulta")),
  "o espelho não pode servir a ferramenta sem a tranca");

console.log("✓ histórico BoaConsulta: bilhete só para a equipe, pasta trancada, isolamento sem rede preservado");
