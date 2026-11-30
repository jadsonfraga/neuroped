# Cogteste: observação funcional persistente no prontuário

A ficha do paciente passa a oferecer a aba Cogteste com cinco experiências exploratórias: sensório-motor, atenção/inibição, memória operacional, planejamento e raciocínio. Aplicação, pausa, retomada, medidas de software e registros humanos usam os eventos cifrados já existentes, com isolamento por clínica/paciente e revisão clínica manual. O reenvio de uma gravação sem confirmação reconhece a mesma versão sem duplicar o registro.

A abertura reutiliza a logo de Dr. Jadson Fraga e o mascote do aplicativo, com cartões em tons suaves. A sessão retira o mascote e conserva os estímulos e parâmetros das tarefas. Menores de dois anos recebem atividade física mediada. Nenhuma pontuação normativa ou interpretação diagnóstica automática foi adicionada.

Validação local: check, lint, build, test:cognitive, test:patient-safety, test:live-diaries e test:quick-wins passaram após incorporar main `fdf485a`. Handler LIVE real, middleware, cifragem e migrations foram exercitados com SQLite e dados sintéticos. Interface testada no navegador, inclusive reenvio após confirmação perdida; inspeção CSS em larguras de celular e tablet. Consultar COGTESTE.md/TESTES.md para limites precisos.

Não cria migração, amplia permissões nem altera protocolos autorais. Portal domiciliar direto, exportação automática PRÉ/PANT/PANTY, validação psicométrica e homologação clínica continuam pendentes. Revisão clínica usa a permissão existente, sem novo verificador de credencial médica.

Rollback: reverter o commit visual restaura a apresentação; retirar a integração de UI desativa o laboratório. Se houver dados em staging, manter o schema leitor e conservar eventos cifrados; não apagar dados ou reverter schema cegamente.

Antes de merge: vincular issue rastreadora, revisão do responsável e checks obrigatórios verdes. Publicação exclusivamente pelos workflows oficiais da main; Cloudflare canônico e Vercel no mesmo SHA. Esta descrição foi preparada localmente; não comprova criação de PR ou deploy.
