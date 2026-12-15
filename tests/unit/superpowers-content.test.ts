import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { SUPERPOWERS_STATUS, SUPERPOWERS_TABS } from "../../shared/superpowers/catalog";
import { CONTENT_DIR, OUTPUT_FILE, readDocs, renderModule } from "../../scripts/superpowers/build-content.mjs";

const docs = readDocs() as Array<{ id: string; file: string; title: string; sha256: string; html: string }>;
const codeOf = (html: string) => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n");
const textOf = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ");

describe("Superpowers · catálogo e fonte", () => {
  it("catálogo tem dez abas e corresponde exatamente aos arquivos-fonte", () => {
    assert.equal(docs.length, 10);
    const tabIds = SUPERPOWERS_TABS.map((tab) => tab.id);
    assert.equal(new Set(tabIds).size, 10, "ids de aba únicos");
    assert.deepEqual([...tabIds].sort(), docs.map((doc) => doc.id).sort());
  });

  it("cada HTML-fonte tem título e sha256 de 64 caracteres", () => {
    for (const doc of docs) {
      assert.ok(doc.title.length > 0, doc.file);
      assert.match(doc.sha256, /^[0-9a-f]{64}$/, doc.file);
    }
  });

  it("o módulo gerado está em dia com os HTML-fonte", () => {
    assert.equal(readFileSync(OUTPUT_FILE, "utf8"), renderModule(docs));
  });

  it("o módulo gerado não embute digest literal (o audit de acesso reprova hashes de 64 hex em código)", () => {
    assert.doesNotMatch(readFileSync(OUTPUT_FILE, "utf8"), /["'][a-f0-9]{64}["']/);
  });

  it("o digest que a API calcula sobre o HTML coincide com os bytes do arquivo-fonte", () => {
    for (const doc of docs) {
      const fromFile = createHash("sha256").update(readFileSync(join(CONTENT_DIR, doc.file))).digest("hex");
      assert.equal(createHash("sha256").update(doc.html, "utf8").digest("hex"), fromFile, doc.file);
    }
  });

  it("o status declarado nas abas diz não validado, sem escore e sem QI", () => {
    assert.match(SUPERPOWERS_STATUS, /não validados/);
    assert.match(SUPERPOWERS_STATUS, /sem escore/);
    assert.match(SUPERPOWERS_STATUS, /não estima QI/);
  });
});

describe("Superpowers · conteúdo sem recursos externos", () => {
  const forbiddenLoads = [
    /<script\b[^>]*\bsrc\s*=/i,
    /<link\b/i,
    /<iframe\b/i,
    /<embed\b|<object\b/i,
    /<base\b/i,
    /<form\b/i,
    /<img\b[^>]*\bsrc\s*=\s*["']?(?:https?:|\/\/)/i,
    /url\(\s*["']?(?:https?:|\/\/)/i,
    /@import/i,
    /http-equiv\s*=\s*["']?refresh/i,
  ];
  for (const doc of docs) {
    it(`${doc.file}: não carrega nada de fora do próprio documento`, () => {
      for (const pattern of forbiddenLoads) assert.doesNotMatch(doc.html, pattern, `${doc.file}: ${pattern}`);
    });
    it(`${doc.file}: todo link externo abre em nova aba`, () => {
      for (const [anchor] of doc.html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']https?:[^>]*>/gi)) {
        assert.match(anchor, /\btarget\s*=\s*["']_blank["']/i, anchor);
      }
    });
  }
});

describe("Superpowers · código sem rede, armazenamento, tempo ou pontuação", () => {
  const forbiddenApis = [
    /\bfetch\s*\(/,
    /XMLHttpRequest|WebSocket|sendBeacon|EventSource/,
    /\blocalStorage\b|\bsessionStorage\b|indexedDB|document\.cookie/,
    /\bsetTimeout\s*\(|\bsetInterval\s*\(|requestAnimationFrame|performance\.now|Date\.now\s*\(|new Date\b/,
    /\beval\s*\(|new Function\s*\(|importScripts|postMessage\s*\(/,
  ];
  // Mecânica real de pontuação ou retorno de acerto/erro. Frases negativas do próprio
  // roteiro ("sem escore", "não é um escore") são regras, não mecânica, e não contam.
  const scoringOrFeedback: RegExp[] = [
    /\b(?:score|points|pontos|pontuação|pontuacao)\s*(?:\+=|-=|=|\+\+)/i,
    /\b(?:parabéns|parabens|muito bem|bom trabalho|você acertou|voce acertou|resposta (?:certa|errada))\b/i,
    /\b(?:certo|errado|incorreto|correto)!/i,
    // 🏅 não entra: é ícone de tema ("Esporte da turma"), não recompensa.
    /[⭐★☆🏆🥇🥈🥉🎖]/u,
  ];
  for (const doc of docs) {
    it(`${doc.file}: sem API de rede, armazenamento, cronômetro ou avaliação dinâmica`, () => {
      const code = codeOf(doc.html);
      for (const pattern of forbiddenApis) assert.doesNotMatch(code, pattern, `${doc.file}: ${pattern}`);
    });
    it(`${doc.file}: sem mecânica de pontuação nem retorno de acerto ou erro no código`, () => {
      for (const pattern of scoringOrFeedback) assert.doesNotMatch(codeOf(doc.html), pattern, `${doc.file}: ${pattern}`);
    });
  }
});

describe("Superpowers · requisitos por tipo de roteiro", () => {
  for (const doc of docs.filter((item) => item.id.startsWith("trilha-"))) {
    it(`${doc.file}: campos de família e de escola`, () => {
      assert.match(textOf(doc.html), /Família/);
      assert.match(textOf(doc.html), /Escola/);
    });
  }
  for (const doc of docs.filter((item) => !item.id.startsWith("trilha-"))) {
    it(`${doc.file}: declara que não estima QI nem inteligência geral`, () => {
      // O aviso costuma ser renderizado por JS: lê-se texto visível e código.
      const visible = `${textOf(doc.html)} ${codeOf(doc.html)}`;
      assert.match(visible, /(?:sem|não)[^.]{0,120}\bQI\b|\bQI\b[^.]{0,80}\bnão\b/i);
    });
  }
  for (const doc of docs) {
    it(`${doc.file}: instrumentos licenciados só aparecem como referência ou limite, não como tarefa ou escore`, () => {
      // Heurística sobre o texto visível: cada menção, com limite de palavra, precisa estar perto de
      // marcador de limite ou referência. Comentários de código ficam fora. A leitura humana do
      // conteúdo está em docs/superpowers/SUPERPOWERS_V1.md.
      const visible = textOf(doc.html);
      for (const match of visible.matchAll(/\b(?:ADOS|WISC|SON-?R|NEUPSILIN)\b/g)) {
        const index = match.index ?? 0;
        const around = visible.slice(Math.max(0, index - 240), index + 240);
        assert.match(
          around,
          /não|referênc|metodológ|faixa oficial|sem correspondência/i,
          `${doc.file}: ${match[0]} sem marcador de referência ou limite`,
        );
      }
    });
  }
});

describe("Superpowers · padrão de fases Preparar · Mostrar · Registrar", () => {
  const phasesOf = (html: string) =>
    [...html.matchAll(/<section\b[^>]*\bdata-phase="([a-z]+)"/g)].map((m) => m[1]);
  for (const doc of docs) {
    it(`${doc.file}: navegação de fases presente, completa e na ordem da sessão`, () => {
      assert.match(doc.html, /<nav class="phases" aria-label="Fases da sessão">/, doc.file);
      for (const phase of ["preparar", "mostrar", "registrar"]) {
        assert.match(doc.html, new RegExp(`data-phase-target="${phase}"`), `${doc.file}: botão ${phase}`);
      }
      const order = phasesOf(doc.html);
      assert.ok(order.length >= 3, `${doc.file}: seções marcadas por fase`);
      assert.deepEqual(
        [...new Set(order)],
        ["preparar", "mostrar", "registrar"],
        `${doc.file}: fases fora de ordem ou ausentes: ${order.join(",")}`,
      );
      assert.match(codeOf(doc.html), /data-phase-target/, `${doc.file}: lógica das fases`);
    });
  }
});

describe("Superpowers · diferenças entre as cinco edições da Trilha", () => {
  const editionSummaries = {
    "trilha-observacao-6-a-12": "conduzir diretamente as oito estações",
    "trilha-observacao-6-a-12-v2": "alternar entre a apresentação à criança e o registro profissional",
    "trilha-observacao-6-a-12-v3": "ver um percurso e experimentar a mecânica",
    "trilha-observacao-6-a-12-v4": "objetivo, como apresentar e o limite",
    "trilha-observacao-6-a-12-v5": "cenário e a leitura separada das observações espontâneas",
  } as const;
  for (const [id, phrase] of Object.entries(editionSummaries)) {
    it(`${id}: explica a diferença operacional e quando escolher a edição`, () => {
      const doc = docs.find((item) => item.id === id);
      assert.ok(doc, `${id}: fonte ausente`);
      assert.match(doc.html, /data-superpowers-edition-summary/);
      assert.match(textOf(doc.html), new RegExp(phrase, "i"));
    });
  }
});
