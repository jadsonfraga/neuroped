import { SOCIAL_MIND_DIRECT_MIN_MONTHS, SOCIAL_MIND_MAX_MONTHS } from "@shared/social-mind-contract";

export const directGoals = {
  interacao: "Interação e atenção compartilhada",
  pragmatica: "Pragmática e comunicação em contexto",
  reconhecimento: "Reconhecer, nomear ou parear figuras",
  letras: "Reconhecer letras",
  numerais: "Reconhecer numerais",
  quantidade: "Compreender quantidade",
  narrativa: "Linguagem e narrativa",
  motora: "Observar movimento espontâneo",
} as const;
export const directModes = {
  toque: "Toque ou apontamento",
  fala: "Resposta oral",
  observacao: "Observação mediada pelo adulto",
} as const;
export type DirectGoal = keyof typeof directGoals;
export type DirectMode = keyof typeof directModes;

type Tool = {
  route: string; label: string; resources: string; guide: string; record: string;
  min: number; max: number; goals: readonly DirectGoal[]; modes: readonly DirectMode[];
  acceptsAge?: "pragmatica" | "social";
};
const tabletRecord = "Registro temporário; confira antes de sair. Não há prontuário automático.";
const visualRecord = "Registros da rodada para revisão; não confunda estímulo, resposta e hipótese.";
const noRecord = "A tela só apresenta o estímulo. Anote a resposta conforme o fluxo do consultório.";
const tools: readonly Tool[] = [
  {route:"/eon-digital",label:"EON Digital",min:24,max:71,goals:["interacao","narrativa"],modes:["toque","observacao"],
    resources:"Um tablet compartilhado e mediação da assistente.",
    guide:"Escolha a missão e registre quem fez a ação e quais pistas foram oferecidas. Informe a idade ao abrir.",
    record:"Registro temporário; TXT apenas por exportação explícita."},
  {route:"/pragmatica",label:"Pragmática",min:SOCIAL_MIND_DIRECT_MIN_MONTHS,max:SOCIAL_MIND_MAX_MONTHS,goals:["pragmatica"],modes:["fala","toque","observacao"],
    resources:"Tela e mediação profissional. Banco atual do Social Mind, não o protocolo novo de 4–20.",
    guide:"Confira no formulário a compreensão linguística e a modalidade disponível da tarefa. Nem toda proposta aceita a mesma resposta.",
    record:"Revisão e opção de gravação autorizada; não é salvamento automático.",acceptsAge:"pragmatica"},
  {route:"/social-mind",label:"Social Mind",min:SOCIAL_MIND_DIRECT_MIN_MONTHS,max:SOCIAL_MIND_MAX_MONTHS,goals:["interacao","narrativa"],modes:["fala","toque","observacao"],
    resources:"Tela e mediação profissional.",
    guide:"Selecione tarefas compatíveis com compreensão, modalidade e apoio, sem presumir resposta oral.",
    record:"Revisão e opção de gravação autorizada; não é salvamento automático.",acceptsAge:"social"},
  {route:"/so-tablet",label:"Só tablet",min:0,max:23,goals:["interacao","narrativa"],modes:["observacao"],
    resources:"A tela orienta o adulto; o bebê não precisa olhar ou tocar.",
    guide:"Proponha interação breve conforme a faixa. Se não houve oportunidade, registre como não observado. Selecione a faixa ao abrir.",
    record:tabletRecord},
  {route:"/so-tablet",label:"Só tablet",min:24,max:239,goals:["interacao","narrativa"],modes:["observacao","fala"],
    resources:"Tablet e mediação da assistente, sem objetos externos no modo Só tablet.",
    guide:"Selecione a faixa ao abrir e escolha apenas propostas compatíveis com o objetivo. Registre o apoio oferecido.",
    record:tabletRecord},
  {route:"/testes-reconhecimento",label:"Reconhecimento Visual",min:24,max:239,goals:["reconhecimento"],modes:["toque","fala","observacao"],
    resources:"Tela e mediação; para toque ou apontamento, priorize reconhecer e parear.",
    guide:"Separe nomeação de reconhecimento; selecione a faixa etária ao abrir.",
    record:visualRecord},
  {route:"/testes-reconhecimento",label:"Reconhecimento Visual · exploração mediada",min:12,max:23,goals:["reconhecimento"],modes:["observacao"],
    resources:"Adulto e objetos familiares; tela apenas como referência.",
    guide:"Explore junto, sem exigir nomeação. Indique a idade ao abrir.",
    record:visualRecord},
  {route:"/alfabeto",label:"Alfabeto",min:24,max:251,goals:["letras"],modes:["toque","fala","observacao"],
    resources:"Prancha de estímulos; a aba não estabelece faixa normativa. Verifique exposição às letras.",
    guide:"Peça apontar ou nomear antes de alternar bastão e cursiva. Não mede leitura.",
    record:noRecord},
  {route:"/numeros",label:"Números",min:24,max:251,goals:["numerais"],modes:["toque","fala","observacao"],
    resources:"Cartões ou prancheta; a aba não estabelece faixa normativa. Verifique exposição aos numerais.",
    guide:"Peça apontar ou nomear. A seleção não mede contagem, quantidade nem cardinalidade.",
    record:noRecord},
  {route:"/observacao-motora",label:"Observação Motora",min:0,max:239,goals:["motora"],modes:["observacao"],
    resources:"Guia da equipe, com observação da criança no contexto habitual.",
    guide:"Selecione a faixa ao abrir. Descreva movimento espontâneo e apoio já usado; não proponha manobras.",
    record:"Guia, sem gravação automática. Tônus e cutâneo-plantar não são examinados no tablet."},
];
export function parseDirectAge(value: string): number | null {
  return /^\d{1,3}$/.test(value) && Number(value) <= 251 ? Number(value) : null;
}
export function chooseDirectTool(input: {age:number; goal:DirectGoal; mode:DirectMode; allowed:(path:string)=>boolean}) {
  const {age,goal,mode,allowed}=input;
  if (!Number.isInteger(age) || age<0 || age>251) return null;
  const tool=tools.find(o=>age>=o.min&&age<=o.max&&o.goals.includes(goal)&&o.modes.includes(mode)&&allowed(o.route));
  if (!tool) return null;
  const href=tool.acceptsAge==="pragmatica" ? `/pragmatica?months=${age}` :
    tool.acceptsAge==="social" ? `/social-mind?socialMind=1&months=${age}` : tool.route;
  return {...tool,href};
}
