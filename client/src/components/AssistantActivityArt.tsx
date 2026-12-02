import type { ReactNode } from "react";
import type { GuideIcon } from "@/data/clinicalAssistantGuide";

const scene = {
  face: { tint: "var(--np-teal-200)", art: <><circle cx="45" cy="38" r="17" /><circle cx="87" cy="43" r="14" /><path d="M18 81c2-17 13-24 27-24s25 7 27 24m3-10c3-9 9-14 17-14 10 0 18 7 20 19M40 40c3 4 7 4 10 0m33 5c3 3 6 3 8 0" /></> },
  hand: { tint: "var(--np-wine-200)", art: <><path d="M25 73h79M34 72V50h25v22m11 0V40h25v32M47 43v-9m-14 5-5-5m33 5 5-5" /><circle cx="82" cy="25" r="7" /></> },
  book: { tint: "var(--np-blue-300)", art: <><path d="M65 74c-12-8-25-12-42-7V31c17-5 30 0 42 8 12-8 25-13 42-8v36c-17-5-30-1-42 7Zm0 0V39M33 44l17 5m-17 4 17 5m29-9 17-5m-17 14 17-5" /></> },
  choice: { tint: "var(--np-violet-500)", art: <><rect x="23" y="31" width="37" height="42" rx="8" /><rect x="70" y="31" width="37" height="42" rx="8" /><circle cx="41.5" cy="52" r="7" /><path d="m88 43 8 9-8 9-8-9Z" /></> },
  turn: { tint: "var(--np-yellow-400)", art: <><circle cx="33" cy="60" r="9" /><circle cx="98" cy="47" r="9" /><path d="M33 41c14-20 44-20 58-10m-3-9 6 10-11 3M96 67c-17 17-39 18-55 9m2 10-6-11 11-4" /></> },
  story: { tint: "var(--np-green-100)", art: <><path d="M35 25h60a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H65L49 82V69H35a10 10 0 0 1-10-10V35a10 10 0 0 1 10-10Z" /><path d="M43 43h42M43 53h27" /></> },
} satisfies Record<GuideIcon, { tint: string; art: ReactNode }>;

export function AssistantActivityArt({ icon }: { icon: GuideIcon }) {
  const { art, tint } = scene[icon];
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 130 100"
    data-testid="assistant-activity-art" className="h-20 w-28 shrink-0 rounded-xl bg-slate-950">
    <circle cx="65" cy="50" r="40" fill={tint} opacity=".12" />
    <path d="M7 22h11m-5.5-5.5v11M113 76h10m-5-5v10" stroke={tint} strokeWidth="1.7" opacity=".72" />
    <g fill="none" stroke={tint} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{art}</g>
  </svg>;
}
