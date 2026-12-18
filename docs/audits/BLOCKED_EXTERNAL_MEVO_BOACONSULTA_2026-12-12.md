# Substituição do BoaConsulta: dossiê de decisão

Estado em 12/12/2026: **NO-GO**. Repositório identificado: [`jadsonfraga/neuroped`](https://github.com/jadsonfraga/neuroped), `main` em `9ef9142fd12c2f3531059953b429ba850fb9baf1`. A auditoria abaixo é de código e documentos lidos pela conexão GitHub. O clone local falhou porque o proxy deste ambiente não respondeu; portanto os testes não foram reproduzidos nesta tarefa. Não houve acesso à Mevo, sandbox, BoaConsulta, D1 de produção ou farmácia; não há prescrição, paridade funcional ou recuperação de produção comprovadas.

## Achados no NeuroPed

| Tema | O que o repositório permite afirmar | Limite para o GO |
|---|---|---|
| Backend canônico | [`AGENTS.md`](https://github.com/jadsonfraga/neuroped/blob/main/AGENTS.md) define Cloudflare Pages Functions + D1 como autoridade; Express é adaptador local. [`wrangler.toml`](https://github.com/jadsonfraga/neuroped/blob/main/wrangler.toml) declara o binding `DB` para `neuroped-db` e `CLINICAL_LIVE_ENABLED=true`. | Declaração de configuração não prova SHA implantado, chave clínica presente ou escrita real na base de produção. |
| Pacientes LIVE | [`functions/api/live/patients/index.ts`](https://github.com/jadsonfraga/neuroped/blob/main/functions/api/live/patients/index.ts) exige autenticação, associação à clínica, permissão clínica e entitlement; consulta D1 com `clinic_id` no SQL e descriptografa o perfil. | Exige teste de gravação e releitura no ambiente candidato, com paciente sintético e sem PHI. |
| Cifragem | [`functions/api/tenant/_crypto.ts`](https://github.com/jadsonfraga/neuroped/blob/main/functions/api/tenant/_crypto.ts) implementa AES-256-GCM via Web Crypto, chave por clínica derivada com HKDF, AAD com clínica/finalidade, IDs de chave atual/anterior e índice HMAC separado. Ausência ou inconsistência de chaves falha fechada. | Código não prova custódia, rotação executada, configuração de produção nem cifragem de todos os campos e anexos. |
| Prontuário | [`functions/api/live/documents/index.ts`](https://github.com/jadsonfraga/neuroped/blob/main/functions/api/live/documents/index.ts) mantém versões de documentos cifradas em D1 e inclui `prescription` entre tipos. O [gate LIVE](https://github.com/jadsonfraga/neuroped/blob/main/docs/audits/PRONTUARIO_LIVE_RELEASE_GATE_2026-11-29.md) relata gravação, correção e releitura em D1 sintético com resposta interrompida. | A [auditoria de gravação](https://github.com/jadsonfraga/neuroped/blob/main/docs/audits/PRONTUARIO_GRAVACAO_PAGES_D1_2026-11-25.md) explicita que múltiplas seções não são uma transação única. O gate não prova gravação em produção. |
| PDF e receita | [`functions/api/documents/index.ts`](https://github.com/jadsonfraga/neuroped/blob/main/functions/api/documents/index.ts) responde 503: o runtime Pages não tem o arquivamento permanente de PDF daquela rota. O tipo `prescription` em LIVE é um registro, não uma receita Mevo validada. | Exigir documento final assinado, arquivamento recuperável, validação oficial e evidência de dispensação. |
| Agenda | A [prova local](https://github.com/jadsonfraga/neuroped/blob/main/docs/audits/2026-11-25-live-agenda.md) relata criação, recusa de horário sobreposto, remarcação e releitura em Pages Worker + D1 descartável. A [auditoria de 03/12](https://github.com/jadsonfraga/neuroped/blob/main/docs/audits/2026-12-03-operacional-agenda.md) relata correção de busca atrasada e perfil 503. | Ainda faltam paridade item a item com o BoaConsulta, agenda pública em D1 real, notificações e operação multiprofissional do consultório. |
| Histórico BoaConsulta | O [plano de histórico](https://github.com/jadsonfraga/neuroped/blob/main/docs/superpowers/plans/2026-12-02-historico-boaconsulta.md) descreve prévia local de ZIP/XLSX, sem transmissão ou persistência, e deixa reconciliação dos IDs e eventual importação persistente pendentes. | Prévia não é migração nem garante continuidade do prontuário. |
| Backup e recuperação | O [runbook D1](https://github.com/jadsonfraga/neuroped/blob/main/docs/D1_DISASTER_RECOVERY_RUNBOOK.md) registra ensaio de Time Travel em D1 isolado com dados sintéticos: restore do mecanismo em 4 s, ensaio completo em 118 s. O [dataroom](https://github.com/jadsonfraga/neuroped/blob/main/docs/dataroom/BACKUP_RESTORE.md) declara `productionRecoveryVerified=false` e RPO/RTO de produção nulos. | Não há prova de restauração integral do acervo clínico de produção, recuperação de chaves ou RTO real. |

Conclusão técnica: existe backend clínico real no código e provas sintéticas específicas; a operação de produção, a recuperação integral e a aceitação de receita em farmácia continuam sem demonstração suficiente para substituir o BoaConsulta.

## Matriz de paridade e aceite

| Área | Critério de aceite verificável | Evidência exigida | Estado |
|---|---|---|---|
| Agenda | Disponibilidade, duração por serviço, bloqueios, feriados, fusos, encaixes, remarcação, cancelamento e conflito concorrente funcionam para todos os profissionais e unidades usados | Inventário das telas e fluxos atuais, testes de conflito e comparação com exportação do BoaConsulta | Não avaliado |
| Confirmações | Canais, lembretes, resposta do paciente, política de reenvio e falhas replicam o fluxo usado hoje | Configuração atual, logs e teste ponta a ponta com destino de teste | Não avaliado |
| Cadastro | Dados e vínculos de paciente, responsáveis, contatos e consentimentos migram sem duplicação | Exportação, mapa de campos e reconciliação de contagens/amostras | Não avaliado |
| Prontuário | Registro, histórico, anexos, autoria, data/hora, correções e trilha de auditoria persistem e respeitam permissões | Código, esquema, logs, testes de acesso e restauração | Não avaliado |
| Prescrição | Fluxo permitido por convênio Mevo; assinatura ICP-Brasil; QR/identificador verificável; dispensação de teste aceita no canal acordado, sem reuso indevido | Contrato/especificação, ambiente de homologação, resposta de validação e confirmação da farmácia | Não avaliado |
| Exportação | Pacientes, agenda, prontuários, anexos e receitas podem ser recuperados em formato utilizável | Exportação completa, amostragem e contagens reconciliadas | Não avaliado |
| Continuidade | RTO/RPO acordados, backup automático, retenção e restauração testada | Política, execução de backup e teste de restauração com horários medidos | Não avaliado |

Para dizer “paridade de verdade”, levantar **as funções efetivamente usadas** no BoaConsulta e acrescentar uma linha por função, com responsável, cenário, resultado e evidência. A tabela acima é o conjunto mínimo de áreas, não um inventário concluído.

## Mevo: perguntas para resposta formal

As afirmações da pesquisa inicial (gratuidade para consultórios, assinatura embarcada, integração nativa, validação por QR/portal, SNCR e regras para notificações A/B/B2) foram fornecidas pelo solicitante. **Não foram verificadas nesta tarefa.** Gratuidade de uso na interface da Mevo não demonstra custo zero de API ou incorporação em software próprio.

Enviar ao canal comercial/técnico oficial da Mevo, sem dados de pacientes:

> Assunto: Integração de prescrição digital em sistema próprio de consultório — homologação e condições
>
> Sou responsável por um sistema próprio de agenda e prontuário para consultório. Precisamos avaliar a integração da prescrição Mevo sem emitir receitas reais nesta fase. Por favor, confirmem por escrito:
>
> 1. Existe API/SDK ou fluxo de incorporação para sistema próprio de um consultório? É necessário contrato de parceiro, homologação ou volume mínimo?
> 2. Quais custos de implantação, mensalidade, por profissional, por receita, assinatura/certificado, suporte e ambiente de teste? Há limites, reajustes ou prazo mínimo?
> 3. Há sandbox com pacientes e medicamentos sintéticos? Disponibilizam documentação, credenciais de teste, webhooks, idempotência, estados de assinatura, cancelamento e dispensação, limites de uso e SLA?
> 4. Quem assina, com qual certificado ICP-Brasil, onde ocorre a autenticação do prescritor, e quem é responsável pela guarda da receita e logs? A assinatura pode ocorrer dentro do prontuário ou exige redirecionamento?
> 5. Como ocorre a validação na farmácia, inclusive confirmação de dispensação e prevenção de reutilização? Há fluxo de homologação com farmácia parceira?
> 6. Como vocês implementam as exigências vigentes de SNCR/RDC 1.000/2025 e as exceções para receituários controlados? Informem a data de vigência aplicável, escopo e documentação normativa atualizada.
> 7. Como são tratados LGPD, papel de controlador/operador, suboperadores, região de armazenamento, retenção, exportação e exclusão? Disponibilizam DPA e relatório de segurança?
> 8. É possível usar a plataforma gratuita de prescritor em paralelo enquanto a integração é negociada, sem comprometer dados ou criar dependência contratual?

Registrar resposta, data, pessoa/canal, documento contratual e preço em reais. Sem resposta formal, classificar custo de integração como **desconhecido**.

## Desenho de integração condicionado à documentação

Quando houver API e sandbox aprovados, implementar servidor como único cliente da Mevo; nenhum segredo no navegador. Usar flag desligada por padrão por ambiente e profissional. Cada tentativa deve ter identificador idempotente, vínculo ao encontro/paciente, estado local auditável, referência remota e tratamento explícito de falhas. Receber eventos com verificação de origem/assinatura conforme especificação; consultar estado remoto antes de considerar uma receita assinada ou dispensada. A interface só deve apresentar “validada” após confirmação da Mevo e, para o aceite final, teste documentado com o fluxo de farmácia acordado. Não simular QR, certificado, assinatura ou status de dispensação como substituto da integração.

## Auditoria de backend pendente

| Controle | Prova necessária |
|---|---|
| Persistência | Endpoint de gravação, banco, esquema/migrações, leitura após reinício e teste de concorrência |
| Localização | Provedor, região, contas e fluxos de dados documentados |
| Acesso | Autenticação, autorização por paciente/profissional, segregação de ambiente e logs de acesso |
| Cifragem | TLS em trânsito; cifragem em repouso e gestão/rotação de chaves demonstradas na configuração do provedor |
| Backup | Agendamento, retenção, criptografia, alertas de falha e cópia fora do domínio de falha principal |
| Recuperação | Restauração isolada com integridade, contagens reconciliadas, RPO/RTO medidos |
| Auditoria | Histórico imutável ou protegido de criação, edição, acesso e exportação; identidade e horário confiáveis |

Código sozinho não prova configuração de produção, backup executado ou restauração. Solicitar acesso de leitura à infraestrutura e evidências sem expor dados clínicos.

## Conta dos R$ 160/mês

Economia bruta máxima ao cancelar BoaConsulta: **R$ 160/mês = R$ 1.920/ano**. Economia líquida = R$ 160 − mensalidade Mevo/API − infraestrutura incremental − mensagens − backup − suporte − outros custos recorrentes. Prazo de retorno em meses = custo único de migração/integração ÷ economia líquida mensal, somente se ela for positiva. Sem cotação e custos medidos, não há economia líquida comprovada. Manter a assinatura durante a operação paralela na migração acrescenta R$ 160 por mês de sobreposição.

## Critérios para GO

1. Inventário das funções usadas no BoaConsulta reconciliado e cada cenário crítico aprovado.
2. Contrato e custos de integração Mevo conhecidos; fluxo legal confirmado pelo fornecedor e, quando necessário, assessoria regulatória.
3. Receita de homologação assinada e validada por canal de farmácia acordado, com evidência de dispensação e controle de reutilização; nenhum dado real no teste inicial.
4. Persistência, acesso, cifragem, backup e restauração do prontuário comprovados no ambiente que será usado.
5. Migração reconciliada, operação paralela encerrada, plano de reversão testado e economia líquida positiva.

Até lá, manter BoaConsulta. Não emitir receita real, assinar contrato ou cancelar assinatura com base apenas neste dossiê.
