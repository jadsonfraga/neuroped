# Ficha da loja Google Play — NeuroPed (pt-BR, para revisão do Dr. Jadson)

> Texto pronto para colar no Play Console. Não publicado. Sem promessa de
> resultado, sem serviço abandonado, sem autoagendamento: paciente não reserva
> horário pelo app; contato e lista de espera são convertidos pela recepção.

## Nome do app (máx. 30 caracteres)

NeuroPed - Dr. Jadson

Decidido pelo Dr. Jadson em 2026-12-17 (21/30); package id unificado em
2026-12-18, antes de qualquer upload: `br.com.neuroped.app`. Sob o ícone
do aparelho aparece só **NeuroPed**.

## Descrição curta (máx. 80 caracteres)

Acesso de pacientes e da equipe à clínica NeuroPed SDG, em Petrolina-PE.

## Descrição completa (máx. 4.000 caracteres)

O NeuroPed é o aplicativo da clínica NeuroPed SDG, em Petrolina-PE, para
pacientes já acompanhados e para a equipe da clínica.

O acesso é feito com a conta cadastrada pela clínica. Quem ainda não é
paciente pode deixar um pedido de contato ou entrar na lista de espera pelo
app; a recepção retorna e, quando houver vaga, faz o agendamento. O app não
reserva horário automaticamente.

Para famílias em acompanhamento, o app reúne, conforme o cadastro liberado
pela clínica: orientações da consulta, questionários solicitados pela equipe
e comunicação operacional com a clínica.

Para a equipe, reúne agenda da recepção, prontuário, escalas e documentos do
atendimento, com acesso por papel e registro de quem fez cada ação.

Responsável: Dr. Jadson Fraga Araújo Júnior, neuropediatra,
CRM-PE 25227 · RQE 17756, NeuroPed SDG, Petrolina-PE.

O NeuroPed não substitui a consulta médica e não emite diagnóstico por conta
própria. Decisões clínicas são do profissional que acompanha a criança.

## Categoria

Medicina (Medical)

## Contato de suporte (a confirmar)

- E-mail: drjadsonfraga@proton.me
- Site: [domínio definitivo — decisão do Dr. Jadson]
- Telefone/WhatsApp da recepção: (87) 9 9109-7371

## Política de privacidade (URL)

https://[domínio definitivo]/privacidade — só após a revisão jurídica da
minuta e a publicação da versão final (ver `privacidade-lacunas-e-minuta.md`).
**Não** usar `/privacy-policy`: é a página antiga do app de escalas, com
frases que não descrevem o sistema atual (lista em
`politica-no-ar-publico-e-revisor.md`).

## Capturas de tela necessárias (dados 100% sintéticos)

Mínimo do Play: 2 capturas de telefone; recomendado 4–8, 1080×1920 ou
proporção equivalente, sem dado real em nenhuma:

1. Tela inicial / login com identidade da clínica.
2. Pedido de contato e lista de espera (sem promessa de horário).
3. Área da família com questionário sintético.
4. Agenda do dia da recepção com pacientes fictícios.
5. Prontuário fictício (sem nome real, sem documento real).

As capturas antigas em `store-assets/screenshots/` são da ficha anterior
(voltada a profissionais) e **não** devem ser reaproveitadas sem conferir
conteúdo e dados exibidos.

## Ícone e gráfico de destaque

- Ícone da loja: 512×512 PNG — usar `client/public/icon-512.png` (identidade
  atual). O antigo `store-assets/icons-android/icon-playstore-512x512.png`
  difere do atual e não deve ser enviado.
- Ícone adaptativo/maskable e temático e gráfico de destaque 1024×500:
  gerados da identidade atual por
  `android-twa/scripts/generate-store-assets.py` (escudo com respiro na
  zona segura, silhueta monocromática, gráfico sem promessa de resultado).
  Os PNGs gerados estão commitados, e manifest/TWA apontam para eles
  (`android-twa/store/assets/feature-graphic-1024x500.png`). O antigo
  `store-assets/feature-graphic.png` (1536×1024) está fora do tamanho.

## Classificação de conteúdo (questionário IARC — respostas honestas)

- Violência, sexo/nudez, linguagem imprópria, drogas/álcool/tabaco, jogos de
  azar: **não** — nenhum conteúdo desse tipo no app.
- Interação entre usuários / conteúdo gerado por usuário visível a outros:
  **não** há rede social nem conteúdo público; registros são da clínica,
  isolados por clínica. **[confirmar no questionário se o canal
  clínica↔família conta como comunicação entre usuários]**
- Compartilha localização do usuário: **não**.
- Compras digitais no app: **ver decisão abaixo** (assinatura da clínica).
- Resultado esperado: classificação livre (L) — quem classifica é o
  questionário, não esta ficha.

## Público-alvo e conteúdo

- **Público-alvo: adultos (18+)**, decidido pelo Dr. Jadson em 2026-12-17
  junto com esconder no app Android os módulos que a criança usa sozinha
  (Brincando e Aprendendo, Missão Saúde, Do som à leitura e CAA ·
  Vou Falar). Eles continuam no site pelo navegador. Com isso o app
  **não é dirigido a crianças**: responsáveis e equipe usam; o Circuito Amanda fica,
  porque é aplicado pelo profissional, com login. Não foi 18+ por padrão:
  mapa por módulo em `politica-no-ar-publico-e-revisor.md`. Conferir no
  teste interno que esses quatro módulos não aparecem no app.
- Anúncios: **nenhum** (declarar "não contém anúncios").
- App governamental: **não**.

## Declaração de apps de saúde (health apps declaration)

Declarar as funções reais: prontuário/registro clínico pediátrico, agenda de
clínica operada pela recepção, escalas e questionários de
neurodesenvolvimento aplicados pela equipe, orientações às famílias. O app
**não** diagnostica por conta própria, não monitora sinais vitais e não
substitui a consulta — declarar exatamente isso, sem função que não exista.

## Exclusão de conta e de dados (descrição para o formulário)

- Caminho no app + link web público `/exclusao-de-conta`: implementados no
  PR #1744 (página sem login explicando o que é apagado, resposta em até 15
  dias, prontuário preservado pela guarda legal de 20 anos — Lei
  13.787/2018, art. 6º; solicitação autenticada com senha atual e confirmação
  digitada). **Estado em 2026-12-17: mergeado na `main` (commit 57d0da8);
  no ar não conferido daqui** — só declarar no Play Console depois de abrir
  a página no domínio do app.
- Nunca prometer apagar prontuário dentro do prazo de guarda legal.

## Acesso do revisor do Google

Detalhes em `politica-no-ar-publico-e-revisor.md`, seção 3. Conta
sintética de teste (sem dado real, nunca o login clínico do Dr. Jadson) com acesso de família/equipe
suficiente para revisar, credenciais só no campo "Acesso ao app" do Play
Console, instruções curtas em inglês simples: login, contato/lista de espera
sem reserva de horário, área autenticada. Criar a conta sintética só na
véspera do envio e desativar depois da aprovação **[Dr. aprova]**.

## Decisão pendente: assinatura da clínica dentro do app

O NeuroPed vende assinatura para clínicas (cobrança Asaas fora da loja). Se
cadastro + checkout estiverem alcançáveis dentro do app Android, o Google
pode exigir cobrança pela Play ou restringir o caminho externo. Antes de
enviar: **[decisão do Dr. Jadson]** manter compra fora do app Android
(família/equipe entram com conta já cadastrada) ou adequar à política de
pagamentos vigente. Não declarar "sem compras" se o checkout estiver visível
no app.

## Segurança de dados e lançamento

- Formulário item a item: `seguranca-de-dados.md`.
- Processo repetível de assinatura/lançamento: `lancamento-e-assinatura.md`.
