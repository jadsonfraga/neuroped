import { describeDirect, directRules, hasDirectCapture, type DirectCapture } from "@/features/direct5/capture";
import { describeEon, hasEonCapture, type EonSingleState } from "@/features/eon-digital/singleMission";
import type { AmandaStep } from "./plan";

/** O que a tela infantil registrou numa etapa. Só em memória, junto das anotações da aplicadora. */
export type AmandaCapture = { direct?: DirectCapture; eon?: EonSingleState };

export const hasAmandaCapture = (capture?: AmandaCapture): boolean =>
  Boolean(capture && (hasDirectCapture(capture.direct) || hasEonCapture(capture.eon)));

export function describeAmandaCapture(step: Pick<AmandaStep, "directTask" | "mission">, capture?: AmandaCapture): string[] {
  if (!capture) return [];
  return [
    ...(step.directTask && capture.direct ? describeDirect(capture.direct, directRules[step.directTask.id]) : []),
    ...(step.mission && capture.eon ? describeEon(capture.eon, step.mission.kind) : []),
  ];
}
