// Regressão da extração do QA de doutrina — decisão do titular de
// 2026-12-20 (Frente 2, fase 2c). Mecanismo apurado no código:
// `textoDaSecao` montava os blocos à mão e descartava o `inicial` dos
// blocos "p". Como a varredura do QA é por substring, descartar texto
// NÃO gera falso positivo — gera CEGUEIRA: um conector vetado no
// `inicial` está no laudo emitido e era invisível ao QA, que aprovava
// o que deveria reprovar. A correção extrai cada bloco pela MESMA
// composição do texto emitido (`blocoEmTexto` de paraTexto.ts).
// Este teste falhava no código anterior exatamente no caso (a).
// 100% sintético — nenhum dado de paciente.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarEValidar, type EntradaLaudo } from "../../client/src/lib/laudo/gerador.ts";
import { validarDoutrina } from "../../client/src/lib/laudo/doutrina.ts";
import { laudoParaTexto } from "../../client/src/lib/laudo/paraTexto.ts";
import type { Laudo } from "../../client/src/lib/laudo/types.ts";

const ENTRADA: EntradaLaudo = {
  paciente: "Fulano de Tal",
  dataNascimento: "2019-03-14",
  idade: "7 anos",
  sexo: "masculino",
  cidade: "Petrolina/PE",
  dataAvaliacao: "2026-08-20",
  protocolo: "nº 2026-0145",
  motivoAvaliacao:
    "Encaminhado pela escola para investigação de dificuldade de atenção, inquietude motora e atraso na socialização com colegas.",
  historiaClinica:
    "Segundo filho de pais saudáveis, sem doença crônica conhecida. Convive com os pais e um irmão de 10 anos.",
  historiaNeurodesenvolvimento:
    "Andou aos 13 meses; primeiros vocábulos aos 22 meses. Fala frases curtas desde os 3 anos.",
  gestacaoPartoPuerperio: "Gestação sem intercorrências; parto a termo; Apgar 9 e 10; sem internação neonatal.",
  exameClinico: "Bom estado geral; peso e estatura no percentil 40; perímetro cefálico no percentil 55.",
  exameNeurologico:
    "Tônus e força muscular normais; reflexos osteotendinosos presentes e simétricos; marcha independente e regular; sem movimentos anormais.",
  exameComportamental:
    "Contato visual fugaz; brincadeira solitária; ecolalia parcial; atenção sustentada reduzida para a idade; atividade motora aumentada.",
  escalasInstrumentos: "M-CHAT-R/F (aplicado aos pais) e SNAP-IV (versão pais e professores).",
  escalasResultado: "M-CHAT-R/F: 7 de 23 respostas positivas, risco alto. SNAP-IV: desatenção 2,3 (pais), 2,5 (professores).",
  documentosAnalisados: "Relatório escolar de 2026; laudo fonoaudiológico de 03/2026.",
  hipoteseDiagnostica: "Transtorno do espectro autista nível 1 de gravidade (F84.0); transtorno de déficit de atenção e hiperatividade, apresentação combinada (F90.2).",
  cid10: "F84.0 · F90.2",
  cid11: "6A02.0 · 6A05.2",
  conduta:
    "Iniciar abordagem multiprofissional: fonoaudiologia quinzenal, terapia ocupacional semanal e orientação parental mensal.",
  recomendacoes: "Orientações escolares sobre adaptações curriculares e rotina previsível; pausas de atenção programadas.",
  diagnosticos: [],
};

test("(a) conector vetado no `inicial` de um bloco 'p' reprova — o QA enxerga o texto emitido", () => {
  const { laudo } = gerarEValidar(ENTRADA);
  const adulterado: Laudo = {
    ...laudo,
    corpo: laudo.corpo.map((s) =>
      s.titulo.toLowerCase().includes("plano")
        ? {
            ...s,
            blocos: [
              ...s.blocos,
              { tipo: "p" as const, inicial: "Vale ressaltar que o plano", texto: "segue o já descrito nesta avaliação." },
            ],
          }
        : s,
    ),
  };
  // O trecho vetado ESTÁ no texto emitido (composição inicial + texto):
  assert.ok(laudoParaTexto(adulterado).toLowerCase().includes("vale ressaltar"));
  const r = validarDoutrina(adulterado);
  assert.equal(r.aprovado, false, "QA deveria reprovar o conector vetado no inicial");
  assert.ok(r.violacoes.some((v) => v.includes("vale ressaltar")), "violação deve citar o conector");
});

test("(b) laudo correto com os `inicial`s reais do gerador permanece APROVADO (sem falso positivo novo)", () => {
  const { laudo, qa: qaGerador } = gerarEValidar(ENTRADA);
  assert.ok(qaGerador.startsWith("APROVADO"));
  // O gerador compõe parágrafos com `inicial` de verdade — é esse o
  // texto que a extração corrigida passou a enxergar:
  const iniciais = laudo.corpo
    .flatMap((s) => s.blocos)
    .filter((b) => b.tipo === "p" && typeof b.inicial === "string" && b.inicial.trim().length > 0)
    .map((b) => (b.tipo === "p" ? (b.inicial as string) : ""));
  assert.ok(iniciais.length > 0, "o gerador deveria produzir blocos 'p' com inicial");
  const emitido = laudoParaTexto(laudo);
  for (const ini of iniciais) assert.ok(emitido.includes(ini), `texto emitido deve conter o inicial "${ini}"`);
  const r = validarDoutrina(laudo);
  assert.deepEqual(r.violacoes, []);
  assert.equal(r.aprovado, true);
});
