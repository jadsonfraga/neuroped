import * as Dialog from "@radix-ui/react-dialog";
import { Clapperboard, Pause, Play, RotateCcw, Save } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { roleHasPermission } from "@shared/permissions";
import {
  buildPragmaticSceneRows, comprehensionLabels, comprehensionReading,
  PRAGMATIC_SCENES_VERSION, pragmaticChildScreenAllowed, pragmaticScenesForAge, sceneStyleForAge,
  type Comprehension, type PragmaticScene, type PragmaticSceneRecord, type SceneAction,
} from "./pragmaticScenes";
import { pragmaticSceneNexus } from "./pragmaticNexus";
import "./PragmaticScenes.css";

const BEAT_MS = 3200;

function Actor({ side, action, active }: { side: "left" | "right"; action: SceneAction; active: boolean }) {
  return (
    <g className={`pc-actor pc-actor--${side}${active ? ` pc-actor--${action}` : ""}`}>
      <circle className="pc-head" cx="0" cy="-52" r="17" />
      <circle className="pc-eye" cx="-6" cy="-55" r="2.4" />
      <circle className="pc-eye" cx="6" cy="-55" r="2.4" />
      <path className="pc-mouth" d="M -6 -44 Q 0 -39 6 -44" fill="none" />
      <path className="pc-body" d="M -14 22 Q -12 -34 0 -34 Q 12 -34 14 22 Z" />
      <path className="pc-arm pc-arm--a" d="M -11 -24 Q -30 -14 -34 2" fill="none" />
      <path className="pc-arm pc-arm--b" d="M 11 -24 Q 30 -14 34 2" fill="none" />
    </g>
  );
}

function SceneStage({ scene, beatIndex, style }: { scene: PragmaticScene; beatIndex: number; style: "kawaii" | "sober" }) {
  const beat = scene.beats[Math.min(beatIndex, scene.beats.length - 1)];
  const leftActive = beatIndex % 2 === 0;
  return (
    <figure className={`pc-stage pc-stage--${style}`} data-action={beat.action}>
      <svg viewBox="0 0 420 210" role="img" aria-label={beat.caption}>
        <rect className="pc-sky" x="0" y="0" width="420" height="210" rx="18" />
        <circle className="pc-sun" cx="368" cy="38" r="20" />
        <ellipse className="pc-cloud pc-cloud--a" cx="80" cy="36" rx="34" ry="13" />
        <ellipse className="pc-cloud pc-cloud--b" cx="250" cy="26" rx="26" ry="10" />
        {beat.action === "rain" && (
          <g className="pc-rain">{[40, 90, 140, 190, 240, 290, 340, 385].map((x) => (
            <line key={x} x1={x} y1="58" x2={x - 8} y2="86" />
          ))}</g>
        )}
        <rect className="pc-floor" x="0" y="168" width="420" height="42" />
        <g transform="translate(130 150)"><Actor side="left" action={beat.action} active={leftActive} /></g>
        <g transform="translate(290 150)"><Actor side="right" action={beat.action} active={!leftActive} /></g>
        {beat.bubble && (
          <g className="pc-bubble" transform={`translate(${leftActive ? 196 : 224} 62)`}>
            <rect x="-26" y="-24" width="52" height="40" rx="14" />
            <text textAnchor="middle" dy="7">{beat.bubble}</text>
          </g>
        )}
      </svg>
      <figcaption aria-live="polite">{beat.caption}</figcaption>
    </figure>
  );
}

/**
 * Reprodutor da cena real: palco animado + controles de reprodução, com o
 * estado de tempo (beat) interno. É o MESMO componente usado pela aba
 * Pragmática e pela apresentação da cena dentro do Circuito Amanda 60 —
 * a cena nunca é copiada nem remontada em outra bateria.
 * `autoPlay` inicia a reprodução ao montar (tela da criança); `endMessage`
 * mostra a frase de encerramento voltada à criança ao fim da cena.
 */
export function PragmaticScenePlayer({ scene, style, autoPlay = false, endMessage = false }: {
  scene: PragmaticScene;
  style: "kawaii" | "sober";
  autoPlay?: boolean;
  endMessage?: boolean;
}) {
  const [beatIndex, setBeatIndex] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setTimeout(() => {
      if (beatIndex + 1 < scene.beats.length) setBeatIndex(beatIndex + 1);
      else setPlaying(false);
    }, BEAT_MS);
    return () => window.clearTimeout(timer.current);
  }, [playing, beatIndex, scene]);

  const finished = beatIndex >= scene.beats.length - 1 && !playing;
  return (
    <>
      <SceneStage scene={scene} beatIndex={beatIndex} style={style} />
      <div className="pc-controls">
        <Button type="button" variant="outline" onClick={() => { setBeatIndex(0); setPlaying(true); }}>
          <RotateCcw aria-hidden="true" /> Rever cena
        </Button>
        {playing ? (
          <Button type="button" onClick={() => setPlaying(false)}><Pause aria-hidden="true" /> Pausar</Button>
        ) : (
          <Button type="button" onClick={() => { if (finished) setBeatIndex(0); setPlaying(true); }}>
            <Play aria-hidden="true" /> {beatIndex === 0 ? "Assistir à cena" : "Continuar"}
          </Button>
        )}
        <Button type="button" variant="outline" disabled={beatIndex >= scene.beats.length - 1}
          onClick={() => { setPlaying(false); setBeatIndex(beatIndex + 1); }}>
          Próximo tempo
        </Button>
        <span className="pc-progress" aria-label={`Tempo ${beatIndex + 1} de ${scene.beats.length}`}>
          {scene.beats.map((_, index) => <i key={index} data-on={index <= beatIndex || undefined} />)}
        </span>
      </div>
      {endMessage && finished && <p className="pc-child-end">Fim da história. Agora é a sua vez de contar!</p>}
    </>
  );
}

export function PragmaticScenes({ months, patientId }: { months: number; patientId?: string }) {
  const scenes = useMemo(() => pragmaticScenesForAge(months), [months]);
  const style = sceneStyleForAge(months);
  const { isAuthenticated, accessMode, user } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  const canSave = isAuthenticated && accessMode === "remote" && activeClinic?.status === "active" &&
    activeClinic.id === activeClinicId && roleHasPermission(activeClinic.role, "clinical.write");

  const [sceneId, setSceneId] = useState<string>();
  const scene = scenes.find((candidate) => candidate.id === sceneId) ?? scenes[0];
  const [childOpen, setChildOpen] = useState(false);
  const [comprehension, setComprehension] = useState<Comprehension | "">("");
  const [literal, setLiteral] = useState("");
  const [observation, setObservation] = useState("");
  const [records, setRecords] = useState<PragmaticSceneRecord[]>([]);
  const [savedPatientId, setSavedPatientId] = useState<string>();
  const [holdingExit, setHoldingExit] = useState(false);
  const exitTimer = useRef<number | undefined>(undefined);

  if (!scene) return null;
  const childScreenAllowed = pragmaticChildScreenAllowed(scene);
  const rows = records.length ? buildPragmaticSceneRows(months, records) : [];

  function selectScene(id: string) {
    setChildOpen(false);
    setSceneId(id);
    setComprehension("");
    setLiteral("");
    setObservation("");
  }

  function saveRecord() {
    if (!comprehension) return;
    const record: PragmaticSceneRecord = {
      sceneId: scene.id,
      comprehension,
      literalResponse: literal,
      observation,
      recordedAt: new Date().toISOString(),
      recordedBy: user?.name ?? user?.email,
    };
    setRecords((previous) => [...previous.filter((item) => item.sceneId !== scene.id), record]);
    setSavedPatientId(undefined);
  }

  // Saída da tela da criança só por gesto de adulto: pressionar e segurar.
  function startExitHold() {
    if (exitTimer.current !== undefined) return;
    setHoldingExit(true);
    exitTimer.current = window.setTimeout(() => {
      exitTimer.current = undefined;
      setHoldingExit(false);
      setChildOpen(false);
    }, 1200);
  }
  function cancelExitHold() {
    if (exitTimer.current !== undefined) window.clearTimeout(exitTimer.current);
    exitTimer.current = undefined;
    setHoldingExit(false);
  }

  return (
    <section className="pc-section" data-testid="pragmatica-cenas" aria-labelledby="pc-title">
      <Card className="sm-card">
        <div className="sm-card-heading"><Clapperboard aria-hidden="true" /><h2 id="pc-title">Cenas animadas de pragmática</h2></div>
        <p className="sm-muted">
          Desenhos animados curtos com enredo para a faixa de {scene.minMonths}–{scene.maxMonths} meses.
          Ao fim, pergunte se a criança entendeu e registre. Compreender a cena é indício de pragmática
          minimamente preservada para a faixa; não entender nesta oportunidade não conclui déficit sozinho.
          Conteúdo aprovado para piloto pelo Dr. Jadson — sem escore nem diagnóstico.
        </p>
        <div className="pc-scene-list" role="group" aria-label="Cenas da faixa">
          {scenes.map((candidate) => (
            <Button key={candidate.id} type="button" aria-pressed={candidate.id === scene.id}
              variant={candidate.id === scene.id ? "default" : "outline"}
              onClick={() => selectScene(candidate.id)}>
              {candidate.title}{records.some((record) => record.sceneId === candidate.id) ? " · registrada" : ""}
            </Button>
          ))}
        </div>
        <p className="pc-target"><strong>Alvo pragmático (assistente):</strong> {scene.target}
          {scene.mediated && " Observação mediada pelo cuidador; o tablet guia a equipe."}</p>
        {scene.mediated ? (
          <div className="pc-mediated" aria-label="Roteiro de observação mediada">
            <p className="sm-muted">
              Abaixo de 24 meses não há tela da criança nem animação para o bebê:
              a equipe conduz a observação com o cuidador, guiada por este roteiro.
            </p>
            <ol>
              {scene.beats.map((beat) => <li key={beat.caption}>{beat.caption}</li>)}
            </ol>
          </div>
        ) : childOpen ? <p className="sm-muted">Cena aberta na tela da criança.</p>
          : <PragmaticScenePlayer key={`assistente-${scene.id}`} scene={scene} style={style} />}
        {childScreenAllowed && (
          <div className="pc-controls">
            <Button type="button" variant="outline" onClick={() => setChildOpen(true)}>
              Abrir tela da criança
            </Button>
          </div>
        )}

        <div className="pc-assistant" aria-label="Painel da assistente">
          <h3>Perguntar e registrar (não mostrar à criança)</h3>
          <p><strong>Pergunte:</strong> {scene.question}</p>
          <ul>{scene.followUps.map((followUp) => <li key={followUp}>{followUp}</li>)}</ul>
          <p className="sm-muted"><strong>Compreensão esperada:</strong> {scene.expectedUnderstanding}</p>
          <p className="sm-muted"><strong>Nexo na avaliação:</strong> {pragmaticSceneNexus(scene).circuitoStation}
            {" "}· faixa {scene.minMonths}–{scene.maxMonths} meses · registro com compreensão, resposta
            literal e observação salvando no prontuário pelo mecanismo observacional existente.</p>
          <fieldset className="pc-comprehension">
            <legend>A criança entendeu a cena?</legend>
            {(Object.entries(comprehensionLabels) as [Comprehension, string][]).map(([value, label]) => (
              <Button key={value} type="button" aria-pressed={comprehension === value}
                variant={comprehension === value ? "default" : "outline"}
                onClick={() => setComprehension(value)}>{label}</Button>
            ))}
          </fieldset>
          <label className="pc-field">Resposta literal da criança
            <textarea rows={2} maxLength={1200} value={literal}
              placeholder="Escreva como ela disse ou mostrou"
              onChange={(event) => setLiteral(event.currentTarget.value)} />
          </label>
          <label className="pc-field">Observação
            <textarea rows={2} maxLength={1000} value={observation}
              placeholder="Contexto, apoio oferecido, disposição"
              onChange={(event) => setObservation(event.currentTarget.value)} />
          </label>
          {comprehension && <p className="sm-notice" role="status">{comprehensionReading(scene, comprehension)}</p>}
          <Button type="button" disabled={!comprehension} onClick={saveRecord}>
            <Save aria-hidden="true" /> Salvar registro da cena
          </Button>
        </div>

        {records.length > 0 && (
          <div className="pc-records">
            <h3>Registros desta sessão ({records.length})</h3>
            <ul>
              {records.map((record) => {
                const recorded = scenes.find((candidate) => candidate.id === record.sceneId);
                return recorded ? (
                  <li key={record.sceneId}>
                    <strong>{recorded.title}</strong> — {comprehensionLabels[record.comprehension]}
                    {record.literalResponse.trim() && <> · “{record.literalResponse.trim()}”</>}
                  </li>
                ) : null;
              })}
            </ul>
            {savedPatientId ? (
              <p role="status">Cenas salvas no prontuário com sucesso!</p>
            ) : canSave ? (
              <SaveToPatient
                scaleName="NeuroPed Pragmática · cenas animadas"
                instrumentVersion={PRAGMATIC_SCENES_VERSION}
                patientAge={`${months} meses completos`}
                responses={rows}
                responseItemIds={rows.map((row) => row.id)}
                lockedPatientId={patientId}
                existingPatientsOnly
                observational
                onSaved={setSavedPatientId}
              />
            ) : (
              <p className="sm-muted">Para salvar no prontuário, entre na clínica com permissão de escrita clínica.</p>
            )}
          </div>
        )}
      </Card>

      <Dialog.Root open={childOpen && childScreenAllowed} onOpenChange={(open) => { if (open) setChildOpen(true); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="sm-child-overlay" />
          <Dialog.Content className="pc-child" aria-describedby={undefined}
            onInteractOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => event.preventDefault()}>
            <Dialog.Title>Vamos ver uma história</Dialog.Title>
            <PragmaticScenePlayer key={`crianca-${scene.id}`} scene={scene} style={style} autoPlay endMessage />
            <Button type="button" variant="outline"
              aria-label="Adulto: pressione e segure para voltar ao painel da assistente"
              onClick={(event) => event.preventDefault()}
              onPointerDown={startExitHold} onPointerUp={cancelExitHold}
              onPointerLeave={cancelExitHold} onPointerCancel={cancelExitHold}
              onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && !event.repeat) startExitHold(); }}
              onKeyUp={cancelExitHold} onBlur={cancelExitHold}>
              {holdingExit ? "Segurando… solte para cancelar" : "Adulto: pressione e segure para voltar ao painel"}
            </Button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
