import assert from "node:assert/strict";

// Janela mínima: URL, histórico e sessionStorage. Dados fictícios.
function installWindow(href: string) {
  const store = new Map<string, string>();
  const win: any = {
    location: {} as any,
    history: {
      state: null as unknown,
      replaceState(state: unknown, _title: string, url: string) {
        this.state = state;
        setHref(new URL(url, win.location.href).href);
      },
    },
    sessionStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };
  function setHref(next: string) {
    const url = new URL(next);
    Object.assign(win.location, { href: url.href, pathname: url.pathname, search: url.search, hash: url.hash });
  }
  setHref(href);
  (globalThis as any).window = win;
  return win;
}

const { scrubSensitiveRouteParams, readStateRouteParam, withoutSensitiveParams, stashPendingRouteParams, restorePendingRouteParams } =
  await import("../../client/src/lib/sensitiveRouteParams.ts");
const { readRouteParam } = await import("../../client/src/lib/routeQuery.ts");

// 1. Navegação interna do wouter: query real + hash.
let win = installWindow("https://app.test/?patientId=paciente-ficticio-1&appointmentId=a1#/prontuario");
assert.equal(readRouteParam("patientId"), "paciente-ficticio-1");
assert.equal(scrubSensitiveRouteParams(), true);
assert.equal(win.location.href, "https://app.test/?appointmentId=a1#/prontuario", "só o patientId sai da URL");
assert.equal(readRouteParam("patientId"), "paciente-ficticio-1", "a tela continua lendo o paciente");
assert.equal(readRouteParam("appointmentId"), "a1");
assert.equal(scrubSensitiveRouteParams(), false, "idempotente");

// 2. Link digitado/salvo: query no hash.
win = installWindow("https://app.test/#/prontuario?patientId=paciente-ficticio-2&consultaReview=1");
scrubSensitiveRouteParams();
assert.equal(win.location.href, "https://app.test/#/prontuario?consultaReview=1");
assert.equal(readRouteParam("patientId"), "paciente-ficticio-2");
assert.ok(!win.location.href.includes("paciente-ficticio"), "nenhum identificador na URL");

// 3. Nova navegação (estado novo) não herda o paciente anterior.
win.history.state = null;
assert.equal(readRouteParam("patientId"), "", "outra entrada do histórico começa sem paciente");

// 4. Estado de terceiros preservado.
win = installWindow("https://app.test/#/prontuario?patientId=p3");
win.history.state = { key: "wouter" };
scrubSensitiveRouteParams();
assert.equal(win.history.state.key, "wouter");
assert.equal(readStateRouteParam("patientId"), "p3");
assert.equal(readStateRouteParam("appointmentId"), "", "só parâmetros sensíveis vão para o estado");

// 5. Login: o next= sai sem o paciente e o destino recebe o valor uma vez.
const { target, params } = withoutSensitiveParams("/prontuario?patientId=p4&consultaReview=1");
assert.equal(target, "/prontuario?consultaReview=1");
assert.deepEqual(params, { patientId: "p4" });
win = installWindow("https://app.test/#/login?next=%2Fprontuario");
stashPendingRouteParams("/prontuario", params);
assert.equal(restorePendingRouteParams(), false, "fora do destino não devolve");
win.location.hash = "#/prontuario?consultaReview=1";
win.location.href = "https://app.test/#/prontuario?consultaReview=1";
assert.equal(restorePendingRouteParams(), true);
assert.equal(readRouteParam("patientId"), "p4");
win.history.state = null;
assert.equal(restorePendingRouteParams(), false, "uso único");

console.log("✓ patientId sai da URL, fica no estado do histórico e passa pelo login sem ir no next=");
