// @ts-check
/**
 * Detector de mojibake: texto UTF-8 lido como Latin-1/Windows-1252 e regravado
 * (ex.: "\u00C3\u00A7" no lugar de "ç", "\u00E2\u20AC\u201D" no lugar de "—", "\u00F0" + três caracteres no
 * lugar de um emoji) e o caractere de substituição U+FFFD.
 *
 * Exige a sequência completa de continuação, para não acusar português
 * legítimo ("AVALIAÇÃO", "Ângulo") nem o "ð" do IPA. Os padrões usam escapes
 * \u, então nenhum arquivo que importe este módulo se acusa.
 */

// Caracteres que um byte de continuação UTF-8 (0x80–0xBF) vira ao ser lido
// como Latin-1 (U+0080–U+00BF) ou como Windows-1252 (letras e pontuação).
const CONTINUATION =
  "[\\u0080-\\u00BF\\u0152\\u0153\\u0160\\u0161\\u0178\\u017D\\u017E\\u0192\\u02C6\\u02DC" +
  "\\u2013\\u2014\\u2018-\\u201A\\u201C-\\u201E\\u2020-\\u2022\\u2026\\u2030\\u2039\\u203A\\u20AC\\u2122]";

export const MOJIBAKE = new RegExp(
  `[\\u00C2-\\u00DF]${CONTINUATION}|[\\u00E0-\\u00EF]${CONTINUATION}{2}|[\\u00F0-\\u00F4]${CONTINUATION}{3}|\\uFFFD`,
  "u",
);

/**
 * @param {string} text
 * @returns {{ line: number, sample: string }[]} uma ocorrência por linha afetada
 */
export function findMojibake(text) {
  /** @type {{ line: number, sample: string }[]} */
  const hits = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const match = MOJIBAKE.exec(line);
    if (match) {
      hits.push({
        line: index + 1,
        sample: JSON.stringify(line.slice(Math.max(0, match.index - 20), match.index + 24)),
      });
    }
  });
  return hits;
}
