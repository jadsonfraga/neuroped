import { isSocialMindAge } from "@shared/social-mind-contract";
import {
  controlLabels, modalityLabels, normalizeEntry, outcomeLabels, profileLanguageLabels,
  SOCIAL_MIND_VERSION, subdomainLabels, tasksForAge,
} from "./bank";
import type { AssessmentEntry, PatientProfile } from "./taskTypes";

export const socialMindTitle = "NeuroPed Social Mind";
export const socialMindDescription = "Instrumento autoral, observacional, em desenvolvimento e sem validação psicométrica.";

const controlResultLabels = { pass: "Confirmado", fail: "Falhou", "not-tested": "Não verificado" };
const supportLabels = { "level-1": "TEA nível 1 informado", "level-2": "TEA nível 2 informado", unknown: "Nível de suporte não informado" };

function reportMetadata(months: number, profile?: PatientProfile) {
  return [
    socialMindDescription,
    `Versão do instrumento: ${SOCIAL_MIND_VERSION}. Idade cronológica: ${months} meses completos.`,
    "Apresentação guiada · revisão de 4 de dezembro de 2026.",
    profile ? supportLabels[profile.support] : "",
    profile ? `Compreensão informada: ${profileLanguageLabels[profile.language]}.` : "",
    "Registro do que foi observado nas condições descritas. Sem normas, percentis, idade mental ou conclusão diagnóstica.",
  ].filter(Boolean).join("\n");
}

function observedText(label: string, value: string): string {
  return `${label}: ${value.trim() || "Não registrado"}`;
}

export function buildSocialMindRows(months: number, entries: readonly AssessmentEntry[], profile?: PatientProfile) {
  if (!isSocialMindAge(months)) throw new Error("Idade do registro Social Mind fora do catálogo.");
  const tasks = new Map(tasksForAge(months).map(task => [task.id, task]));
  const seen = new Set<string>();
  const recorded = entries.map((entry, index) => {
    const task = tasks.get(entry.taskId);
    if (!task || seen.has(entry.taskId)) throw new Error("Itens incompatíveis ou repetidos no registro Social Mind.");
    seen.add(task.id);
    const observation = normalizeEntry(task, entry);
    const controls = task.controls.map((control, index) =>
      `${controlLabels[control.kind]} · ${control.prompt} ${controlResultLabels[observation.controlResults[index]]}.`,
    );
    const instruction = entry.presentation === "simplified" ? task.accessibleInstruction : task.instruction;
    return {
      id: task.id,
      subdomain: task.subdomain,
      question: `${subdomainLabels[task.subdomain]} · ${task.skill} · ${task.id} · ordem ${index + 1}\n${task.frames.map(frame => frame.scene).join(" ")}\n${instruction}`,
      answer: [
        `Registro: ${outcomeLabels[observation.outcome]}.`,
        `Modalidade: ${modalityLabels[observation.modality]}.`,
        observedText("Resposta apresentada", observation.response),
        observedText("Mediação recebida", observation.mediation),
        ...(observation.sceneReplays ? ["Cenas revistas na tela · " + observation.sceneReplays] : []),
        observedText("Interferentes", observation.interference),
        observedText("Observações", observation.notes),
        ...controls,
      ].join("\n"),
    };
  });
  const omitted = [...tasks.values()].filter(task => !seen.has(task.id)).map(task => ({
    id: task.id,
    subdomain: task.subdomain,
    question: `${subdomainLabels[task.subdomain]} · ${task.skill} · ${task.id}`,
    answer: "Não aplicado nesta sessão. Sem resposta registrada.",
  }));
  const details = [...recorded, ...omitted];
  const grouped = Object.keys(subdomainLabels).flatMap(subdomain =>
    details.filter(item => item.subdomain === subdomain).map(({ id, question, answer }) => ({ id, question, answer })),
  );
  return [{ id: "social-mind-context", question: "Contexto do registro", answer: reportMetadata(months, profile) }, ...grouped];
}
