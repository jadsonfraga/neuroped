import assert from "node:assert/strict";
import { hasUnfilledTableTemplate, structuredTableTemplate } from "../../client/src/lib/renderizador/table-editor.mjs";
import fs from "node:fs";
import { jsPDF } from "jspdf";
import {
  createPantPdf,
  contentFromMarkdown,
  pdfReleaseLabel,
  headingNumbering,
  layoutRuns,
  sample,
} from "../../client/src/lib/renderizador/document.mjs";

const root = process.cwd() + "/client/public/renderizador/";
const asset = (name) => JSON.parse(fs.readFileSync(root + name + ".json", "utf8")).data;
const assets = {
  fonts: {
    normal: asset("regular.ttf"),
    bold: asset("bold.ttf"),
    italic: asset("italic.ttf"),
  },
  logo: "data:image/png;base64," + asset("brasao.png"),
};
const meta = {
  patient: "Documento demonstrativo",
  detail: "Exemplo sem dados clínicos",
  title: "Laudo Neuropediátrico",
  subtitle: "Avaliação neuropediátrica",
};
const long = Array.from(
  { length: 14 },
  (_, i) => `## Seção ${i + 1}\n\n` +
    "Texto de teste para verificar continuidade e paginação sem dados clínicos. A informação deve permanecer integral e legível. ".repeat(12),
).join("\n\n") + "\n\n| Campo | Descrição |\n| --- | --- |\n" +
  Array.from({ length: 60 }, (_, i) => `| Linha ${i + 1} | Informação de teste preservada |`).join("\n");

for (const [name, markdown, minPages] of [["sample", sample, 2], ["long", long, 12]]) {
  const pdf = createPantPdf(jsPDF, markdown, meta, assets);
  assert.ok(pdf.getNumberOfPages() >= minPages, `${name}: paginou o conteúdo integral`);
  const bytes = Buffer.from(pdf.output("arraybuffer"));
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  assert.ok(bytes.length > 5000, `${name}: PDF contém o documento renderizado`);
  fs.writeFileSync(`/tmp/pant-${name}.pdf`, bytes);
}

for (const markdown of ["<script>alert(1)</script>", "![foto](https://example.com/x.png)"]) {
  assert.throws(() => contentFromMarkdown(markdown), /HTML|Imagens/);
}
console.log("PDF PANT local, documento longo, tabela paginada e rejeição de HTML/imagens: OK");

const markers = contentFromMarkdown("+++Diagnóstico firmado+++ e ==revisão necessária==.");
assert.equal(markers[0].type, "paragraph");
assert.equal(markers[0].runs.map((run) => run.text).join(""), "Diagnóstico firmado e revisão necessária.");
assert.ok(markers[0].runs.filter((run) => run.bold).length >= 2, "destaques PANT preservam negrito");

const longParagraph = "Trecho demonstrativo sem informação clínica. ".repeat(1150);
const longPdf = createPantPdf(jsPDF, longParagraph, meta, assets);
assert.ok(longPdf.getNumberOfPages() >= 3, "parágrafo longo deve paginar sem extravasar da folha");
console.log("Marcadores PANT e paginação interna de parágrafos longos: OK");

const tableMarkdown = "| Terapia | Carga | Objetivo |\n| --- | --- | --- |\n| Fonoaudiologia | 3 h/semana | Comunicação funcional |";
const parsedTable = contentFromMarkdown(tableMarkdown);
assert.equal(parsedTable.length, 1, "tabela estruturada deve ser um único bloco");
assert.equal(parsedTable[0].type, "table");
assert.equal(parsedTable[0].header.map((cell) => cell.map((run) => run.text).join("")).join("|"), "Terapia|Carga|Objetivo");
assert.equal(parsedTable[0].rows[0].map((cell) => cell.map((run) => run.text).join("")).join("|"), "Fonoaudiologia|3 h/semana|Comunicação funcional");
const plainLines = contentFromMarkdown("Terapia Carga Objetivo\nFonoaudiologia 3 h/semana Comunicação funcional");
assert.ok(plainLines.every((block) => block.type === "paragraph"), "texto livre clínico nunca deve virar tabela por inferência");
console.log("Tabelas estruturadas preservadas e texto livre mantido sem inferência: OK");

const tableTemplate = structuredTableTemplate();
assert.equal(hasUnfilledTableTemplate(tableTemplate), true, "modelo de tabela deve permanecer pendente");
assert.equal(hasUnfilledTableTemplate(tableTemplate.replace("Cabeçalho 1", "Terapia")), true, "qualquer célula de exemplo restante deve bloquear a geração");
assert.equal(hasUnfilledTableTemplate(tableTemplate.replaceAll("Cabeçalho 1", "Terapia").replaceAll("Cabeçalho 2", "Carga").replaceAll("Cabeçalho 3", "Objetivo").replaceAll("[preencher]", "Exemplo")), false, "tabela preenchida deve liberar a validação");
const parsedTemplate = contentFromMarkdown(tableTemplate.replaceAll("Cabeçalho 1", "Terapia").replaceAll("Cabeçalho 2", "Carga").replaceAll("Cabeçalho 3", "Objetivo").replaceAll("[preencher]", "Exemplo"));
assert.equal(parsedTemplate[0].type, "table", "estrutura inserida deve chegar ao parser como tabela");


const draftPdf = createPantPdf(jsPDF, "## Documento demonstrativo", { ...meta, releaseStatus: "draft" }, assets);
assert.ok(draftPdf.getNumberOfPages() >= 2);
assert.equal(pdfReleaseLabel("draft"), "RASCUNHO · NÃO LIBERADO");
assert.doesNotMatch(pdfReleaseLabel("draft") + pdfReleaseLabel("definitive"), /[—–]/, "selos do PDF sem travessão");
const definitivePdf = createPantPdf(jsPDF, "## Documento demonstrativo", { ...meta, releaseStatus: "definitive" }, assets);
assert.ok(definitivePdf.getNumberOfPages() >= 2);
assert.equal(pdfReleaseLabel("definitive"), "VERSÃO DEFINITIVA · REVISÃO MÉDICA CONFIRMADA");
console.log("PDF de rascunho identificado e versão definitiva separada após revisão: OK");

const oversizeCell = "| Terapia | Objetivo |\n| --- | --- |\n| Demonstração | " +
  "Descrição sintética longa para testar continuação de célula sem perder colunas. ".repeat(240) + " |";
const oversizedPdf = createPantPdf(jsPDF, oversizeCell, meta, assets);
assert.ok(oversizedPdf.getNumberOfPages() >= 4,
  "uma única célula muito longa deve continuar em outras páginas, repetindo cabeçalho e preservando colunas");
console.log("Célula de tabela muito extensa continua em outras páginas: OK");

// Numeração de seções: só no nível de seção e nunca sobre a numeração do autor.
const titled = contentFromMarkdown("# Laudo\n\n## Seção A\n\ntexto\n\n### Detalhe\n\ntexto\n\n## Seção B\n\ntexto");
const nums = headingNumbering(titled);
assert.deepEqual(titled.filter((b) => b.type === "heading").map((b) => nums.get(b) ?? null), [null, 1, null, 2]);
const authored = contentFromMarkdown("## 1. Identificação\n\ntexto\n\n## 2. História\n\ntexto");
assert.equal(headingNumbering(authored).size, 0, "títulos já numerados pelo autor não recebem segundo número");
const chapters = contentFromMarkdown("# Capítulo A\n\ntexto\n\n# Capítulo B\n\ntexto");
assert.equal(headingNumbering(chapters).size, 2, "capítulos # do PANT continuam numerados");
console.log("Numeração de seções sem duplicidade com a do autor: OK");

// Justificação: linhas quebradas preenchem a largura; a última linha não estica.
const probe = new jsPDF({ unit: "pt", format: "a4" });
probe.addFileToVFS("regular.ttf", assets.fonts.normal);
probe.addFont("regular.ttf", "Cormorant", "normal");
const laid = layoutRuns(probe, [{ text: "palavra ".repeat(80) + "fim" }], 437, 12.5);
assert.ok(laid.length > 2);
assert.ok(laid.slice(0, -1).every((l) => !l.hardBreak && l.width <= 437), "linhas quebradas cabem na largura");
assert.equal(laid.at(-1).hardBreak, true, "última linha do parágrafo fica alinhada à esquerda");
assert.equal(laid.flatMap((l) => l.words.map((w) => w.text)).join(" "), ("palavra ".repeat(80) + "fim").trim(), "layout preserva todas as palavras na ordem");
console.log("Justificação preserva palavras e não estica a última linha: OK");


// Justificação não pode separar fragmentos formatados sem espaço (doses como **5**,0 mg).
const drawn = [];
// jsPDF defines text() on each instance, so the instance itself is instrumented.
function RecordingPdf(options) {
  const pdf = new jsPDF(options);
  const original = pdf.text.bind(pdf);
  pdf.text = (text, x, y, opts) => {
    if (typeof text === "string") drawn.push({ text, x, y, width: pdf.getTextWidth(text) });
    return original(text, x, y, opts);
  };
  return pdf;
}
const doseMd = "Dose **5**,0 mg pela manhã " + "com texto sintético de preenchimento ".repeat(12);
createPantPdf(RecordingPdf, doseMd, meta, assets);
const five = drawn.findIndex((d) => d.text === "5");
assert.ok(five > -1 && drawn[five + 1].text === ",0", "número e vírgula decimal desenhados em sequência");
assert.equal(drawn[five + 1].y, drawn[five].y, "na mesma linha justificada");
assert.ok(Math.abs(drawn[five + 1].x - (drawn[five].x + drawn[five].width)) < 0.01, "5 e ,0 permanecem colados após justificar");
const lineWords = drawn.filter((d) => d.y === drawn[five].y);
assert.ok(lineWords.at(-1).x + lineWords.at(-1).width > 79 + 437 - 0.5, "a linha foi de fato justificada até a margem");
console.log("Justificação preserva números e palavras com formatação interna: OK");

// Brasão: a capa e o cabeçalho desenham a imagem na proporção real do PNG (vertical, ~0,79:1), sem esticar.
{
  const images = [];
  function ImagePdf(...args) {
    const pdf = new jsPDF(...args);
    const original = pdf.addImage.bind(pdf);
    pdf.addImage = (...imageArgs) => {
      const [, , x, y, w, h] = imageArgs;
      images.push({ x, y, w, h });
      return original(...imageArgs);
    };
    return pdf;
  }
  createPantPdf(ImagePdf, long, meta, assets);
  const props = new jsPDF().getImageProperties(assets.logo);
  const ratio = props.width / props.height;
  assert.ok(ratio < 1, "o brasão de origem é vertical");
  assert.ok(images.length >= 2, "brasão na capa e ao menos em um cabeçalho");
  for (const image of images) {
    assert.ok(Math.abs(image.w / image.h - ratio) < 0.005, `brasão desenhado ${image.w.toFixed(1)}×${image.h.toFixed(1)} fora da proporção ${ratio.toFixed(3)}`);
  }
  const cover = images[0];
  const pageWidth = new jsPDF({ unit: "pt", format: "a4" }).internal.pageSize.getWidth();
  assert.ok(Math.abs(cover.x + cover.w / 2 - pageWidth / 2) < 0.01, "brasão centralizado na capa");
  assert.ok(cover.y + cover.h < 195, "brasão da capa termina antes do título SUPERNEUROPED");
  console.log("Brasão na proporção real, centralizado na capa: OK");
}

// Fecho PANT: assinatura manuscrita só na versão definitiva, na proporção real;
// negrito em salmão; títulos de seção grandes com numeral romano.
{
  // Traço sintético (não é a assinatura real, que nunca entra no repositório).
  const signature = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAAoCAYAAADAOHfQAAABKUlEQVR42u3aQQrCMBBA0QY8gmvP6RE8p2vvoNsiYoumYSbz/kYQdJGZRyO4LJIkSZIkSZIkSVLtzpfrc/0qZe9UCe6n9x73W7MGylqrhHYrmBVxj7/tZQMXZMXe3RKA98B9P4hfPiONftBMC7gXQJAV+VY4HeAjwcGsqFhTA957ML1wgaxoWFMCjgAJZlD//Y6j9qOBC7JyYA0POBMQmGGNMGMYQIY1AdSQgGdbfphhnR5whSUHGdbpAFddaphhTQ3YAjsHWJMBtqzOB9aEgC2m84I1GeDRf3GEGVZ1AOxpC3IvqHZlIGBwa2OGNSFgaGtChjU5YHDrYPZ7tRhgA8sLGdZCV+j1sA0uL2ZYCwM2xBqQzXlCwJoTM6xS8eu1JEmSJEmSJG32AioYHtEweQA9AAAAAElFTkSuQmCC";
  const record = () => {
    const images = [];
    const texts = [];
    function Pdf(...args) {
      const pdf = new jsPDF(...args);
      const addImage = pdf.addImage.bind(pdf);
      pdf.addImage = (...a) => {
        images.push({ alias: a[6], x: a[2], y: a[3], w: a[4], h: a[5], page: pdf.getCurrentPageInfo().pageNumber });
        return addImage(...a);
      };
      const text = pdf.text.bind(pdf);
      pdf.text = (t, x, y, o) => {
        texts.push({ text: Array.isArray(t) ? t.join(" ") : t, color: pdf.getTextColor(), size: pdf.getFontSize(), style: pdf.getFont().fontStyle });
        return text(t, x, y, o);
      };
      return Pdf.last = pdf;
    }
    return { Pdf, images, texts };
  };
  const md = "# Laudo\n\n## Seção A\n\nTexto com **destaque clínico** no meio.\n\n## Seção B\n\nTexto final.";
  const withSig = { ...assets, signature };

  const draft = record();
  createPantPdf(draft.Pdf, md, { ...meta, releaseStatus: "draft" }, withSig);
  assert.equal(draft.images.filter((i) => i.alias === "assinatura").length, 0, "rascunho nunca leva a assinatura");

  const unsigned = record();
  createPantPdf(unsigned.Pdf, md, { ...meta, releaseStatus: "definitive" }, assets);
  assert.equal(unsigned.images.filter((i) => i.alias === "assinatura").length, 0, "sem assinatura cadastrada, nenhuma imagem é inventada");

  const signed = record();
  createPantPdf(signed.Pdf, md, { ...meta, releaseStatus: "definitive" }, withSig);
  const sig = signed.images.filter((i) => i.alias === "assinatura");
  assert.equal(sig.length, 1, "versão definitiva leva uma assinatura");
  const props = new jsPDF().getImageProperties(signature);
  assert.ok(Math.abs(sig[0].w / sig[0].h - props.width / props.height) < 0.005, "assinatura na proporção real");
  // 1,5× o tamanho original do fecho (250 pt → 375 pt de largura para traços largos).
  assert.ok(Math.abs(sig[0].w - Math.min(375, 66 * (props.width / props.height))) < 0.01, `assinatura com ${sig[0].w.toFixed(1)} pt de largura`);
  const pageWidth = new jsPDF({ unit: "pt", format: "a4" }).internal.pageSize.getWidth();
  assert.ok(Math.abs(sig[0].x + sig[0].w / 2 - pageWidth / 2) < 0.01, "assinatura centralizada");
  assert.equal(sig[0].page, signed.Pdf.last.getNumberOfPages(), "assinatura na última folha");
  const names = signed.texts.filter((t) => t.text === "Dr. Jadson Fraga Araújo Júnior");
  assert.ok(names.length >= 2, "nome no fecho além da capa");
  assert.ok(signed.texts.some((t) => t.text.includes("CRM-PE 25.227")) && !signed.texts.some((t) => /CRM-BA/.test(t.text)), "CRM-PE, nunca CRM-BA");

  const bold = signed.texts.filter((t) => t.text === "destaque" || t.text === "clínico");
  assert.equal(bold.length, 2);
  // jsPDF arredonda o canal (176 → 0,69 → af): tolerância de 2 por canal.
  const isSalmon = (hex) => [176, 71, 58].every((c, i) => Math.abs(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) - c) <= 2);
  assert.ok(bold.every((t) => isSalmon(t.color) && t.style === "bold"), "negrito em salmão");
  const regular = signed.texts.find((t) => t.text === "Texto");
  assert.ok(!isSalmon(regular.color), "texto comum segue na tinta do corpo");
  const sectionTitles = signed.texts.filter((t) => t.text === "Seção A" || t.text === "Seção B");
  assert.ok(sectionTitles.every((t) => t.size >= 24), "títulos de seção com fonte grande");
  assert.ok(signed.texts.some((t) => t.text === "I") && signed.texts.some((t) => t.text === "II"), "numeral romano nas seções");
  console.log("Fecho PANT com assinatura só na definitiva, negrito salmão e títulos grandes: OK");
}

// Todo negrito em salmão, inclusive dentro de tabelas, listas e citações; o
// cabeçalho da tabela (negrito estrutural) e os títulos ficam na tinta/navy.
{
  const texts = [];
  function Pdf(...args) {
    const pdf = new jsPDF(...args);
    const text = pdf.text.bind(pdf);
    pdf.text = (t, x, y, o) => {
      texts.push({ text: Array.isArray(t) ? t.join(" ") : t, color: pdf.getTextColor(), style: pdf.getFont().fontStyle });
      return text(t, x, y, o);
    };
    return pdf;
  }
  const md = [
    "## Seção",
    "",
    "Parágrafo com **alfa** destacado.",
    "",
    "- Item com **beta** destacado",
    "",
    "> Citação com **gama** destacada",
    "",
    "| Terapia | Objetivo |",
    "| --- | --- |",
    "| Fonoaudiologia | Ampliar **delta** funcional e manter o restante comum |",
  ].join("\n");
  createPantPdf(Pdf, md, meta, assets);
  const isSalmon = (hex) => [176, 71, 58].every((c, i) => Math.abs(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) - c) <= 2);
  for (const word of ["alfa", "beta", "gama", "delta"]) {
    const hit = texts.find((t) => t.text === word);
    assert.ok(hit, `${word} desenhado`);
    assert.ok(isSalmon(hit.color) && hit.style === "bold", `${word} em negrito salmão (${hit.color})`);
  }
  for (const word of ["Terapia", "Objetivo"]) {
    const hit = texts.find((t) => t.text === word);
    assert.ok(hit && hit.style === "bold" && !isSalmon(hit.color), `cabeçalho ${word} em negrito na tinta do corpo`);
  }
  assert.ok(!isSalmon(texts.find((t) => t.text === "Seção").color), "título de seção segue navy");
  assert.ok(!isSalmon(texts.find((t) => t.text === "Fonoaudiologia").color), "célula comum segue na tinta");
  const cellWords = texts.map((t) => t.text).join(" ");
  assert.ok(cellWords.includes("Ampliar delta funcional e manter o restante comum"), "célula preserva todas as palavras na ordem");
  console.log("Todo negrito em salmão (parágrafo, lista, citação e tabela), cabeçalhos e títulos preservados: OK");
}

// Prescrição de terapias e medicações sempre em tabela, sem inferir a partir de texto livre.
{
  const { prescriptionSectionsWithoutTable, therapyTableTemplate, medicationTableTemplate } = await import("../../client/src/lib/renderizador/table-editor.mjs");
  const prose = "Texto sintético em prosa, sem tabela.";
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Terapias indicadas\n\n${prose}`), ["Terapias indicadas"]);
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Prescrição\n\n${prose}`), ["Prescrição"]);
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Medicações prescritas\n\n${prose}\n\n## Retorno\n\n${prose}`), ["Medicações prescritas"]);
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Medicação em uso\n\n${prose}\n\n## Terapias em curso\n\n${prose}`), [], "histórico relatado não é prescrição");
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Quem é a criança\n\n${prose}`), []);
  assert.deepEqual(prescriptionSectionsWithoutTable("## Terapias\n"), [], "seção vazia não bloqueia");
  const filledTherapy = therapyTableTemplate().replaceAll("[preencher]", "Exemplo");
  const filledMedication = medicationTableTemplate().replaceAll("[preencher]", "Exemplo");
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Terapias\n\n${prose}\n\n${filledTherapy}\n\n## Medicações\n\n${filledMedication}`), []);
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Plano terapêutico\n\n### Terapias\n\n${filledTherapy}`), [], "tabela em subseção vale para a seção");
  assert.deepEqual(prescriptionSectionsWithoutTable(`## Terapias\n\n${prose}\n\n## Retorno\n\n${filledTherapy}`), ["Terapias"], "tabela fora da seção não conta");
  assert.equal(hasUnfilledTableTemplate(therapyTableTemplate()), true, "quadro de terapias vazio bloqueia");
  assert.equal(hasUnfilledTableTemplate(medicationTableTemplate()), true, "quadro de medicações vazio bloqueia");
  assert.match(medicationTableTemplate(), /Medicamento e concentração \| Dose por tomada \| Horários \| Duração e ajustes/);
  const parsed = contentFromMarkdown(filledMedication);
  assert.equal(parsed[0].type, "table");
  assert.equal(parsed[0].header.length, 4);
  console.log("Prescrição de terapias e medicações exige tabela preenchida pelo médico: OK");
}

// Um identificador longo não pode sair da coluna nem ganhar caracteres.
const narrowDoc = new jsPDF({ unit: "pt" });
narrowDoc.addFileToVFS("regular.ttf", assets.fonts.normal);
narrowDoc.addFont("regular.ttf", "Cormorant", "normal");
const identifier = "TESTEÁ7".repeat(38);
const identifierLines = layoutRuns(narrowDoc, [{ text: identifier }], 99, 12.5);
assert.ok(identifierLines.every((line) => line.width <= 99), "identificador não pode extravasar a coluna");
assert.equal(identifierLines.flatMap((line) => line.words.map((word) => word.text)).join(""), identifier);

// Cada repaginação precisa acomodar ao menos uma linha; um cabeçalho
// grande demais para ficar com o fecho deve gerar erro, nunca páginas infinitas.
narrowDoc.addFileToVFS("bold.ttf", assets.fonts.bold);
narrowDoc.addFont("bold.ttf", "Cormorant", "bold");
const col = (595.28 - 158) / 2 - 13;
let largeHeader = "";
while (layoutRuns(narrowDoc, [{ text: largeHeader, bold: true }], col, 10.5).length < 45) {
  largeHeader += " Palavra sintética";
}
let extraPages = 0;
function BoundedPdf(...args) {
  const instance = new jsPDF(...args);
  const realAdd = instance.addPage.bind(instance);
  instance.addPage = (...pageArgs) => {
    if (++extraPages > 6) throw Error("SENTINELA: o paginador não progrediu");
    return realAdd(...pageArgs);
  };
  return instance;
}
const tallHeaderDoc = `| ${largeHeader.trim()} | Campo |\n| --- | --- |\n| Dado | Valor |`;
assert.throws(() => createPantPdf(BoundedPdf, tallHeaderDoc, meta, assets),
  /cabeçalho da tabela.*fecho/i, "um cabeçalho incompatível com o fecho precisa de erro acionável");
console.log("Identificador extenso preservado e repaginação sem progresso recusada: OK");
