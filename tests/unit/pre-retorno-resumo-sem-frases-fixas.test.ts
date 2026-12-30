/**
 * Resumo do pré-retorno sem frases fixas (decisão do Dr. Jadson, 30/12/2026).
 * Quando a família não marca alerta nem ponto positivo, o resumo diz isso e
 * não inventa "Família engajada.", "Revisar relato." e afins. O que a família
 * marca continua aparecendo. Dados 100% fictícios.
 *
 * Rodar: node --import tsx tests/unit/pre-retorno-resumo-sem-frases-fixas.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildResumo } from "../../client/src/lib/preRetornoResumo";

const vazio = {
  paciente: "", idade: "", ultimaConsulta: "", motivo: "", evolucao: "", sono: "", comportamento: "",
  escola: "", alimentacao: "", comunicacao: "", crises: "", medicacao: "", sintomasTratamento: "",
  duvida: "", prioridade: "", observacoes: "",
};

const FRASES_FIXAS = [
  "Sem alerta crítico informado no formulário.",
  "Confirmar contexto escolar/terapêutico.",
  "Correlacionar relato com avaliação clínica.",
  "Família trouxe informações organizadas para o retorno.",
  "Há prioridade objetiva para a consulta.",
  "O registro facilita triagem pela recepção.",
  "Revisar relato.",
  "Confirmar em consulta.",
  "Registro familiar organizado.",
  "Família engajada.",
  "Consulta pode iniciar com prioridade clara.",
];

const semNada = buildResumo(vazio);
for (const frase of FRASES_FIXAS) {
  assert.ok(!semNada.includes(frase), `com campos vazios o resumo não pode afirmar "${frase}"`);
}
assert.match(semNada, /Pontos de alerta:\n- Nenhum ponto de alerta marcado pela família\./);
assert.match(semNada, /Pontos positivos:\n- Nenhum ponto positivo marcado pela família\./);
assert.match(semNada, /Interpretação prudente:\n- relato familiar pré-consulta;/, "avisos de prudência continuam");
assert.match(semNada, /Perguntas estratégicas para o médico:/, "perguntas ao médico continuam");

// Família marca um alerta e um ponto positivo: só eles aparecem, sem enchimento.
const umDeCada = buildResumo({ ...vazio, paciente: "Criança Fictícia", evolucao: "piorou", sono: "melhorou" });
assert.match(umDeCada, /Pontos de alerta:\n1\. Evolução geral relatada como piora\.\n\nPontos positivos:/);
assert.match(umDeCada, /Pontos positivos:\n1\. Sono relatado como melhor\.\n\nPerguntas estratégicas/);
for (const frase of FRASES_FIXAS) {
  assert.ok(!umDeCada.includes(frase), `com um item marcado o resumo não completa com "${frase}"`);
}

// Vários alertas: até três, numerados, na ordem de hoje.
const varios = buildResumo({ ...vazio, evolucao: "piorou", comportamento: "oscilando", crises: "aumentou", medicacao: "mudou dose" });
assert.match(varios, /Pontos de alerta:\n1\. Evolução geral relatada como piora\.\n2\. Oscilação ou piora comportamental relatada\.\n3\. Mudança no padrão de crises relatada\.\n\n/);

const page = readFileSync("client/src/pages/pre-retorno.tsx", "utf8");
assert.match(page, /import \{ buildResumo \} from "@\/lib\/preRetornoResumo";/, "a página usa o resumo testado aqui");
assert.doesNotMatch(page, /Família engajada|Revisar relato/, "nenhuma frase fixa sobrou na página");

console.log("✓ pré-retorno: resumo mostra só o que a família marcou, sem frases fixas");
