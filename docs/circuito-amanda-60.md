# Circuito Amanda 60 — rota por faixa etária (atrás de flag)

Roteiro observacional autoral **não validado**: sem diagnóstico, escore, norma,
percentil, corte, classificação ou idade equivalente. Gamificação só da jornada
(mapa/personagem/celebração de participação), nunca ponto por acerto, pista de
correção ou som de erro. A criança nunca vê domínio, registro ou resultado.
Notas da sessão são temporárias, sem identificador, sem API, sem
localStorage/sessionStorage e sem mídia, até o Dr. Jadson decidir o destino.

- **Flag:** `VITE_CIRCUITO_AMANDA_60=1` liga (desligada por padrão). Com a flag
  desligada, `/amanda` renderiza a Amanda atual sem mudança. Rollback = desligar
  a flag (ou reverter o PR); nenhuma rota, API, schema ou ID persistido muda.
- **Motor puro:** `client/src/features/amanda/circuito60.ts` sobre o plano
  Amanda existente (`plan.ts`: EON, DIRECT-5, Reconhecimento Visual, Só tablet,
  observação motora/mediada). Domínio deriva da atividade de origem.
- **UI:** `client/src/features/amanda/Circuito60.tsx` (entrada <1 min com
  contexto/recursos/foco, mapa da jornada, painel da assistente com cartão
  executável, registro em 1 toque com 8 desfechos distinguindo apoio, pausa que
  congela o relógio, saída/descarte com confirmação, revisão reversível e mapa
  descritivo por domínio, caixa de material imprimível e modo sem material).
- **Testes:** `tests/unit/circuito-amanda-60.test.ts`
  (`node --import tsx --test tests/unit/circuito-amanda-60.test.ts`).

## Inventário do que já existia (base 755993c9)

Amanda v1.8 com 17 bandas (0–239 meses completos; neonatal com escolha
explícita), plano de 14 min (<12m), 22 min (12–23m) ou 45 min (≥24m), pausas,
substituições de uma etapa (24–71m, prancha até `AMANDA_PICTURE_SWAP_MAX_MONTHS
= 71`), registro temporário com revisão e prévia de achados. Domínios internos
da Amanda (interação, visual, linguagem, aprendizagem, raciocínio, motor) são
mapeados aos 5 domínios do circuito pela origem: interação→social;
linguagem→linguagem; visual/aprendizagem/raciocínio→cognição; cartão de
desenho no tablet→motor fino; movimento no apoio habitual→motor grosso.

## Matriz faixa × domínio (rota padrão, atividades ativas vs lacuna)

Tempo = minutos ativos + transições (teto de 60). ⏳ = estrutura vazia
"aguardando decisão clínica", pulável, sem atividade inventada na rota ativa.
Substituições existentes podem cobrir algumas lacunas trocando exatamente uma
etapa (ex.: linguagem 24–71m via DIRECT-5; social 48–59m via EON), sem somar
bateria nem exceder o tempo.

| Faixa | Tempo | Linguagem | Social | Cognição | Motor grosso | Motor fino |
|---|---|---|---|---|---|---|
| Nascimento a 27 dias (0m rep.) | 14+2 | ⏳ aguardando decisão | Uma voz familiar (Só tablet, 4min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 5min) + Mãos no colo (Só tablet, 5min) | ⏳ aguardando decisão |
| 28 dias a 2 meses (1m rep.) | 14+2 | ⏳ aguardando decisão | Olá e um silêncio (Só tablet, 4min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 5min) + Pés no campo de visão (Só tablet, 5min) | ⏳ aguardando decisão |
| 3 a 5 meses (4m rep.) | 14+2 | ⏳ aguardando decisão | O rosto na conversa (Só tablet, 4min) | Uma mão perto do rosto (Só tablet, 5min) | Movimento no apoio habitual (Observação Motora, 5min) | ⏳ aguardando decisão |
| 6 a 8 meses (7m rep.) | 14+2 | ⏳ aguardando decisão | Gesto ao alcance do olhar (Só tablet, 4min) + Turno de voz (Só tablet, 5min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 5min) | ⏳ aguardando decisão |
| 9 a 11 meses (10m rep.) | 14+2 | ⏳ aguardando decisão | Dois gestos do cuidador (Só tablet, 4min) + Tchau e pausa (Só tablet, 5min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 5min) | ⏳ aguardando decisão |
| 12 a 14 meses (13m rep.) | 22+3 | História contada na voz (Só tablet, 6min) | A mão que se abre (Só tablet, 5min) + Uma troca com o cuidador (Sonda 10 · observação mediada, 5min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 6min) | ⏳ aguardando decisão |
| 15 a 17 meses (16m rep.) | 22+3 | ⏳ aguardando decisão | É a vez de quem? (Só tablet, 5min) + O gesto e a pausa (Só tablet, 6min) + Uma troca com o cuidador (Sonda 10 · observação mediada, 5min) | ⏳ aguardando decisão | Movimento no apoio habitual (Observação Motora, 6min) | ⏳ aguardando decisão |
| 18 a 23 meses (20m rep.) | 22+3 | Quem fez au-au? (Só tablet, 6min) | Uma troca com o cuidador (Sonda 10 · observação mediada, 5min) | Gesto de pôr junto (Só tablet, 5min) | Movimento no apoio habitual (Observação Motora, 6min) | ⏳ aguardando decisão |
| 2 anos (30m rep.) | 45+5 | ⏳ aguardando decisão | Torre dos amigos (EON Digital, 9min) | Ache a figura igual (Reconhecimento Visual, 7min) + Onde estava? (DIRECT-5, 9min) | Movimento no apoio habitual (Observação Motora, 8min) | Minha marca no tablet (Só tablet, 7min) |
| 3 anos (42m rep.) | 45+5 | ⏳ aguardando decisão | Detetive da floresta (EON Digital, 9min) | Mostre o sapato (Reconhecimento Visual, 7min) + Para que serve? (DIRECT-5, 9min) | Movimento no apoio habitual (Observação Motora, 8min) | Um risco de referência (Só tablet, 7min) |
| 4 anos (54m rep.) | 45+5 | História em três cenas (EON Digital, 9min) + O que está acontecendo nesta figura? (Reconhecimento Visual, 7min) | ⏳ aguardando decisão | Mude a regra (DIRECT-5, 9min) | Movimento no apoio habitual (Observação Motora, 8min) | Reto ou ondulado (Só tablet, 7min) |
| 5 anos (66m rep.) | 45+5 | ⏳ aguardando decisão | Equipe do mapa (EON Digital, 9min) + Desenho em turnos (Só tablet, 7min) | Quais duas coisas você usaria para pentear e olhar o cabelo? (Reconhecimento Visual, 7min) + Causa e consequência (DIRECT-5, 9min) | Movimento no apoio habitual (Observação Motora, 8min) | ⏳ aguardando decisão |
| 6 a 8 anos (90m rep.) | 45+6 | ⏳ aguardando decisão | Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind, 8min) | Mapa com dois caminhos (Só tablet, 7min) + Letras fora de ordem (Alfabeto, 8min) + Identificar um numeral (Números, 6min) + Quantos, não qual número (Roteiro Amanda · raciocínio, 7min) | Movimento no apoio habitual (Observação Motora, 4min) | ⏳ aguardando decisão |
| 9 a 11 anos (126m rep.) | 45+6 | Ensinar um jogo a alguém novo (Só tablet, 7min) | Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind, 8min) | Leitura e instrução escrita (Testes Cognitivos por Faixa Etária, 8min) + Organizar uma tarefa fictícia (Só tablet, 6min) + Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio, 7min) | Movimento no apoio habitual (Observação Motora, 4min) | ⏳ aguardando decisão |
| 12 a 14 anos (162m rep.) | 45+6 | ⏳ aguardando decisão | Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind, 8min) + Escolher seu modo de responder (Só tablet, 7min) | Leitura funcional (Testes Cognitivos por Faixa Etária, 8min) + Dois passos no intervalo (Só tablet, 6min) + Planejar com quantidades (Roteiro Amanda · raciocínio, 7min) | Movimento no apoio habitual (Observação Motora, 4min) | ⏳ aguardando decisão |
| 15 a 17 anos (198m rep.) | 45+6 | Orientar alguém no primeiro dia (Só tablet, 7min) + Uma instrução, dois formatos (Só tablet, 6min) | Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind, 8min) | Orientação escrita e falada (Testes Cognitivos por Faixa Etária, 8min) + Resolver um imprevisto de horário (Roteiro Amanda · raciocínio, 7min) | Movimento no apoio habitual (Observação Motora, 4min) | ⏳ aguardando decisão |
| 18 a 19 anos (228m rep.) | 45+6 | ⏳ aguardando decisão | Pedir ajuste em uma situação nova (Roteiro Amanda · comunicação funcional, 8min) + Pedir que expliquem de outro jeito (Só tablet, 6min) | Compromisso fictício em duas etapas (Só tablet, 7min) + Leitura de uma orientação prática (Testes Cognitivos por Faixa Etária, 8min) + Conferir distribuição (Roteiro Amanda · raciocínio, 7min) | Movimento no apoio habitual (Observação Motora, 4min) | ⏳ aguardando decisão |

## Lacunas clínicas — propostas descritivas separadas (NÃO estão na rota ativa)

Cada proposta abaixo aguarda o Dr. Jadson aprovar, corrigir ou rejeitar. Nada
disso aparece para a criança nem entra na rota antes da aprovação.

1. **Motor fino <24m e ≥60m** (maior lacuna: só há cartão de desenho 24–59m).
   Proposta: estação mediada com material da caixa (encaixe, preensão, desenho
   em papel, recorte/escrita conforme a faixa), roteiro e desfechos a aprovar.
2. **Linguagem 0–11m, 15–17m, 24–47m, 60–107m, 144–179m e 216–239m** na rota
   padrão (24–71m é cobrível por substituição DIRECT-5). Proposta: narrativa/
   pragmática mediada por faixa, ou promover a substituição a etapa padrão.
3. **Social 48–59m (estação não verbal/social de 4 anos)** — estrutura vazia
   mantida, como decidido; cobrível hoje só por substituição EON. Proposta:
   atividade não verbal de atenção compartilhada/turnos a desenhar com o médico.
4. **Cognição 0–17m**. Proposta: observação mediada de permanência/causa-efeito
   com o cuidador, sem estímulo digital ao bebê.
5. **Motor grosso ≥72m** existe só como observação espontânea de 4 min.
   Proposta: estação ativa (equilíbrio, lançar/receber, ritmo) com espaço e
   material simples, respeitando segurança e apoio habitual.
6. **Prancha visual ≥72m**: `AMANDA_PICTURE_SWAP_MAX_MONTHS = 71` impede a
   oferta acima de 71m; elevar o limite é decisão clínica (conteúdo infantil
   da prancha atual foi o motivo do teto).

## Decisões pendentes do Dr. Jadson (isoladas, sem bloquear o resto)

- Aprovar/corrigir/rejeitar as propostas 1–6 acima.
- Destino definitivo do registro (hoje temporário, sem persistência).
- Idade corrigida, `seededOrder`, TabletExamCard no registro central e EON
  trace/assembled seguem as decisões já registradas; nada foi alterado aqui.
- Ligar a flag em produção após revisão da matriz.
