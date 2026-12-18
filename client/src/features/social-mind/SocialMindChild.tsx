import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowLeft, ArrowRight, BookOpen, Box, Circle, Clock, DoorOpen, Eye, Gamepad2,
  Gift, Hand, Heart, Leaf, MessageCircle, Moon, Pause, Pencil, Play, Smartphone,
  Sparkles, Users, Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ActivityPath } from "@/components/ActivityAgeContext";
import type { childTask } from "./bank";

type ChildTask = ReturnType<typeof childTask>;
type SceneIcon = ChildTask["frames"][number]["icon"];
type SceneVisual = { left: string; center: string; right: string };

const sceneIcons = {
  talk: MessageCircle,
  look: Eye,
  feel: Heart,
  think: Sparkles,
  help: Hand,
  box: Box,
  ball: Circle,
  book: BookOpen,
  draw: Pencil,
  group: Users,
  door: DoorOpen,
  gift: Gift,
  phone: Smartphone,
  game: Gamepad2,
  clock: Clock,
} satisfies Record<SceneIcon, typeof MessageCircle>;

function Character({ variant }: { variant: "indigo" | "coral" }) {
  return (
    <span className={`sm-character sm-character--${variant}`}>
      <span className="sm-character-hair" />
      <span className="sm-character-body" />
      <span className="sm-character-head"><span /><span /><i /></span>
    </span>
  );
}

export function SceneArt({ icon, visual, className = "" }: { icon: SceneIcon; visual?: SceneVisual; className?: string }) {
  const Icon = sceneIcons[icon];
  if (visual) {
    return (
      <div aria-hidden="true" className={`sm-art sm-art--${icon} sm-art--visual ${className}`}>
        <div className="sm-art-floor" />
        <div className="sm-visual-panel"><span>{visual.left}</span><span>{visual.center}</span><span>{visual.right}</span></div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={`sm-art sm-art--${icon} ${className}`}>
      <div className="sm-art-orbit" />
      <div className="sm-art-floor" />
      <div className="sm-art-characters"><Character variant="indigo" /><Character variant="coral" /></div>
      <span className="sm-art-symbol"><Icon strokeWidth={1.7} /></span>
      <Sparkles className="sm-art-sparkles" strokeWidth={1.5} />
    </div>
  );
}

export interface SensoryPreferences {
  low: boolean;
  motion: boolean;
  sound: boolean;
}

function stopNarration() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function SocialMindChild({ task, months, sensory, onSensoryChange, onRelease, pragmaticsOnly = false }: {
  pragmaticsOnly?: boolean;
  task: ChildTask;
  months: number;
  sensory: SensoryPreferences;
  onSensoryChange: (preferences: SensoryPreferences) => void;
  onRelease: (code: string, response: { choice?: string; replays: number }) => boolean;
}) {
  const [frameIndex, setFrameIndex] = useState(0);
  const [replays, setReplays] = useState(0);
  const [practicing, setPracticing] = useState(false);
  const [practiceTouched, setPracticeTouched] = useState(false);
  const [choice, setChoice] = useState<string>();
  const [status, setStatus] = useState<"active" | "paused" | "done">("active");
  const [handoff, setHandoff] = useState("");
  const [codeError, setCodeError] = useState(false);
  const stageHeading = useRef<HTMLHeadingElement>(null);
  const frame = task.frames[frameIndex];
  const atQuestion = frameIndex === task.frames.length;
  const older = months >= 120;
  const responseHint = task.options.length
    ? months < 72 ? "Toque na sua escolha ou mostre com o dedo. Se quiser, peça que leiam as opções."
      : "Selecione uma opção ou indique sua escolha à pessoa que está com você."
    : "Você pode falar, apontar, fazer um gesto ou usar o seu jeito de se comunicar.";
  const heading = status === "paused"
    ? "Atividade em pausa"
    : status === "done"
      ? "Obrigado por participar!"
      : practicing ? "Vamos experimentar o toque"
      : atQuestion
        ? "Sua vez"
        : older ? "Uma situação social" : "Vamos ver uma história";
  const narrationAvailable = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  useEffect(() => {
    stageHeading.current?.focus({ preventScroll: true });
    const container = stageHeading.current?.closest("[data-testid='social-mind-child']");
    container?.scrollTo({ top: 0 });
    return stopNarration;
  }, [frameIndex, status, practicing]);

  function narrate() {
    stopNarration();
    const text = frame?.scene ?? [task.instruction, responseHint, ...task.options.map((option) => option.label)].join(" ");
    const audio = new SpeechSynthesisUtterance(text);
    audio.lang = "pt-BR";
    audio.rate = 0.9;
    window.speechSynthesis.speak(audio);
  }

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="sm-child-overlay" />
        <Dialog.Content
          data-testid="social-mind-child"
          data-low={sensory.low || undefined}
          data-motion={sensory.motion && !sensory.low || undefined}
          className={`sm-child ${older ? "sm-child--older" : ""}`}
          onInteractOutside={(event) => event.preventDefault()}
          onOpenAutoFocus={(event) => { event.preventDefault(); stageHeading.current?.focus(); }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            if (status === "active") setStatus("paused");
          }}
          aria-describedby={undefined}
        >
          <div className="sm-child-inner">
            <header className="sm-child-bar">
              <span className="sm-child-brand"><BookOpen aria-hidden="true" /> {pragmaticsOnly ? "Pragmática" : "Social Mind"}</span>
              <div className="sm-child-tools">
                <Button
                  type="button" variant="ghost" aria-pressed={sensory.low}
                  onClick={() => {
                    stopNarration();
                    onSensoryChange({ ...sensory, low: !sensory.low });
                  }}
                ><Moon aria-hidden="true" /> Baixa estimulação</Button>
                {status === "active" && (
                  <Button type="button" variant="ghost" onClick={() => setStatus("paused")}>
                    <Pause aria-hidden="true" /> Pausar atividade
                  </Button>
                )}
              </div>
            </header>

            <div className="sm-child-story">
              <Dialog.Title ref={stageHeading} tabIndex={-1} className="sm-child-title">{heading}</Dialog.Title>
              {status !== "active" ? (
                <div className="sm-child-break">
                  <span className="sm-child-break-icon" aria-hidden="true">
                    {status === "done" ? <Heart /> : <Pause />}
                  </span>
                  {status === "done" && <><ActivityPath label="Passos da atividade" steps={["Ver a cena", "Sua vez", "Devolver a tela"]} current={2} /><p>Você pode entregar a tela de volta.</p></>}
                  {status === "paused" && (
                    <Button type="button" onClick={() => { setHandoff(""); setCodeError(false); setStatus("active"); }}><Play aria-hidden="true" /> Continuar</Button>
                  )}
                  <form className="sm-child-handoff" onSubmit={(event) => {
                    event.preventDefault();
                    if (!onRelease(handoff, { choice, replays })) { setCodeError(true); setHandoff(""); }
                  }}>
                    <label>
                      <span>Código profissional</span>
                      <input type="text" inputMode="numeric" maxLength={6} value={handoff}
                        autoComplete="off" aria-invalid={codeError} pattern="[0-9]{6}" required
                        onChange={(event) => { setCodeError(false); setHandoff(event.currentTarget.value.replace(/\D/g, "")); }} />
                    </label>
                    {codeError && <p role="alert">Código profissional inválido.</p>}
                    <Button type="submit" variant="outline" className="sm-child-secondary">Abrir painel do profissional</Button>
                  </form>
                </div>
              ) : practicing ? (
                <div className="sm-child-break">
                  <p>Toque na folha para ver como funciona a tela.</p>
                  <Button type="button" variant="outline" className="sm-child-secondary"
                    onClick={() => setPracticeTouched(true)}><Leaf aria-hidden="true" /> Tocar na folha</Button>
                  {practiceTouched && <p role="status">Toque recebido.</p>}
                  <Button type="button" onClick={() => setPracticing(false)}>Voltar à história</Button>
                </div>
              ) : (
                <>
                  <ActivityPath label="Passos da atividade" steps={["Ver a cena", "Sua vez", "Devolver a tela"]} current={atQuestion ? 1 : 0} />
                  <p className="sm-child-stage" aria-live="polite">
                    {atQuestion ? "Fim da história" : `Cena ${frameIndex + 1} de ${task.frames.length}`}
                  </p>
                  {frame ? (
                    <figure className="sm-child-frame">
                      <SceneArt key={frameIndex} icon={frame.icon} visual={frame.visual} />
                      <figcaption>{frame.scene}</figcaption>
                    </figure>
                  ) : (
                    <div className="sm-child-question">
                      <p>{task.instruction}</p>
                      <p className="sm-child-hint">{responseHint}</p>
                      {task.options.length > 0 && (
                        <div className="sm-child-options" role="group" aria-label="Opções de resposta">
                          {task.options.map((option, index) => (
                            <Button
                              key={option.id} type="button" variant="outline"
                              aria-pressed={choice === option.label}
                              onClick={() => setChoice(choice === option.label ? undefined : option.label)}
                            >
                              <span className={`sm-child-option-number${option.visual ? " sm-child-option-visual" : ""}`} aria-hidden="true">{option.visual ?? String.fromCharCode(65 + index)}</span>
                              {option.label}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="sm-child-actions">
                    {atQuestion ? (
                      <Button type="button" className="sm-child-primary" onClick={() => setStatus("done")}>
                        Concluir história <ArrowRight aria-hidden="true" />
                      </Button>
                    ) : (
                      <Button type="button" className="sm-child-primary" onClick={() => setFrameIndex(frameIndex + 1)}>
                        {frameIndex + 1 < task.frames.length ? "Avançar cena" : "Ver pergunta"} <ArrowRight aria-hidden="true" />
                      </Button>
                    )}
                    {months < 72 && frameIndex === 0 && (
                      <Button type="button" variant="outline" className="sm-child-secondary" onClick={() => { setPracticeTouched(false); setPracticing(true); }}>
                        <Hand aria-hidden="true" /> Experimentar o toque
                      </Button>
                    )}
                    {frameIndex > 0 && (
                      <Button type="button" variant="outline" className="sm-child-secondary" onClick={() => { setReplays(replays + 1); setFrameIndex(frameIndex - 1); }}>
                        <ArrowLeft aria-hidden="true" /> Voltar uma cena
                      </Button>
                    )}
                    {(sensory.sound || months < 72) && !sensory.low && narrationAvailable && (
                      <Button type="button" variant="outline" className="sm-child-secondary" onClick={narrate}><Volume2 aria-hidden="true" /> Ouvir</Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
