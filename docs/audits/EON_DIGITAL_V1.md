# EON Digital — Tablet único (issue #1551)

Instrumento autoral experimental de observação mediada, 24–71 meses. Não constitui ADOS-2, teste normativo ou diagnóstico. 32 missões distintas, 96 indicadores de observação, oito por módulo anual. O tablet é compartilhado; o registro não atribui automaticamente os toques à criança. A assistente conduz, registra e encerra; a decisão clínica pertence ao médico. Sem pontuação ou inferência automática.

- Rota /eon-digital, em DESTAQUES e no grupo de exame, lazy load. Preserva os nove primeiros atalhos e não interfere nos dois cartões-herói existentes.
- Acesso remoto admin/professional/operator, mesma política de Só tablet. Sessão em memória, isolada por usuário/clínica, sem nova API, migração, storage local ou escrita em prontuário. Exportação explícita de texto; não enviar dados a serviços externos.
- A interface infantil utiliza pictogramas, cenas, turnos, escolhas, revelações, montagem, mudanças de regra e traçado digital. A tela não mede motricidade ampla, tônus, reflexos ou diagnóstico. Sem feedback de acerto/erro, recompensa por desempenho, pressão temporal, música ou estímulo rápido.
- Ajuste de módulo explicitamente motivado; idade cronológica preservada; recusa, ausência de oportunidade e não registro distintos. Interromper imediatamente diante de sofrimento.
- Validação pendente: revisão clínica do roteiro, treinamento supervisionado, QA visual no tablet físico, concordância entre observadores. Nenhuma alegação de validade psicométrica.
- Testes: npm run test:eon-digital; npm run test:e2e:eon-digital (gate de prontidão, com toque em Chromium e comparação do TXT com a revisão); npm run check; npm run build:client; npm run test:known-routes; npm run audit:navigation; CI de release. Verificar em dispositivo real a sequência completa dos quatro módulos, interrupção, navegação, retorno, acesso de operator, exportação e ausência de dados clínicos persistidos.
- Uma estação pulada fica como não aplicada e não aceita achados de uma oportunidade que não ocorreu. Preserva recusa, ausência de oportunidade e não registro.
- Rollback: reverter integralmente o PR, sem efeito em banco de dados. Não há alteração de dados históricos.
