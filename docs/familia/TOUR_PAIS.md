# Tour dos Pais — "Conheça o NeuroPed" (Espaço das Famílias)

Tour guiada para pais/responsáveis dentro do app, na página `/familia`.
Abre automaticamente **só na primeira visita**; fechar, pular ou concluir
marca como vista (`np_tour_pais_v1_done`) e ela não volta a abrir sozinha.
Reabrir é escolha da família, no botão **"Rever a tour do app"** no topo do
Espaço das Famílias. Camada aditiva: nenhuma rota, navegação ou permissão
existente muda.

## Roteiro (6 passos)

| # | Passo | Cena animada | Frase de benefício (resumo) | Destino do botão |
|---|-------|--------------|------------------------------|------------------|
| 1 | Bem-vindo ao NeuroPed! | Mascote acenando, corações, logo | Tudo da clínica num só lugar, com calma | `/familia` |
| 2 | Cada idade, um olhar | Escadinha de crescimento por fase | Marcos por idade, sem comparação entre crianças | `/marcos-desenvolvimento` |
| 3 | Questionários sem sair de casa | Prancheta sendo marcada em casa | Responder de casa; quem interpreta é o médico, na consulta | `/portal-familia` |
| 4 | Documentos sempre à mão | Pasta com documentos + cadeado | Documentos liberados, protegidos, por link seguro | `/portal-familia` |
| 5 | A evolução, passo a passo | Gráfico de evolução subindo | Acompanhar entre consultas; não substitui a consulta | `/orientacao-parental` |
| 6 | Falar com a clínica é simples | Celular com conversa + mascote | Recepção no WhatsApp (87) 9 9109-7371; é a recepção quem agenda | `/portal-familia` |

Texto integral de cada passo: `client/src/data/parentTour.ts`.

## Inventário — reaproveitado × criado

**Reaproveitado (já existia e foi mantido intacto):**
- Os **temas e a ordem da série de 6 vídeos "App NeuroPed para pais"**
  (produzida e aprovada em 2026-12-12; os arquivos de vídeo vivem fora do
  app — distribuídos por e-mail/WhatsApp/Instagram — e por isso não são
  embutidos: cada passo da série virou um passo da tour, com cena animada
  no formato que o app já usa para "vídeo lúdico").
- O **vídeo de boas-vindas** `boas-vindas-v1.mp4`, que já está na página
  `/familia` e continua onde estava.
- O **padrão de cenas animadas SVG/CSS** das Cenas da Pragmática
  (`PragmaticScenes`), incluindo a regra de respeitar
  `prefers-reduced-motion`.
- A **logo** (`attached_assets/neuroped-logo.webp`) e o **mascote**
  (`/dr-jadson-mascot-guide.webp`), já usados no Sobre e no Espaço das
  Famílias.
- O número oficial da recepção, da constante já existente
  (`RECEPTION_PHONE_DISPLAY`, (87) 9 9109-7371).

**Criado nesta frente:**
- `client/src/data/parentTour.ts` — passos, textos e controle de "já viu".
- `client/src/components/ParentTour.tsx` + `ParentTour.css` — a tour e as
  6 cenas animadas (boas-vindas, crescimento, questionário, documentos,
  evolução, conversa).
- Botão "Rever a tour do app" e a abertura de primeira visita em
  `client/src/pages/familia.tsx`.
- `tests/unit/parent-tour-static.test.mjs` — contrato executável da tour.

## Travas respeitadas

- **Sem promessa de agendamento online:** o passo 6 diz que quem agenda é
  a recepção, pelo WhatsApp; nenhum texto sugere reservar horário no app.
- **Sem resultado automático:** o passo 3 diz que quem interpreta a escala
  é o médico, junto da família, na consulta.
- **Sem diagnóstico/escore** em nenhum texto; rodapé da tour declara que o
  conteúdo é educativo e não substitui a consulta.
- **Sem EEG/Nesplora** (serviços encerrados) — o teste estático bloqueia
  esses termos nos arquivos da tour.
- A tour da equipe (`WelcomeTour`) e o `Onboarding` profissional não foram
  tocados: esta tour é exclusiva do Espaço das Famílias.

## Rollback

Reverter o commit da PR: a tour some por completo (componente, dados,
CSS, teste e o botão em `/familia`); nenhuma migração, nenhum dado e
nenhuma rota são afetados.
