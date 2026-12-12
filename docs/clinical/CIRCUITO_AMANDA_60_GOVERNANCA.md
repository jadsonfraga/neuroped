# Circuito Amanda 60 — governança da aplicação

Módulos puros, sem tela e sem gravação, que completam o motor de rota do circuito
(PR #1756) sem tocar nos arquivos dele. A ligação na tela vem em PR separada depois
que a #1756 entrar na main.

| Item do pedido | Onde | Estado |
|---|---|---|
| Protocolo versionado por avaliação | `protocolStamp` (SHA-256 por estação + impressão da rota) | pronto, sem tela |
| Justificativa para iniciar fora da faixa; trocar idade/faixa descarta | `decideEntry`, `carryJustification` (mesma regra da ficha pedagógica, #1622) | pronto, sem tela |
| Trilha de auditoria (quem, quando no tempo ativo, versão, regra, confirmação) | `appendAudit`, `pendingAdaptations`, `replayOutcomes` | pronto, em memória |
| Controle de qualidade da aplicação | `applicationQuality` (pulada, sem motivo, tempo curto/longo, apoio não declarado, domínio vazio, adaptação sem confirmação) | pronto, sem tela |
| Treino da aplicadora com exemplos sintéticos e concordância com gabarito | `circuito60Treino.ts` | **proposta aguardando aprovação do Dr. Jadson** |
| Exportação para pesquisa anonimizada | `researchExport` + `deidentificationIssue` | pronto, bloqueado sem base legal confirmada |

Nada aqui classifica a criança, gera escore, norma, percentil ou idade equivalente.
A lista de palavras de apoio (`SUPPORT_WORDS`) e os limites de tempo do controle de
qualidade (`QUALITY_MIN_FRACTION` = 15% do alvo; mais que o dobro do máximo) são regras
operacionais declaradas, revisáveis, que só sinalizam para conferência.

## Destino do registro (escolha conservadora, para ligar ou não)

**Escolhida:** nada é gravado por padrão. Quando o Dr. Jadson decidir ligar, uma flag
por clínica própria, desligada por padrão, permitirá ao médico, depois de conferir o
mapa, salvar no prontuário do paciente o mapa descritivo, o carimbo de versão e a
trilha, pelo mesmo caminho que as outras ferramentas já usam (`SaveToPatient` com
`toolReportProntuario`, PR #1716). Assim valem a retenção, a exclusão LGPD, a auditoria
e o isolamento por clínica que o prontuário já tem, sem tabela nova.

**Alternativa:** tabela própria de sessões do circuito (migração nova) com histórico
comparável estação a estação. Mais flexível para pesquisa, mas cria um segundo lugar
com dado clínico, outra regra de retenção e outra superfície LGPD. Não recomendada agora.

**Pesquisa:** só a carga de `researchExport`, baixada pelo médico, sem notas,
justificativa, títulos livres, horário, mês de idade ou identificador, e só depois de
ele confirmar base legal e destino. Sem envio automático para lugar nenhum.

Observação: a PR #1753 mantém a prévia da Amanda atual fora do prontuário. A flag de
registro do circuito segue o mesmo princípio: desligada até decisão expressa.
