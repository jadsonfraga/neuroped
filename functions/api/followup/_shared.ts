import { requireRemoteIntakeConfiguration } from "../intake/_shared";
import { clinicalBlindIndex } from "../tenant/_crypto";
import { tenantError, type TenantEnv } from "../tenant/_core";

export interface FollowupEnv extends TenantEnv { FOLLOWUP_AGREEMENTS_ENABLED?: string; FOLLOWUP_TIMELINE_ENABLED?: string }
export const DAY_MS = 86400000;
export const OPAQUE_ID = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
export const CODE = /^[0-9a-f]{16}$/i;
export const SECRET = /^[A-Za-z0-9_-]{43}$/;
export const notice = "followup-agreements-v1";
export const invalid = () => tenantError("Confira os campos do combinado.", "FOLLOWUP_VALIDATION", 400);
export const gone = () => tenantError("Este acesso não está disponível. Fale com a clínica se precisar de um novo.", "FOLLOWUP_UNAVAILABLE", 410);
export const unavailable = () => tenantError("Não foi possível acessar os combinados.", "FOLLOWUP_STORAGE",503);
export const denied = () => tenantError("Acesso não autorizado para este combinado.", "FOLLOWUP_FORBIDDEN",403);
export const absent = () => tenantError("Paciente ou atendimento indisponível nesta clínica.", "FOLLOWUP_NOT_FOUND",404);

export function configuration(env: FollowupEnv) {
  return env.FOLLOWUP_AGREEMENTS_ENABLED === "true" ? requireRemoteIntakeConfiguration(env)
    : tenantError("Combinados pós-consulta ainda indisponíveis.", "FOLLOWUP_DISABLED", 503);
}
export function isId(value: unknown): value is string {
  return typeof value==="string" && OPAQUE_ID.test(value);
}
export function text(value: unknown, max: number, allowEmpty=false): value is string {
  return typeof value==="string" && value.length<=max && (allowEmpty || !!value.trim()) &&
    !Array.from(value).some(c => {
      const n=c.codePointAt(0)??0;
      return (n<32 && ![9,10,13].includes(n)) || (n>=0xd800 && n<=0xdfff);
    });
}
export async function body(request: Request): Promise<Record<string,unknown> | null> {
  try {
    if (Number(request.headers.get("Content-Length")??0)>16000) return null;
    const raw=await request.text();
    if (new TextEncoder().encode(raw).length>16000) return null;
    const value:unknown=JSON.parse(raw);
    return value && typeof value==="object" && !Array.isArray(value) ? value as Record<string,unknown> : null;
  } catch { return null; }
}
export function equal(a:string,b:string): boolean {
  let size=a.length^b.length;
  for(let i=0;i<Math.max(a.length,b.length);i++) size|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);
  return size===0;
}
export function credentials(id:string) {
  const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),value=>value.toString(16).padStart(2,"0")).join("");
  return { token:id+"."+secret,secret,code };
}
export function proof(env:FollowupEnv, clinic:string, id:string, secret:string, code:string) {
  return clinicalBlindIndex(env,clinic,"followup-access",id+":"+secret+":"+code.toLowerCase());
}
export function parseCredential(request:Request) {
  const match=/^Followup ([\w-]+)\.([\w-]+)\.([0-9a-f]+)$/i.exec(request.headers.get("Authorization")??"");
  return match && isId(match[1]) && SECRET.test(match[2]) && CODE.test(match[3])
    ? {id:match[1],secret:match[2],code:match[3]} : null;
}
export type Outcome = "observed" | "no_opportunity";
export type Respondent = "family" | "teacher";
export interface Answer { outcome: Outcome; sourceLabel:string; note:string; consent:true; observedOn?:string }
