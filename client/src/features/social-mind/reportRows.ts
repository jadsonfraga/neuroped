import { isSocialMindAge } from "@shared/social-mind-contract";
import {
  controlLabels, modalityLabels, normalizeEntry, outcomeLabels, profileLanguageLabels,
  SOCIAL_MIND_VERSION, subdomainLabels, tasksForAge,
} from "./bank";
import type { AssessmentEntry, PatientProfile } from "./taskTypes";
import type { ScaleResponseItemKind } from "@/lib/scaleResponseReport";

export const socialMindTitle = "NeuroPed Social Mind";
/** Nome do registro quando a sessão foi feita em /pragmatica (recorte do Social Mind). */
export const pragmaticaTitle = "NeuroPed Pragmática · recorte do Social Mind";

export function socialMindRecordTitle(pragmaticsOnly = false): string {
  return pragmaticsOnly ? pragmaticaTitle : socialMindTitle;
}

const CHILD_CHOICE_PREFIX = "Escolha na tela da criança: ";

/**
 * Junta a opção tocada pela criança ao que o profissional já digitou, sem apagar
 * o texto dele. Sem texto digitado, a escolha entra como está (contrato antigo).
 * Com texto, a escolha fica numa linha própria, marcada como da tela da criança;
 * voltar à tela de novo troca só essa linha.
 */
export function mergeChildChoice(typed: string, choice: string | undefined): string {
  if (!choice) return typed;
  const kept = typed.split("\n").filter(line => !line.startsWith(CHILD_CHOICE_PREFIX)).join("\n").trim();
  if (!kept) return choice;
  return `${kept}\n${CHILD_CHOICE_PREFIX}${choice}`;
}
export const socialMindDescription = "Instrumento autoral, observacional, em desenvolvimento e sem validação psicométrica.";

const controlResultLabels = { pass: "Confirmado", fail: "Falhou", "not-tested": "Não verificado" };
const supportLabels = { "level-1": "TEA nível 1 informado", "level-2": "TEA nível 2 informado", unknown: "Nível de suporte não informado" };

function reportMetadata(months: number, profile?: PatientProfile, pragmaticsOnly = false) {
  return [
    socialMindDescription,
    pragmaticsOnly ? "Recorte desta sessão: Pragmática (compreensão e expressão). Tarefas de teoria da mente não fazem parte do recorte." : "",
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

export interface SocialMindRow {
  id: string;
  question: string;
  answer: string;
  kind?: ScaleResponseItemKind;
}

export function buildSocialMindRows(months: number, entries: readonly AssessmentEntry[], profile?: PatientProfile, pragmaticsOnly = false): SocialMindRow[] {
  if (!isSocialMindAge(months)) throw new Error("Idade do registro Social Mind fora do catálogo.");
  const tasks = new Map(tasksForAge(months).filter(task => !pragmaticsOnly || task.domain === "pragmatics").map(task => [task.id, task]));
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
      // "Marcar como não aplicada" é registro de que a tarefa não foi aplicada, não uma resposta.
      ...(observation.outcome === "not-administered" ? { kind: "not_applied" as const } : {}),
    };
  });
  const omitted = [...tasks.values()].filter(task => !seen.has(task.id)).map(task => ({
    id: task.id,
    subdomain: task.subdomain,
    question: `${subdomainLabels[task.subdomain]} · ${task.skill} · ${task.id}`,
    answer: "Não aplicado nesta sessão. Sem resposta registrada.",
    kind: "not_applied" as const,
  }));
  const details: Array<SocialMindRow & { subdomain: string }> = [...recorded, ...omitted];
  const grouped = Object.keys(subdomainLabels).flatMap(subdomain =>
    details.filter(item => item.subdomain === subdomain).map((item): SocialMindRow => ({
      id: item.id,
      question: item.question,
      answer: item.answer,
      // Só tarefas omitidas carregam natureza: ficam fora do total e aparecem como "Não aplicado".
      ...(item.kind ? { kind: item.kind } : {}),
    })),
  );
  return [{ id: "social-mind-context", kind: "context", question: "Contexto do registro", answer: reportMetadata(months, profile, pragmaticsOnly) }, ...grouped];
}
