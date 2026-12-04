import { Compass, Hand, Route } from "lucide-react";

const contexts = [
  { until: 23, stage: "Junto do cuidador", action: "Aproveite uma troca que já acontece na rotina.", prepare: "Deixe a tela com a equipe. Observe o bebê confortável, sem apresentar uma atividade digital." },
  { until: 35, stage: "Uma ação por vez", action: "Mostre um objeto ou uma ação e dê tempo para responder.", prepare: "Use palavras curtas e materiais familiares. Aceite apontar, agir ou responder com a comunicação habitual." },
  { until: 47, stage: "Olhe, depois é sua vez", action: "Conte uma cena curta e convide para uma ação concreta.", prepare: "Mostre quem está na cena. Faça uma pausa entre o convite e a vez da criança." },
  { until: 59, stage: "Uma pequena missão", action: "Mostre quem está brincando, o que aconteceu e o que a criança pode fazer na sua vez.", prepare: "Use cenas familiares, como brinquedos e histórias. Confirme o acesso aos objetos, às figuras e à forma de responder." },
  { until: 71, stage: "Uma história com dois passos", action: "Apresente o começo e a mudança. Convide a escolher, mostrar ou contar o próximo passo.", prepare: "Separe as falas e deixe visível o material que faz parte da atividade." },
  { until: 83, stage: "Um desafio em dupla", action: "Use uma situação de jogo ou escola e explore uma regra ou um combinado.", prepare: "Apresente o convite em poucas frases. Aceite que a criança mostre a solução do seu jeito." },
  { until: 95, stage: "Resolva um combinado", action: "Apresente o que aconteceu antes e depois. Convide a explicar o próximo passo.", prepare: "Esclareça palavras desconhecidas antes da atividade, sem indicar a resposta." },
  { until: 119, stage: "Veja os dois lados da cena", action: "Compare o que cada pessoa viu ou combinou numa situação fictícia.", prepare: "Peça a justificativa em separado quando ela fizer parte da atividade." },
  { until: 143, stage: "Uma situação para resolver", action: "Convide a comparar o que diferentes pessoas viram, disseram ou combinaram.", prepare: "Aceite fala, escrita, gesto ou CAA. Distinga a escolha da explicação." },
  { until: 167, stage: "Um cenário para discutir", action: "Use uma situação hipotética de convivência e proponha que explique uma escolha.", prepare: "Use linguagem direta. Respeite se a pessoa preferir passar." },
  { until: 191, stage: "Explore interpretações", action: "Discuta como a situação pode parecer diferente para as pessoas envolvidas.", prepare: "Use personagens fictícios. Dê espaço para explicar por fala, escrita ou CAA." },
  { until: 215, stage: "Compare alternativas", action: "Proponha uma situação neutra de grupo ou escola e convide a comparar alternativas.", prepare: "Diga quais fatos foram informados e deixe a pessoa explicar a própria leitura da cena." },
  { until: 239, stage: "Um cenário de convivência", action: "Proponha uma situação fictícia de compromisso ou trabalho em dupla.", prepare: "Use linguagem direta e deixe espaço para contextualizar uma escolha ou adaptação." },
] as const;

export function ActivityAgeContext({ months, staffOnly = false }: { months: number; staffOnly?: boolean }) {
  if (!Number.isInteger(months) || months < 0) return null;
  const context = contexts.find(({ until }) => months <= until);
  if (!context) return null;
  const Icon = staffOnly || months < 24 ? Hand : Compass;
  return <aside data-testid="activity-age-context" className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-3 text-sm">
    <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
    <div className="min-w-0 space-y-1">
      <p className="font-semibold">{staffOnly ? "Roteiro da equipe" : context.stage}</p>
      <p>{staffOnly ? "Observe uma situação habitual e confira os limites do roteiro antes de registrar." : context.action}</p>
      <p className="text-muted-foreground">{staffOnly && months >= 24 ? "Descreva posição, apoio e condições de observação. Assinale quando faltou oportunidade." : context.prepare}</p>
    </div>
  </aside>;
}

export function ActivityPath({ steps, current, label }: {
  steps: readonly string[];
  current: number;
  label: string;
}) {
  return <ol aria-label={label} className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
    {steps.map((step, index) => <li key={step} aria-current={current === index ? "step" : undefined}
      className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 aria-[current=step]:border-primary aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground">
      {index === 0 && <Route aria-hidden="true" className="size-3.5" />}
      {step}
    </li>)}
  </ol>;
}
