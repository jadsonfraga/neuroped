# Arquivamento oportuno de PDFs com recibo incerto

Refs [#800](https://github.com/jadsonfraga/neuroped/issues/800). Base auditada: `2cf1e731e397d11f7951023a9d0e996b3ebf92ef`.

## Causa reproduzida e correção

O filtro de transporte era chamado antes de renderizar os PDFs. Assim, um registro com recibo `pending` bloqueava, de uma vez, o transporte (correto) e a geração dos PDFs **novos, sem recibo** (indevido). A etapa de upload de artefatos pode rodar após falha, mas, nessa situação, não encontra os PDFs novos. Um recibo vazio também podia ser confundido com sucesso sem trabalho.

A seleção agora separa modelos novos e recebimentos incertos. Os novos PDFs em branco são renderizados para conferência; os ligados a recibos incertos ficam fora desses arquivos. O envio continua bloqueado para todo o lote até reconciliar o recibo. Se não houver modelo novo, a presença de recibo incerto ainda reprova o job, em vez de sinalizar uma execução vazia bem-sucedida. Recibo inválido ou conflitante permanece erro.

O comportamento de transporte não muda: persistir intenção antes de SMTP DATA, registrar aceite apenas após resposta positiva, não reenviar automaticamente depois de falha incerta. Aceite SMTP não comprova entrega final. Esta reprodução não identifica, por si só, a causa da execução de produção citada na issue.

## Ensaios locais

- Preparação de fontes com o script canônico em uma worktree nova. Os modelos foram usados apenas em branco; nenhuma fonte clínica alterada ou incluída no diff.
- Antes da correção, a suíte com os testes novos reproduziu duas falhas (0 em vez de 2 PDFs novos e recibo vazio não rejeitado), sem chamadas externas.
- Depois: `python -m unittest discover -s tests/unit -p test_authorial_scale_delivery.py -v`, **26/26**, exit 0, com ReportLab 4.4.9. Testes incluem PDFs reais e SMTP/recibo substituídos por dublês: aceite seguido de falha ao gravar o recibo não permite segunda tentativa cega.
- `node --test tests/unit/authorial-delivery-failure.test.cjs tests/unit/authorial-package-unique.test.mjs`, **21/21**, exit 0. `git diff --check`, exit 0.

## Limite e rollback

A issue de produção permanece aberta. Para recuperação real, conferir o recebedor/provedor e o recibo durável do lote original; não executar novamente o envio sem reconciliar o resultado incerto. Nenhum SMTP, recibo GitHub, segredo, configuração, workflow em produção ou dado de paciente foi tocado no ensaio. A mudança não modifica o transporte, o agendamento ou a condição de upload.

Reverter o PR restaura o bloqueio da renderização juntamente com o envio. Nenhuma migração, alteração de permissão ou reconciliação automática de recibos é necessária para reverter.
