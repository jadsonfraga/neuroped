# Exceção temporária de auditoria — GHSA-fc5q-39xc-vjpf (picomatch)

- **Data da decisão:** 17/11/2026, pelo responsável pelo repositório.
- **Validade:** até 01/12/2026 (`expiresOn: "2026-12-01"` em `scripts/guards/npm-audit-gate.mjs`). Vencida, o portão volta a bloquear a CI e o deploy.
- **Escopo:** somente o advisory `GHSA-fc5q-39xc-vjpf` no pacote `picomatch`. Pacotes que só herdam a falha (anymatch, chokidar, micromatch, fast-glob, readdirp, fdir, tinyglobby, sucrase, tailwindcss, vite, @vitejs/plugin-react, @typescript-eslint/typescript-estree) passam por herança transitiva, conforme a regra já existente do portão. Qualquer outro advisory high/critical continua bloqueando.

## Motivo

O advisory (ReDoS por extglobs repetidos, severidade high) atinge todas as versões publicadas do `picomatch` (≤ 4.0.7); `npm audit` informa `fixAvailable: false`. Sem exceção, o portão `npm-audit-gate` bloqueia toda a CI e o passo de deploy de `deploy-cloudflare.yml` para qualquer commit da `main`.

## Exposição analisada

- `picomatch` 2.3.2 / 4.0.4 / 4.0.7 entra apenas por ferramentas de build e desenvolvimento: Tailwind (chokidar, micromatch, sucrase/tinyglobby), Vite (tinyglobby), ESLint (`@typescript-eslint/typescript-estree`).
- Ausente do bundle publicado (`dist/public/assets`, verificado por busca) e não importado por `functions/`, `server/`, `shared/` ou `client/src`.
- Os padrões de glob avaliados vêm da configuração do próprio repositório (conteúdo do Tailwind, Vite, ESLint), não de entrada de usuário. O ReDoS exige padrão controlado por atacante.

## Saída

Remover a entrada da allowlist e o teste que a fixa assim que houver versão corrigida do `picomatch` (atualizar o lockfile) ou, no mais tardar, rever a decisão em 01/12/2026.

## Verificação

`node scripts/guards/npm-audit-gate.mjs` → "nenhuma vulnerabilidade high/critical fora da allowlist ativa" com a exceção listada; `node --test tests/unit/npm-audit-gate.test.mjs` verde.

## Encerramento (16/12/2026)

- A exceção venceu em 01/12/2026 sem renovação; desde então ela não estava ativa no portão.
- Em 16/12/2026, com o lockfile inalterado (`picomatch` 2.3.2 / 4.0.4 / 4.0.7; 4.0.7 continua sendo a última versão publicada), `npm audit --json` não reporta mais o advisory `GHSA-fc5q-39xc-vjpf` nem nenhuma vulnerabilidade em `picomatch` (contagem: high 0, critical 0, moderate 9). O portão passa sem exceção.
- A consulta em lote de advisories do registro npm (`POST /-/npm/v1/security/advisories/bulk` com `picomatch` 2.3.2, 4.0.4 e 4.0.7) retornou vazio. O registro do advisory no GitHub não pôde ser consultado a partir desta sessão (acesso à API restrito ao repositório); a conclusão se apoia nessas duas fontes do npm.
- Ação: entrada removida da allowlist de `scripts/guards/npm-audit-gate.mjs` (allowlist vazia) e o teste `tests/unit/npm-audit-gate.test.mjs` passou a exigir allowlist vazia. Se o advisory voltar a ser reportado, o portão bloqueia de novo e uma nova exceção exige nova decisão registrada.
