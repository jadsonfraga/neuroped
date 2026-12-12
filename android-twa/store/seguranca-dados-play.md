# Formulário "Segurança dos dados" do Play — respostas a partir do código

> **Rascunho para o Dr. Jadson confirmar. Não é declaração enviada nem parecer
> jurídico.** Cada resposta cita de onde veio. O que não foi provado no código
> está como **A CONFIRMAR** e não deve ser marcado no Play Console até ser
> verificado. Estado em 2026-12-12, sobre a `main`.

## Regras usadas

- O app Android é uma TWA: abre o mesmo site. **Nenhuma coleta nova nasce no
  pacote Android**; tudo abaixo já acontece no web.
- No vocabulário do Play, fornecedor que processa dado **em nome** da clínica
  (hospedagem, e-mail, cobrança, transcrição) é **coleta**, não
  **compartilhamento**. Compartilhar é entregar a terceiro para uso próprio
  dele — nada encontrado nesse sentido.
- Nada de anúncio, venda de dado ou rastreamento de terceiros: busca por
  Google Analytics/gtag, Sentry, PostHog, Mixpanel, Amplitude, Hotjar,
  Clarity e Firebase no `client/` não achou nenhum SDK.

## Perguntas gerais

| Pergunta do Play | Resposta proposta | Fonte |
|---|---|---|
| O app coleta ou compartilha dados do usuário? | Sim, coleta | ver tabela abaixo |
| Os dados são criptografados em trânsito? | Sim | HTTPS obrigatório e HSTS em `client/public/_headers` |
| O usuário pode pedir exclusão dos dados? | Sim, **depois** do merge e deploy da #1744 | PR #1744 (exclusão de conta com página pública), ainda aberta |
| Revisão de segurança independente (MASA)? | Não | nenhuma auditoria externa registrada |
| App dirigido a crianças (Famílias)? | Não. Usuários são responsáveis e equipe; a criança usa só com mediação | ficha `ficha-loja-pt-br.md` |

## Tipos de dado

| Categoria do Play | Coletado? | Finalidade (termos do Play) | Obrigatório? | Fonte no código |
|---|---|---|---|---|
| Informações pessoais › Nome | Sim | Funcionalidade do app; Gerenciamento da conta | Sim | conta, cadastro de paciente, pedido de contato e lista de espera (`functions/api/public-booking.ts`, `functions/api/patients`) |
| Informações pessoais › E-mail | Sim | Funcionalidade; Conta; Comunicações | Sim | login e e-mails transacionais via Resend (`api.resend.com`) |
| Informações pessoais › Telefone | Sim | Funcionalidade; Comunicações | Opcional no contato | lista de espera/contato; envio por WhatsApp Cloud API (`functions/lib/whatsappDelivery.ts`) |
| Informações pessoais › Endereço | **A CONFIRMAR** | — | — | não verificado se o cadastro de paciente guarda endereço |
| Saúde e condicionamento › Informações de saúde | Sim | Funcionalidade do app | Sim para a equipe clínica | prontuário, escalas, documentos (`functions/api/patients`, `clinical-core`, `documents`) |
| Áudio › Gravações de voz | Sim, quando a Escuta Clínica é usada | Funcionalidade do app | Opcional | `client/src/lib/escutaRecorder.ts` → `functions/api/live/escuta` (Workers AI da Cloudflare); `ESCUTA_ENABLED = "true"` em `wrangler.toml` |
| Fotos e vídeos › Vídeos | **A CONFIRMAR** | Funcionalidade | Opcional | integração OBS-60 com Google (`functions/api/integrations/obs60/_video.ts`) só se ativada; não verificado se está ativa em produção |
| Arquivos e documentos | Sim | Funcionalidade do app | Opcional | documentos clínicos e anexos (`functions/api/documents`) |
| Informações financeiras › Pagamento | **A CONFIRMAR** | Funcionalidade (assinatura da clínica) | — | cobrança via Asaas (`api.asaas.com`); não verificado se algum dado de cartão passa pelo app ou só pela página do Asaas |
| Atividade no app › Interações | Sim | Segurança, prevenção a fraude e conformidade | Sim | trilha de auditoria (`functions/api/audit-log.ts`) |
| Informações e desempenho do app › Registros de falhas / Diagnóstico | **A CONFIRMAR** | Análise | — | `functions/api/_observability.ts`; conferir se guarda algo além de metadados técnicos |
| Localização, contatos, agenda do aparelho, mensagens, navegação web, IDs de publicidade | Não | — | — | nenhuma permissão nem SDK correspondente |

Para cada item "Sim": **processado de forma efêmera?** Não (fica guardado),
exceto o áudio da Escuta Clínica, cujo destino depois da transcrição está
**A CONFIRMAR** antes de responder.

## Declaração de apps de saúde (Health apps)

Funções a declarar, do que o app faz hoje: registro clínico pela equipe
(prontuário, escalas, documentos), comunicação operacional com as famílias,
questionários pedidos pela equipe. O app **não** diagnostica por conta
própria, **não** é dispositivo médico regulado e **não** reserva horário:
contato e lista de espera viram consulta só pela recepção.

## O que fecha este formulário

1. Merge e deploy da #1744 (exclusão de conta) com o link público provado.
2. Os quatro itens **A CONFIRMAR** verificados no código e em produção.
3. Política de privacidade final publicada (ver
   `privacidade-lacunas-e-minuta.md`), coerente com esta tabela.
4. Dr. Jadson confere e envia no Play Console — o envio é ato dele.
