import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  RotateCcw,
  CheckCircle2,
  ChevronDown,
  Save,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { ScaleReference } from "@/components/ScaleReference";
import { WhatsAppShare } from "@/components/WhatsAppShare";
import { Mascote } from "@/components/Mascote";
import { celebrate } from "@/lib/confetti";
import { softTick, softSuccess, softTap } from "@/lib/softSounds";
import { haptic } from "@/lib/haptic";
import { easing, duration } from "@/lib/motion";
import {
  useSecureScaleDraft,
  useSecureTypedScaleDraft,
} from "@/hooks/useSecureScaleDraft";
import { hasRecordEntries } from "@/lib/scaleDraftCore";
import { sentinelGuidance, type ScaleSentinelRiskType } from "@/lib/scaleSentinelGuidance";

const LazyClinicalReport = lazy(() =>
  import("@/components/ClinicalReport").then(
    ({ ClinicalReport: Component }) => ({ default: Component }),
  ),
);
const LazySaveToPatient = lazy(() =>
  import("@/components/SaveToPatient").then(({ SaveToPatient: Component }) => ({
    default: Component,
  })),
);

/**
 * Item de escala. Pode ser uma string simples (compatível com todo o acervo
 * antigo) ou um objeto com emoji e um exemplo prático que explica, em
 * linguagem do dia a dia, o que a pergunta está querendo saber — facilita a
 * resposta da família por dar um exemplo concreto do comportamento.
 */
interface ScaleItemBase {
  text: string;
  emoji?: string;
  example?: string;
}

interface ScaleChoiceItem extends ScaleItemBase {
  responseType?: "choice";
  /**
   * Opções próprias deste item (instrumentos cujas respostas mudam de item
   * para item, como a EPDS). Sem isso, vale `config.labels` da escala.
   */
  options?: string[];
  /** Pontos de cada opção própria do item (default: o índice). */
  optionPoints?: number[];
  sentinel?: {
    positiveOptionIndexes: number[];
    label: string;
    riskType: ScaleSentinelRiskType;
  };
  /**
   * Item com polaridade invertida em relação às demais da mesma escala: o
   * texto descreve uma habilidade presente (ex.: "Sabe o próprio nome"), não
   * uma dificuldade. `config.labels` é único para a escala inteira (ex.:
   * "Não" / "Às vezes" / "Sim"), então sem essa marcação a última opção
   * ("Sim") sempre pintaria de vermelho — errado aqui, pois "Sim" é a
   * resposta boa. `reversed: true` espelha a cor (e o cálculo de pontos, em
   * makeInteractiveConfig) para este item, mantendo os mesmos rótulos.
   */
  reversed?: boolean;
}

interface ScaleTextItem extends ScaleItemBase {
  responseType: "text";
  placeholder?: string;
  maxLength?: number;
  /** Campos qualitativos podem ser opcionais sem exigir texto fictício. */
  required?: boolean;
}

export type ScaleItem = string | ScaleChoiceItem | ScaleTextItem;

export function itemText(item: ScaleItem): string {
  return typeof item === "string" ? item : item.text;
}
export function itemEmoji(item: ScaleItem): string | undefined {
  return typeof item === "string" ? undefined : item.emoji;
}
export function itemExample(item: ScaleItem): string | undefined {
  return typeof item === "string" ? undefined : item.example;
}
export function itemResponseType(item: ScaleItem): "choice" | "text" {
  return typeof item === "string" ? "choice" : (item.responseType ?? "choice");
}
/** Opções de resposta do item: as próprias do item ou as da escala. */
export function itemOptions(item: ScaleItem, scaleLabels: string[]): string[] {
  return typeof item === "string" || item.responseType === "text" || !item.options?.length
    ? scaleLabels
    : item.options;
}
export function itemSentinel(
  item: ScaleItem,
): ScaleChoiceItem["sentinel"] | undefined {
  return typeof item === "string" || item.responseType === "text"
    ? undefined
    : item.sentinel;
}
export function itemReversed(item: ScaleItem): boolean {
  return typeof item === "string" || item.responseType === "text"
    ? false
    : (item.reversed ?? false);
}
export function itemPlaceholder(item: ScaleItem): string | undefined {
  return typeof item === "string" || item.responseType !== "text"
    ? undefined
    : item.placeholder;
}
export function itemMaxLength(item: ScaleItem): number {
  return typeof item === "string" || item.responseType !== "text"
    ? 0
    : (item.maxLength ?? 600);
}
export function itemRequired(item: ScaleItem): boolean {
  return typeof item === "string" || item.responseType !== "text"
    ? true
    : (item.required ?? true);
}

function normalizeTextAnswers(
  value: unknown,
  validItems: Readonly<Record<string, number>>,
): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const normalized: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    const maxLength = validItems[key];
    if (
      Number.isInteger(maxLength) &&
      maxLength > 0 &&
      typeof answer === "string"
    ) {
      normalized[key] = answer.slice(0, maxLength);
    }
  }
  return normalized;
}

interface DomainConfig {
  name: string;
  color: string;
  items: ScaleItem[];
}

const INITIAL_VISIBLE_SCALE_ITEMS = 12;
const SCALE_ITEM_BATCH_SIZE = 12;

interface ResultDomain {
  domain: string;
  score: number;
  classification: string;
  color: string;
}

export interface ScaleConfig {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  gradient: string;
  instruction: string;
  labels: string[];
  domains: DomainConfig[];
  infoBox?: string;
  scaleId?: string;
  /**
   * Passado a `SaveToPatient` como `instrumentVersion`. Default "client-v1"
   * quando omitido. Uma escala cujo contrato de resposta muda de forma não
   * diretamente comparável à anterior (rótulos, pontos, direção) deve
   * declarar um valor próprio aqui, para que registros salvos antes e depois
   * da mudança fiquem distinguíveis (ver SaveToPatient.tsx).
   */
  instrumentVersion?: string;
  /** Escore explicitamente autorizado para esta tela; nunca é anexado ao salvamento. */
  showCalculatedResult?: boolean;
  /** ClinicalReport já apresenta as respostas; evita uma segunda lista na tela. */
  hideInlineAnswers?: boolean;
  onCalculate: (answers: Record<string, number>) => {
    total?: number;
    totalLabel?: string;
    classification?: string;
    description: string;
    color: string;
    domainResults?: ResultDomain[];
  };
}

export function GenericScale({ config }: { config: ScaleConfig }) {
  const draftSlug = config.title.replace(/\s+/g, "-").toLowerCase();
  const legacyDraftKey = `neuroped:scale-draft:${draftSlug}`;
  const [showResult, setShowResult] = useState(false);
  const [applicationDate, setApplicationDate] = useState<string | null>(null);
  const [showSafetyGate, setShowSafetyGate] = useState(false);
  const [showPartialSafetyRecord, setShowPartialSafetyRecord] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const allItems = useMemo(
    () =>
      config.domains.flatMap((d, di) =>
        d.items.map((item, ii) => ({
          key: `${di}-${ii}`,
          text: itemText(item),
          emoji: itemEmoji(item),
          example: itemExample(item),
          responseType: itemResponseType(item),
          options: itemOptions(item, config.labels),
          sentinel: itemSentinel(item),
          placeholder: itemPlaceholder(item),
          maxLength: itemMaxLength(item),
          required: itemRequired(item),
          domain: d.name,
          domainIdx: di,
          color: d.color,
        })),
      ),
    [config.domains, config.labels],
  );
  const domainOffsets = useMemo(() => {
    let offset = 0;
    return config.domains.map((domain) => {
      const current = offset;
      offset += domain.items.length;
      return current;
    });
  }, [config.domains]);
  const validDraftOptions = useMemo(
    () =>
      Object.fromEntries(
        allItems
          .filter((item) => item.responseType === "choice")
          .map((item) => [item.key, item.options.length]),
      ),
    [allItems],
  );
  const {
    answers,
    setAnswers,
    ready: draftReady,
    restored: draftRestored,
    status: draftStatus,
    inMemoryOnly: choiceDraftInMemory,
    clearDraft,
    clearPersistedDraft,
  } = useSecureScaleDraft({
    draftId: `generic:${config.scaleId ?? draftSlug}`,
    validOptions: validDraftOptions,
    legacyKey: legacyDraftKey,
  });
  const validTextItems = useMemo(
    () =>
      Object.fromEntries(
        allItems
          .filter((item) => item.responseType === "text")
          .map((item) => [item.key, item.maxLength]),
      ),
    [allItems],
  );
  const {
    value: textAnswers,
    setValue: setTextAnswers,
    ready: textDraftReady,
    restored: textDraftRestored,
    status: textDraftStatus,
    inMemoryOnly: textDraftInMemory,
    clearDraft: clearTextDraft,
    clearPersistedDraft: clearPersistedTextDraft,
  } = useSecureTypedScaleDraft<Record<string, string>>({
    draftId: `generic:${config.scaleId ?? draftSlug}:text`,
    schemaVersion: 1,
    createEmpty: () => ({}),
    sanitize: (value) => normalizeTextAnswers(value, validTextItems),
    hasContent: hasRecordEntries,
  });

  // Ao concluir a escala, apaga o rascunho ARMAZENADO (o resultado em tela é
  // preservado): evita restaurar as respostas de um paciente ao reabrir a mesma
  // escala para o próximo. Uma nova edição re-arma a persistência.
  useEffect(() => {
    if (showResult) {
      void Promise.all([clearPersistedDraft(), clearPersistedTextDraft()]);
    }
  }, [showResult, clearPersistedDraft, clearPersistedTextDraft]);

  const total = allItems.length;
  const [visibleItemCount, setVisibleItemCount] = useState(() =>
    Math.min(allItems.length, INITIAL_VISIBLE_SCALE_ITEMS),
  );
  const [pendingFocusKey, setPendingFocusKey] = useState<string | null>(null);
  const visibleItems = useMemo(
    () => allItems.slice(0, visibleItemCount),
    [allItems, visibleItemCount],
  );
  const visibleItemsByDomain = useMemo(() => {
    const visibleKeys = new Set(visibleItems.map((item) => item.key));
    return config.domains
      .map((domain, di) => ({
        domain,
        domainIndex: di,
        items: domain.items.flatMap((item, ii) =>
          visibleKeys.has(`${di}-${ii}`) ? [{ item, index: ii }] : [],
        ),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [config.domains, visibleItems]);
  const hasMoreItems = visibleItemCount < total;
  const revealMoreItems = () => {
    setVisibleItemCount((current) =>
      Math.min(current + SCALE_ITEM_BATCH_SIZE, total),
    );
  };

  useEffect(() => {
    if (!pendingFocusKey) return;
    const frame = window.requestAnimationFrame(() => {
      itemRefs.current[pendingFocusKey]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      window.setTimeout(
        () => itemRefs.current[pendingFocusKey]?.focus({ preventScroll: true }),
        250,
      );
      setPendingFocusKey(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pendingFocusKey, visibleItemCount]);
  const hasResponse = (item: (typeof allItems)[number]) =>
    item.responseType === "text"
      ? Boolean(textAnswers[item.key]?.trim())
      : answers[item.key] !== undefined;
  const isCompleteForSubmit = (item: (typeof allItems)[number]) =>
    !item.required || hasResponse(item);
  const answered = allItems.filter(hasResponse).length;
  const requiredItems = allItems.filter((item) => item.required);
  const requiredAnswered = requiredItems.filter(hasResponse).length;
  const progress =
    total === 0
      ? 0
      : requiredItems.length === 0
        ? 100
        : (requiredAnswered / requiredItems.length) * 100;
  const allAnswered = total > 0 && allItems.every(isCompleteForSubmit);
  const missingCount = Math.max(requiredItems.length - requiredAnswered, 0);
  const firstMissing = requiredItems.find((item) => !hasResponse(item));
  const triggeredSafetyItems = allItems.filter(
    (item) =>
      item.sentinel?.positiveOptionIndexes.includes(
        answers[item.key] ?? Number.NaN,
      ) ?? false,
  );
  const draftRestoredAny = draftRestored || textDraftRestored;
  const draftInMemory = choiceDraftInMemory || textDraftInMemory;
  const draftStatusAny =
    draftStatus === "error" || textDraftStatus === "error"
      ? "error"
      : draftStatus === "saving" || textDraftStatus === "saving"
        ? "saving"
        : draftStatus === "saved" || textDraftStatus === "saved"
          ? "saved"
          : "idle";

  function focusItem(key: string) {
    const itemIndex = allItems.findIndex((item) => item.key === key);
    if (itemIndex < 0) return;
    if (itemIndex >= visibleItemCount) {
      setVisibleItemCount(Math.min(itemIndex + 1, total));
      setPendingFocusKey(key);
      return;
    }
    itemRefs.current[key]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    window.setTimeout(
      () => itemRefs.current[key]?.focus({ preventScroll: true }),
      250,
    );
  }

  function finishApplication() {
    if (!allAnswered) return;
    setApplicationDate(new Date().toISOString());
    setShowResult(true);
  }

  function handleSubmit() {
    setSubmitAttempted(true);
    if (!allAnswered) {
      softTap();
      haptic.notify();
      if (firstMissing) focusItem(firstMissing.key);
      return;
    }
    if (triggeredSafetyItems.length > 0) {
      softTap();
      haptic.notify();
      setShowSafetyGate(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    softSuccess();
    haptic.success();
    celebrate();
    finishApplication();
  }

  function closeSafetyGate() {
    setShowPartialSafetyRecord(false);
    setShowSafetyGate(false);
  }

  function openSafetyRecord() {
    if (!allAnswered) {
      setShowPartialSafetyRecord((current) => !current);
      return;
    }
    closeSafetyGate();
    finishApplication();
  }

  function handleReset() {
    softTap();
    haptic.tap();
    setShowResult(false);
    setApplicationDate(null);
    closeSafetyGate();
    setSubmitAttempted(false);
    void Promise.all([clearDraft(), clearTextDraft()]);
  }

  // Leva à primeira pendência sem enviar — usado pela barra sticky para virar um
  // controle de navegação em escalas longas (evita rolar caçando o que falta).
  function goToFirstMissing() {
    if (!firstMissing) return;
    softTap();
    haptic.tap();
    focusItem(firstMissing.key);
  }

  if (!draftReady || !textDraftReady) {
    return (
      <Card className="border-card-border" role="status" aria-live="polite">
        <CardContent className="p-6 text-sm text-muted-foreground">
          Preparando rascunho protegido…
        </CardContent>
      </Card>
    );
  }

  if (showSafetyGate) {
    return (
      <Card
        className="border-red-500 bg-red-50 dark:bg-red-950/30"
        role="alert"
        aria-live="assertive"
      >
        <CardContent className="space-y-5 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-7 w-7 shrink-0 text-red-700 dark:text-red-300"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-red-900 dark:text-red-100">
                Alerta de segurança — interrompa a aplicação
              </h1>
              <p className="text-sm leading-relaxed text-red-900 dark:text-red-100">
                Uma ou mais respostas indicam possível risco clínico. Esta
                aplicação não é monitorada em tempo real. Leia cada orientação
                abaixo. Se houver risco atual, procure avaliação clínica imediata
                ou o serviço de emergência local, conforme a situação.
              </p>
            </div>
          </div>
          <ul className="space-y-2">
            {triggeredSafetyItems.map((item) => (
              <li
                key={item.key}
                className="rounded-xl border border-red-300 bg-white/70 p-3 text-sm text-red-950 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100"
              >
                <span className="font-bold">{item.sentinel?.label}:</span>{" "}
                {item.text}
                {item.sentinel && <p className="mt-2">{sentinelGuidance(item.sentinel.riskType)}</p>}
              </li>
            ))}
          </ul>
          {!allAnswered && showPartialSafetyRecord && (
            <section
              id="scale-safety-partial-record"
              aria-labelledby="scale-safety-partial-title"
              className="space-y-2 rounded-xl border border-red-300 bg-white/70 p-3 text-sm text-red-950 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100"
            >
              <h2 id="scale-safety-partial-title" className="font-bold">
                Registro parcial para avaliação imediata
              </h2>
              <p>
                {missingCount === 1
                  ? "1 resposta obrigatória ainda não registrada."
                  : `${missingCount} respostas obrigatórias ainda não registradas.`}{" "}
                Esta prévia é só para leitura e não foi salva. A orientação
                de segurança acima independe da conclusão da escala.
              </p>
              <dl className="space-y-2">
                {triggeredSafetyItems.map((item) => (
                  <div key={item.key}>
                    <dt>{item.text}</dt>
                    <dd className="font-semibold">
                      Resposta selecionada: {item.options[answers[item.key] ?? -1]}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              onClick={closeSafetyGate}
              className="border-red-400 text-red-800 hover:bg-red-100 dark:text-red-200"
            >
              Voltar e revisar respostas
            </Button>
            <Button
              onClick={openSafetyRecord}
              aria-expanded={allAnswered ? undefined : showPartialSafetyRecord}
              aria-controls={!allAnswered && showPartialSafetyRecord ? "scale-safety-partial-record" : undefined}
              className="bg-red-700 text-white hover:bg-red-800"
            >
              {!allAnswered && showPartialSafetyRecord
                ? "Ocultar registro parcial"
                : "Abrir registro para avaliação imediata"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (showResult) {
    const calculated = config.showCalculatedResult ? config.onCalculate(answers) : null;
    // Transcrição por extenso: perguntas + respostas selecionadas. É o único
    // conteúdo entregue ao registro; o escore autorizado fica só nesta tela.
    const qaItems = allItems.map((item) => {
      const answer =
        item.responseType === "text"
          ? textAnswers[item.key]?.trim() || "Não respondida"
          : (item.options[answers[item.key] ?? -1] ?? "Não respondida");
      const isPositiveSentinel =
        item.sentinel?.positiveOptionIndexes.includes(
          answers[item.key] ?? Number.NaN,
        ) ?? false;
      return {
        question: item.text,
        answer: isPositiveSentinel
          ? `⚠️ ALERTA SENTINELA POSITIVO — ${answer}`
          : answer,
      };
    });
    const qaTranscript = qaItems
      .map((it, i) => `${i + 1}. ${it.question}\n→ ${it.answer}`)
      .join("\n\n");
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.normal, ease: easing.smooth }}
        className="space-y-6"
      >
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: duration.normal, ease: easing.spring }}
            className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${config.gradient} flex items-center justify-center shadow-md`}
          >
            <config.icon className="w-5 h-5 text-white" strokeWidth={1.75} />
          </motion.div>
          <div>
            <h1
              className="text-xl text-foreground leading-tight"
              style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
            >
              Respostas registradas — {config.title}
            </h1>
            <p className="text-xs text-muted-foreground italic">
              Avaliação concluída
            </p>
          </div>
        </div>

        <Mascote
          contexto="resultado"
          size="sm"
          fala="Respostas registradas! Abaixo estão as perguntas e as respostas selecionadas, por extenso — a análise clínica fica com você, profissional."
        />

        {config.infoBox ? (
          <div
            className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 p-4"
            data-testid="scale-info-box-result"
            role="note"
          >
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">{config.infoBox}</p>
          </div>
        ) : null}

        {calculated && (
          <Card data-testid="scale-calculated-result">
            <CardContent className="space-y-2 p-5">
              {calculated.total !== undefined && <p className="font-semibold">{calculated.totalLabel ?? "Pontuação total"}: {calculated.total}</p>}
              {calculated.classification && <p>{calculated.classification}</p>}
              <p className="text-sm text-muted-foreground">{calculated.description}</p>
              <p className="text-xs text-muted-foreground">Resultado exibido nesta tela para revisão profissional; o escore não é enviado ao prontuário ou PDF.</p>
            </CardContent>
          </Card>
        )}

        {triggeredSafetyItems.length > 0 && (
          <Card
            className="border-red-500 bg-red-50 dark:bg-red-950/30"
            role="alert"
          >
            <CardContent className="flex items-start gap-3 p-4">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-red-700 dark:text-red-300"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold text-red-900 dark:text-red-100">
                  Alerta sentinela positivo
                </p>
                <p className="mt-1 text-sm text-red-900 dark:text-red-100">
                  O registro contém uma ou mais respostas sentinela. A avaliação
                  de cada risco independe da interpretação global deste instrumento.
                </p>
                <ul className="mt-2 space-y-2 text-sm text-red-900 dark:text-red-100">
                  {triggeredSafetyItems.map((item) => item.sentinel && (
                    <li key={item.key}><strong>{item.sentinel.label}:</strong> {sentinelGuidance(item.sentinel.riskType)}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        )}

        {!config.hideInlineAnswers && <Card className="border-card-border overflow-hidden">
          <CardContent className="p-6 space-y-5">
            {/* Registro fiel das respostas; escalas com escore autorizado
                podem optar por um resumo separado acima. */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3
                  className="text-lg text-foreground"
                  style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
                >
                  Perguntas e respostas
                </h3>
                <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {answered}/{allItems.length}
                </span>
              </div>
              {config.domains.map((d, di) => (
                <div key={di} className="space-y-2">
                  {config.domains.length > 1 && (
                    <div className="flex items-center gap-2 pt-1">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                        {d.name}
                      </p>
                    </div>
                  )}
                  <ol className="space-y-2">
                    {d.items.map((item, ii) => {
                      const key = `${di}-${ii}`;
                      const idx = answers[key];
                      const textResponse = textAnswers[key]?.trim();
                      const answeredItem =
                        itemResponseType(item) === "text"
                          ? Boolean(textResponse)
                          : idx !== undefined;
                      const positiveSentinel =
                        itemSentinel(item)?.positiveOptionIndexes.includes(
                          idx ?? Number.NaN,
                        ) ?? false;
                      const rawResponse =
                        itemResponseType(item) === "text"
                          ? textResponse || "Não respondida"
                          : idx !== undefined
                            ? (itemOptions(item, config.labels)[idx] ?? `Opção ${idx + 1}`)
                            : "Não respondida";
                      const resp = positiveSentinel
                        ? `⚠️ ALERTA POSITIVO — ${rawResponse}`
                        : rawResponse;
                      const globalN =
                        config.domains
                          .slice(0, di)
                          .reduce((s, dd) => s + dd.items.length, 0) +
                        ii +
                        1;
                      const emoji = itemEmoji(item);
                      const example = itemExample(item);
                      return (
                        <li
                          key={ii}
                          className="rounded-xl border border-card-border bg-card/60 p-3 shadow-xs transition-shadow hover:shadow-sm"
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold tabular-nums text-primary">
                              {globalN}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm leading-snug text-foreground">
                                {emoji && (
                                  <span
                                    className="mr-1 opacity-70"
                                    aria-hidden="true"
                                  >
                                    {emoji}
                                  </span>
                                )}
                                {itemText(item)}
                              </p>
                              {example && (
                                <p className="mt-1.5 rounded-lg border-l-2 border-primary/25 bg-muted/40 py-1 pl-2.5 pr-2 text-xs italic leading-snug text-muted-foreground">
                                  {example}
                                </p>
                              )}
                              <p
                                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                                  answeredItem
                                    ? "bg-primary/10 text-primary"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {resp}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>}

        <LazyClinicalReport
          scaleName={config.title}
          scaleFullName={config.subtitle}
          items={qaItems}
          applicationDate={applicationDate ?? undefined}
        />

        <WhatsAppShare
          scaleName={config.title}
          reportText={`${config.title}\n\nPerguntas e respostas:\n\n${qaTranscript}`}
        />

        <Suspense
          fallback={
            <div
              className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground"
              role="status"
            >
              Carregando salvamento seguro…
            </div>
          }
        >
          <LazySaveToPatient
            scaleName={config.title}
            responses={qaItems}
            applicationDate={applicationDate ?? undefined}
            instrumentVersion={config.instrumentVersion}
          />
        </Suspense>

        <Button
          onClick={handleReset}
          variant="outline"
          className="w-full gap-2"
          data-testid="button-reset"
        >
          <RotateCcw className="w-4 h-4" /> Nova Avaliação
        </Button>

        {config.scaleId && <ScaleReference scaleId={config.scaleId} />}
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.normal, ease: easing.smooth }}
        className="flex items-center gap-3"
      >
        <div
          className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${config.gradient} flex items-center justify-center shadow-md`}
        >
          <config.icon className="w-5 h-5 text-white" strokeWidth={1.75} />
        </div>
        <div>
          <h1
            className="text-xl text-foreground leading-tight"
            style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
          >
            {config.title}
          </h1>
          <p className="text-xs text-muted-foreground italic">
            {config.subtitle}
          </p>
        </div>
      </motion.div>

      {draftRestoredAny && !showResult && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/50 px-3 py-2">
          <p className="text-xs text-amber-800 dark:text-amber-200">
            Respostas de uma aplicação anterior foram restauradas. Novo
            paciente? Comece do zero.
          </p>
          <button
            type="button"
            data-testid="button-clear-draft"
            onClick={() => {
              setShowResult(false);
              setSubmitAttempted(false);
              void Promise.all([clearDraft(), clearTextDraft()]);
            }}
            className="shrink-0 rounded-lg border border-amber-400/70 px-2.5 py-1 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
          >
            Começar do zero
          </button>
        </div>
      )}

      <div className="sticky top-0 z-20 -mx-1 rounded-2xl border border-border/70 bg-background/95 p-3.5 shadow-sm backdrop-blur space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground">
            {answered} de {total} respondidas
          </span>
          <span className="tabular-nums font-bold text-primary">
            {Math.round(progress)}%
          </span>
        </div>
        <Progress
          value={progress}
          className="h-2.5"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answered}
          aria-label={`Progresso da escala: ${answered} de ${total} perguntas respondidas`}
        />
        <div className="flex items-center justify-between gap-2">
          {answered > 0 ? (
            <span
              className={`flex items-center gap-1.5 text-[11px] ${
                draftStatusAny === "error"
                  ? "text-red-700 dark:text-red-300"
                  : "text-emerald-700 dark:text-emerald-300"
              }`}
              role="status"
              aria-live="polite"
            >
              <Save className="h-3.5 w-3.5" />
              {draftStatusAny === "saving"
                ? (draftInMemory ? "Atualizando rascunho temporário…" : "Criptografando…")
                : draftStatusAny === "error"
                  ? "Não foi possível salvar"
                  : draftInMemory
                    ? "Rascunho temporário. Recarregar ou fechar esta aba apaga as respostas."
                    : "Rascunho criptografado"}
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Toque numa opção para começar
            </span>
          )}
          {total > 0 &&
            (allAnswered ? (
              <Button
                size="sm"
                onClick={handleSubmit}
                className="h-7 gap-1 px-3 text-xs"
                data-testid="button-submit-sticky"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Ver respostas
              </Button>
            ) : answered > 0 ? (
              <button
                type="button"
                onClick={goToFirstMissing}
                data-testid="button-next-missing"
                className="flex shrink-0 items-center gap-1 rounded-full border border-amber-400/70 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
              >
                Próxima pendente <ChevronDown className="h-3.5 w-3.5" />
              </button>
            ) : null)}
        </div>
      </div>

      <div className="rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40 p-4">
        <p className="text-xs text-blue-800 dark:text-blue-300 leading-relaxed">
          <strong>Instruções:</strong> {config.instruction}
        </p>
      </div>
      {config.infoBox ? (
        <div
          className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 p-4"
          data-testid="scale-info-box"
          role="note"
        >
          <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">{config.infoBox}</p>
        </div>
      ) : null}

      {visibleItemsByDomain.map(
        ({ domain, domainIndex: di, items: visibleDomainItems }) => {
          const domTotal = domain.items.length;
          const domAnswered = domain.items.reduce((s, item, ii) => {
            const key = `${di}-${ii}`;
            const itemAnswered =
              itemResponseType(item) === "text"
                ? Boolean(textAnswers[key]?.trim())
                : answers[key] !== undefined;
            return s + (itemAnswered ? 1 : 0);
          }, 0);
          const domComplete = domTotal > 0 && domAnswered === domTotal;
          return (
            <div key={di} className="space-y-3">
              <div className="flex items-center gap-2 py-2">
                <div
                  className={`w-3 h-3 rounded-full ${
                    domain.color.includes("red")
                      ? "bg-red-500"
                      : domain.color.includes("blue")
                        ? "bg-blue-500"
                        : domain.color.includes("green")
                          ? "bg-green-500"
                          : domain.color.includes("purple")
                            ? "bg-purple-500"
                            : domain.color.includes("orange")
                              ? "bg-orange-500"
                              : domain.color.includes("pink")
                                ? "bg-pink-500"
                                : domain.color.includes("amber")
                                  ? "bg-amber-500"
                                  : domain.color.includes("teal")
                                    ? "bg-teal-500"
                                    : domain.color.includes("indigo")
                                      ? "bg-indigo-500"
                                      : "bg-gray-500"
                  }`}
                />
                <h2 className={`text-sm font-semibold ${domain.color}`}>
                  {domain.name}
                </h2>
                <span
                  className={`ml-auto flex items-center gap-1 text-[11px] tabular-nums ${
                    domComplete
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {domComplete && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {domAnswered}/{domTotal}
                </span>
              </div>

              {visibleDomainItems.map(({ item, index: ii }) => {
                const key = `${di}-${ii}`;
                const itemHasResponse =
                  itemResponseType(item) === "text"
                    ? Boolean(textAnswers[key]?.trim())
                    : answers[key] !== undefined;
                const itemComplete = !itemRequired(item) || itemHasResponse;
                return (
                  <Card
                    key={key}
                    ref={(node) => {
                      itemRefs.current[key] = node;
                    }}
                    tabIndex={-1}
                    aria-invalid={submitAttempted && !itemComplete}
                    className={`np-scale-item rounded-2xl border-card-border shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      submitAttempted && !itemComplete
                        ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/20"
                        : itemHasResponse
                          ? "bg-card ring-1 ring-emerald-400/40 hover:shadow-md"
                          : "bg-card/70 hover:bg-card hover:shadow-md"
                    }`}
                  >
                    <CardContent className="p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-start gap-2.5">
                        <Badge
                          variant="outline"
                          className="text-xs font-mono flex-shrink-0 mt-0.5"
                        >
                          {domainOffsets[di] + ii + 1}
                        </Badge>
                        <div className="flex-1 space-y-1.5">
                          <p className="text-[15px] font-medium text-foreground leading-relaxed sm:text-base">
                            {itemEmoji(item) && (
                              <span
                                className="mr-1.5 text-sm opacity-60 align-middle"
                                aria-hidden="true"
                              >
                                {itemEmoji(item)}
                              </span>
                            )}
                            {itemText(item)}
                          </p>
                          {itemExample(item) && (
                            <p className="border-l-2 border-primary/25 pl-2.5 text-xs italic leading-snug text-muted-foreground">
                              {itemExample(item)}
                            </p>
                          )}
                        </div>
                      </div>
                      {submitAttempted && !itemComplete && (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          Resposta obrigatória para concluir a escala.
                        </p>
                      )}
                      {itemResponseType(item) === "text" ? (
                        <Textarea
                          value={textAnswers[key] ?? ""}
                          maxLength={itemMaxLength(item)}
                          placeholder={
                            itemPlaceholder(item) ??
                            "Descreva de forma concreta e objetiva."
                          }
                          aria-label={`Resposta aberta: ${itemText(item)}`}
                          aria-required={itemRequired(item)}
                          onChange={(event) => {
                            setTextAnswers((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }));
                          }}
                          className="min-h-24 resize-y"
                        />
                      ) : (
                        <RadioGroup
                          value={answers[key]?.toString()}
                          onValueChange={(val) => {
                            const selectedIndex = Number.parseInt(val, 10);
                            softTick();
                            haptic.select();
                            setAnswers((current) => ({
                              ...current,
                              [key]: selectedIndex,
                            }));
                            if (
                              itemSentinel(
                                item,
                              )?.positiveOptionIndexes.includes(selectedIndex)
                            ) {
                              softTap();
                              haptic.notify();
                              setShowSafetyGate(true);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }
                          }}
                          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
                        >
                          {itemOptions(item, config.labels).map((label, j, options) => {
                            const maxIdx = options.length - 1;
                            const rawRatio = maxIdx > 0 ? j / maxIdx : 0;
                            const ratio = itemReversed(item)
                              ? 1 - rawRatio
                              : rawRatio;
                            const selectedColor =
                              ratio === 0
                                ? "bg-emerald-500 text-white border-emerald-500"
                                : ratio <= 0.33
                                  ? "bg-lime-500 text-white border-lime-500"
                                  : ratio <= 0.66
                                    ? "bg-amber-500 text-white border-amber-500"
                                    : "bg-red-500 text-white border-red-500";
                            return (
                              <div key={j} className="flex items-stretch">
                                <RadioGroupItem
                                  value={j.toString()}
                                  id={`q-${key}-o${j}`}
                                  className="peer sr-only"
                                />
                                <Label
                                  htmlFor={`q-${key}-o${j}`}
                                  className={`inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl border px-4 py-2.5 text-center text-[13px] leading-snug transition-all duration-200 active:scale-[0.98] peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-background sm:w-auto sm:rounded-full sm:text-sm ${
                                    answers[key] === j
                                      ? `${selectedColor} font-semibold shadow-sm`
                                      : "bg-card text-foreground border-border hover:bg-muted"
                                  }`}
                                >
                                  {label}
                                </Label>
                              </div>
                            );
                          })}
                        </RadioGroup>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          );
        },
      )}

      {hasMoreItems && (
        <div
          className="rounded-xl border border-border/70 bg-muted/25 p-4 text-center"
          role="status"
          aria-live="polite"
        >
          <p className="mb-3 text-xs text-muted-foreground">
            Mostrando {visibleItemCount} de {total} perguntas. As próximas
            aparecem sem alterar o que já foi respondido.
          </p>
          <Button type="button" variant="outline" onClick={revealMoreItems}>
            Carregar próximas perguntas
          </Button>
        </div>
      )}

      {submitAttempted && !allAnswered && (
        <div
          className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/20 dark:text-amber-200"
          role="alert"
        >
          Faltam {missingCount} resposta{missingCount !== 1 ? "s" : ""}. O
          primeiro item pendente foi destacado; nenhuma resposta será perdida.
        </div>
      )}

      <Button
        onClick={handleSubmit}
        aria-disabled={!allAnswered}
        className="w-full"
        size="lg"
        data-testid="button-submit"
      >
        {total === 0
          ? "Escala sem itens configurados"
          : allAnswered
            ? "Ver Respostas"
            : `Faltam ${missingCount} resposta${missingCount !== 1 ? "s" : ""}`}
      </Button>

      {config.scaleId && <ScaleReference scaleId={config.scaleId} />}
    </div>
  );
}
