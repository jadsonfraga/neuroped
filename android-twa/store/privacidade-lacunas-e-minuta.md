# Privacidade — lacunas do rascunho e minuta para revisão jurídica

> **Não é parecer jurídico nem declaração de conformidade.** Minuta alinhada ao
> comportamento real do app hoje, para o Dr. Jadson e a assessoria jurídica
> fecharem. Fonte atual: `shared/legal.ts` (versão
> `2026-10-06-rascunho-1`, status `draft_pending_legal_review`), página
> `/privacidade`. O Play exige política final em URL pública ativa, não
> editável, também acessível dentro do app.

## Lacunas provadas no rascunho atual

Tudo que está marcado `[PENDENTE DE REVISÃO JURÍDICA]` em `shared/legal.ts`:

1. Identificação do responsável, papéis de controlador/operador e encarregado
   (DPO) com canal de contato.
2. Bases legais de cada tratamento (LGPD, arts. 7º e 11 — dado de saúde é
   dado sensível).
3. Transferência internacional e cláusulas com fornecedores (Cloudflare,
   Resend, Asaas e Google, este só se a integração de vídeo com IA estiver
   ativada).
4. Procedimento e prazos de comunicação de incidentes.
5. Prazo legal de guarda do prontuário e exceções à eliminação — ponto que
   também decide o texto de exclusão de conta exigido pelo Play.
6. Canal direto do titular e prazos de resposta.
7. Consentimento dos responsáveis por menores (LGPD, art. 14).

Lacunas de produto que a política final precisa refletir com verdade:

8. **Exclusão de conta**: caminho no app + link web implementados no PR
   #1744 (aberto, não mergeado em 2026-12-12; guarda do prontuário de 20
   anos declarada). A política final deve descrever esse caminho como ele
   ficar após merge + deploy provados — não antes.
9. **App Android**: a política precisa cobrir o acesso pelo app (mesmos dados
   do web, sem coleta nova pelo TWA) e declarar permissões — o TWA não pede
   permissão sensível nova; se um dia pedir (câmera, microfone, notificações),
   declarar antes.
10. **Conta de paciente/família**: deixar claro quem cadastra (a clínica),
    o que a família vê e que pedido de contato/lista de espera não é
    agendamento nem reserva de horário.

11. **Página antiga ainda publicada**: `client/public/privacy-policy.html`
    (e `terms-of-use.html`) é do app de escalas antigo. Cita como contato um
    e-mail pessoal antigo, diz que a senha fica "armazenada localmente, não
    transmitida a servidores" (o app atual tem login com servidor) e não
    menciona contas da equipe nem lista de espera. **Não informar essa URL
    ao Play.** Decisão do Dr. Jadson: retirar, redirecionar para
    `/privacidade` ou substituir pelo texto final aprovado. Frase a frase,
    com o arquivo do código que a contradiz:
    `politica-no-ar-publico-e-revisor.md`.

## Minuta (para revisão jurídica — não publicar como final)

**Política de Privacidade do NeuroPed — [versão/data após revisão]**

1. **Quem trata os dados.** [Identificação do responsável, controlador/
   operador e encarregado com canal — preencher na revisão.]
2. **Quais dados.** Conta: nome, e-mail e senha guardada só como hash.
   Clínica e equipe: nome da clínica, membros e papéis. Contato/lista de
   espera: nome da criança e do responsável, telefone e e-mail, cifrados
   antes de gravar; o formulário público não pede diagnóstico nem informação
   clínica. Dados clínicos registrados pela clínica: cifrados no servidor e
   isolados por clínica. Cobrança da assinatura pelo provedor de pagamento.
   Registros técnicos e de auditoria sem copiar conteúdo clínico.
3. **Para que.** Prestar o serviço: autenticação, agenda operada pela
   recepção, comunicação operacional com as famílias, registro clínico pela
   clínica, cobrança, segurança e auditoria. [Bases legais por tratamento —
   revisão.]
4. **Com quem.** Cloudflare (hospedagem, banco e transcrição do áudio da
   escuta clínica pelo Workers AI, se ativada), Resend (e-mails
   transacionais), Asaas (cobrança) e Google (vídeo com IA, somente se
   ativado). [Transferência internacional e cláusulas — revisão.]
5. **Segurança.** Contatos e dados clínicos cifrados em repouso, isolamento
   por clínica, trilha de auditoria, senha só como hash. [Incidentes —
   revisão.]
6. **Por quanto tempo.** Após cancelamento da assinatura, exportação por
   [prazo vigente no produto]. [Guarda legal do prontuário e exceções à
   eliminação — revisão.]
7. **Direitos do titular.** Acesso, correção, exportação e eliminação pelos
   canais [preencher], com prazos [preencher]. Pedidos sobre dados de
   pacientes também podem ser feitos à clínica que atende. A exclusão da
   conta do app pode ser pedida dentro do app e pelo link público
   `/exclusao-de-conta` (PR #1744, mergeado; conferir no ar); dados com guarda legal são
   retidos pelo prazo da lei e isso é informado no pedido.
8. **Crianças e adolescentes.** Dados de menores registrados pela clínica no
   interesse do atendimento. Atividades educativas públicas para crianças,
   se ficarem no app, sem cadastro nem dado clínico [CONFIRMAR]. [Consentimento dos responsáveis — revisão.]
9. **Alterações.** Cada versão tem identificação e data; versão nova exige
   novo aceite, com registro da versão, da data e da impressão digital do
   texto aceito.

## Referências cruzadas

- Segurança de dados item a item: `seguranca-de-dados.md` (a política final
  precisa ser coerente com ele, inclusive vídeo com IA e escuta por áudio).
- Ficha/classificação/público: `ficha-loja-pt-br.md`.
