import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  buildScaleResponsePrintHtml,
  buildScaleResponseText,
  normalizeScaleResponseItems,
  scaleResponseAnswerLabel,
  scaleResponseAnswerText,
  scaleResponseCountLabel,
  scaleResponseCounts,
} from "../../client/src/lib/scaleResponseReport";
import { direct5Rows, tasksForDirect5Age, outcomes, accessOptions, modalities } from "../../client/src/features/direct5/bank";
import { buildSocialMindRows } from "../../client/src/features/social-mind/reportRows";

// Dados 100% fictícios.
const professional = { name: "Profissional Fictício", specialty: "Especialidade fictícia", registry: "REG 0000", service: "Serviço fictício" };
const fixedDate = new Date("2026-01-02T10:00:00Z");

test("itens sem natureza declarada seguem exatamente como antes (texto, HTML e contagem)", () => {
  const items = [
    { question: "Pergunta fictícia A", answer: "Alternativa 1" },
    { question: "Pergunta fictícia B", answer: "Não aplicado nesta sessão" },
  ];
  const text = buildScaleResponseText({ scaleName: "Escala Fictícia", items }, fixedDate);
  assert.match(text, /\nItens registrados: 2\n\n/);
  assert.match(text, /1\. Pergunta fictícia A\n {3}Resposta: Alternativa 1\n/);
  // Sem natureza declarada, nem mesmo o texto "Não aplicado" muda a contagem: as outras escalas não mudam.
  assert.match(text, /2\. Pergunta fictícia B\n {3}Resposta: Não aplicado nesta sessão\n/);
  assert.doesNotMatch(text, /não aplicados nesta sessão:/);
  const html = buildScaleResponsePrintHtml({ scaleName: "Escala Fictícia", items }, professional, fixedDate);
  assert.match(html, /<p class="summary">2 itens registrados\. Cada pergunta/);
  assert.match(html, /<td class="answer">Alternativa 1<\/td>/);
  assert.equal(scaleResponseCountLabel(items), "2 itens registrados");
  assert.equal(scaleResponseCountLabel([items[0]]), "1 item registrado");
  assert.deepEqual(normalizeScaleResponseItems(items).map(item => Object.keys(item).sort()), [["answer", "question"], ["answer", "question"]]);
});

test("itens não aplicados e de contexto ficam fora do denominador e aparecem rotulados", () => {
  const items = [
    { question: "Contexto fictício", answer: "Versão de teste", kind: "context" as const },
    { question: "Tarefa fictícia 1", answer: "Fez com apoio" },
    { question: "Tarefa fictícia 2", answer: "Não aplicado nesta sessão", kind: "not_applied" as const },
    { question: "Tarefa fictícia 3", answer: "Sem tempo hábil", kind: "not_applied" as const },
  ];
  assert.deepEqual(scaleResponseCounts(items), { answered: 1, notApplied: 2, context: 1 });
  assert.equal(scaleResponseCountLabel(items), "1 item registrado · 2 não aplicados");
  assert.equal(scaleResponseAnswerLabel("not_applied"), "Situação");
  assert.equal(scaleResponseAnswerLabel("context"), "Informação");
  assert.equal(scaleResponseAnswerLabel(undefined), "Resposta");
  assert.equal(scaleResponseAnswerText(items[2]), "Não aplicado nesta sessão");
  assert.equal(scaleResponseAnswerText(items[3]), "Não aplicado — Sem tempo hábil");
  const text = buildScaleResponseText({ scaleName: "Escala Fictícia", items }, fixedDate);
  assert.match(text, /\nItens registrados: 1 \(não aplicados nesta sessão: 2\)\n/);
  assert.match(text, /Contexto fictício\n {3}Informação: Versão de teste\n/);
  assert.match(text, /Tarefa fictícia 1\n {3}Resposta: Fez com apoio\n/);
  assert.match(text, /Tarefa fictícia 2\n {3}Situação: Não aplicado nesta sessão\n/);
  const html = buildScaleResponsePrintHtml({ scaleName: "Escala Fictícia", items }, professional, fixedDate);
  assert.match(html, /<p class="summary">1 item registrado · 2 não aplicados\./);
  assert.match(html, /<td class="answer not_applied">Não aplicado — Sem tempo hábil<\/td>/);
  assert.match(html, /<td class="answer context">Versão de teste<\/td>/);
  // Natureza inválida é descartada e a linha volta a ser resposta.
  assert.deepEqual(normalizeScaleResponseItems([{ question: "x", answer: "y", kind: "outro" as never }]), [{ question: "x", answer: "y" }]);
});

test("DIRECT-5: uma tarefa registrada conta 1; as nove não aplicadas e a linha de contexto ficam fora", () => {
  const task = tasksForDirect5Age(24)[0];
  const entry = { outcome: outcomes[0], access: accessOptions[0], modality: modalities[0], taps: ["🔵"], notes: "", presented: true };
  const rows = direct5Rows(24, { [task.id]: entry });
  assert.equal(rows[0].kind, "context");
  assert.equal(rows.find(row => row.id === task.id)?.kind, undefined);
  assert.equal(rows.filter(row => row.kind === "not_applied").length, 9);
  assert.deepEqual(scaleResponseCounts(rows), { answered: 1, notApplied: 9, context: 1 });
  assert.equal(scaleResponseCountLabel(rows), "1 item registrado · 9 não aplicados");
  const text = buildScaleResponseText({ scaleName: "DIRECT-5", items: rows }, fixedDate);
  assert.match(text, /\nItens registrados: 1 \(não aplicados nesta sessão: 9\)\n/);
  assert.equal((text.match(/Situação: Não aplicado nesta sessão/g) ?? []).length, 9);
  // Sessão sem nenhuma tarefa: nada é contado como respondido.
  assert.equal(scaleResponseCountLabel(direct5Rows(36, {})), "0 itens registrados · 10 não aplicados");
});

test("Social Mind não muda: as linhas seguem sem natureza declarada", () => {
  const rows = buildSocialMindRows(48, []);
  assert.ok(rows.length > 0);
  assert.ok(rows.every(row => !("kind" in row)));
  assert.equal(scaleResponseCountLabel(rows), `${rows.length} ${rows.length === 1 ? "item registrado" : "itens registrados"}`);
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(tsx?|mjs)$/.test(name) ? [path] : [];
  });
}

test("todos os 26 consumidores do ClinicalReport: só o DIRECT-5 declara itens não aplicados", () => {
  const consumers = sourceFiles("client/src")
    .filter(path => !path.endsWith(join("components", "ClinicalReport.tsx")))
    .filter(path => /ClinicalReport["']/.test(readFileSync(path, "utf8")));
  assert.equal(consumers.length, 26, consumers.join("\n"));
  const declaring = sourceFiles("client/src").filter(path => /kind:\s*"(not_applied|context)"/.test(readFileSync(path, "utf8")));
  assert.deepEqual(declaring.map(path => path.split(/[\\/]/).slice(-3).join("/")), ["features/direct5/bank.ts"]);
  const component = readFileSync("client/src/components/ClinicalReport.tsx", "utf8");
  assert.match(component, /data-testid="clinical-report-count"[\s\S]*scaleResponseCountLabel\(props\.items\)/);
  assert.match(component, /data-item-kind=\{item\.kind \?\? "answer"\}/);
  // Sem natureza, a tela e o PDF continuam mostrando "Resposta entregue" e a resposta original.
  assert.match(component, /"Resposta entregue"/);
  assert.match(component, /item\.kind \? scaleResponseAnswerText\(item\) : item\.answer\}/);
  assert.match(component, /: `Resposta: \$\{item\.answer \|\| "Não respondida"\}`/);
});
