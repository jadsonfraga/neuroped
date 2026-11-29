# NeuroPed Cognitive Lab — núcleo funcional 0.1.0

Atualização posterior: [aba Cogteste, identidade visual e integração local da main](COGTESTE.md). Este documento preserva o escopo da primeira entrega.

Data: 29/11/2026. Branch local: `feat/cognitive-lab-functional-observation`.
Base auditada: `dfc406f60d3eccafdfa049f1419368006b734edf` de `jadsonfraga/neuroped`.

**Entrega de engenharia em bancada, sem merge, publicação ou uso em pacientes.** Cinco experiências implementadas sobre os eventos clínicos existentes. Não representa conclusão da missão de dez domínios, homologação clínica, validação psicométrica ou certificação LGPD. Conforme orientação posterior do solicitante, a ampliação foi suspensa para finalizar este núcleo.

## O que está construído

A ficha do paciente LIVE ganhou uma aba Cognitive Lab, visível para quem já possui `clinical.write`. Usa o mesmo contexto de clínica, paciente, autenticação, permissões, cifragem, prontuário e invalidação de consultas. Não cria banco, sistema de login, prontuário ou rota pública paralelos. O componente fica montado quando a aba muda; a aplicação pausa para evitar respostas cronometradas em segundo plano.

| Experiência | Interação efetivamente implementada | Limite importante |
|---|---|---|
| Exploração sensório-motora | Guia físico, oportunidades de exploração/imitação/brincadeira/construção, registro observado/não observado/não avaliável | Resposta do adulto não vira medida digital da criança; roteiro exploratório, sem marco normativo |
| Atenção/inibição | Alvo e não alvo, janela configurável, mudança explícita de regra, distratores em variantes avançadas | Visual; sem estímulos auditivos e sem inferência automática de atenção ou impulsividade |
| Memória operacional | Sequência espacial com apresentação temporal, resposta sequencial e variante inversa | Não discrimina sozinho codificação, retenção e recuperação; sem tarefa auditiva |
| Planejamento/flexibilidade | Percurso com obstáculos, movimentos válidos/inválidos, desfazer, ponto intermediário em variante avançada | Estratégia não é inferida da trilha; poucos tipos de tabuleiro, sem banco extensivo |
| Raciocínio | Associação de formas, padrões, sequências quantitativas e transformação de exemplos | Carga escolar/linguística explícita; não é medida validada de inteligência |

As cinco compartilham seleção, configuração, aplicação, pausa, repetição/demonstração, ajuda, interrupção, conclusão, salvamento, recuperação e revisão clínica manual. A aplicação é encerrada ao alcançar 40 tentativas ou o orçamento de tamanho do registro, deixando margem para notas e respeitando o limite de 100 KB da API. Encerramento técnico não significa suficiência clínica.

## Auditoria e reutilização

Leitura dirigida de arquitetura e fluxos relevantes; não é alegação de revisão linha a linha de todo o repositório ou de auditoria de produção.

| Área existente | Achado e decisão |
|---|---|
| `client/src/pages/pre-consulta.tsx`, `resumo-pre-consulta.tsx`, portal familiar | Fluxos próprios de pré-consulta e entrega familiar; preservados. Não se concedeu escrita clínica à família. O novo modo domiciliar é **registro profissional de relato**, não portal de aplicação domiciliar |
| `exame-via-assistente.tsx`, `exame-por-idade.tsx` | Fluxos autorais e faixas existentes preservados; o catálogo do laboratório importa os rótulos de `data/exame-por-idade.ts` |
| `components/observacao-social` | Observação qualitativa e sessão existentes; não duplicados nem reinterpretados. Integração ao novo histórico permanece pendente |
| `features/cognitive-lab` legado | Runners e armazenamento transitório existentes; rota antiga encaminhada a `/testes-diretos`. Reutilizados utilitários determinísticos, sem reativar a persistência legada bloqueada em LIVE |
| Sonda Dez / Testes diretos / Super NeuroPad | Protocolos próprios preservados. O laboratório reside no mesmo diretório de feature e acrescenta registro funcional longitudinal ao prontuário; não substitui nem muda itens/critério desses protocolos |
| `shared/clinical-core.ts` | Evento `observation` recebe campo opcional estrito `cognitiveLab`. Consumidores antigos conservam os campos existentes |
| `functions/api/live/events/index.ts` | Mantém autorização, billing, tenant/paciente, cifragem e trilha existentes. Reutiliza confirmação idempotente estrita para snapshot e revisão |
| `prontuarioActiveEvents.ts`, `PatientCockpit.tsx` | Leitura paginada e verificação de escopo reutilizadas. Resumo do laboratório aparece como observação do prontuário; histórico funcional apresenta a revisão mais recente de cada sessão |
| PRÉ / PANT / PANTY e renderizadores | Regras e renderização não modificadas. **Não há exportação automática aprovada para esses fluxos** |
| Express local / Cloudflare LIVE | Schema compartilhado; nova UI habilitada no contexto LIVE. A gravação real testada foi a Function canônica. Não se criou writer divergente Express |

## Contrato de dados e segurança

- Zod estrito, versão da tarefa, 12–239 meses e 12 faixas existentes. Faixa funcional é escolha de tarefa, nunca idade mental. A [matriz executável](MATRIZ.md) explicita as 60 combinações de faixa/domínio e a complexidade.
- Quatro camadas distintas: medidas de software, observação humana, relato familiar e interpretação clínica. Latência é da primeira resposta após o início da fase de resposta; na memória, após apresentação da sequência. Duração inclui a interação de aplicação; não equivale a tempo cognitivo puro.
- Em atividade física, apontamento e CAA mediados, latência da criança é nula. Menores de dois anos recebem exclusivamente propostas físicas. Relato domiciliar não pode ser enviado como mensuração direta.
- Trilha de selecionar, desfazer, repetir e movimento inválido; até 80 ações por tentativa, com indicação explícita de truncamento. Desfazer é ação técnica; não confirma autocorreção cognitiva. Estratégia, perseveração, emoção, intenção e frustração dependem de observação humana.
- Adaptação determinística: acertos independentes consecutivos, erros/omissões, compreensão e apoio; parâmetros e transições registrados. Referência fixa desativa adaptação. Registro humano não aciona progressão automática. Ajuste manual após pausa fica documentado.
- Referência comparável exige versão/parâmetros/quantidade equivalentes, medidas diretas, compreensão, ausência de assistência, repetição, interrupção ou mudança de nível. Mesmo uma referência íntegra **não prova equivalência psicométrica**; prática, ambiente e condições precisam de revisão. Não há gráfico que agregue níveis diferentes.
- Snapshot salvo apenas fora da execução. Reenvio após resposta incerta usa exatamente o mesmo corpo/id/revisão. A API verifica paciente, autor, status e conteúdo; divergência retorna conflito. Novas revisões são eventos adicionais, sem apagar trilha anterior.
- Sem rascunho clínico em localStorage/IndexedDB, novas chamadas de IA, câmera, áudio, SDK de analytics ou telemetria. Perda de página antes da gravação confirmada pode perder o rascunho: a interface avisa e protege saída. Falha de histórico nunca é apresentada como ausência de avaliações.
- Permissões existentes continuam sendo a autoridade. `clinical.write` inclui owner, clinic_admin e professional; **não certifica habilitação médica**. A revisão é atribuída ao autor autenticado. Verificação de credencial médica e aprovação de documentos continuam sendo responsabilidade do fluxo clínico existente e da homologação, não um recurso novo comprovado nesta entrega.
- API e dados de produção não foram acessados. O teste aplica migrações em SQLite sintético isolado. Nenhuma migração de schema foi necessária para o campo opcional cifrado; compatibilidade do schema e migrations existentes foi exercitada.

## Evidências e reprodução

Comandos executados com saída 0 antes do fechamento: `npm ci`, `npm run check`, `npm run lint`, `npm run build`, `npm run test:cognitive`, `npm run test:quick-wins`, `npm run test:clinical`, `npm run test:patient-safety`, `npm run audit:security`; testes unitários de exame por idade e observação social também executados. O arquivo [TESTES.md](TESTES.md) delimita a rodada final e a evidência por requisito. Logs resumidos e hashes estão junto a esse arquivo.

A suíte nova usa o handler REAL de Functions, middleware, cifragem e SQLite com migrações, não apenas mocks de resultado. A cobertura de idade configura 228 idades mensais × 12 níveis funcionais × 5 tarefas: **13.680 cenários estruturais**, sem alegação de adequação clínica validada de cada conteúdo. A matriz ainda possui famílias compartilhadas entre faixas.

A interface real `FunctionalLab` foi exercitada no navegador em harness sintético, com as cinco aplicações concluídas, gravação/recarga, revisão e recuperação. O primeiro POST foi realmente gravado e sua confirmação substituída por 503 pelo harness: o reenvio recuperou o registro único. A página de paciente autenticada completa não foi homologada no navegador; a montagem foi verificada por TypeScript/build e revisão de código. O harness não substitui aprovação de acesso em produção.

Reprodução da bancada (apenas ambiente local com dados sintéticos):

```sh
npm ci
npm run check
npm run lint
npm run test:cognitive
npm run test:patient-safety
npm run test:quick-wins
npm run build
node --import tsx tests/helpers/build-cognitive-lab-preview.mts
node --import tsx tests/helpers/cognitive-lab-preview.mts --port 5000
```

O harness perde os dados sintéticos ao encerrar o processo; não faz parte do bundle de produção. Em ambientes de preview gerenciado, usar o mecanismo de preview do ambiente. Não publicar o harness. Para regenerar a matriz: `node --import tsx tests/helpers/generate-cognitive-matrix.mts`.

## Pendências antes de homologação ou ampliação

1. Revisão clínica dos roteiros, instruções, confundidores e pré-requisitos por faixa. Estudo de usabilidade e acessibilidade com usuários; validação psicométrica permanece inexistente.
2. Teste visual em tablet/celular, leitor de tela, dispositivos assistivos, variação de browser/dispositivo e tempos de resposta. CSS responsivo, botões semânticos e teclado implementados; cobertura desses dispositivos ainda não demonstrada.
3. Aplicação ponta a ponta na ficha de paciente autenticada, em staging autorizado, incluindo revisão de credenciais de quem pode assinar a interpretação.
4. Portal domiciliar autenticado e consentimento/contexto de coleta; atualmente somente registro profissional do relato. Assistente sem `clinical.write` não ganhou acesso; delegação de aplicação exige definição de permissão própria.
5. Adaptador revisado para PRÉ/PANT/PANTY; resolução de proveniência familiar e seleção explícita do médico. Não inferir que a observação registrada já entrou em um laudo.
6. Painel multidomínio com marcações humanas de habilidades demonstradas/emergentes e comparação contextual entre domicílio/consultório. O que existe hoje é histórico funcional e elegibilidade conservadora de referência, não painel cognitivo completo.
7. Conteúdos auditivos, banco maior de problemas inéditos e variações substanciais em todas as faixas; ampliar apenas após revisar este núcleo. Linguagem, cognição social, práxias específicas, pedagogia e criatividade ainda não receberam experiências novas.
8. Benchmark completo em demonstrações reais: nesta entrega houve consulta documental às fontes oficiais e uma interação real GeoGebra; os demais produtos não foram todos executados. [Escopo e fontes](BENCHMARK.md).
9. Push/PR restrito ao repositório NeuroPed: bloqueado por ausência de autenticação GitHub de escrita nesta sessão, conforme [registro externo](../BLOCKED_EXTERNAL_GITHUB_COGNITIVE_LAB_2026-11-29.md). Branch e commit locais são revisáveis; nenhum PR remoto foi inventado.

## Rollback e liberação

Sem migração nova. Reverter o commit da integração retira a aba e o novo writer. Não apagar eventos que eventualmente existam em staging: conservar o schema leitor durante rollback com dados ou exportá-los sob política autorizada. Reversão cega de schema não é recomendada após uso.

Antes de merge: revisão do diff e do contrato clínico, verificações de CI requeridas pelo repositório e aprovação do responsável. Antes de deploy clínico: fechar as pendências críticas de autenticação/revisão, usabilidade, privacidade e staging. Não foi executado `verify:release` completo; esta entrega não equivale à autorização de release.
