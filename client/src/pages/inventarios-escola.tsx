import { useState } from "react";
import {
  School, Eye, Puzzle, BookOpen, Brain,
  RotateCcw, Printer, ClipboardList, Users,
  MessageSquare, Info,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

// ─── INVENTÁRIO 1: Observação do Comportamento em Sala de Aula ───────────────

const inv1Labels = ["Nunca", "Raramente", "Frequentemente", "Sempre"];

const inv1Categories = [
  {
    id: "atencao",
    title: "Atenção",
    icon: Eye,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-950/20",
    border: "border-blue-200 dark:border-blue-800/40",
    gradient: "from-blue-500 to-indigo-500",
    items: [
      "Mantém atenção nas atividades propostas",
      "Segue instruções sem necessidade de repetição",
      "Completa as tarefas no tempo esperado",
      "Organiza seu material escolar",
      "Permanece sentado durante as atividades",
    ],
  },
  {
    id: "social",
    title: "Interação Social",
    icon: Users,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-950/20",
    border: "border-emerald-200 dark:border-emerald-800/40",
    gradient: "from-emerald-500 to-teal-500",
    items: [
      "Interage adequadamente com colegas",
      "Respeita regras e limites em grupo",
      "Participa de atividades em grupo",
      "Expressa sentimentos de forma adequada",
      "Resolve conflitos sem agressividade",
    ],
  },
  {
    id: "linguagem",
    title: "Linguagem e Comunicação",
    icon: MessageSquare,
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-950/20",
    border: "border-violet-200 dark:border-violet-800/40",
    gradient: "from-violet-500 to-purple-600",
    items: [
      "Compreende instruções orais",
      "Expressa ideias com clareza",
      "Participa das discussões em sala",
      "Vocabulário adequado para a idade",
      "Narra experiências com sequência lógica",
    ],
  },
  {
    id: "aprendizagem",
    title: "Aprendizagem",
    icon: BookOpen,
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-950/20",
    border: "border-amber-200 dark:border-amber-800/40",
    gradient: "from-amber-500 to-orange-500",
    items: [
      "Demonstra interesse pelas atividades",
      "Consegue copiar do quadro",
      "Leitura compatível com a série",
      "Escrita compatível com a série",
      "Raciocínio matemático adequado",
    ],
  },
];

// ─── INVENTÁRIO 2: Sinais de Alerta para TEA ─────────────────────────────────

const inv2Items = [
  "Não faz contato visual com professor/colegas",
  "Não responde quando chamado pelo nome",
  "Prefere brincar sozinho",
  "Tem dificuldade em brincadeiras de faz-de-conta",
  "Apresenta interesses restritos e intensos",
  "Tem movimentos repetitivos (flapping, girar)",
  "Incomoda-se com barulhos ou texturas",
  "Tem dificuldade em mudanças de rotina",
  "Não aponta para mostrar ou compartilhar",
  "Ecolalia (repete frases/palavras)",
  "Não imita comportamentos de colegas",
  "Dificuldade em entender expressões faciais",
  "Alinha objetos ou organiza de forma peculiar",
  "Reações emocionais desproporcionais",
  "Dificuldade em esperar sua vez",
];

// ─── INVENTÁRIO 3: Perfil de Habilidades para Alfabetização ──────────────────

const inv3Labels = ["Não consegue", "Em desenvolvimento", "Consegue"];

const inv3Items = [
  "Reconhece o próprio nome escrito",
  "Reconhece letras do alfabeto",
  "Relaciona letra ao som (consciência fonológica)",
  "Segmenta palavras em sílabas (palmas)",
  "Identifica rimas",
  "Reconta uma história ouvida",
  "Segura o lápis adequadamente (preensão)",
  "Copia formas geométricas simples",
  "Escreve o próprio nome",
  "Reconhece números de 1 a 10",
  "Faz correspondência número-quantidade",
  "Identifica cores básicas",
];

// ─── INVENTÁRIO 4: Funções Executivas ────────────────────────────────────────

const inv4Labels = ["Nunca", "Raramente", "Frequentemente", "Sempre"];

const inv4Items = [
  "Inicia tarefas de forma independente",
  "Planeja os passos antes de começar",
  "Mantém o foco mesmo com distrações",
  "Alterna entre atividades sem dificuldade",
  "Controla impulsos (espera, não interrompe)",
  "Organiza mochila e materiais",
  "Gerencia o tempo das atividades",
  "Adapta-se a mudanças de planos",
  "Monitora próprios erros e corrige",
  "Persiste em tarefas difíceis",
];

// ─── Subcomponents ────────────────────────────────────────────────────────────

function ProgressBar({ answered, total }: { answered: number; total: number }) {
  const pct = total > 0 ? (answered / total) * 100 : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{answered} de {total} respondidas</span>
        <span>{Math.round(pct)}%</span>
      </div>
      <Progress value={pct} className="h-2" />
    </div>
  );
}

function AnswersReview({
  items,
  onReset,
}: {
  items: { question: string; answer: string }[];
  onReset: () => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="border-card-border">
        <CardContent className="p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Perguntas e respostas</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Registro descritivo do que foi observado em sala. Sem escore, sem ponto de corte e sem classificação de risco: a leitura é do profissional que acompanha o aluno.
          </p>
          <div className="space-y-2.5">
            {items.map((it, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-start gap-2">
                  <Badge variant="outline" className="text-xs font-mono flex-shrink-0 mt-0.5">{i + 1}</Badge>
                  <div className="space-y-1">
                    <p className="text-sm text-foreground leading-relaxed">{it.question}</p>
                    <p className="text-sm text-primary">→ {it.answer}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Button onClick={onReset} variant="outline" className="w-full gap-2">
        <RotateCcw className="w-4 h-4" />
        Nova Avaliação
      </Button>
    </div>
  );
}

// ─── INVENTÁRIO 1 Component ───────────────────────────────────────────────────

function Inventario1() {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showResult, setShowResult] = useState(false);

  const allItems = inv1Categories.flatMap((cat) => cat.items.map((_, i) => `${cat.id}-${i}`));
  const answered = allItems.filter((k) => answers[k] !== undefined).length;
  const allAnswered = answered === allItems.length;

  if (showResult) {
    const reviewItems = inv1Categories.flatMap((cat) =>
      cat.items.map((item, i) => {
        const val = answers[`${cat.id}-${i}`];
        return { question: `${cat.title} — ${item}`, answer: val === undefined ? "—" : inv1Labels[val] };
      }),
    );
    return (
      <AnswersReview
        items={reviewItems}
        onReset={() => { setAnswers({}); setShowResult(false); }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/40 p-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-violet-600 dark:text-violet-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-violet-800 dark:text-violet-300 leading-relaxed">
            <strong>Instruções:</strong> Para cada item, selecione a frequência que melhor descreve o comportamento do aluno em sala de aula.
          </p>
        </div>
      </div>

      <ProgressBar answered={answered} total={allItems.length} />

      {inv1Categories.map((cat) => {
        const CatIcon = cat.icon;
        const globalOffset = inv1Categories.slice(0, inv1Categories.indexOf(cat)).reduce((s, c) => s + c.items.length, 0);
        return (
          <div key={cat.id} className="space-y-3">
            <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${cat.bg} ${cat.border}`}>
              <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${cat.gradient} flex items-center justify-center`}>
                <CatIcon className="w-3.5 h-3.5 text-white" />
              </div>
              <h3 className={`text-sm font-semibold ${cat.color}`}>{cat.title}</h3>
            </div>

            {cat.items.map((item, i) => {
              const key = `${cat.id}-${i}`;
              const globalNum = globalOffset + i + 1;
              return (
                <Card key={key} className="border-card-border">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-xs font-mono flex-shrink-0 mt-0.5">{globalNum}</Badge>
                      <p className="text-sm text-foreground leading-relaxed">{item}</p>
                    </div>
                    <RadioGroup
                      value={answers[key]?.toString()}
                      onValueChange={(val) => setAnswers({ ...answers, [key]: parseInt(val) })}
                      className="flex flex-wrap gap-2"
                    >
                      {inv1Labels.map((label, j) => (
                        <div key={j} className="flex items-center">
                          <RadioGroupItem value={j.toString()} id={`inv1-${key}-${j}`} className="peer sr-only" />
                          <Label
                            htmlFor={`inv1-${key}-${j}`}
                            className={`np-neutral-press peer-focus-visible:ring-2 peer-focus-visible:ring-ring inline-flex min-h-12 items-center text-xs px-4 py-1.5 rounded-full border cursor-pointer transition-colors ${
                              answers[key] === j
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-foreground border-border hover:bg-muted"
                            }`}
                          >
                            {label}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        );
      })}

      <Button
        onClick={() => setShowResult(true)}
        disabled={!allAnswered}
        className="w-full"
        size="lg"
      >
        {allAnswered ? "Ver registro das observações" : `Responda todas as ${allItems.length} perguntas (${answered}/${allItems.length})`}
      </Button>
    </div>
  );
}

// ─── INVENTÁRIO 2 Component ───────────────────────────────────────────────────

function Inventario2() {
  const [answers, setAnswers] = useState<Record<number, boolean | null>>({});
  const [showResult, setShowResult] = useState(false);

  const answered = Object.values(answers).filter((v) => v !== null && v !== undefined).length;
  const allAnswered = answered === inv2Items.length;

  if (showResult) {
    const reviewItems = inv2Items.map((item, i) => {
      const v = answers[i];
      return { question: item, answer: v === true ? "Sim" : v === false ? "Não" : "—" };
    });
    return (
      <AnswersReview
        items={reviewItems}
        onReset={() => { setAnswers({}); setShowResult(false); }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 p-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            <strong>Instruções:</strong> Para cada item, indique se o comportamento descrito está <strong>presente (Sim)</strong> ou <strong>ausente (Não)</strong> no aluno observado. Baseie-se no comportamento habitual em ambiente escolar.
          </p>
        </div>
      </div>

      <ProgressBar answered={answered} total={inv2Items.length} />

      <div className="space-y-3">
        {inv2Items.map((item, i) => (
          <Card key={i} className="border-card-border">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Badge variant="outline" className="text-xs font-mono flex-shrink-0 mt-0.5">{i + 1}</Badge>
                <p className="text-sm text-foreground leading-relaxed">{item}</p>
              </div>
              <RadioGroup
                value={answers[i] === undefined ? undefined : answers[i] ? "sim" : "nao"}
                onValueChange={(val) => setAnswers({ ...answers, [i]: val === "sim" })}
                className="flex gap-3"
              >
                {["sim", "nao"].map((opt) => (
                  <div key={opt} className="flex items-center">
                    <RadioGroupItem value={opt} id={`inv2-${i}-${opt}`} className="peer sr-only" />
                    <Label
                      htmlFor={`inv2-${i}-${opt}`}
                      className={`inline-flex min-h-12 items-center text-xs px-5 py-1.5 rounded-full border cursor-pointer transition-colors font-medium ${
                        (answers[i] === true && opt === "sim") || (answers[i] === false && opt === "nao")
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border hover:bg-muted"
                      }`}
                    >
                      {opt === "sim" ? "Sim" : "Não"}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button
        onClick={() => setShowResult(true)}
        disabled={!allAnswered}
        className="w-full"
        size="lg"
      >
        {allAnswered ? "Ver registro das observações" : `Responda todos os ${inv2Items.length} itens (${answered}/${inv2Items.length})`}
      </Button>
    </div>
  );
}

// ─── INVENTÁRIO 3 Component ───────────────────────────────────────────────────

function Inventario3() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showResult, setShowResult] = useState(false);

  const answered = Object.keys(answers).length;
  const allAnswered = answered === inv3Items.length;

  if (showResult) {
    const reviewItems = inv3Items.map((item, i) => {
      const v = answers[i];
      return { question: item, answer: v === undefined ? "—" : inv3Labels[v] };
    });
    return (
      <AnswersReview
        items={reviewItems}
        onReset={() => { setAnswers({}); setShowResult(false); }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 p-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
            <strong>Instruções:</strong> Para cada habilidade, selecione o que foi observado: Não consegue, Em desenvolvimento ou Consegue com independência.
          </p>
        </div>
      </div>

      <ProgressBar answered={answered} total={inv3Items.length} />

      <div className="space-y-3">
        {inv3Items.map((item, i) => (
          <Card key={i} className="border-card-border">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Badge variant="outline" className="text-xs font-mono flex-shrink-0 mt-0.5">{i + 1}</Badge>
                <p className="text-sm text-foreground leading-relaxed">{item}</p>
              </div>
              <RadioGroup
                value={answers[i]?.toString()}
                onValueChange={(val) => setAnswers({ ...answers, [i]: parseInt(val) })}
                className="flex flex-wrap gap-2"
              >
                {inv3Labels.map((label, j) => (
                  <div key={j} className="flex items-center">
                    <RadioGroupItem value={j.toString()} id={`inv3-${i}-${j}`} className="peer sr-only" />
                    <Label
                      htmlFor={`inv3-${i}-${j}`}
                      className={`np-neutral-press peer-focus-visible:ring-2 peer-focus-visible:ring-ring inline-flex min-h-12 items-center text-xs px-4 py-1.5 rounded-full border cursor-pointer transition-colors ${
                        answers[i] === j
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border hover:bg-muted"
                      }`}
                    >
                      {label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button
        onClick={() => setShowResult(true)}
        disabled={!allAnswered}
        className="w-full"
        size="lg"
      >
        {allAnswered ? "Ver registro das observações" : `Responda todos os ${inv3Items.length} itens (${answered}/${inv3Items.length})`}
      </Button>
    </div>
  );
}

// ─── INVENTÁRIO 4 Component ───────────────────────────────────────────────────

function Inventario4() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showResult, setShowResult] = useState(false);

  const answered = Object.keys(answers).length;
  const allAnswered = answered === inv4Items.length;

  if (showResult) {
    const reviewItems = inv4Items.map((item, i) => {
      const v = answers[i];
      return { question: item, answer: v === undefined ? "—" : inv4Labels[v] };
    });
    return (
      <AnswersReview
        items={reviewItems}
        onReset={() => { setAnswers({}); setShowResult(false); }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/40 p-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-violet-600 dark:text-violet-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-violet-800 dark:text-violet-300 leading-relaxed">
            <strong>Instruções:</strong> Avalie a frequência com que o aluno demonstra cada comportamento executivo em sala de aula.
          </p>
        </div>
      </div>

      <ProgressBar answered={answered} total={inv4Items.length} />

      <div className="space-y-3">
        {inv4Items.map((item, i) => (
          <Card key={i} className="border-card-border">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Badge variant="outline" className="text-xs font-mono flex-shrink-0 mt-0.5">{i + 1}</Badge>
                <p className="text-sm text-foreground leading-relaxed">{item}</p>
              </div>
              <RadioGroup
                value={answers[i]?.toString()}
                onValueChange={(val) => setAnswers({ ...answers, [i]: parseInt(val) })}
                className="flex flex-wrap gap-2"
              >
                {inv4Labels.map((label, j) => (
                  <div key={j} className="flex items-center">
                    <RadioGroupItem value={j.toString()} id={`inv4-${i}-${j}`} className="peer sr-only" />
                    <Label
                      htmlFor={`inv4-${i}-${j}`}
                      className={`np-neutral-press peer-focus-visible:ring-2 peer-focus-visible:ring-ring inline-flex min-h-12 items-center text-xs px-4 py-1.5 rounded-full border cursor-pointer transition-colors ${
                        answers[i] === j
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border hover:bg-muted"
                      }`}
                    >
                      {label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button
        onClick={() => setShowResult(true)}
        disabled={!allAnswered}
        className="w-full"
        size="lg"
      >
        {allAnswered ? "Ver registro das observações" : `Responda todos os ${inv4Items.length} itens (${answered}/${inv4Items.length})`}
      </Button>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const tabConfig = [
  {
    value: "comportamento",
    label: "Comportamento",
    shortLabel: "Comport.",
    icon: ClipboardList,
    gradient: "from-blue-500 to-indigo-500",
    component: Inventario1,
    items: 20,
    scale: "registro descritivo",
  },
  {
    value: "tea",
    label: "Sinais TEA",
    shortLabel: "TEA",
    icon: Puzzle,
    gradient: "from-amber-500 to-orange-500",
    component: Inventario2,
    items: 15,
    scale: "registro descritivo",
  },
  {
    value: "alfabetizacao",
    label: "Alfabetização",
    shortLabel: "Alfabet.",
    icon: BookOpen,
    gradient: "from-emerald-500 to-teal-500",
    component: Inventario3,
    items: 12,
    scale: "registro descritivo",
  },
  {
    value: "executivas",
    label: "Funções Executivas",
    shortLabel: "F. Exec.",
    icon: Brain,
    gradient: "from-violet-500 to-purple-600",
    component: Inventario4,
    items: 10,
    scale: "registro descritivo",
  },
];

export default function InventariosEscolaPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center shadow-sm flex-shrink-0">
            <School className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Inventários para Escola</h1>
            <p className="text-xs text-muted-foreground">Questionários práticos para professores e equipe pedagógica</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 flex-shrink-0 print:hidden"
          onClick={() => window.print()}
        >
          <Printer className="w-3.5 h-3.5" />
          <span className="sr-only sm:not-sr-only">Imprimir</span>
        </Button>
      </div>

      {/* Inventories overview */}
      <div className="grid grid-cols-2 gap-2">
        {tabConfig.map((tab) => {
          const Icon = tab.icon;
          return (
            <div
              key={tab.value}
              className="rounded-xl p-3 bg-muted/40 border border-border flex items-center gap-2.5"
            >
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${tab.gradient} flex items-center justify-center flex-shrink-0`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground leading-tight truncate">{tab.label}</p>
                <p className="text-xs text-muted-foreground">{tab.items} itens · {tab.scale}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="comportamento" className="space-y-5">
        <TabsList className="grid grid-cols-4 h-auto gap-1 p-1">
          {tabConfig.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex flex-col items-center gap-1 py-2 px-1 h-auto text-xs data-[state=active]:bg-background"
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="leading-tight text-center">{tab.shortLabel}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {tabConfig.map((tab) => {
          const Icon = tab.icon;
          const Component = tab.component;
          return (
            <TabsContent key={tab.value} value={tab.value} className="space-y-5 mt-0">
              {/* Inventory header */}
              <div className={`rounded-xl p-4 bg-gradient-to-br ${tab.gradient} text-white`}>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="w-4 h-4" />
                  <h2 className="text-sm font-bold">{tab.label}</h2>
                </div>
                <p className="text-xs opacity-80">{tab.items} itens · {tab.scale}</p>
              </div>

              <Component />
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Print note */}
      <div className="rounded-xl bg-muted/50 border border-border p-4 print:hidden">
        <div className="flex items-start gap-2">
          <Printer className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            Use o botão <strong>Imprimir</strong> para gerar uma versão para preenchimento físico ou envio por e-mail à escola.
          </p>
        </div>
      </div>
    </div>
  );
}
