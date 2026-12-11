// Etapa G — documento aprovado sintético: fidelidade página a página,
// hash registrado verificável e reimpressão idêntica.
//
// Somente dados fictícios. O texto abaixo simula um documento já aprovado
// pelo médico; nenhum dado real entra neste teste. A prova central é que
// createPantPdf é função pura de (texto aprovado, metadados, recursos):
// gerar de novo com as mesmas entradas produz os mesmos bytes, logo o
// SHA-256 gravado no manifesto confere em qualquer reimpressão — e muda
// se paciente, texto ou status mudarem.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { jsPDF } from "jspdf";
import { createPantPdf } from "../../client/src/lib/renderizador/document.mjs";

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
// Traço sintético (não é assinatura real, que nunca entra no repositório).
const syntheticSignature =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAAAoCAYAAADAOHfQAAABKUlEQVR42u3aQQrCMBBA0QY8gmvP6RE8p2vvoNsiYoumYSbz/kYQdJGZRyO4LJIkSZIkSZIkSVLtzpfrc/0qZe9UCe6n9x73W7MGylqrhHYrmBVxj7/tZQMXZMXe3RKA98B9P4hfPiONftBMC7gXQJAV+VY4HeAjwcGsqFhTA957ML1wgaxoWFMCjgAJZlD//Y6j9qOBC7JyYA0POBMQmGGNMGMYQIY1AdSQgGdbfphhnR5whSUHGdbpAFddaphhTQ3YAjsHWJMBtqzOB9aEgC2m84I1GeDRf3GEGVZ1AOxpC3IvqHZlIGBwa2OGNSFgaGtChjU5YHDrYPZ7tRhgA8sLGdZCV+j1sA0uL2ZYCwM2xBqQzXlCwJoTM6xS8eu1JEmSJEmSJG32AioYHtEweQA9AAAAAElFTkSuQmCC";

const PATIENT = "Paciente Sintético Aprovado Um";
const OTHER_PATIENT = "Paciente Sintético Dois";
const meta = {
  patient: PATIENT,
  detail: "Documento fictício de teste de reimpressão",
  title: "Laudo Neuropediátrico",
  subtitle: "Avaliação neuropediátrica",
  releaseStatus: "definitive",
  releaseAcceptedAt: "2026-12-11T15:00:00.000Z",
};

// Texto aprovado fictício, longo o bastante para várias folhas, com
// marcadores únicos em ordem para provar fidelidade página a página.
const sections = Array.from({ length: 6 }, (_, i) =>
  `## Seção aprovada ${i + 1}\n\n` +
  `Marcador${i + 1}início ` +
  "Texto fictício aprovado que deve sair integral, na ordem, sem acréscimo nem omissão. ".repeat(18) +
  `Marcador${i + 1}fim.`,
);
const approvedMarkdown = sections.join("\n\n");

const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const generate = (md, m, a = assets) =>
  Buffer.from(createPantPdf(jsPDF, md, m, a).output("arraybuffer"));

// --- Reimpressão idêntica e hash registrado verificável -------------------
const first = generate(approvedMarkdown, meta);
const recordedHash = sha256(first); // como o manifesto grava pdf_sha256
await new Promise((resolve) => setTimeout(resolve, 1100)); // relógio anda
const reprint = generate(approvedMarkdown, meta);
assert.ok(first.equals(reprint), "reimpressão do mesmo documento aprovado deve ser byte a byte idêntica");
assert.equal(sha256(reprint), recordedHash, "SHA-256 registrado deve conferir na reimpressão");

const draftMeta = { ...meta, releaseStatus: "draft", releaseAcceptedAt: null };
assert.ok(
  generate(approvedMarkdown, draftMeta).equals(generate(approvedMarkdown, draftMeta)),
  "rascunho também é reproduzível: hash do rascunho revisado não muda ao regerar",
);

// Um dispositivo no UTC e outro no Recife devem produzir o mesmo arquivo.
const previousTimezone = process.env.TZ;
const timezoneCases = [
  ["definitiva", meta, "D:20261211150000-00'00'"],
  ["rascunho", draftMeta, "D:20200101000000-00'00'"],
  ["definitiva com aceite futuro", { ...meta, releaseAcceptedAt: "2038-01-01T01:30:00.000Z" }, "D:20380101013000-00'00'"],
];
const renderInTimezone = (timezone, expectedOffset) => {
  process.env.TZ = timezone;
  assert.equal(new Date(meta.releaseAcceptedAt).getTimezoneOffset(), expectedOffset);
  return timezoneCases.map(([, metadata]) => generate("## Documento sintético", metadata));
};
try {
  const utc = renderInTimezone("UTC", 0);
  const recife = renderInTimezone("America/Recife", 180);
  const creation = (bytes) => bytes.toString("latin1").match(/\/CreationDate \(([^)]+)\)/)?.[1];
  for (const [i, [status, , expectedCreation]] of timezoneCases.entries()) {
    assert.ok(
      utc[i].equals(recife[i]),
      `Reimpressão ${status} entre fusos mudou os bytes: UTC ${creation(utc[i])} (${sha256(utc[i])}) / Recife ${creation(recife[i])} (${sha256(recife[i])})`,
    );
    assert.equal(creation(utc[i]), expectedCreation, `CreationDate deve preservar o instante UTC: ${status}`);
  }
} finally {
  if (previousTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = previousTimezone;
}
console.log("Reimpressão idêntica entre UTC e America/Recife: OK");

// Qualquer mudança de identidade muda o hash: outro paciente, uma palavra,
// outro status ou outro instante de aceite nunca reaproveitam o registro.
assert.notEqual(sha256(generate(approvedMarkdown, { ...meta, patient: OTHER_PATIENT })), recordedHash,
  "outro paciente gera outro documento e outro hash");
assert.notEqual(sha256(generate(approvedMarkdown.replace("integral", "parcial"), meta)), recordedHash,
  "uma palavra alterada invalida o hash registrado");
assert.notEqual(sha256(generate(approvedMarkdown, draftMeta)), recordedHash,
  "rascunho e definitiva são documentos distintos");
assert.notEqual(
  sha256(generate(approvedMarkdown, { ...meta, releaseAcceptedAt: "2026-12-11T16:00:00.000Z" })),
  recordedHash,
  "outro aceite médico é outro ato e outro hash",
);
console.log("Reimpressão idêntica e SHA-256 registrado verificável: OK");

// --- Fidelidade página a página e isolamento de paciente ------------------
function recording() {
  const instances = [];
  function Pdf(...args) {
    const pdf = new jsPDF(...args);
    const record = { texts: [], images: [] };
    const text = pdf.text.bind(pdf);
    pdf.text = (t, x, y, o) => {
      record.texts.push({
        text: Array.isArray(t) ? t.join(" ") : String(t),
        page: pdf.getCurrentPageInfo().pageNumber,
      });
      return text(t, x, y, o);
    };
    const addImage = pdf.addImage.bind(pdf);
    pdf.addImage = (...a) => {
      record.images.push({ alias: a[6], page: pdf.getCurrentPageInfo().pageNumber });
      return addImage(...a);
    };
    instances.push(record);
    return pdf;
  }
  return { Pdf, last: () => instances.at(-1) };
}

const rec = recording();
const doc = createPantPdf(rec.Pdf, approvedMarkdown, meta, assets);
const drawn = rec.last();
const pageCount = doc.getNumberOfPages();
assert.ok(pageCount >= 4, `documento aprovado pagina (obtido ${pageCount})`);

// Capa identifica o paciente certo; nenhuma folha cita outro paciente.
const coverText = drawn.texts.filter((t) => t.page === 1).map((t) => t.text).join(" ");
assert.ok(coverText.includes(PATIENT), "capa traz o paciente do documento aprovado");
assert.ok(!drawn.texts.some((t) => t.text.includes(OTHER_PATIENT)),
  "nenhuma página pode conter outro paciente");
for (let page = 2; page <= pageCount; page++) {
  const pageText = drawn.texts.filter((t) => t.page === page).map((t) => t.text).join(" ");
  assert.ok(pageText.includes(PATIENT), `rodapé da folha ${page} identifica o paciente`);
  assert.ok(pageText.includes(`fl. ${page - 1} de ${pageCount - 1}`), `folha ${page} numerada`);
}

// Todas as palavras aprovadas, na ordem, nas folhas de conteúdo
// (subsequência: numerais de seção e rodapés são acréscimos do template).
const approvedWords = approvedMarkdown
  .replace(/^#{1,6}\s+/gm, "")
  .split(/\s+/)
  .filter(Boolean);
const drawnWords = drawn.texts
  .filter((t) => t.page >= 2)
  .flatMap((t) => t.text.split(/\s+/))
  .filter(Boolean);
let cursor = 0;
for (const word of drawnWords) {
  if (word === approvedWords[cursor]) cursor++;
}
assert.equal(cursor, approvedWords.length,
  `todas as ${approvedWords.length} palavras aprovadas presentes e em ordem (casaram ${cursor})`);

// Marcadores de início/fim de cada seção em páginas não decrescentes.
const markerPages = [];
for (let i = 1; i <= 6; i++) {
  for (const suffix of ["início", "fim"]) {
    const hit = drawn.texts.find((t) => t.text.includes(`Marcador${i}${suffix}`));
    assert.ok(hit, `marcador ${i}${suffix} presente`);
    markerPages.push(hit.page);
  }
}
assert.deepEqual(markerPages, [...markerPages].sort((a, b) => a - b),
  "seções avançam página a página, sem retorno nem salto de ordem");
console.log("Fidelidade página a página e isolamento de paciente: OK");

// --- Sem assinatura automática ---------------------------------------------
const draftRec = recording();
createPantPdf(draftRec.Pdf, approvedMarkdown, draftMeta, { ...assets, signature: syntheticSignature });
assert.equal(draftRec.last().images.filter((i) => i.alias === "assinatura").length, 0,
  "rascunho nunca recebe assinatura, mesmo com imagem disponível");
assert.equal(drawn.images.filter((i) => i.alias === "assinatura").length, 0,
  "definitiva sem assinatura cadastrada não inventa imagem: sai a linha para caneta");
console.log("Sem assinatura automática em rascunho nem definitiva sem cadastro: OK");
