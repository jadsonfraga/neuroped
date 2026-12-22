const get = id => document.getElementById("checkin-" + id);
const status = get("status"), gate = get("gate"), content = get("content"), done = get("done");
const unlock = get("unlock"), form = get("form");
const demo = new URLSearchParams(location.search).get("demo") === "1";
let token = "", code = "", active = 0, seizureDiary = false;

const frequencyText = value => value === "biweekly" ? "a cada duas semanas" : "toda semana";
const dateText = iso => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function call(method, data) {
  return fetch("/api/public-followup-checkin", {
    method, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    headers: { Authorization: "FollowupCheckin " + token + "." + code, "Content-Type": "application/json" },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
}

function showProgram(data) {
  seizureDiary = data.seizureDiary === true;
  get("crises-wrap").hidden = !seizureDiary;
  get("schedule").textContent = data.due
    ? "Este é o check-in " + frequencyText(data.frequency) + ". Pode responder agora."
    : "Este é o check-in " + frequencyText(data.frequency) + ". O próximo período abre em " + dateText(data.nextDueAt) + " — volte nessa data para responder de novo.";
  gate.hidden = true;
  content.hidden = false;
  status.textContent = "Acesso privado da família";
}

function begin() {
  active++;
  if (demo) {
    get("demo").hidden = false;
    status.textContent = "Demonstração sintética — nenhum dado real";
    showProgram({ frequency: "weekly", seizureDiary: true, due: true, nextDueAt: new Date(Date.now() + 7 * 86400000).toISOString(), lastSubmittedAt: null });
    return;
  }
  const hash = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  if (!/^[A-Za-z0-9][\w-]{0,119}\.[\w-]{43}$/.test(hash)) {
    status.textContent = "Abra o link original que recebeu da clínica.";
    return;
  }
  token = hash;
  status.textContent = "Acesso privado · só para a família convidada";
  gate.hidden = false;
}

unlock.addEventListener("submit", async ev => {
  ev.preventDefault();
  if (!token || demo) return;
  const submit = unlock.querySelector("button"), sequence = active;
  code = get("code").value.trim().replaceAll("-", "").toLowerCase();
  unlock.reset();
  if (!/^[0-9a-f]{16}$/.test(code)) { code = ""; status.textContent = "Confira o código recebido da clínica."; return; }
  submit.disabled = true;
  try {
    const res = await call("GET");
    if (sequence !== active) return;
    if (!res.ok) {
      code = "";
      status.textContent = res.status === 410
        ? "Não foi possível abrir. Confira o código ou peça um novo acesso à clínica."
        : "Não foi possível consultar agora. Tente mais tarde.";
      return;
    }
    showProgram(await res.json());
  } catch {
    if (sequence === active) { code = ""; status.textContent = "Não foi possível abrir agora. Tente novamente."; }
  } finally { submit.disabled = false; }
});

const toggle = (selectId, wrapId, wanted) => {
  const el = get(selectId), wrap = get(wrapId);
  const sync = () => { wrap.hidden = el.value !== wanted; };
  el.addEventListener("change", sync); sync();
};
toggle("adesao", "missed-wrap", "esqueceu_doses");
toggle("efeito", "efeito-wrap", "sim");
toggle("crises", "crises-detail", "sim");

function note(id) {
  const value = get(id).value.trim();
  return value ? { note: value } : {};
}

function collect() {
  const answers = {
    sono: { level: get("sono").value, ...note("sono-note") },
    comportamento: { level: get("comportamento").value, ...note("comportamento-note") },
    medicacao: { adherence: get("adesao").value, adverseEffect: get("efeito").value },
    linguagemEscola: { level: get("escola").value, ...note("escola-note") },
  };
  if (answers.medicacao.adherence === "esqueceu_doses") {
    answers.medicacao.missedDoses = Number(get("missed").value);
  }
  if (answers.medicacao.adverseEffect === "sim") {
    answers.medicacao.adverseNote = get("efeito-note").value.trim();
  }
  if (seizureDiary) {
    answers.crises = { occurred: get("crises").value };
    if (answers.crises.occurred === "sim") {
      answers.crises.count = Number(get("crises-count").value);
      const duration = get("crises-duration").value.trim();
      if (duration) answers.crises.durationNote = duration;
    }
  }
  const observacoes = get("observacoes").value.trim();
  if (observacoes) answers.observacoes = observacoes;
  return answers;
}

form.addEventListener("submit", async ev => {
  ev.preventDefault();
  const submit = form.querySelector("button[type=submit]"), sequence = active;
  const payload = { answers: collect(), consent: get("consent").checked };
  if (!payload.consent) { status.textContent = "É preciso concordar com o envio para continuar."; return; }
  if (demo) {
    content.hidden = true;
    get("next").textContent = "Num acesso de verdade, o próximo check-in abriria em uma semana. Nesta demonstração, nada foi enviado.";
    done.hidden = false;
    status.textContent = "Demonstração concluída";
    return;
  }
  submit.disabled = true;
  try {
    const res = await call("POST", payload);
    if (sequence !== active) return;
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}));
      status.textContent =
        problem.code === "CHECKIN_ALREADY_SUBMITTED" ? "Este período já foi respondido. Obrigado!" :
        problem.code === "CHECKIN_NOT_DUE" ? "O próximo check-in ainda não abriu. Volte na data combinada." :
        res.status === 410 ? "Este acesso não está mais disponível. Fale com a clínica se precisar de um novo." :
        res.status === 400 ? "Confira as respostas: falta algum campo ou algum texto passou do tamanho." :
        "Não foi possível enviar agora. Tente novamente.";
      return;
    }
    const data = await res.json();
    content.hidden = true;
    get("next").textContent = "O próximo check-in abre em " + dateText(data.nextDueAt) + ". Este mesmo link continua valendo.";
    done.hidden = false;
    status.textContent = "Seguimento enviado";
  } catch {
    if (sequence === active) status.textContent = "Não foi possível enviar agora. Tente novamente.";
  } finally { submit.disabled = false; }
});

begin();
