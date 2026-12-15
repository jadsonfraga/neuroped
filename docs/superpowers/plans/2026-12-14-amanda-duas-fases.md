# Amanda 60 em dois blocos · entrega incremental

Rastreabilidade: #1755 (matriz clínica). Base auditada: `c050d0f11cd3`.
O piloto permanece suspenso. Este primeiro PR não registra prontuários, não cria
rota de produção e não muda a Amanda clássica. Reversão: reverter o PR.

1. **Motor isolado (este PR).** Reusar estações do catálogo atual; calcular 19
   faixas anuais; preferir cobertura ao aprofundamento; não deslocar atividade
   física para a sala; fechar cada bloco em até 30 min ativos; reservar os 5 min
   finais da Sala para registros; nunca converter estação não alcançada em
   dificuldade. Testar máquina de estados, identidade, cronômetro e mapa.
2. **Aplicação guiada.** Integrar ao ponto de entrada existente sem mudar a flag.
   Evoluir cartão Prepare → Diga → Observe → Registre; usar apenas instruções,
   repetições e alternativas já aprovadas. Manter gesto prolongado confirmado,
   proteger foco, fechamento/reabertura e fidelidade do registro de cada
   estímulo. Reusar componentes do circuito e da Amanda clássica, com teste
   real de interação para cada família de estímulo; não marcar apresentação de
   recurso que não foi montado. Falta apresentação integrada das estações
   digitais não EON (incluindo DIRECT-5) nesta fatia.
3. **Esteira e mapas.** Montar fila e revisão, com confirmação de identidade
   sempre que retomar; distinguir mapa parcial de final por fase e atividade de
   origem; acrescentar motivo explícito de encerramento antecipado, texto literal
   e detalhes de episódio; validar o limite de uma página com conteúdo sintético
   representativo. Visão simultânea entre dispositivos, se necessária, exige uma
   solução autorizada de acesso por papel e clínica, TTL e auditoria, sem ampliar
   retenção ou compartilhar por link público. O motor local não é sincronização.
4. **Homologação.** E2E com estímulos reais por faixa e simulação A→B, com relógio
   controlado para limites e medição separada de operações reais. Menores de dois
   anos continuam no fluxo legado. Aos 20 anos, não há protocolo de origem:
   falha fechada até haver conteúdo aprovado. Revisão de segurança e autorização
   expressa de merge; preservar suspensão e conferir os SHAs servidos antes
   de atribuir qualquer comportamento a produção.

## Lacunas deste recorte

- A cobertura por domínio é calculada a partir da atividade de origem. Não
  confundir faixa anual de roteamento com conteúdo anual aprovado. Nenhum
  exame novo de tônus ou força está autorizado; não inventar manobra ou
  transformar descrição de movimento espontâneo em exame.
- A ordem respeita o orçamento total; divisões de 7/6/6/4/4 são metas, não
  autorização para encurtar um estímulo preexistente. A Sala não inventa
  um segundo contexto de uma habilidade nem substitui lacuna clínica.
- Timings do motor são sintéticos. Não provam 90 minutos na operação clínica,
  zero espera, leitura de mapa em dois minutos ou entrada em menos de um minuto.
- Verificação da opção nova na rota real, barreira infantil, impressão, captura
  completa de estímulos e interação entre dispositivos permanecem fora deste PR.

## Matriz do planejador (mês inicial, recursos padrão)

Pré/Sala indicam **roteamento**, não aplicação observada, equivalência de
habilidades nem aprovação. O teste unitário percorre todos os meses com conteúdo;
nenhuma linha é prova E2E do novo fluxo.

| Idade | Pré: domínios | Sala: domínios | Sem conteúdo ativo na fonte | Prova do novo fluxo |
|---|---|---|---|---|
| 2 | social, cognicao, motor-grosso | motor-fino | linguagem | Unitário; E2E pendente |
| 3 | social, cognicao, motor-grosso | motor-fino | linguagem | Unitário; E2E pendente |
| 4 | linguagem, cognicao, motor-grosso | motor-fino, linguagem | social | Unitário; E2E pendente |
| 5 | social, cognicao, motor-grosso | social | linguagem, motor-fino | Unitário; E2E pendente |
| 6 | social, cognicao, motor-grosso | cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 7 | social, cognicao, motor-grosso | cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 8 | social, cognicao, motor-grosso | cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 9 | linguagem, social, cognicao, motor-grosso | cognicao | motor-fino | Unitário; E2E pendente |
| 10 | linguagem, social, cognicao, motor-grosso | cognicao | motor-fino | Unitário; E2E pendente |
| 11 | linguagem, social, cognicao, motor-grosso | cognicao | motor-fino | Unitário; E2E pendente |
| 12 | social, cognicao, motor-grosso | social, cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 13 | social, cognicao, motor-grosso | social, cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 14 | social, cognicao, motor-grosso | social, cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 15 | linguagem, social, cognicao, motor-grosso | cognicao, linguagem | motor-fino | Unitário; E2E pendente |
| 16 | linguagem, social, cognicao, motor-grosso | cognicao, linguagem | motor-fino | Unitário; E2E pendente |
| 17 | linguagem, social, cognicao, motor-grosso | cognicao, linguagem | motor-fino | Unitário; E2E pendente |
| 18 | social, cognicao, motor-grosso | social, cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 19 | social, cognicao, motor-grosso | social, cognicao | linguagem, motor-fino | Unitário; E2E pendente |
| 20 | — | — | linguagem, social, cognicao, motor-grosso, motor-fino | Unitário; E2E pendente |
