import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListenButton } from "@/components/aventura";

const bands = [
  { id: "0-3", label: "Até 3 anos", scenes: [] },
  { id: "4-5", label: "4–5 anos", scenes: [
    ["Lia viu um bolo enorme, com três andares, e ficou de boca aberta.", "Ficou muito surpresa."],
    ["Faltava pouco para o show começar. Na fila, João sentiu um frio na barriga.", "Ficou nervoso ou na expectativa."],
  ] },
  { id: "6-7", label: "6–7 anos", scenes: [
    ["Bia não conseguia carregar todos os livros. Ela perguntou: ‘Você pode me dar uma mão?’", "Pediu ajuda."],
    ["Pedro sabia a letra da música, mas, quando chegou a vez dele, disse: ‘Deu branco!’", "Esqueceu na hora."],
    ["Rafa derrubou o copo de tinta. Ele disse: ‘Não adianta chorar pelo leite derramado. Vou limpar e começar de novo.’", "Não adianta ficar lamentando algo que já aconteceu."],
  ] },
  { id: "8-9", label: "8–9 anos", scenes: [
    ["Faltavam dez minutos para entregar o cartaz. A turma estava correndo contra o relógio.", "Apressar-se para cumprir o prazo."],
    ["Ninguém se conhecia no primeiro dia. A professora propôs uma brincadeira para quebrar o gelo.", "Deixar o grupo mais à vontade."],
    ["Duda queria acreditar na promessa, mas o colega já tinha faltado duas vezes. Ela ficou com o pé atrás.", "Desconfiou ou ficou cautelosa."],
  ] },
  { id: "10-11", label: "10–11 anos", scenes: [
    ["Toda vez que perguntavam se ele tinha feito a parte dele, Caio mudava de assunto. A colega disse: ‘Para de enrolar.’", "Parar de evitar a resposta ou de ganhar tempo."],
    ["Quando perguntaram sobre o aniversário, Nina contou sem querer que haveria uma festa surpresa. Ela deu com a língua nos dentes.", "Revelou um segredo."],
    ["Bia fez quase todo o trabalho, mas Leo contou à turma que a ideia tinha sido dele. Bia disse: ‘Você está levando o crédito.’", "Recebeu reconhecimento pelo que outra pessoa fez."],
  ] },
  { id: "12-14", label: "12–14 anos", scenes: [
    ["O grupo tinha de decidir se mudava o plano. Todo mundo opinou, mas ninguém decidiu. Faltava bater o martelo.", "Tomar a decisão final."],
    ["A equipe tentou corrigir todos os erros do cartaz de uma vez. Acabou trocando os pés pelas mãos e colou as páginas na ordem errada.", "Atrapalhou-se ou fez as coisas de modo confuso."],
    ["Em vez de resolver a discussão, a mensagem no grupo deixou todo mundo ainda mais irritado. Ela jogou lenha na fogueira.", "Piorou o conflito."],
  ] },
  { id: "15-17", label: "15–17 anos", scenes: [
    ["O projeto resolveu o atraso, mas deixou a equipe exausta. O coordenador chamou a solução de uma faca de dois gumes.", "Tem uma vantagem e uma desvantagem."],
    ["A diretora elogiou o projeto, mas não prometeu dinheiro nem prazo. Nas entrelinhas, a turma percebeu que ainda não havia apoio garantido.", "Perceber o que foi sugerido sem ser dito diretamente."],
    ["O grupo sabia que alguém teria de desistir da competição, mas todos passaram a reunião falando só do uniforme. Aquilo era o elefante na sala.", "Um problema importante, conhecido, que o grupo evitava abordar."],
  ] },
] as const;

type Phase = "choose" | "present" | "review";

export default function ExpressoesIdiomaticas() {
  const [bandId, setBandId] = useState("");
  const [phase, setPhase] = useState<Phase>("choose");
  const [index, setIndex] = useState(0);
  const [showReference, setShowReference] = useState(false);
  const phaseTitle = useRef<HTMLHeadingElement>(null);
  const bandSelect = useRef<HTMLSelectElement>(null);
  const restoreFocus = useRef(false);
  const band = bands.find(option => option.id === bandId);
  const scenes = band?.scenes ?? [];
  const scene = scenes[index];
  useEffect(() => {
    if (phase !== "choose") phaseTitle.current?.focus();
    else if (restoreFocus.current) bandSelect.current?.focus();
  }, [phase, index]);

  function chooseAnother() {
    restoreFocus.current = true;
    setShowReference(false);
    setIndex(0);
    setPhase("choose");
  }

  return (
    <div data-testid="expressoes-idiomaticas" className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">Expressões idiomáticas</h1>
        {phase !== "present" && (
          <p className="text-sm text-muted-foreground">Roteiro autoral de observação da linguagem em contexto. Sem normas por idade, pontuação, diagnóstico ou gravação no prontuário.</p>
        )}
      </header>

      {phase === "choose" && (
        <Card className="space-y-5 p-4 sm:p-6">
          <div className="space-y-2">
            <label htmlFor="idioms-band" className="block font-semibold">Faixa etária</label>
            <select ref={bandSelect} id="idioms-band" value={bandId} onChange={event => setBandId(event.target.value)} className="min-h-11 w-full rounded-md border border-input bg-background p-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">Selecione a faixa</option>
              {bands.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </div>
          {band?.id === "0-3" ? (
            <p role="status">Não aplicar expressões idiomáticas nesta faixa. Brinque e observe se a criança entende pedidos simples e pede ajuda por fala, gesto ou comunicação alternativa.</p>
          ) : band?.id === "4-5" ? (
            <p role="status">Use como brincadeira, sem exigir acerto. Se a expressão for nova, registre isso separadamente.</p>
          ) : (
            <p>Leia uma história por vez. Peça que a criança explique com as próprias palavras, sem oferecer alternativas na primeira resposta.</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button className="min-h-11" disabled={!scenes.length} onClick={() => { setIndex(0); setShowReference(false); setPhase("present"); }}>Começar atividade</Button>
            <Link href="/pragmatica" className="rounded-sm px-2 py-3 text-sm font-semibold text-primary underline focus-visible:ring-2 focus-visible:ring-ring">Voltar à Pragmática</Link>
          </div>
        </Card>
      )}

      {phase === "present" && scene && (
        <Card className="space-y-5 p-4 sm:p-6">
          <h2 ref={phaseTitle} tabIndex={-1} className="text-lg font-semibold">Cena {index + 1} de {scenes.length}</h2>
          <div data-testid="expressoes-trilha" className="flex gap-2" aria-hidden="true">
            {scenes.map(([story], i) => (
              <span key={story} className={`h-3 flex-1 rounded-full ${i <= index ? "bg-amber-300" : "bg-muted"}`} />
            ))}
          </div>
          <p className="break-words text-xl leading-relaxed sm:text-2xl">{scene[0]}</p>
          <ListenButton text={scene[0]} label="Ouvir a história" />
          <p className="font-semibold">O que essa expressão quis dizer nessa história?</p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>Cena anterior</Button>
            {index + 1 < scenes.length && <Button className="min-h-11" onClick={() => setIndex(index + 1)}>Próxima cena</Button>}
            <Button className="min-h-11" variant={index + 1 === scenes.length ? "default" : "outline"} onClick={() => { setShowReference(false); setPhase("review"); }}>Encerrar apresentação</Button>
          </div>
        </Card>
      )}

      {phase === "review" && (
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 ref={phaseTitle} tabIndex={-1} className="text-xl font-semibold">Revisão do aplicador</h2>
          <p>Antes de abrir as respostas, volte a tela para você. Aceite paráfrases. Observe a pista usada e se a criança entendeu sem ajuda, após releitura ou só depois de explicação. Nunca ter ouvido a frase não é o mesmo que interpretá-la literalmente.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" variant="outline" aria-expanded={showReference} aria-controls="idioms-reference" onClick={() => setShowReference(!showReference)}>{showReference ? "Ocultar respostas de referência" : "Ver respostas de referência"}</Button>
            <Button className="min-h-11" onClick={chooseAnother}>Escolher outra faixa</Button>
          </div>
          <div id="idioms-reference" hidden={!showReference}>
            {showReference && <ol className="list-decimal space-y-3 pl-6">{scenes.map(([story, meaning]) => (
              <li key={story}><p>{story}</p><p className="font-semibold">{meaning}</p></li>
            ))}</ol>}
          </div>
        </Card>
      )}
    </div>
  );
}
