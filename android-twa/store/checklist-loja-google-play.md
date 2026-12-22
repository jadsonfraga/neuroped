# Checklist Google Play — NeuroPed Android (TWA)

Estado em 2026-12-12. Nada foi criado, pago ou publicado na loja.
Legenda: **[eu]** = Muse prepara/executa · **[Dr.]** = só o Dr. Jadson faz ·
**[decisão]** = decisão dele antes de avançar.

## 0. Decisões que destravam tudo

- [ ] **[decisão]** Domínio definitivo do app (hoje: `neuroped.pages.dev` é
  produção e `superneuroped.vercel.app` é espelho; o app precisa de um host
  estável, idealmente domínio próprio — trocar depois exige novo vínculo
  Digital Asset Links e pode exigir novo app).
- [x] **[decisão]** Nome público do app na loja: **NeuroPed - Dr. Jadson**
  (decidido em 2026-12-17; rótulo sob o ícone continua **NeuroPed**).
- [ ] **[decisão]** Conta Play Console de **organização** (empresa, nome da
  clínica na loja, sem teste fechado de 12/14) ou **pessoal** (nome pessoal,
  teste fechado obrigatório). Recomendação: organização.
- [x] **[decisão]** Package id definitivo: `br.com.neuroped.app`
  (decidido em 2026-12-17 e unificado em 2026-12-18, antes do primeiro
  upload; o id anterior, `br.com.superneuroped.app`, foi substituído —
  registro histórico apenas, não é configuração nem alias. É permanente
  após o primeiro upload — o antigo `com.drjadsonfraga.neuropedescalas`
  era do app de escalas para profissionais e não deve ser reaproveitado
  para pacientes/clínica).

## 1. Conta e verificação

- [ ] **[Dr.]** Criar a conta no Play Console e pagar a taxa única de
  **US$ 25** (sem renovação).
- [ ] **[Dr.]** Verificação de identidade da conta.
- [ ] **[Dr.]** Se organização: número **D-U-N-S** da empresa (solicitar com
  antecedência se não houver; pode levar dias).
- [ ] **[Dr.]** Se pessoal criada após 13/11/2023: teste fechado com
  **12 testadores por 14 dias consecutivos** antes de pedir produção.
- [ ] **[Dr.]** Ativar verificação em duas etapas na conta Google dona do app
  e guardar o acesso como ativo da clínica (não em conta pessoal descartável).

## 2. Pacote Android (TWA)

- [x] **[eu]** Auditoria do PWA: manifest instalável, ícones 192/512
  any+maskable, service worker sem cache de dado clínico, HTTPS.
- [x] **[eu]** Modelo parametrizado por domínio em `android-twa/`
  (`twa-manifest.template.json`, `assetlinks.template.json`,
  `scripts/prepare.mjs` que recusa placeholder).
- [ ] **[eu, após domínio + conta]** Gerar `twa-manifest.json` e
  `client/public/.well-known/assetlinks.json` com os fingerprints reais
  (Play Console → Release → Setup → App signing: app signing + upload key),
  publicar e provar `200 application/json` sem redirect no host do app.
- [ ] **[eu, após conta]** Gerar a chave de **upload** fora do repositório,
  com cofre/backup definidos pelo Dr. Jadson; a chave de assinatura final é
  gerenciada pelo Play App Signing. Nenhuma chave definitiva foi gerada aqui.
- [ ] **[eu]** Build do AAB com Bubblewrap (exige JDK 17 + Android SDK; este
  ambiente não tem Java — bloqueio exato registrado no README) mirando
  **Android 16 / API 36**, exigência do Play para app novo desde 31/08/2026.
- [ ] **[eu]** Testar o AAB em aparelho/emulador: abre em tela cheia sem barra
  do navegador, login da clínica, pedido de contato/lista de espera sem
  reservar horário, voltar do Android previsível, offline mostra a página
  offline sem dado clínico em cache.

## 3. Ficha da loja

- [x] **[eu]** Textos pt-BR prontos para revisão
  (`android-twa/store/ficha-loja-pt-br.md`): sem promessa de resultado, sem
  EEG/Nesplora, recepção converte contato/lista de espera.
- [ ] **[Dr.]** Aprovar nome, descrições e contato de suporte.
- [ ] **[eu]** Capturas com dados sintéticos (lista na ficha); não reusar as
  capturas antigas sem conferência.
- [ ] **[eu]** Ícone 512×512 da identidade atual (`client/public/icon-512.png`)
  conferido; maskable/monocromático e gráfico 1024×500 gerados por
  `android-twa/scripts/generate-store-assets.py`, commitados e apontados
  por manifest/TWA; falta a conferência visual dele antes do envio.

## 4. Conteúdo do app (formulários do Play Console)

- [ ] **[Dr. + jurídico]** Política de privacidade **final** publicada em URL
  pública ativa, sem geofence e não editável, também acessível dentro do app.
  Hoje o texto é rascunho pendente de revisão jurídica — lacunas e minuta em
  `privacidade-lacunas-e-minuta.md`. Não declarar conformidade antes disso.
- [x] **[eu preparo, Dr. confirma]** Segurança dos dados (Data safety)
  preparada item a item pelo comportamento real em
  `android-twa/store/seguranca-de-dados.md` (coleta de dados pessoais e de
  saúde, finalidades, fornecedores, cifra em trânsito/repouso, itens
  [confirmar] listados). Falta a confirmação dele e dos contratos.
- [ ] **[eu + Dr.]** Exclusão de conta: o Play exige caminho no app **e** link
  web para pedir exclusão da conta e dos dados associados, com retenção legal
  declarada (prontuário tem guarda legal — não prometer apagar o que a lei
  manda guardar). Hoje não há caminho de exclusão de conta provado no app:
  lacuna a fechar antes de enviar.
- [ ] **[eu preparo, Dr. confirma]** Declaração de apps de saúde (health apps
  declaration): declarar as funções médicas/de saúde oferecidas.
- [x] **[eu]** Classificação de conteúdo, público-alvo 18+ (responsáveis e
  equipe; não dirigido a crianças), anúncios: nenhum, declaração de saúde —
  respostas preparadas na ficha; preencher no Console é ato do envio.
- [ ] **[eu + Dr.]** Acesso do revisor: conta sintética de teste com acesso
  suficiente para o Google revisar, sem dado real, e instruções em inglês
  simples no campo de acesso ao app.

## 5. Faixas e acesso exclusivo

- [ ] **[eu]** Teste interno (equipe) → teste fechado por convite
  (famílias piloto cadastradas pela clínica) → produção.
- [ ] **[decisão]** Produção listada publicamente com login só para quem a
  clínica cadastrar (recomendado) ou manter fechada por convite. App privado
  de verdade exige Google Workspace gerenciado e não serve bem para famílias.
- [ ] **[eu]** Provar antes de publicar: quem baixa sem cadastro só vê
  contato/lista de espera e login; nenhuma rota clínica abre sem conta
  liberada; lista de espera não reserva horário.

## 6. Atualização, reversão e suporte

- [ ] **[eu]** Versionamento: `versionCode` sobe a cada AAB; conteúdo web
  atualiza pelo deploy normal, sem novo AAB, salvo mudança de ícone, nome,
  domínio, package ou permissões.
- [ ] **[eu]** Reversão: pausar a faixa no Play Console, voltar a versão
  anterior do AAB e, no web, o deploy anterior pelo SHA; o PWA continua
  acessível pelo navegador se o app for retirado.
- [ ] **[Dr.]** Canal de suporte publicado e responsável por responder
  avaliações e pedidos de exclusão de dados.
- [ ] **[eu]** A cada ano, subir o target API conforme o prazo do Play
  (31 de agosto) e revalidar assetlinks, privacidade e Data safety.

## Custo conhecido

- Play Console: **US$ 25 uma única vez**.
- Domínio próprio, se ainda não houver: custo anual do registro (decisão dele).
- Profissional externo: **não necessário** para o TWA; só faria sentido para
  app nativo (push rico, biometria, offline profundo).
- Revisão jurídica da privacidade/termos: custo de assessoria, se ele contratar.

## Próximo passo único do Dr. Jadson

Decidir o domínio definitivo e o tipo de conta (organização recomendada) e
criar a conta no Play Console pagando os US$ 25. Com isso, eu gero o pacote,
os fingerprints reais, o AAB e as capturas sintéticas.

Todos os atos dele, com custo e passo exato, estão em
`atos-do-dr-jadson.md`.
