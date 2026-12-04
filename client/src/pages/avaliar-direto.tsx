import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { canRenderNavigationItem } from "@/security/routeGuardPolicy";
import { chooseDirectTool, directGoals, directModes, parseDirectAge, type DirectGoal, type DirectMode } from "@/data/avaliarDireto";

type Choice = { age: string; goal: DirectGoal | ""; mode: DirectMode | "" };
const empty: Choice = {age:"",goal:"",mode:""};
// Somente escolhas sem identificação, em memória nesta aba e na sessão vigente.
let latestChoice: {scope:string; choice:Choice; searched:boolean} | undefined;
const selectStyle = "mt-1 block min-h-12 w-full rounded-xl border bg-background px-3";

export default function AvaliarDireto() {
  const {user,accessMode,isAuthenticated}=useAuth();
  const {activeClinicId}=useClinic();
  const scope=JSON.stringify([accessMode,isAuthenticated,user?.id,activeClinicId,getAuthSessionEpoch()]);
  return <ScopedSelector key={scope} scope={scope}/>;
}

function ScopedSelector({scope}:{scope:string}) {
  const {user,accessMode,isAuthenticated,isLoading}=useAuth();
  const [choice,setChoice]=useState<Choice>(()=>latestChoice?.scope===scope?latestChoice.choice:empty);
  const [hasSearched,setHasSearched]=useState(()=>latestChoice?.scope===scope && latestChoice.searched);
  const age=parseDirectAge(choice.age);
  function update(next:Choice) {
    setChoice(next);
    latestChoice={scope,choice:next,searched:false};
    setHasSearched(false);
  }
  const tool=age!==null&&choice.goal&&choice.mode?chooseDirectTool({
    age,goal:choice.goal,mode:choice.mode,
    allowed:path=>canRenderNavigationItem({path,accessMode,isAuthenticated,isLoading,userRole:user?.role,userIsAppOwner:user?.isAppOwner}),
  }):null;
  const hasValidInput=age!==null&&choice.goal!==""&&choice.mode!=="";
  return <section className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6" data-testid="avaliar-direto">
    <header className="space-y-2 rounded-2xl border border-primary/25 bg-primary/5 p-4">
      <h1 className="text-2xl font-bold">Avaliar direto</h1>
      <p className="text-sm text-muted-foreground">Escolha o que observar com a criança. Não é diagnóstico, escala ou bateria obrigatória.</p>
    </header>
    <form aria-label="Escolher uma atividade direta" className="space-y-4 rounded-2xl border bg-card p-4" onSubmit={event=>{event.preventDefault();latestChoice={scope,choice,searched:true};setHasSearched(true);}}>
      <label className="block font-semibold" htmlFor="direct-age">Idade em meses completos
        <input id="direct-age" className={selectStyle} type="text" inputMode="numeric" value={choice.age} aria-describedby="direct-age-hint"
          onChange={e=>update({...choice,age:e.currentTarget.value})} />
      </label>
      <p id="direct-age-hint" className="text-sm text-muted-foreground">De 0 a 251 meses. Ex.: 4 anos completos = 48 meses. Confirmar a faixa na ferramenta.</p>
      <label className="block font-semibold" htmlFor="direct-goal">O que observar
        <select id="direct-goal" className={selectStyle} value={choice.goal} onChange={e=>update({...choice,goal:e.currentTarget.value as DirectGoal|""})}>
          <option value="">Selecione o objetivo</option>
          {Object.entries(directGoals).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="block font-semibold" htmlFor="direct-mode">Como a criança pode responder
        <select id="direct-mode" className={selectStyle} value={choice.mode} onChange={e=>update({...choice,mode:e.currentTarget.value as DirectMode|""})}>
          <option value="">Selecione a forma de resposta</option>
          {Object.entries(directModes).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <p className="rounded-lg bg-muted p-3 text-sm">Toque ou apontamento dispensam fala, mas não demonstram por si só que a criança compreendeu a instrução.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-12">Encontrar atividade</Button>
        <Button type="button" variant="outline" className="min-h-12" onClick={()=>update(empty)}>Nova escolha</Button>
      </div>
    </form>
    {hasSearched && !hasValidInput && <p role="alert">Informe uma idade válida, o objetivo e a forma de resposta.</p>}
    {hasSearched && hasValidInput && !tool && <section aria-label="Nenhuma atividade encontrada" role="status" className="space-y-2 rounded-xl border p-4">
      <h2 className="font-semibold">Nenhuma atividade compatível nesta sessão.</h2>
      <p className="text-sm">
        {choice.goal==="quantidade" ? "Números apresenta símbolos e não testa quantidade. Se a pergunta é cardinalidade, proponha separadamente uma tarefa validada pela equipe." :
          choice.goal==="pragmatica" && age!==null && (age<24||age>215) ? "O banco direto de Pragmática disponível cobre 24 a 215 meses. Não substitua por uma atividade de outra faixa." :
            "Confira a idade, a forma de resposta e o acesso profissional ao módulo. Nenhuma permissão é alterada por este seletor."}
      </p>
    </section>}
    {hasSearched && tool && <section aria-label="Atividade compatível" className="space-y-3 rounded-2xl border border-primary/25 bg-card p-4">
      <h2 className="text-xl font-bold">{tool.label}</h2>
      <p><strong>Preparação:</strong> {tool.resources}</p>
      <p><strong>Aplicação:</strong> {tool.guide}</p>
      <p><strong>Destino do registro:</strong> {tool.record}</p>
      {/* O Link do roteador moveria a query para a URL externa. Preserve a idade no fragmento. */}
      <Button asChild className="min-h-12"><a href={`#${tool.href}`}>Abrir {tool.label}</a></Button>
    </section>}
  </section>;
}
