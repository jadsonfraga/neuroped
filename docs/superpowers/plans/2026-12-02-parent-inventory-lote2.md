# Segundo lote parental e seleção por situação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Expandir o banco autoral de revisão sem promover rascunhos à tomada de decisão clínica.

**Architecture:** Preservar o catálogo e o pódio clínico; manter registros autorais no mesmo banco de revisão, com seletor estrito por sinais escolhidos, intenção e contexto. Navegação e prévia reutilizam a aba existente.

**Acceptance sequence**
- [x] Medir seleção anterior com casos fixos de sinônimos, sinais distintos, contexto, idade, respondente e ausência de cobertura.
- [x] Auditar o catálogo e o lote 1 contra novos itens, armazenar proveniência e exclusões.
- [x] Implementar seleção estrita com justificativas e teto de perguntas no banco de revisão.
- [x] Executar testes, build e cenário Chromium com dados sintéticos; registrar resultados e rollback.
