export const changeActions = {
  start:"Início", increase:"Aumento", decrease:"Redução", stop:"Suspensão", other:"Outra mudança",
} as const;
export type ChangeAction = keyof typeof changeActions;
export type ChangeDetails = { day:string; medication:string; action:ChangeAction; source:string; note:string };
export type TimelineChange = ChangeDetails & { id:string; recordedAt:string };
type TimelineReply = {
  id:string; answeredAt:string|null; respondent:string;
  answer:{outcome:string; sourceLabel:string; note:string; observedOn?:string}|null;
};
type TimelineObservation = NonNullable<TimelineReply["answer"]> &
  { id:string; answeredAt:string; respondent:string };

const dayFormat=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Recife",year:"numeric",month:"2-digit",day:"2-digit"});
export const followupToday = () => dayFormat.format(new Date());
export function validFollowupDay(value:unknown):value is string {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value<"1900-01-01") return false;
  const date=new Date(value+"T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10)===value;
}
export function buildFollowupTimeline(changes:TimelineChange[],replies:TimelineReply[]) {
  const grouped=new Map<string,{day:string;changes:TimelineChange[];observations:TimelineObservation[]}>();
  const get=(day:string)=>{
    let group=grouped.get(day);
    if(!group) {group={day,changes:[],observations:[]};grouped.set(day,group);}
    return group;
  };
  for(const change of changes) get(change.day).changes.push(change);
  const undated:TimelineObservation[]=[];
  for(const reply of replies) {
    if(!reply.answer || !reply.answeredAt) continue;
    const observation={...reply.answer,id:reply.id,respondent:reply.respondent,answeredAt:reply.answeredAt};
    if(observation.outcome==="observed" && validFollowupDay(observation.observedOn)) get(observation.observedOn).observations.push(observation);
    else undated.push(observation);
  }
  const days=[...grouped.values()].sort((a,b)=>a.day.localeCompare(b.day));
  const dates=changes.map(x=>Date.parse(x.day)).sort((a,b)=>a-b);
  const hasCloseChanges=dates.some((date,i)=>i>0&&date-dates[i-1]<=3*86400000);
  return {days,undated,hasCloseChanges};
}
