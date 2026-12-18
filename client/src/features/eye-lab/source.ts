/**
 * Dr. Jadson Eye — Laboratório: fontes de sinal.
 *
 * Duas fontes, MESMA interface e MESMO caminho de processamento:
 * - WebcamGazeSource: câmera real via getUserMedia + MediaPipe FaceLandmarker
 *   (mesma pilha do app Dr. Jadson Eye publicado). Só saem NÚMEROS (razão da
 *   íris); nenhum quadro de vídeo é gravado, enviado ou persistido.
 * - SyntheticGazeSource: sinal sintético com gabarito declarado, para
 *   demonstração do fluxo e testes sem câmera. A tela marca tudo o que vem
 *   desta fonte como SINTÉTICO — nunca se mistura com medida real.
 */
import {
  applyAffine,
  invertAffine,
  type AffineModel,
  type RawSample,
} from "./engine";

export interface GazeSource {
  start(onSample: (s: RawSample) => void): Promise<void>;
  stop(): void;
}

// ---------------------------------------------------------------------------
// Webcam (MediaPipe FaceLandmarker)
// ---------------------------------------------------------------------------

interface Landmark {
  x: number;
  y: number;
}
interface BlendshapeCategory {
  categoryName: string;
  score: number;
}
interface LandmarkerResult {
  faceLandmarks?: Landmark[][];
  faceBlendshapes?: { categories: BlendshapeCategory[] }[];
}
interface Landmarker {
  detectForVideo: (video: HTMLVideoElement, ts: number) => LandmarkerResult;
}
interface VisionModule {
  FilesetResolver: {
    forVisionFileset: (url: string) => Promise<unknown>;
  };
  FaceLandmarker: {
    createFromOptions: (
      fileset: unknown,
      options: Record<string, unknown>,
    ) => Promise<Landmarker>;
  };
}

const MEDIAPIPE_BUNDLE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";
const MEDIAPIPE_WASM =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/** Razão da íris dentro do olho (0..1), média dos dois olhos. */
function irisRatio(lm: Landmark[]): { rawX: number; rawY: number } | null {
  const ratio = (
    inner: Landmark,
    outer: Landmark,
    top: Landmark,
    bottom: Landmark,
    iris: Landmark,
  ) => {
    const w = outer.x - inner.x;
    const h = bottom.y - top.y;
    if (Math.abs(w) < 1e-6 || Math.abs(h) < 1e-6) return null;
    return {
      x: (iris.x - inner.x) / w,
      y: (iris.y - top.y) / h,
    };
  };
  const left = ratio(lm[33], lm[133], lm[159], lm[145], lm[468]);
  const right = ratio(lm[362], lm[263], lm[386], lm[374], lm[473]);
  if (!left || !right) return null;
  return { rawX: (left.x + right.x) / 2, rawY: (left.y + right.y) / 2 };
}

function blinkScore(result: LandmarkerResult): number {
  const cats = result.faceBlendshapes?.[0]?.categories ?? [];
  const find = (name: string) =>
    cats.find((c) => c.categoryName === name)?.score ?? 0;
  return (find("eyeBlinkLeft") + find("eyeBlinkRight")) / 2;
}

export class WebcamGazeSource implements GazeSource {
  private stream: MediaStream | null = null;
  private landmarker: Landmarker | null = null;
  private raf = 0;
  private running = false;

  constructor(private video: HTMLVideoElement) {}

  async start(onSample: (s: RawSample) => void): Promise<void> {
    const vision = (await import(
      /* @vite-ignore */ MEDIAPIPE_BUNDLE
    )) as unknown as VisionModule;
    const fileset = await vision.FilesetResolver.forVisionFileset(MEDIAPIPE_WASM);
    this.landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
    });
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.running = true;
    let lastTs = -1;
    const loop = () => {
      if (!this.running || !this.landmarker) return;
      const now = performance.now();
      if (this.video.readyState >= 2 && now !== lastTs) {
        lastTs = now;
        try {
          const result = this.landmarker.detectForVideo(this.video, now);
          const lm = result.faceLandmarks?.[0];
          if (lm && lm.length > 473) {
            const r = irisRatio(lm);
            if (r) {
              onSample({
                t: now,
                rawX: r.rawX,
                rawY: r.rawY,
                face: true,
                blink: blinkScore(result),
              });
            } else {
              onSample({ t: now, rawX: 0, rawY: 0, face: false, blink: 0 });
            }
          } else {
            onSample({ t: now, rawX: 0, rawY: 0, face: false, blink: 0 });
          }
        } catch {
          onSample({ t: now, rawX: 0, rawY: 0, face: false, blink: 0 });
        }
      }
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = null;
    this.video.srcObject = null;
  }
}

// ---------------------------------------------------------------------------
// Fonte sintética (demonstração/teste — sempre rotulada na tela)
// ---------------------------------------------------------------------------

/**
 * Gera a razão bruta que uma pessoa "perfeita" produziria ao olhar para o
 * ponto verdadeiro definido por setTrueGaze, passando pelo modelo inverso
 * conhecido + ruído + piscadas + perdas ocasionais. Serve para exercitar o
 * pipeline inteiro (calibração, validação, métricas) sem câmera.
 */
export class SyntheticGazeSource implements GazeSource {
  private timer: ReturnType<typeof setInterval> | null = null;
  private trueGaze = { x: 0.5, y: 0.5 };
  private inverse: AffineModel | null;
  private startedAt = 0;

  constructor(trueModel: AffineModel) {
    this.inverse = invertAffine(trueModel);
  }

  setTrueGaze(x: number, y: number): void {
    this.trueGaze = { x, y };
  }

  async start(onSample: (s: RawSample) => void): Promise<void> {
    if (!this.inverse) throw new Error("modelo sintético degenerado");
    const inv = this.inverse;
    this.startedAt = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      const elapsed = now - this.startedAt;
      // Piscada de ~140 ms a cada ~3,8 s; perda de rosto rara e breve.
      const blinking = elapsed % 3800 < 140;
      const lost = elapsed % 17000 > 16400;
      const noise = () => (Math.random() * 2 - 1) * 0.006;
      const raw = applyAffine(inv, this.trueGaze.x, this.trueGaze.y);
      onSample({
        t: now,
        rawX: raw.x + noise(),
        rawY: raw.y + noise(),
        face: !lost,
        blink: blinking ? 0.9 : 0.05,
      });
    }, 33);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

/** Modelo "verdadeiro" usado apenas pela fonte sintética. */
export const SYNTHETIC_TRUE_MODEL: AffineModel = {
  ax: 2.3,
  bx: 0.12,
  cx: -0.62,
  ay: 0.08,
  by: 2.7,
  cy: -0.8,
};
