const get = id => document.getElementById("followup-" + id);
const status = get("status"), gate = get("gate"), content = get("content");
const unlock = get("unlock"), answer = get("answer");
let token = "", code = "", active = 0, observationDateEnabled = false;

function clear() {
  active++;
  token = ""; code = ""; observationDateEnabled = false;
  unlock.reset(); answer.reset();
  get("day-fields").hidden=true;
  get("question").textContent = ""; get("role").textContent = ""; get("due").textContent = "";
  gate.hidden = true; content.hidden = true;
}
function begin() {
  clear();
  const hash=location.hash.slice(1);
  history.replaceState(null,"",location.pathname);
  if (!/^[A-Za-z0-9][\w-]{0,119}\.[\w-]{43}$/.test(hash)) {
    status.textContent = "Abra o link original que recebeu da clínica.";
    return;
  }
  token=hash;
  status.textContent="Convite privado · uso único";
  gate.hidden=false;
}
function call(method, data) {
  return fetch("/api/public-followup",{
    method,cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
    headers:{Authorization:"Followup "+token+"."+code,"Content-Type":"application/json"},
    ...(data===undefined?{}:{body:JSON.stringify(data)}),
  });
}
unlock.addEventListener("submit",async ev=>{
  ev.preventDefault();
  if(!token) return;
  const submit=unlock.querySelector("button"), sequence=active;
  code=get("code").value.trim().replaceAll("-","").toLowerCase();
  unlock.reset();
  if(!/^[0-9a-f]{16}$/.test(code)){code="";status.textContent="Confira o código recebido da clínica.";return;}
  submit.disabled=true;
  try{
    const res=await call("GET");
    if(sequence!==active) return;
    if(!res.ok) {
      code="";
      status.textContent=res.status===410?"Não foi possível abrir. Confira o código ou peça um novo convite à clínica.":"Não foi possível consultar. Tente mais tarde.";
      return;
    }
    const data=await res.json();
    if(sequence!==active) return;
    observationDateEnabled=data.observationDateEnabled===true;
    get("role").textContent=data.respondent==="teacher"?"Professor(a) indicado(a) · acesso por convite":"Responsável indicado · acesso por convite";
    get("question").textContent=data.question;
    get("due").textContent="Responder até "+new Date(data.dueAt).toLocaleString("pt-BR")+".";
    gate.hidden=true;content.hidden=false;
    status.textContent="Resposta privada para a clínica";
    get("source").focus();
  }catch{if(sequence===active){code="";status.textContent="Não foi possível abrir agora. Tente novamente.";}}
  finally{submit.disabled=false;}
});
get("outcome").addEventListener("change",()=>{
  const observed=get("outcome").value==="observed";
  get("note").required=observed;
  get("day-fields").hidden=!observed||!observationDateEnabled;
  if(!observed) get("day").value="";
});
answer.addEventListener("submit",async ev=>{
  ev.preventDefault();
  if(!token||!code) return;
  const submit=answer.querySelector("button"),sequence=active;
  submit.disabled=true;
  try{
    const res=await call("POST",{
      sourceLabel:get("source").value,outcome:get("outcome").value,note:get("note").value,consent:get("consent").checked,
      ...(observationDateEnabled && get("outcome").value==="observed" && get("day").value?{observedOn:get("day").value}:{}),
    });
    if(sequence!==active) return;
    if(res.status===400){status.textContent="Confira o nome, o tipo de resposta, a data (se informada) e o consentimento.";return;}
    clear();
    status.textContent=res.status===201?"Resposta recebida pela clínica. Obrigado.":res.status===410?
      "Este acesso já foi usado, revogado ou expirou. Se precisar, fale com a clínica.":
      "Não confirmamos o recebimento. Fale com a clínica antes de tentar de novo.";
  }catch{if(sequence===active){clear();status.textContent="Não confirmamos o recebimento. Fale com a clínica antes de tentar de novo.";}}
  finally{submit.disabled=false;}
});
window.addEventListener("pagehide",clear);
window.addEventListener("hashchange",()=>{if(location.hash) begin();});
begin();
