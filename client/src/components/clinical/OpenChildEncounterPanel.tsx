import { useRef, useState } from "react";
import { MessageCircleHeart } from "lucide-react";
import { CAA_FULL_CATEGORIES } from "@/data/caaExpandedBoard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHILD_OPENING_BOARD_MAX_BYTES, parseChildOpeningBoard, type ChildOpeningBoard } from "@/lib/childOpeningBoard";
import { apiRequest } from "@/lib/queryClient";
import {
  CHILD_OPENING_MAX_SYMBOLS,
  CHILD_OPENING_MAX_TEXT,
  childOpeningEventKeys,
  childOpeningSchema,
  type ChildEncounterOpening,
  type ChildOpeningMode,
} from "@shared/child-encounter-opening";

const OPENING_QUESTION = "O que você quer que o doutor saiba hoje?";
const MODE_LABELS: Record<ChildOpeningMode, string> = {
  speech: "Falar",
  point: "Apontar",
  symbols: "Escolher símbolos",
  pass: "Passar",
};
const SUPPORT_LABELS = {
  clinician: "Profissional",
  caregiver: "Acompanhante",
  other: "Outra pessoa",
} as const;

export function ChildOpeningSummary({ value }: { value: ChildEncounterOpening }) {
  const { child, support, interpretation } = value;
  return (
    <dl aria-label="Contribuições com fontes separadas" className="grid gap-2 text-sm sm:grid-cols-3">
      <div className="min-w-0 rounded-xl border bg-background p-3">
        <dt className="font-semibold">Expressão da criança</dt>
        <dd className="mt-1 whitespace-pre-wrap break-words">
          {child.mode === "pass" ? "Preferiu passar." : child.mode === "symbols"
            ? child.symbols.join(" · ") : child.expression}
        </dd>
        {child.mode !== "pass" && <dd className="text-xs text-muted-foreground">Forma: {MODE_LABELS[child.mode]}</dd>}
      </div>
      <div className="min-w-0 rounded-xl border bg-background p-3">
        <dt className="font-semibold">Apoio oferecido</dt>
        <dd className="mt-1 whitespace-pre-wrap break-words">
          {support ? `${SUPPORT_LABELS[support.source]}: ${support.description}` : "Não registrado."}
        </dd>
      </div>
      <div className="min-w-0 rounded-xl border bg-background p-3">
        <dt className="font-semibold">Interpretação do acompanhante</dt>
        <dd className="mt-1 whitespace-pre-wrap break-words">{interpretation?.description ?? "Não registrada."}</dd>
      </div>
    </dl>
  );
}

interface PanelProps {
  clinicId: string;
  patientId: string;
  appointmentId: string;
  existing: ChildEncounterOpening | null;
  canReview: boolean;
}

type OpeningWrite = NonNullable<ReturnType<typeof childOpeningEventKeys>> & {
  clinicId: string;
  patientId: string;
  eventType: "observation";
  occurredAt: string;
  provenanceKind: "documented";
  provenanceSource: "clinician";
  payload: { domain: "other"; findingStatus: "not_assessed"; childOpening: ChildEncounterOpening };
};

export function OpenChildEncounterPanel({ clinicId, patientId, appointmentId, existing, canReview }: PanelProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ChildOpeningMode | null>(null);
  const [expression, setExpression] = useState("");
  const [symbols, setSymbols] = useState<string[]>([]);
  const [category, setCategory] = useState("Essencial");
  const [familyBoard, setFamilyBoard] = useState<ChildOpeningBoard | null>(null);
  const [boardError, setBoardError] = useState("");
  const [readingBoard, setReadingBoard] = useState(false);
  const [support, setSupport] = useState("");
  const [supportSource, setSupportSource] = useState<keyof typeof SUPPORT_LABELS | "">("");
  const [interpretation, setInterpretation] = useState("");
  const [review, setReview] = useState<ChildEncounterOpening | null>(null);
  const [saved, setSaved] = useState<ChildEncounterOpening | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<OpeningWrite | null>(null);
  const writing = useRef(false);

  const keys = childOpeningEventKeys(appointmentId);
  const published = saved ?? existing;
  const current = published ?? review;
  const core = CAA_FULL_CATEGORIES.Essencial.items.slice(0, 10);
  const familyCategory = familyBoard?.find((group) => group.name === category);
  const contextCards = familyBoard ? familyCategory?.cards ?? []
    : (CAA_FULL_CATEGORIES[category]?.items ?? []).slice(category === "Essencial" ? 10 : 0);
  const categories = familyBoard?.map((group) => group.name) ?? Object.keys(CAA_FULL_CATEGORIES);

  async function readFamilyBoard(file: File) {
    if (readingBoard || symbols.length) return;
    setBoardError("");
    setReadingBoard(true);
    try {
      if (file.size > CHILD_OPENING_BOARD_MAX_BYTES) throw new Error("arquivo grande");
      const next = parseChildOpeningBoard(await file.text());
      setFamilyBoard(next);
      setCategory(next[0].name);
    } catch {
      setBoardError("Não foi possível abrir a prancha. Use um arquivo JSON do Vou Falar! de até 2 MB. A prancha atual não mudou.");
    } finally {
      setReadingBoard(false);
    }
  }

  function selectMode(next: ChildOpeningMode) {
    if (next === mode) return;
    setMode(next);
    setExpression("");
    setSymbols([]);
    setError("");
  }

  function reviewDraft() {
    if (support.trim() && !supportSource) {
      setError("Indique quem ofereceu o apoio, para não atribuí-lo à pessoa errada.");
      return;
    }
    const checked = childOpeningSchema.safeParse({
      child: mode === "pass" ? { mode }
        : mode === "symbols" ? { mode, symbols }
          : { mode, expression },
      ...(support.trim() ? { support: { source: supportSource, description: support } } : {}),
      ...(interpretation.trim() ? { interpretation: { source: "caregiver", description: interpretation } } : {}),
    });
    if (!checked.success) {
      setError("Escolha uma forma e registre o que a criança comunicou, ou marque Passar.");
      return;
    }
    setError("");
    setReview(checked.data);
  }

  async function saveReviewed() {
    if (!keys || !canReview || !review || published || writing.current) return;
    writing.current = true;
    setBusy(true);
    setError("");
    const request = pending.current ?? {
      ...keys,
      clinicId,
      patientId,
      eventType: "observation" as const,
      occurredAt: new Date().toISOString(),
      provenanceKind: "documented" as const,
      provenanceSource: "clinician" as const,
      payload: { domain: "other" as const, findingStatus: "not_assessed" as const, childOpening: review },
    };
    pending.current = request;
    try {
      const response = await apiRequest("POST", "/api/live/events", request);
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("id" in result) || typeof result.id !== "string" || !result.id
        || (response.status === 201 && (!("encounterId" in result) || result.encounterId !== request.encounterId
          || !("patientId" in result) || result.patientId !== request.patientId
          || !("clinicId" in result) || result.clinicId !== request.clinicId))
        || (response.status === 200 && (!("duplicate" in result) || result.duplicate !== true))
        || (response.status !== 201 && response.status !== 200)) {
        throw new Error("Gravação não confirmada");
      }
      setSaved(request.payload.childOpening);
      pending.current = null;
    } catch (reason) {
      const status = typeof reason === "object" && reason && "status" in reason ? reason.status : null;
      if (status === 404 || status === 403 || status === 400) {
        pending.current = null;
        setError("O vínculo da Agenda ou a permissão clínica não foi confirmado. Nenhum registro novo foi confirmado.");
      } else if (status === 409) {
        setError("Pode já haver um registro para esta consulta. Reabra o prontuário para conferir antes de continuar.");
      } else {
        setError("Não foi possível confirmar a gravação. Tente novamente com esta mesma revisão ou reabra o prontuário para conferir.");
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  function cardGrid(cards: typeof core, label: string, essential = false) {
    return (
      <div role="group" aria-label={label} className={essential ? "grid grid-cols-5 gap-2 lg:grid-cols-10" : "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"}>
        {cards.map(([icon, label], index) => (
          <button type="button" key={`${label}-${index}`} disabled={readingBoard || symbols.length >= CHILD_OPENING_MAX_SYMBOLS}
            onClick={() => setSymbols((items) => items.length < CHILD_OPENING_MAX_SYMBOLS ? [...items, label] : items)}
            className={`${essential ? "min-h-20 text-xs" : "min-h-[144px] text-base sm:min-h-[156px]"} min-w-0 break-words rounded-xl border border-primary/20 bg-background p-1 text-center font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:p-2`}>
            <span aria-hidden="true" className={essential ? "block text-2xl" : "block text-5xl"}>{icon}</span>
            {label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <section aria-label="Primeira palavra da criança" className="mb-5 space-y-3 rounded-2xl border border-primary/25 bg-primary/5 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <MessageCircleHeart aria-hidden="true" className="h-4 w-4 text-primary" /> Primeira palavra da criança
          </h2>
          <p className="mt-1 text-base font-semibold">{OPENING_QUESTION}</p>
        </div>
        {!published && !open && canReview && keys && (
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>Convidar a criança</Button>
        )}
      </div>
      {!keys && <p className="text-xs text-muted-foreground">Abra o prontuário pela consulta na Agenda para registrar a resposta neste atendimento.</p>}
      {published && <p role="status" className="text-sm font-medium text-primary">Incorporado ao prontuário.</p>}
      {current && <ChildOpeningSummary value={current} />}
      {review && !published && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Confira a origem de cada contribuição antes de incorporar ao prontuário.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => void saveReviewed()} disabled={busy}>
              {busy ? "Confirmando…" : pending.current ? "Confirmar novamente a mesma revisão" : "Aprovar e incorporar ao prontuário"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setReview(null); setError(""); }} disabled={busy || Boolean(pending.current)}>
              Voltar à edição
            </Button>
          </div>
        </div>
      )}
      {open && !current && canReview && keys && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">A criança pode escolher como responder. Não precisa responder agora.</p>
          <div role="group" aria-label="Como responder?" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(MODE_LABELS) as ChildOpeningMode[]).map((item) => (
              <Button type="button" key={item} aria-pressed={item === mode} variant={item === mode ? "default" : "outline"}
                className="min-h-12 whitespace-normal" onClick={() => selectMode(item)}>{MODE_LABELS[item]}</Button>
            ))}
          </div>
          {(mode === "speech" || mode === "point") && (
            <div className="space-y-1">
              <Label htmlFor="child-opening-expression">{mode === "speech" ? "O que a criança disse" : "O que a criança apontou"}</Label>
              <Textarea id="child-opening-expression" value={expression} maxLength={CHILD_OPENING_MAX_TEXT}
                onChange={(event) => setExpression(event.target.value)} />
            </div>
          )}
          {mode === "symbols" && (
            <div className="space-y-2 rounded-xl border bg-card p-2 sm:p-3">
              <h3 className="text-sm font-semibold">Vou Falar!</h3>
              <div className="space-y-1 rounded-md border p-2">
                <Label htmlFor="child-opening-board">Abrir prancha familiar em JSON</Label>
                <input id="child-opening-board" type="file" accept=".json,application/json"
                  className="block w-full text-sm" disabled={readingBoard || symbols.length > 0}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) void readFamilyBoard(file);
                  }} />
                <p className="text-xs text-muted-foreground">Só para esta tela, sem importar histórico ou salvar o arquivo. Para trocar de prancha, desfaça as escolhas primeiro.</p>
                {readingBoard && <p role="status" className="text-sm">Abrindo prancha…</p>}
                {boardError && <p role="alert" className="text-sm text-destructive">{boardError}</p>}
                {familyBoard && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p role="status" className="text-sm">Prancha familiar desta consulta</p>
                    <Button type="button" size="sm" variant="outline" disabled={readingBoard || symbols.length > 0}
                      onClick={() => { setFamilyBoard(null); setCategory("Essencial"); setBoardError(""); }}>
                      Usar prancha padrão
                    </Button>
                  </div>
                )}
              </div>
              {!familyBoard && cardGrid(core, "Palavras essenciais em posições fixas", true)}
              <Label htmlFor="child-opening-category">Categoria da prancha</Label>
              <select id="child-opening-category" className="min-h-10 w-full rounded-md border bg-background px-2 text-sm"
                value={category} onChange={(event) => setCategory(event.target.value)}>
                {categories.map((name) => <option key={name}>{name}</option>)}
              </select>
              {cardGrid(contextCards, "Símbolos da categoria")}
              <p role="status" className="break-words text-sm">Escolhas da criança: {symbols.length ? symbols.join(" · ") : "nenhuma ainda"}</p>
              <Button type="button" size="sm" variant="outline" disabled={!symbols.length}
                onClick={() => setSymbols((items) => items.slice(0, -1))}>Desfazer última escolha</Button>
            </div>
          )}
          {mode === "pass" && <p role="status" className="text-sm">Tudo bem passar. Nenhuma expressão será registrada como resposta da criança.</p>}
          {mode && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="child-opening-support-source">Quem ofereceu o apoio, se houve</Label>
                <select id="child-opening-support-source" className="min-h-10 w-full rounded-md border bg-background px-2 text-sm"
                  value={supportSource} onChange={(event) => setSupportSource(event.target.value as keyof typeof SUPPORT_LABELS)}>
                  <option value="">Selecione se houve apoio</option>
                  {Object.entries(SUPPORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <Label htmlFor="child-opening-support">Qual apoio foi oferecido</Label>
                <Textarea id="child-opening-support" value={support} maxLength={CHILD_OPENING_MAX_TEXT}
                  onChange={(event) => setSupport(event.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="child-opening-interpretation">O que o acompanhante acha que a criança quis dizer</Label>
                <Textarea id="child-opening-interpretation" value={interpretation} maxLength={CHILD_OPENING_MAX_TEXT}
                  onChange={(event) => setInterpretation(event.target.value)} />
              </div>
            </div>
          )}
          {mode && <Button type="button" size="sm" onClick={reviewDraft}>Revisar as três fontes</Button>}
          <p className="text-xs text-muted-foreground">O rascunho fica nesta tela e não é salvo sem aprovação.</p>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
