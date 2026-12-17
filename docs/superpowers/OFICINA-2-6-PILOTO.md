# Oficina de Descobertas 2–6 · piloto de aplicação

Piloto da aba **Oficina de Descobertas 2–6** (rota `/superpowers-oficina-descobertas-2-6`, fonte `shared/superpowers/content/Oficina-de-Descobertas-2-a-6.html`). Dados sintéticos apenas.

Base: PR #1873 (head `250e12b`). Esta mudança empilha sobre ela e só deve ir para `main` depois que a #1873 for mesclada e a base for ajustada.

## O que muda para a aplicadora

1. **Preparar.** Código local opcional. Idade opcional, em meses (24–83). Idade preenchida e inválida bloqueia apresentar e registrar, com correção pedida antes de qualquer registro. A faixa não muda sozinha enquanto a idade estiver inválida. Antes de apresentar, a tela mostra faixa, material, modo de resposta, pausa e uma frase sobre o que será observado. O guia "Como aplicar" fica completo e visível.
2. **Mostrar à criança.** Uma instrução por vez. "Ouvir a instrução" toca o texto aprovado quando o aparelho tem síntese de voz; sem ela, o botão some e o texto continua na tela. Pausa oculta a atividade e guarda a escolha; continuar volta à mesma etapa. "Voltar à aplicadora", "Encerrar missão" e "Ocultar modelo" exigem segurar por 1 s com mouse ou toque; com teclado, Enter ou Espaço agem direto.
3. **Registrar.** Campos faltantes aparecem em uma única leitura, em `#warn`. Rascunho, tentativa registrada, recusa ou pausa, sem oportunidade e não observada são contados separadamente. Trocar de faixa com rascunho não move o rascunho para outra missão. O resumo mostra só o registrado e o apoio usado.
4. **Saída.** Ao segurar o botão, a dica aparece fixa e não desloca o botão (antes, o texto inline empurrava o botão e o toque não disparava). Ao lado da saída, o texto diz o que se perde ao sair ou recarregar: nada é guardado fora da tela.

## Como ficou protegido

- Conteúdo clínico (arte vetorial, guia "Como aplicar" e decodificação) é copiado byte a byte da fonte. Os três blocos têm SHA-256 verificado em `tests/unit/superpowers-oficina-piloto-content.test.ts` e registrado em `docs/audits/atividades-guiadas.sha256`.
- Testes proíbem rede, armazenamento local, cookies e scripts externos na página.
- O guard compartilhado da moldura (`frameProtocol.ts`) ganhou um opt-in: um botão com `data-adult-hold="verbo"` exige segurar e diz o verbo na dica. Os outros nove roteiros não têm esse atributo e continuam com a dica "para voltar", como antes.

## Evidência local (estado do commit)

| Comando | Resultado |
|---|---|
| `npm run superpowers:build` | exit 0 |
| `npm run superpowers:check` | exit 0 |
| `npm run test:superpowers` | exit 0, 105 testes passam |
| `npm run test:e2e:superpowers` | exit 0: 10 abas com resumo verificado; piloto com 14 cenários sintéticos |
| `npm run check`, `npm run check:functions`, `npm run lint` | exit 0 |

Cenários do piloto (sintéticos, todas as requisições abortadas): primeira missão sem explicação; saída por toque exige segurar, teclado sai direto; idade vazia, válida, nos limites e frações; idade inválida bloqueia sem trocar a faixa; rascunho acompanha a missão; campos faltantes numa leitura; recusa e sem oportunidade separadas; pausa, retorno e recomeçar; encerrar com fechamento e próxima apresentação limpa; cópia manual sem permissão só seleciona; limpeza com cancelar e confirmar; sem fala; sem rolagem horizontal em 390, 768 e 320 px; a tela da criança não tem notas, histórico nem ação de registro.

Capturas (390 px, 2x) de três momentos, antes (#1873) e depois: idade inválida; criança em pausa segurando a saída; registro com campos faltantes e resumo. Ficam na sessão, não no repositório.

## Roteiro de teste para equipe (ainda não feito)

Objetivo: uma aplicadora que nunca viu a tela abre a Oficina 2–6, prepara, apresenta, pausa, retoma e registra sem ajuda de engenharia. Meta: primeira instrução à criança em até 1 minuto.

1. Usar tablet e telefone, com código sintético (ex.: `SINT-01`). Não usar nome, data de nascimento nem prontuário.
2. Cronometrar desde abrir a aba até a primeira instrução exibida à criança.
3. Preparar: informar idade sintética, conferir faixa, material, modo de resposta e pausa.
4. Escolher a missão 1, apresentar, deixar a criança responder por toque, gesto ou apontar.
5. Pausar, conferir que a etapa se mantém, retomar.
6. Registrar uma tentativa com faltantes (ver a leitura única), depois corrigir e registrar. Conferir o resumo.
7. Sair segurando o botão; conferir a dica e o texto ao lado da saída.
8. Anotar: tempo até a primeira instrução; pausas de mais de 10 s sem saber o próximo passo; número de pedidos de ajuda; qualquer ação feita por engano.

Este teste não aprova a ferramenta. Equipe clínica e criança reais exigem o protocolo do serviço, fora deste piloto.

## Propostas clínicas (não ativadas)

Nenhuma mudança que altere o que a tarefa observa foi feita. Os pontos abaixo são onde uma mudança futura teria efeito observacional e exigem aprovação específica:

- **Texto da instrução.** Qualquer simplificação de frase de missão muda o que a criança recebe. Hoje o áudio lê só o texto aprovado.
- **Demonstração de solução.** Modelo visível na apresentação e a etapa "ocultar modelo" fazem parte da tarefa. Não foram alterados.
- **Narração de estímulo.** Hoje não há narração de cartões ou peças. Incluir isso mudaria o que a criança percebe.
- **Ordem dos itens.** A ordem de escolha vem do conteúdo aprovado. Não há embaralhamento.
- **Ilustrações.** Os SVGs do bloco de arte são os aprovados. Trocar qualquer um exige revisão.

## Pendências de decisão (do usuário)

- Revisão clínica do responsável técnico dos dez roteiros (pendência já registrada em `docs/superpowers/SUPERPOWERS_V1.md`).
- Referências comerciais e instrumentos, como editoras, WISC‑V, NEUPSILIN‑Inf e ADOS‑2 (pendência 6 do mesmo arquivo). Não foram alteradas.
- Subtítulo "6 a 17 anos" duplicado (aba 6–17; não é desta PR).
- Gravação no prontuário e acesso de reader: não decididos.
- Foco sem ativação do usuário na moldura: não decidido.

## Rollback

Reverter o commit desta PR restaura a Oficina 2–6 da #1873. Como o conteúdo clínico não muda, a reversão não altera nenhuma resposta clínica. O opt-in `data-adult-hold` não afeta outras abas.

## Limites desta entrega

- Só testes sintéticos e navegador automatizado. Não há teste com aplicadora real, nem com criança, nem aprovação de equipe.
- Visual revisado em 390 px. Tablet verificado só por sobreposição e rolagem nos testes; revisão visual de tablet pela equipe está pendente.
- As outras nove abas não foram alteradas nesta PR (ver `docs/superpowers/MATRIZ-DEZ-ABAS.md`).
