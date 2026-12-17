# BLOCKED_EXTERNAL — workflow da coleta diária de Novidades

**Data:** 2026-12-17 · **Frente:** Novidades em Neuropediatria (PR da branch
`feat/novidades-neuropediatria-pubmed`)

## Sistema e permissão exata necessária

- **Sistema:** GitHub (arquivos em `.github/workflows/`).
- **Bloqueio:** a integração GitHub usada pelo agente (GitHub App via MCP)
  recebe `403 Resource not accessible by integration` ao criar
  `.github/workflows/novidades-neuropediatria.yml`, tanto pela Contents API
  (`create_or_update_file`) quanto pela Git Data API (`push_files`/trees).
  A integração não tem a permissão **Workflows** (somente leitura/escrita de
  conteúdo comum). Todos os demais arquivos da funcionalidade foram
  publicados e conferidos byte a byte.

## Ação que falta

Adicionar o arquivo `.github/workflows/novidades-neuropediatria.yml` ao
repositório por um canal com permissão de workflows — qualquer um:

1. `git push` local autenticado da branch `feat/novidades-neuropediatria-pubmed`
   (o arquivo já existe no commit local desta branch); ou
2. Interface web do GitHub: "Add file → Create new file" na branch, colando o
   conteúdo abaixo; ou
3. Conceder a permissão de workflows à integração e republicar.

## Conteúdo integral do arquivo a adicionar

```yaml
name: Novidades em Neuropediatria — coleta diária PubMed

on:
  schedule:
    # 06:00 em Petrolina/Recife (UTC-3, sem horário de verão) = 09:00 UTC.
    - cron: "0 9 * * *"
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: novidades-neuropediatria
  cancel-in-progress: false

jobs:
  coletar:
    runs-on: ubuntu-latest
    name: Buscar, traduzir e publicar novidades
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version: 24

      - uses: actions/setup-python@v6
        with:
          python-version: "3.12"

      - name: Instalar Argos Translate (tradutor offline gratuito)
        continue-on-error: true
        run: |
          pip install --quiet argostranslate
          python3 scripts/novidades/argos_setup.py

      - name: Coletar artigos do PubMed e traduzir
        env:
          NOVIDADES_ARGOS: "1"
          NCBI_API_KEY: ${{ secrets.NCBI_API_KEY }}
        run: node scripts/novidades/fetch-novidades.mjs

      - name: Publicar JSON atualizado (somente se mudou)
        run: |
          if git diff --quiet -- client/public/data/novidades.json; then
            echo "Sem novidades hoje: JSON inalterado."
            exit 0
          fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add client/public/data/novidades.json
          git commit -m "chore(novidades): coleta diária do PubMed ($(date -u +%F))"
          git push
```

## Risco de não executar

A página `/novidades-neuropediatria`, o coletor
(`node scripts/novidades/fetch-novidades.mjs`) e o JSON inicial com 15
artigos reais traduzidos já funcionam sem o workflow. O que fica inativo é
apenas a **automação diária**: sem o arquivo, o JSON não se atualiza sozinho
(pode ser atualizado manualmente rodando o coletor e commitando o JSON).

## Como verificar a conclusão

1. `.github/workflows/novidades-neuropediatria.yml` existe na `main`;
2. A aba **Actions** mostra o workflow "Novidades em Neuropediatria —
   coleta diária PubMed";
3. Um disparo manual (`workflow_dispatch`) termina verde e, havendo artigos
   novos, gera commit `chore(novidades): coleta diária do PubMed (…)` em
   `client/public/data/novidades.json`.
