// Inventários para Escola: registro descritivo do que foi observado.
// Sem norma publicada, a página não pode classificar o aluno em faixas de
// risco, somar escore nem carimbar a imagem manuscrita do médico na
// impressão automática.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("client/src/pages/inventarios-escola.tsx", "utf8");

const forbidden = [
  [/ClassificationBand/, "tipo de faixa de classificação"],
  [/Bands\b/, "tabela de faixas"],
  [/getBand/, "cálculo de faixa"],
  [/_score|\bscore\b/, "soma de escore"],
  [/Baixo Risco|Risco Moderado|Alto Risco/i, "rótulo de risco"],
  [/Encaminhamento (Urgente|Prioritário)|— Encaminhar/, "encaminhamento automático"],
  [/Comprometimento Significativo|Dificuldades (Leves|Moderadas|Significativas)/, "rótulo de gravidade"],
  [/\d+\s*[–-]\s*\d+\s*(pts|sinais)/, "faixa de pontos na tela"],
  [/Escala:\s*0\s*=/, "escala numérica na instrução"],
  [/OwnerFacsimile/, "fac-símile do médico na impressão"],
  [/bg-red-500|bg-yellow-500/, "cor de alerta por resposta"],
];
for (const [pattern, what] of forbidden) {
  assert.doesNotMatch(page, pattern, `inventarios-escola.tsx não pode ter ${what} (${pattern})`);
}

assert.match(page, /onClick=\{\(\) => window\.print\(\)\}/, "impressão simples, sem fac-símile");
assert.match(page, /Registro descritivo do que foi observado/, "aviso de registro descritivo na revisão");
assert.match(page, /Sem escore, sem ponto de corte e sem classificação de risco/, "aviso explícito de ausência de escore e corte");

// Os itens observáveis continuam todos lá.
for (const item of [
  "Mantém atenção nas atividades propostas",
  "Não responde quando chamado pelo nome",
  "Reconhece o próprio nome escrito",
  "Persiste em tarefas difíceis",
]) {
  assert.ok(page.includes(item), `item preservado: ${item}`);
}

console.log("✅ Inventários para Escola: registro descritivo, sem faixas de risco e sem fac-símile.");
