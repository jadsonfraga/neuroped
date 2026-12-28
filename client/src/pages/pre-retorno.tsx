import { useMemo, useState } from "react";
import { ClipboardCheck, Copy, MessageCircle, Printer, Save, ShieldAlert, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { roleHasPermission } from "@shared/permissions";
import { useToast } from "@/hooks/use-toast";
import { sanitizeAgeInput, validateAge } from "@/lib/preConsultaCore";
import {
  PREVISIT_SECURE_KEYS,
  previsitLegacyGet,
  previsitLegacyRemove,
  previsitSecureClear,
  previsitSecureGet,
  previsitSecureSet,
} from "@/lib/previsitLocalPersistence";
import { copyText, formatForWhatsApp, openWhatsAppShare } from "@/lib/shareText";
import {
  buildPreRetornoProntuarioItems,
  PRE_RETORNO_PRONTUARIO_INSTRUMENT_ID,
  PRE_RETORNO_PRONTUARIO_INSTRUMENT_VERSION,
  PRE_RETORNO_PRONTUARIO_ITEM_IDS,
  PRE_RETORNO_PRONTUARIO_TITLE,
} from "@/lib/preRetornoProntuario";
import { SaveToPatient } from "@/components/SaveToPatient";
import { PreRetornoIllustration } from "@/components/illustrations/PreRetornoIllustration";

const STORAGE_KEY = "neuroped:pre-retornos";
const SECURE_STORAGE_KEY = PREVISIT_SECURE_KEYS.preRetorno;

interface PreRetornoRecord {
  id: string;
  paciente: string;
  idade: string;
  ultimaConsulta: string;
  motivo: string;
  evolucao: string;
  sono: string;
  comportamento: string;
  escola: string;
  alimentacao: string;
  comunicacao: string;
  crises: string;
  medicacao: string;
  sintomasTratamento?: string;
  duvida: string;
  prioridade: string;
  observacoes: string;
  createdAt: string;
}

const opcoesEvolucao = ["melhorou", "igual", "piorou", "oscilando"];
const opcoesBasicas = ["melhorou", "igual", "piorou", "não se aplica"];
const opcoesEscola = ["melhorou", "igual", "piorou", "sem informação"];
const opcoesAlimentacao = ["melhorou", "igual", "piorou", "seletividade importante"];
const opcoesCrises = ["não tem", "sem crises", "reduziu", "aumentou", "mudou padrão"];
/**
 * Exemplos fictícios de preenchimento (acréscimo de 23/12/2026). Mostram o
 * jeito de escrever, com palavras da família; não sugerem resposta, conduta
 * nem conteúdo clínico, e não entram no resumo nem no prontuário.
 */
const EXEMPLOS_PRE_RETORNO = {
  ultimaConsulta: "agosto de 2026",
  motivo: "retorno combinado para ver como foi a adaptação na escola nova.",
  sintomas: "desde o começo do mês, acorda duas vezes à noite e demora para voltar a dormir.",
  duvida: "como podemos ajudar em casa na hora da tarefa?",
  prioridade: "conversar sobre o bilhete que a professora mandou.",
  observacoes: "mudamos de escola em novembro; trouxe o caderno e o último bilhete da professora.",
} as const;

function ExemploCampo({ id, texto }: { id: string; texto: string }) {
  return (
    <span id={id} aria-hidden="true" className="block text-xs leading-relaxed text-muted-foreground" data-testid={id}>
      <span className="font-semibold text-foreground/80">Exemplo:</span> “{texto}”
    </span>
  );
}

const opcoesMedicacao = ["sem medicação", "usando corretamente", "esquece doses", "suspendeu", "mudou por conta própria", "teve efeitos colaterais"];

async function loadRecords(): Promise<PreRetornoRecord[]> {
  const protectedRecords = await previsitSecureGet<PreRetornoRecord[]>(SECURE_STORAGE_KEY);
  if (Array.isArray(protectedRecords)) return protectedRecords;
  const raw = previsitLegacyGet(STORAGE_KEY);
  if (raw === null) return [];
  try {
    const legacy = JSON.parse(raw);
    if (Array.isArray(legacy) && legacy.length > 0) {
      const migrated = await previsitSecureSet(SECURE_STORAGE_KEY, legacy);
      if (migrated && previsitLegacyGet(STORAGE_KEY) === raw) {
        previsitLegacyRemove(STORAGE_KEY);
      }
      return legacy;
    }
    previsitLegacyRemove(STORAGE_KEY);
    return [];
  } catch {
    return [];
  }
}

async function saveRecords(items: PreRetornoRecord[]): Promise<boolean> {
  let stored: boolean;
  try {
    stored = await previsitSecureSet(SECURE_STORAGE_KEY, items);
  } catch {
    return false;
  }
  if (!stored) return false;
  previsitLegacyRemove(STORAGE_KEY);
  return true;
}

async function clearRecords(): Promise<void> {
  previsitLegacyRemove(STORAGE_KEY);
  await previsitSecureClear(SECURE_STORAGE_KEY);
}

function buildRecord(data: Omit<PreRetornoRecord, "id" | "createdAt">): PreRetornoRecord {
  return { ...data, id: `pr-${crypto.randomUUID()}`, createdAt: new Date().toISOString() };
}

function listAlertas(record: PreRetornoRecord) {
  const sintomasTratamento = record.sintomasTratamento || "";
  const alertas = [
    record.evolucao === "piorou" ? "Evolução geral relatada como piora." : "",
    record.comportamento === "piorou" || record.comportamento === "oscilando" ? "Oscilação ou piora comportamental relatada." : "",
    record.crises === "aumentou" || record.crises === "mudou padrão" ? "Mudança no padrão de crises relatada." : "",
    record.medicacao.includes("suspendeu") || record.medicacao.includes("mudou") || record.medicacao.includes("efeitos") ? "Há ponto de atenção envolvendo uso de medicação." : "",
    sintomasTratamento.trim() ? "Família descreveu sintomas ou efeitos percebidos durante o tratamento." : "",
  ].filter(Boolean);
  return alertas.length ? alertas.slice(0, 3) : ["Sem alerta crítico informado no formulário.", "Confirmar contexto escolar/terapêutico.", "Correlacionar relato com avaliação clínica."];
}

function listPositivos(record: PreRetornoRecord) {
  const positivos = [
    record.evolucao === "melhorou" ? "Família percebe melhora geral desde a última consulta." : "",
    record.sono === "melhorou" ? "Sono relatado como melhor." : "",
    record.escola === "melhorou" ? "Escola relatada como melhor." : "",
    record.comunicacao === "melhorou" ? "Comunicação relatada como melhor." : "",
  ].filter(Boolean);
  return positivos.length ? positivos.slice(0, 3) : ["Família trouxe informações organizadas para o retorno.", "Há prioridade objetiva para a consulta.", "O registro facilita triagem pela recepção."];
}

function buildResumo(record: PreRetornoRecord) {
  const alertas = listAlertas(record);
  const positivos = listPositivos(record);
  return `RESUMO PRÉ-RETORNO\n\nPaciente: ${record.paciente || "Não informado"}\nIdade: ${record.idade || "Não informada"}\nÚltima consulta: ${record.ultimaConsulta || "Não informada"}\nMotivo do retorno: ${record.motivo || "Não informado"}\n\nEvolução geral: ${record.evolucao || "Não informada"}\nSono: ${record.sono || "Não informado"}\nComportamento: ${record.comportamento || "Não informado"}\nEscola: ${record.escola || "Não informada"}\nAlimentação: ${record.alimentacao || "Não informada"}\nComunicação: ${record.comunicacao || "Não informada"}\nCrises, se aplicável: ${record.crises || "Não informado"}\nMedicação: ${record.medicacao || "Não informado"}\nSintomas/efeitos percebidos pela família: ${record.sintomasTratamento || "Não informado"}\n\nDúvida principal da família: ${record.duvida || "Não informada"}\nPrioridade da consulta de hoje: ${record.prioridade || "Não informada"}\n\nPontos de alerta:\n1. ${alertas[0] || "Revisar relato."}\n2. ${alertas[1] || "Correlacionar com contexto escolar/terapêutico."}\n3. ${alertas[2] || "Confirmar em consulta."}\n\nPontos positivos:\n1. ${positivos[0] || "Registro familiar organizado."}\n2. ${positivos[1] || "Família engajada."}\n3. ${positivos[2] || "Consulta pode iniciar com prioridade clara."}\n\nPerguntas estratégicas para o médico:\n1. Qual é a maior preocupação da família hoje?\n2. O que mais atrapalha a rotina em casa, escola ou terapias?\n\nInterpretação prudente:\n- relato familiar pré-consulta;\n- não substitui avaliação médica;\n- não define causalidade de sintomas relatados;\n- não orienta ajuste de dose sem avaliação médica;\n- correlacionar com exame clínico e contexto escolar/terapêutico.\n\nObservações livres:\n${record.observacoes || "- Sem observações adicionais."}`;
}

function FieldSelect({ label, value, onChange, options, id }: { label: string; value: string; onChange: (value: string) => void; options: string[]; id: string }) {
  return (
    <label htmlFor={id} className="space-y-1">
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-2xl border border-border bg-background px-3 text-sm">
        {/* Sem escolha da família, o campo fica em branco e sai como "Não informado". */}
        <option value="">Não informado</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

export default function PreRetornoPage() {
  const { accessMode, isAuthenticated } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  // Mesmo critério de SaveToolToProntuario: só mostra o salvamento a quem
  // pode gravar no prontuário (sessão da equipe e, no modo remoto, clínica
  // ativa com permissão clinical.write).
  const canSaveToProntuario = isAuthenticated && (
    accessMode !== "remote" || (
      activeClinic?.status === "active"
      && activeClinic.id === activeClinicId
      && roleHasPermission(activeClinic.role, "clinical.write")
    )
  );
  const { toast } = useToast();
  const localPersistenceEnabled = !(accessMode === "remote" && isAuthenticated);
  const [paciente, setPaciente] = useState("");
  // Tudo começa em branco: nada sai no resumo como relato que a família não fez.
  const [anos, setAnos] = useState("");
  const [meses, setMeses] = useState("");
  const [ultimaConsulta, setUltimaConsulta] = useState("");
  const [motivo, setMotivo] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [sono, setSono] = useState("");
  const [comportamento, setComportamento] = useState("");
  const [escola, setEscola] = useState("");
  const [alimentacao, setAlimentacao] = useState("");
  const [comunicacao, setComunicacao] = useState("");
  const [crises, setCrises] = useState("");
  const [medicacao, setMedicacao] = useState("");
  const [sintomasTratamento, setSintomasTratamento] = useState("");
  const [duvida, setDuvida] = useState("");
  const [prioridade, setPrioridade] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [, setSaved] = useState<PreRetornoRecord | null>(null);
  const [storageError, setStorageError] = useState("");

  // Idade em branco é dado ausente, não erro. Preenchida pela metade, a parte
  // vazia vale 0 (ex.: só "5" anos = 5 anos e 0 meses).
  const ageBlank = anos.trim() === "" && meses.trim() === "";
  const ageValidation = useMemo(() => {
    if (ageBlank) return { isValid: true, errors: [] as string[], label: "" };
    return validateAge({ years: anos.trim() === "" ? "0" : anos, months: meses.trim() === "" ? "0" : meses });
  }, [ageBlank, anos, meses]);
  const idade = ageValidation.label;

  const draft = useMemo(() => buildRecord({ paciente, idade, ultimaConsulta, motivo, evolucao, sono, comportamento, escola, alimentacao, comunicacao, crises, medicacao, sintomasTratamento, duvida, prioridade, observacoes }), [paciente, idade, ultimaConsulta, motivo, evolucao, sono, comportamento, escola, alimentacao, comunicacao, crises, medicacao, sintomasTratamento, duvida, prioridade, observacoes]);
  const resumo = useMemo(
    // Sempre o que está na tela: depois de salvar, editar um campo precisa
    // mudar o resumo copiado/impresso/enviado, como já muda o do prontuário.
    () => ageValidation.isValid ? buildResumo(draft) : "Corrija a idade antes de gerar o resumo clínico.",
    [ageValidation.isValid, draft],
  );

  const prontuarioItems = useMemo(() => buildPreRetornoProntuarioItems(draft), [draft]);

  async function salvar() {
    setStorageError("");
    if (!localPersistenceEnabled) {
      setSaved(null);
      return;
    }
    if (!ageValidation.isValid) {
      setSaved(null);
      return;
    }
    const record = buildRecord({ paciente, idade, ultimaConsulta, motivo, evolucao, sono, comportamento, escola, alimentacao, comunicacao, crises, medicacao, sintomasTratamento, duvida, prioridade, observacoes });
    const current = await loadRecords();
    const stored = await saveRecords([record, ...current].slice(0, 50));
    if (!stored) {
      setSaved(null);
      setStorageError("Não foi possível salvar neste dispositivo. Mantenha o formulário aberto e verifique o espaço ou as permissões de armazenamento do navegador.");
      return;
    }
    setSaved(record);
    toast({ title: "Pré-retorno salvo neste aparelho", description: "Se mudar alguma resposta, o resumo acompanha a mudança." });
  }

  async function apagarDadosLocais() {
    if (!localPersistenceEnabled) return;
    if (!window.confirm("Apagar todos os pré-retornos protegidos deste dispositivo? Esta ação não pode ser desfeita.")) return;
    await clearRecords();
    setSaved(null);
    setStorageError("");
  }

  async function copiarResumo() {
    if (!ageValidation.isValid) return;
    if (await copyText(resumo)) {
      toast({ title: "Resumo copiado" });
    } else {
      // Clipboard negado ou indisponível: o usuário precisa saber que nada foi copiado.
      toast({ title: "Não foi possível copiar o resumo", description: "Selecione o texto e copie manualmente, ou use Imprimir.", variant: "destructive" });
    }
  }

  function compartilharWhatsApp() {
    if (!ageValidation.isValid) return;
    openWhatsAppShare(formatForWhatsApp("Resumo pré-retorno", resumo));
  }

  function imprimir() {
    if (!ageValidation.isValid) return;
    // Resumo preenchido pela família: imprime sem a imagem manuscrita do médico
    // (curadoria de 15/12/2026), mesmo quando a equipe está logada.
    window.print();
  }

  return (
    <div className="page-enter space-y-5 pb-8">
      <header className="rounded-3xl border border-border/70 bg-card/90 p-5 shadow-sm backdrop-blur">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-chart-2 text-white shadow-md">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <Badge className="mb-2 rounded-full bg-primary/10 text-primary hover:bg-primary/10">
              {localPersistenceEnabled ? "pré-retorno · rascunho local" : "LIVE · não armazenado no dispositivo"}
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Pré-retorno familiar</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Registro simples do que mudou desde a última consulta, pronto para recepção e médico.</p>
          </div>
        </div>
      </header>

      <Card className="border-primary/20 bg-primary/5 print:hidden" data-testid="pre-retorno-como-preencher">
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <PreRetornoIllustration className="self-center sm:self-start" />
          <div className="min-w-0 space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Como preencher, em 3 passos</h2>
            <ol className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
              <li><span className="font-semibold text-primary">1.</span> Em cada tema, escolha a opção que <strong className="font-semibold text-foreground">mais combina com o que mudou</strong> desde a última consulta, como melhorou, igual ou piorou.</li>
              <li><span className="font-semibold text-primary">2.</span> Nos campos abertos, conte com as suas palavras <strong className="font-semibold text-foreground">uma situação do dia a dia</strong>. Os exemplos abaixo de cada campo mostram o jeito; não precisa copiar.</li>
              <li><span className="font-semibold text-primary">3.</span> Confira o <strong className="font-semibold text-foreground">resumo para o médico</strong> e use copiar, WhatsApp ou imprimir para levar à consulta.</li>
            </ol>
            <p className="text-xs leading-relaxed text-muted-foreground">O que ficar em branco aparece no resumo como não informado.</p>
          </div>
        </CardContent>
      </Card>

      {!localPersistenceEnabled && (
        <Card
          className="border-amber-300 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/20"
          data-testid="pre-retorno-local-persistence-disabled"
        >
          <CardContent className="flex items-start gap-3 p-4 text-sm leading-6 text-amber-950 dark:text-amber-100">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Persistência local bloqueada no modo clínico LIVE.</p>
              <p>O formulário permanece em memória para gerar, copiar, compartilhar ou imprimir o resumo, mas não lê, migra, grava nem apaga pré-retornos deste dispositivo. Dados locais preexistentes permanecem intocados.</p>
            </div>
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Card><CardContent className="space-y-4 p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <label htmlFor="pre-retorno-paciente" className="space-y-1 md:col-span-2"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Paciente</span><Input id="pre-retorno-paciente" value={paciente} onChange={(e) => setPaciente(e.target.value)} placeholder="Nome ou identificação" /></label>
            <label htmlFor="pre-retorno-anos" className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Anos</span>
              <Input id="pre-retorno-anos" type="text" inputMode="numeric" pattern="[0-9]*" min={0} max={18} value={anos} aria-invalid={!ageValidation.isValid} aria-describedby="pre-retorno-age-error" onChange={(e) => setAnos(sanitizeAgeInput(e.target.value))} className={!ageValidation.isValid ? "border-destructive focus-visible:ring-destructive" : undefined} />
            </label>
            <label htmlFor="pre-retorno-meses" className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Meses</span>
              <Input id="pre-retorno-meses" type="text" inputMode="numeric" pattern="[0-9]*" min={0} max={11} value={meses} aria-invalid={!ageValidation.isValid} aria-describedby="pre-retorno-age-error" onChange={(e) => setMeses(sanitizeAgeInput(e.target.value))} className={!ageValidation.isValid ? "border-destructive focus-visible:ring-destructive" : undefined} />
            </label>
            {!ageValidation.isValid && (
              <div id="pre-retorno-age-error" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive md:col-span-2" role="alert">{ageValidation.errors.join(" ")}</div>
            )}
            <label htmlFor="pre-retorno-ultima-consulta" className="space-y-1"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Última consulta</span><Input id="pre-retorno-ultima-consulta" value={ultimaConsulta} onChange={(e) => setUltimaConsulta(e.target.value)} placeholder="Data aproximada" aria-describedby="pre-retorno-exemplo-ultima-consulta" /><ExemploCampo id="pre-retorno-exemplo-ultima-consulta" texto={EXEMPLOS_PRE_RETORNO.ultimaConsulta} /></label>
            <label htmlFor="pre-retorno-motivo" className="space-y-1 md:col-span-2"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Motivo do retorno</span><Input id="pre-retorno-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Principal motivo" aria-describedby="pre-retorno-exemplo-motivo" /><ExemploCampo id="pre-retorno-exemplo-motivo" texto={EXEMPLOS_PRE_RETORNO.motivo} /></label>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <FieldSelect id="pre-retorno-evolucao" label="Evolução geral" value={evolucao} onChange={setEvolucao} options={opcoesEvolucao} />
            <FieldSelect id="pre-retorno-sono" label="Sono" value={sono} onChange={setSono} options={opcoesBasicas} />
            <FieldSelect id="pre-retorno-comportamento" label="Comportamento" value={comportamento} onChange={setComportamento} options={opcoesEvolucao} />
            <FieldSelect id="pre-retorno-escola" label="Escola" value={escola} onChange={setEscola} options={opcoesEscola} />
            <FieldSelect id="pre-retorno-alimentacao" label="Alimentação" value={alimentacao} onChange={setAlimentacao} options={opcoesAlimentacao} />
            <FieldSelect id="pre-retorno-comunicacao" label="Comunicação" value={comunicacao} onChange={setComunicacao} options={opcoesBasicas} />
            <FieldSelect id="pre-retorno-crises" label="Crises epilépticas" value={crises} onChange={setCrises} options={opcoesCrises} />
            <FieldSelect id="pre-retorno-medicacao" label="Medicação" value={medicacao} onChange={setMedicacao} options={opcoesMedicacao} />
          </div>

          <label htmlFor="pre-retorno-sintomas" className="block space-y-1"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sintomas ou efeitos percebidos pela família</span><textarea id="pre-retorno-sintomas" value={sintomasTratamento} onChange={(e) => setSintomasTratamento(e.target.value)} className="min-h-20 w-full rounded-2xl border border-border bg-background p-3 text-sm" placeholder="Relato livre. Não altera conduta automaticamente; será revisado pelo médico." aria-describedby="pre-retorno-exemplo-sintomas" /><ExemploCampo id="pre-retorno-exemplo-sintomas" texto={EXEMPLOS_PRE_RETORNO.sintomas} /></label>
          <label htmlFor="pre-retorno-duvida" className="block space-y-1"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Dúvida principal da família</span><Input id="pre-retorno-duvida" value={duvida} onChange={(e) => setDuvida(e.target.value)} aria-describedby="pre-retorno-exemplo-duvida" /><ExemploCampo id="pre-retorno-exemplo-duvida" texto={EXEMPLOS_PRE_RETORNO.duvida} /></label>
          <label htmlFor="pre-retorno-prioridade" className="block space-y-1"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Prioridade de hoje</span><Input id="pre-retorno-prioridade" value={prioridade} onChange={(e) => setPrioridade(e.target.value)} aria-describedby="pre-retorno-exemplo-prioridade" /><ExemploCampo id="pre-retorno-exemplo-prioridade" texto={EXEMPLOS_PRE_RETORNO.prioridade} /></label>
          <label htmlFor="pre-retorno-observacoes" className="block space-y-1"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Observações livres</span><textarea id="pre-retorno-observacoes" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="min-h-24 w-full rounded-2xl border border-border bg-background p-3 text-sm" aria-describedby="pre-retorno-exemplo-observacoes" /><ExemploCampo id="pre-retorno-exemplo-observacoes" texto={EXEMPLOS_PRE_RETORNO.observacoes} /></label>

          <div className="flex flex-wrap gap-2">
            {localPersistenceEnabled && (
              <Button onClick={salvar} aria-disabled={!ageValidation.isValid} className="gap-2"><Save className="h-4 w-4" /> Salvar pré-retorno</Button>
            )}
            <Button variant="outline" onClick={copiarResumo} aria-disabled={!ageValidation.isValid} className="gap-2"><Copy className="h-4 w-4" /> Copiar resumo</Button>
            <Button variant="outline" onClick={compartilharWhatsApp} aria-disabled={!ageValidation.isValid} className="gap-2"><MessageCircle className="h-4 w-4" /> Copiar para WhatsApp</Button>
            <Button variant="outline" onClick={imprimir} aria-disabled={!ageValidation.isValid} className="gap-2"><Printer className="h-4 w-4" /> Imprimir</Button>
            {localPersistenceEnabled && (
              <Button variant="ghost" onClick={apagarDadosLocais} className="gap-2 text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /> Apagar deste dispositivo</Button>
            )}
          </div>
          {storageError && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive" role="alert">{storageError}</p>
          )}
          {/* Vincular a um paciente é tarefa da equipe: sem sessão autenticada a
              família não vê o seletor de pacientes (que falharia ao carregar). */}
          {ageValidation.isValid && canSaveToProntuario && (
            <div className="space-y-2" data-testid="pre-retorno-salvar-prontuario">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Salvar no prontuário do paciente</p>
              <SaveToPatient
                scaleName={PRE_RETORNO_PRONTUARIO_TITLE}
                instrumentId={PRE_RETORNO_PRONTUARIO_INSTRUMENT_ID}
                instrumentVersion={PRE_RETORNO_PRONTUARIO_INSTRUMENT_VERSION}
                responseItemIds={PRE_RETORNO_PRONTUARIO_ITEM_IDS}
                patientAge={idade}
                responses={prontuarioItems}
                existingPatientsOnly
                observational
              />
            </div>
          )}
        </CardContent></Card>

        <Card><CardContent className="space-y-3 p-4">
          <p className="text-sm font-semibold text-foreground">Resumo para o médico</p>
          <pre tabIndex={0} role="region" aria-label="Resumo para o médico" className="max-h-[680px] overflow-auto whitespace-pre-wrap rounded-2xl bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{resumo}</pre>
        </CardContent></Card>
      </section>
    </div>
  );
}
