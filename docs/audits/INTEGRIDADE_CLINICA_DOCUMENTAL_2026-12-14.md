# Integridade clínica e documental · 14/12/2026

Escopo: PRÉ livre, contratos clínicos e prova de recuperação de fixture.
Nenhum prontuário real, envio, assinatura clínica, emissão, flag ou deploy.
Testes locais sobre main `098749c`, com dependências já presentes
(o plugin Vite local era 6.3.0; o lockfile dessa main é 6.3.1).
No início da rodada, a sentinela Vercel confirmou prefixo `c050d0f11cd3`;
a publicação canônica anterior `c050d0f` é confirmada no
[deploy oficial](https://github.com/jadsonfraga/neuroped/actions/runs/49419545539).
Isso não comprova o novo PR publicado.

| Fronteira | Resultado e limite |
|---|---|
| Cadastro → leitura | Handlers reais criaram Alfa e Alba, com nomes parecidos e datas distintas; a busca devolveu ambos com IDs/datas corretos. O cadastro não foi executado pelo formulário de produção. |
| PRÉ livre → prontuário | Defeito reproduzido: o formulário oferecia escrita direta do rascunho por um seletor posterior e chamava impressão com fac-símile. Ação direta retirada só desta página; impressão contém “RASCUNHO · NÃO LIBERADO”, sem imagem de assinatura. Continuam geração, cópia, impressão de rascunho e política de persistência local existente; fluxo clínico explícito em outras telas não foi alterado. |
| Troca, recarga e expiração | Chromium: Alfa, recarga limpa, Alba sem reapresentar texto de Alfa, depois 401 simulado sem reapresentar nenhum rascunho; zero chamadas de escrita clínica e de API do fac-símile. Teste separado dos handlers: A→B→A por ID e sessão genuinamente expirada na fixture, 401 em leitura/escrita, quatro tabelas intactas. A interface do atendimento inteira sob expiração real não foi certificada. |
| Atendimento → prontuário/documentos | Handlers de observação e rascunho conferidos por paciente e ID. Tentar atualizar rascunho de A com paciente B devolve 404. Tentativa de publicar um PDF sem assinatura recebe `SIGNATURE_VERIFIER_UNAVAILABLE`. Teste não depende de abrir ou escrever em uma agenda. |
| PANT | Contrato local com aceite/hash sintéticos, bloqueio de alteração e releitura dos bytes em SQLite descartável. Continua `BLOCKED_EXTERNAL_PANT_V12`: falta runtime canônico (BUS → CURRENT → V12), ativos/manifesto verificados, aceite humano pelo hash exato, QA oficial e assinatura de homologação verificada e releitura no destino autorizado. O certificado efêmero da prova não é assinatura clínica. |
| Exportação e recuperação | Exportação real pela API local com `complete=true`, manifesto SHA-256 validado e vínculos e conteúdo dos dois pacientes. Backup independente da base clínica sintética restaurado em novo arquivo SQLite: quatro tabelas comparadas integralmente, integridade e chaves estrangeiras verdes, dois anexos de teste **embutidos no conteúdo cifrado** recuperados e re-hasheados. Não é importação oficial do JSON de exportação, nem restauração de objetos R2 de produção. |
| LGPD publicada | A [auditoria oficial](https://github.com/jadsonfraga/neuroped/actions/runs/49406424717) registrou `LGPD_EXPORT_EXECUTION_NOT_VERIFIED`. Não prova vazamento. Falta o recibo do smoke autorizado com duas clínicas de teste isoladas, exportações aprovadas, gravação/releitura no bucket privado R2, SHA-256, ledger e validação pelo health. Não foi disparado nesta frente. |
| MEVO | Contratos locais passaram preservando o bloqueio com flag desligada. Falta fechar modelo de parceria/contratação e documentação, credenciais e sandbox, habilitação homologada para os tipos de receita, validação/dispensação/cancelamento em homologação, e teste autorizado da farmácia com retorno de status e vínculo no prontuário. Nenhuma ativação, assinatura, prescrição ou envio real. |
| Amanda | A verificação de sua prévia está fora da zona autorizada; não foi reexecutada, aberta nem editada nesta frente. Nenhuma alegação de nova prova dessa fronteira. |

## Reprodução local

- `node --import tsx --test tests/unit/preconsulta-prontuario.test.ts tests/unit/preconsulta-age-validation.test.ts`:
  teste novo vermelho na base pelo atalho e impressão anterior; verde após.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/caminho/chromium node tests/e2e/pre-consulta-rascunho.mjs`:
  cliente autenticado compilado; API de UI sintética; nenhum arquivo real.
- `node --import tsx --test tests/unit/integridade-clinica-recuperacao.test.ts`:
  handlers reais, identidades e banco descartáveis.
- `npm run test:e2e:pant-contract-synthetic`, `node --import tsx --test tests/unit/lgpd-run-export-endpoint.test.ts tests/unit/mevo-prescription.test.ts`, e
  `python3 -B tests/unit/value-restore.test.py`: mecanismos locais; não liberação clínica.

Reversão da mudança de UI: revert deste commit, sem migração. Isso reabriria
a ação de gravação direta e a impressão anterior no PRÉ livre; só faça se o
responsável clínico aceitar esse risco. Não desligar gates externos.
