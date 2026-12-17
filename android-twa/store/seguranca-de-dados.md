# Segurança de dados (Data safety) — respostas item a item pelo comportamento real

> Preparado em 2026-12-12 a partir do código da main (`a3a20372`). É a base
> para preencher o formulário do Play Console; **não é declaração de
> conformidade** e cada item marcado **[confirmar]** precisa da confirmação do
> Dr. Jadson (e, onde indicado, da revisão jurídica) antes do envio. Se o
> comportamento mudar, este documento muda antes do formulário.
>
> Definições do Play usadas aqui: **coletado** = sai do aparelho para o
> servidor; **compartilhado** = transferido a terceiro para uso dele.
> Transferência a fornecedor que processa só em nome do NeuroPed
> (hospedagem, e-mail transacional, cobrança) conta como coleta, não como
> compartilhamento — desde que o contrato com o fornecedor diga isso
> **[confirmar contratos]**.

## Respostas gerais do formulário

| Pergunta | Resposta | Evidência |
|---|---|---|
| Coleta ou compartilha algum dado exigido? | **Sim, coleta** | Conta, agenda e prontuário no servidor (Cloudflare Pages + D1) |
| Dados cifrados em trânsito? | **Sim** (HTTPS/TLS) | Produção só HTTPS; TWA só abre o host verificado |
| Dados cifrados em repouso? | **Sim, parcialmente por desenho**: contato/agenda e dados clínicos cifrados na aplicação antes de gravar; senha só como hash; exportações LGPD cifradas no R2 | `shared/legal.ts` §2/§5; `functions/api/live/governance/_artifactStore.ts` |
| Usuário pode pedir exclusão dos dados? | **Em implementação — não declarar até provar**: página pública `/exclusao-de-conta` + solicitação autenticada estão no PR #1744, ainda aberto e não mergeado nesta main | PR #1744; checklist §4 |
| Revisão de segurança independente? | **Não declarar** (nenhuma provada) | — |
| Anúncios / SDK de anúncios? | **Não** | Nenhum SDK de anúncio/analytics nas dependências |
| Analytics de terceiros? | **Não** (sem GA, Firebase Analytics, Sentry, PostHog etc.) | `package.json` |

## Item a item (categorias do Play)

Legenda: **C** = coletado · **S** = compartilhado · **—** = não.
Finalidades do Play: *funcionalidade do app*, *gestão de conta*,
*comunicação*, *segurança/prevenção de fraude*.

### Localização
| Tipo | C/S | Observação |
|---|---|---|
| Precisa / aproximada | — / — | Nenhum uso de geolocalização no código; TWA não pede a permissão |

### Informações pessoais
| Tipo | C/S | Obrigatório? | Finalidade | Evidência |
|---|---|---|---|---|
| Nome | C | Sim (conta); contato/lista de espera informa nome da criança e do responsável | Funcionalidade, gestão de conta, comunicação | `functions/api/auth/signup.ts`; formulário público de contato |
| E-mail | C | Sim (conta) | Gestão de conta, comunicação (verificação, avisos) via Resend | signup + `_emailVerification.ts` |
| Telefone | C | No contato/lista de espera e na agenda | Comunicação operacional da recepção | `shared/legal.ts` §2 (cifrado) |
| Endereço | C **[confirmar]** | Só se a clínica preencher (cadastro da clínica/paciente) | Funcionalidade | `db/migrations/0019_saas_identity_settings.sql` |
| IDs de usuário | C | Sim | Gestão de conta, segurança (auditoria de quem fez o quê) | Sessão + trilha de auditoria metadata-only |
| Outras informações (data de nascimento da criança, responsável) | C | Conforme cadastro da clínica | Funcionalidade clínica | Prontuário/agenda |

### Informações financeiras
| Tipo | C/S | Observação |
|---|---|---|
| Histórico de compras | C | Assinatura da clínica (plano, situação de pagamento) |
| Informações de pagamento | C via fornecedor | Cobrança pelo **Asaas**; o app envia nome/e-mail do contratante (`functions/api/billing/checkout.ts`). Cartão não é digitado nem guardado no NeuroPed **[confirmar fluxo final do checkout]** |
| Outras informações financeiras | — | Sem crédito, empréstimo ou carteira no app |

### Saúde e condicionamento
| Tipo | C/S | Observação |
|---|---|---|
| Informações de saúde | **C** | Prontuário, escalas, questionários e documentos registrados pela clínica; cifrados e isolados por clínica. Finalidade: funcionalidade. Obrigatório para o atendimento registrado |
| Condicionamento físico | — | — |

### Mensagens
| Tipo | C/S | Observação |
|---|---|---|
| E-mails / SMS / MMS | — | O app não lê caixa de e-mail nem SMS do aparelho; e-mails transacionais são enviados pelo Resend |
| Outras mensagens no app | C **[confirmar]** | Comunicação operacional clínica↔família, se o canal estiver ativo para a família; declarar só o que estiver ligado na versão enviada |

### Fotos e vídeos
| Tipo | C/S | Observação |
|---|---|---|
| Vídeos | C, **opcional e com consentimento explícito** | Análise de vídeo observacional (OBS60) só com flags de ativação + aprovação de privacidade no servidor e consentimento no envio; destino: Google Gemini (`functions/api/integrations/obs60/_video.ts`). **[confirmar: flags ligadas ou não em produção; contrato/uso dos dados pelo Google — se o fornecedor puder usar para fins próprios, vira "compartilhado"]** |
| Fotos | C **[confirmar]** | Só se a clínica anexar foto ao registro; câmera do aparelho via navegador, sem permissão nova do TWA |
| Câmera ao vivo (laboratório de olhar) | — | A imagem é processada no aparelho; só números saem, nenhum quadro é gravado ou enviado (`client/src/features/eye-lab/source.ts`) **[confirmar se o módulo estará no app]** |

### Áudio
| Tipo | C/S | Observação |
|---|---|---|
| Gravações de voz/áudio | C, **opcional**, sem guardar o áudio | "Escuta": áudio vai ao servidor para transcrição (Cloudflare Workers AI), `audioStored: false`; o que fica é a transcrição/nota revisada (`functions/api/live/escuta/index.ts`). Microfone só com permissão do navegador, por ação da equipe |

### Arquivos e documentos
| Tipo | C/S | Observação |
|---|---|---|
| Arquivos e documentos | C | Documentos clínicos gerados (PDF) e exportação LGPD cifrada em bucket privado (R2) |

### Calendário
| Tipo | C/S | Observação |
|---|---|---|
| Eventos de calendário | C | Agenda da clínica operada pela recepção (não lê o calendário do aparelho). Contato/lista de espera **não** reserva horário |

### Contatos
| Tipo | C/S | Observação |
|---|---|---|
| Contatos do aparelho | — | Nenhum acesso à agenda de contatos |

### Atividade no app
| Tipo | C/S | Observação |
|---|---|---|
| Interações no app | C | Trilha de auditoria (quem fez qual ação e quando), sem copiar conteúdo clínico — finalidade: segurança |
| Histórico de busca no app | — **[confirmar]** | Sem registro de busca para analytics |
| Conteúdo gerado pelo usuário | C | Registros clínicos e respostas de questionários (já cobertos em saúde) |
| Outras ações | — | Sem analytics de produto |

### Navegação web
| Tipo | C/S | Observação |
|---|---|---|
| Histórico de navegação | — | — |

### Informações e desempenho do app
| Tipo | C/S | Observação |
|---|---|---|
| Registros de falha (crash) | — | Sem SDK de crash; erros ficam no servidor (Cloudflare) **[confirmar retenção de logs]** |
| Diagnósticos | C | Logs técnicos do servidor e limite de tentativas por IP **com hash** (`functions/api/auth/_rateLimit.ts`) — finalidade: segurança |
| Outro desempenho | — | — |

### IDs do dispositivo ou outros
| Tipo | C/S | Observação |
|---|---|---|
| ID do dispositivo / publicidade | — | Sem advertising ID, sem fingerprint de aparelho |
| IP | C (com hash no rate-limit) | Entra em "diagnósticos/segurança"; não é usado para rastrear entre apps |

## Fornecedores (processadores) citados

Cloudflare (hospedagem, D1, R2, Workers AI da escuta) · Resend (e-mail
transacional) · Asaas (cobrança) · Google Gemini (**somente** se a análise de
vídeo estiver ativada, com consentimento). WhatsApp aparece só como link de
contato da recepção — nenhum dado do app é enviado ao WhatsApp pelo sistema
**[confirmar se algum aviso automático estiver ligado]**.

## O que impede enviar o formulário hoje

1. Exclusão de conta ainda não mergeada/provada (PR #1744 aberto).
2. Política de privacidade em rascunho (`draft_pending_legal_review`).
3. Itens **[confirmar]** acima: contratos dos fornecedores, flags do vídeo
   com IA em produção, checkout Asaas, canal de mensagens da família, logs.
