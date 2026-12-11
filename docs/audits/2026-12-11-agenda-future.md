# Agenda: criação e remarcação no futuro

O `main` após a PR #1638 recusava campos inválidos de serviço, mas `create_appointment` ainda aceitava um horário local anterior ao relógio da clínica. `appointment_reschedule` já recusava passado no servidor. Esta correção aplica a mesma regra à criação e verifica criação/remarcação na interface pelo fuso configurado da agenda. O servidor permanece a autoridade.

Testes: entrada impossível e passada não grava consulta; amanhã grava; o comparador do cliente distingue Recife de UTC e recusa fuso inválido. As fixtures de leitura de consultas históricas criam primeiro um registro futuro e só então o posicionam no D1 sintético, preservando a regra da API sem eliminar a prova das bordas de hoje/ontem.

Verificação local: `operations-entrada-invalida`, `agenda-date-time`, `test:operations`, `check`, `lint` e `build` passaram. Sem migração ou dados reais. Registro retroativo deliberado continua aguardando decisão do Dr. Jadson; a interface atual não o oferece.
