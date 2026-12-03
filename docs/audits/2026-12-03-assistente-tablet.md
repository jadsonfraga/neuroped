# Exame via Assistente: modo tablet sem objetos (tablet-1.0)

## O que foi acrescentado

Modo opt-in na aba existente, com duas propostas originais em cada uma das
17 faixas do módulo (34 no total). O catálogo está em
`client/src/data/assistantTablet.ts`: contém convite, procedimento, exemplos
do que registrar, imagens e limite explícito para cada proposta. O fluxo
clássico continua disponível e inalterado quando não se ativa o modo tablet.

| Faixa | Aplicações novas |
|---|---|
| Nascimento a 27 dias | Presença do cuidador; mãos em repouso |
| 28 dias a 2 meses | Uma voz, uma pausa; pés em movimento livre |
| 3 a 5 meses | Rosto à frente; sorriso e intervalo |
| 6 a 8 meses | Mãos do cuidador; troca de sons |
| 9 a 11 meses | Escolher uma cantiga; tchau e pausa |
| 12 a 14 meses | Mão aparece e espera; do rosto ao gesto |
| 15 a 17 meses | Turno de gestos; escolha entre gestos |
| 18 a 23 meses | Gesto inteiro; onde está minha mão? |
| 2 anos | Cena de cuidado; marcar no painel |
| 3 anos | Traço de referência; escolher um passeio |
| 4 anos | História com figuras; reto ou ondulado |
| 5 anos | Desenho em dois turnos; mochila de passeio |
| 6 a 8 anos | Rota gráfica; notícia inventada com figuras |
| 9 a 11 anos | Ensinar um jogo; organizar entrega escolar |
| 12 a 14 anos | Modalidade de resposta; planejar intervalo |
| 15 a 17 anos | Primeiro dia fictício; comparar dois formatos |
| 18 a 19 anos | Compromisso inventado; pedir outra explicação |

São 16 propostas mediadas sem tela voltada à criança nos menores de 2 anos
e 18 apresentações interativas dos 2 aos 19. Não há papel, lápis, bola,
peças ou brinquedos obrigatórios. As atividades preservam a possibilidade de
participar sem tocar no tablet. Cada seleção ou desenho é efêmero, sem
pontuação ou confirmação de acerto. O texto de observação, o contexto de
apoio e as marcações de pausa/oportunidade ficam temporariamente na tela
para revisão, no contrato já existente; não há nova persistência ou envio.

Cinco MP4 originais, mudos, de 5 s e ~57 KB no total: apresentação mediada,
passagem de cenas, traço, escolha e sequência. São demonstrações reutilizáveis
dos controles, restritas ao cartão da equipe e abertas a pedido, sem
autoplay. Não mostram respostas para os itens. Os passos em texto e as
figuras continuam disponíveis quando o vídeo não abre.
Reprodução dos ativos: `python scripts/render-assistant-tablet-clips.py`
(em Linux com Pillow, FFmpeg e DejaVu Sans).

## Limites clínicos

Uma tarefa no tablet não equivale a manipular objetos, pegar no lápis,
ou a um teste validado. Não substitui tônus, reflexos, força, sensibilidade,
fundoscopia, avaliação auditiva/visual ou outras etapas físicas. Essas
dimensões não são inferidas por falta de reação, clique, tempo ou traço.
Os roteiros são observacionais, sem normas, diagnóstico ou validação
psicométrica. Idade organiza os roteiros, não é regra de desempenho.

Fontes para delimitação, não validação dos roteiros:
- Child Neurology Society, [Pediatric Neurological Examination via Telemedicine](https://www.childneurologysociety.org/wp-content/uploads/2021/08/Pediatric-Neuro-Exam-via-Telemedicine-Oct2020-v2.pdf).
- AAP, [Evidence-Informed Milestones for Developmental Surveillance Tools](https://publications.aap.org/pediatrics/article/149/3/e2021052138/184748/Evidence-informed-Milestones-for-Developmental).
- Estudo de implantação de telemedicina pediátrica, [PMCID PMC7844157](https://pmc.ncbi.nlm.nih.gov/articles/PMC7844157/).

## Verificação e reversão

Teste novo confirmou a ausência do modo antes da implementação. Depois,
Chromium com perfil tablet cobriu os 34 cartões, bloqueio de tela para
menores de 2 anos, vídeo sob demanda, escolhas por teclado, marca por toque
com desfazer, navegação entre cenas, retenção da nota temporária ao trocar
de modo e ausência de escrita clínica. O mesmo teste preserva as verificações
anteriores de acesso e do roteiro clássico. Tipos e build do cliente
passaram no ambiente local com dependências disponíveis; resta CI com o
lockfile do PR, teste em iPad físico e revisão clínica da curadoria.
Não houve teste com paciente real, mudança de autorização ou migração.
Rollback: reverter o commit da entrega. Não há dados persistidos pelo novo modo.
