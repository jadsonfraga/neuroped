// "Confirmo que vou" a partir do lembrete. O token fica só no fragmento do
// link (nunca vai na URL do pedido) e é apagado da barra de endereço.
// Única ação possível: registrar presença. Remarcar/cancelar é com a recepção.
const get = id => document.getElementById("presenca-" + id);
const status = get("status"), content = get("content"), confirmButton = get("confirm");
const RECEPCAO = "Para remarcar ou cancelar, fale com a recepção.";
let token = "";

function call(method) {
  return fetch("/api/public-attendance", {
    method, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    headers: { Authorization: "Presenca " + token },
  });
}
function show(data) {
  get("clinic").textContent = data.clinic || "";
  get("when").textContent = data.when || "";
  content.hidden = false;
  if (data.state === "confirmed") {
    confirmButton.hidden = true;
    status.textContent = "Presença confirmada. Obrigado por avisar! " + RECEPCAO;
  } else {
    confirmButton.hidden = false;
    status.textContent = "Consulta confirmada pela clínica.";
  }
}
function failure(res) {
  content.hidden = true;
  status.textContent = res && res.status === 410
    ? "Este link não está mais válido (a consulta mudou ou já passou). " + RECEPCAO
    : "Não foi possível abrir agora. Tente mais tarde ou fale com a recepção.";
}
async function begin() {
  const hash = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  if (!/^[A-Za-z0-9_-]{43}$/.test(hash)) {
    status.textContent = "Abra o link do lembrete que você recebeu da clínica. Se ele chegou incompleto, peça um novo à recepção.";
    return;
  }
  token = hash;
  try {
    const res = await call("GET");
    if (!res.ok) return failure(res);
    show(await res.json());
  } catch { failure(null); }
}
confirmButton.addEventListener("click", async () => {
  if (!token) return;
  confirmButton.disabled = true;
  try {
    const res = await call("POST");
    if (!res.ok) return failure(res);
    show(await res.json());
  } catch { failure(null); }
  finally { confirmButton.disabled = false; }
});
begin();
