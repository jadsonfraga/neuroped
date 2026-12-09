/**
 * Leitura do arquivo `_headers` do Cloudflare Pages pelo servidor de auditoria
 * (opt-in: startStaticServer(..., { emulateHeaders: true })).
 *
 * Semântica adotada: as regras cujo caminho casa com a URL são aplicadas em
 * ordem; `Nome: valor` define o cabeçalho e `! Nome` o remove. Esta é uma leitura
 * local do arquivo; o comportamento real da borda de produção só se confirma no
 * domínio publicado após deploy.
 */

/** @param {string} text @returns {{path: string, operations: Array<{unset?: string, name?: string, value?: string}>}[]} */
export function parseHeadersFile(text) {
  /** @type {{path: string, operations: Array<{unset?: string, name?: string, value?: string}>}[]} */
  const rules = [];
  /** @type {{path: string, operations: Array<{unset?: string, name?: string, value?: string}>} | null} */
  let current = null;
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = { path: raw.trim(), operations: [] };
      rules.push(current);
      continue;
    }
    if (!current) continue;
    const line = raw.trim();
    if (line.startsWith("!")) {
      current.operations.push({ unset: line.slice(1).trim().toLowerCase() });
      continue;
    }
    const colon = line.indexOf(":");
    if (colon > 0) {
      current.operations.push({ name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() });
    }
  }
  return rules;
}

/** @param {string} pattern @param {string} pathname */
export function pathMatches(pattern, pathname) {
  if (pattern === "/*") return true;
  if (pattern.endsWith("/*")) return pathname.startsWith(pattern.slice(0, -1));
  return pathname === pattern;
}

/**
 * @param {ReturnType<typeof parseHeadersFile>} rules
 * @param {string} pathname
 * @returns {Map<string, string>} nomes em minúsculas → valores
 */
export function headersForPath(rules, pathname) {
  /** @type {Map<string, string>} */
  const headers = new Map();
  for (const rule of rules) {
    if (!pathMatches(rule.path, pathname)) continue;
    for (const operation of rule.operations) {
      if (operation.unset !== undefined) headers.delete(operation.unset);
      else if (operation.name !== undefined && operation.value !== undefined) {
        headers.set(operation.name.toLowerCase(), operation.value);
      }
    }
  }
  return headers;
}
