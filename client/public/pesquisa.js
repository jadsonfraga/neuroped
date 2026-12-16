// Pesquisa curta pós-consulta. O token fica só no fragmento do link e é
// apagado da barra de endereço; responde uma única vez.
const get = id => document.getElementById("pesquisa-" + id);
const status = get("status"), content = get("content"), form = get("form");
let token = "";

function call(method, data) {
  return fetch("/api/public-satisfaction", {
    method, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    headers: { Authorization: "Pesquisa " + token, ...(data ? { "Content-Type": "application/json" } : {}) },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
}
function done() {
  content.hidden = true;
  status.textContent = "Respostas recebidas. Obrigado!";
}
function failure(res) {
  content.hidden = true;
  status.textContent = res && res.status === 410
    ? "Este link não está mais válido."
    : "Não foi possível abrir agora. Tente mais tarde.";
}
async function begin() {
  const hash = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  if (!/^[A-Za-z0-9_-]{43}$/.test(hash)) {
    status.textContent = "Abra o link que você recebeu da clínica.";
    return;
  }
  token = hash;
  try {
    const res = await call("GET");
    if (!res.ok) return failure(res);
    const data = await res.json();
    if (data.state === "answered") return done();
    get("clinic").textContent = data.clinic || "";
    content.hidden = false;
    status.textContent = "Pesquisa sobre o atendimento";
  } catch { failure(null); }
}
form.addEventListener("submit", async ev => {
  ev.preventDefault();
  if (!token) return;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const res = await call("POST", {
      receptionRating: Number(get("recepcao").value),
      clarityRating: Number(get("clareza").value),
      recommendScore: Number(get("indicacao").value),
      comment: get("comentario").value.trim(),
    });
    if (res.ok || res.status === 409) return done();
    failure(res);
  } catch { failure(null); }
  finally { button.disabled = false; }
});
begin();
