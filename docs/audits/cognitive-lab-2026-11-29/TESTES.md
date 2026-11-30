# Evidências de engenharia — 29/11/2026

Somente dados sintéticos. Resultados locais não equivalem a CI remoto, autorização de release ou validação clínica.

## Comandos e resultado observado

| Comando | Resultado | Escopo |
|---|---|---|
| `npm ci` | saída 0 | Dependências do lockfile; sem adicionar dependências |
| `npm run check` | saída 0 | TypeScript frontend/servidor e Functions |
| `npm run lint` | saída 0 | Zero avisos permitidos; repetido após o ajuste final do harness |
| `npm run build` | saída 0 | Build cliente e servidor; aviso de bundles grandes preexistentes |
| `npm run test:cognitive` | saída 0 | Nova suíte e regressões cognitivas/Sonda/Super NeuroPad já presentes |
| `npm run test:patient-safety` | saída 0 | Prontuário, paginação, replay, fonte e segurança do paciente |
| `npm run test:clinical` | saída 0 | Regressão clínica/preconsulta existente; rodada anterior ao fechamento do orçamento de payload |
| `npm run test:quick-wins` | saída 0 | Gates existentes, RBAC e rotas; rodada anterior ao último ajuste de capacidade/harness |
| `npm run audit:security` | saída 0 com exceção existente | Gate high/critical, não ausência universal de vulnerabilidades |
| `node --import tsx --test tests/unit/cognitive-functional.test.ts` | **8 testes; 8 passaram; 0 falhas; 0 pulados** | Repetido após os últimos ajustes de backend/harness |
| `npm run check:functions` | saída 0 | Repetido após simplificação final da validação LIVE |
| Testes unitários de exame por idade/observação social | saída 0 | Regressão dirigida dos módulos preservados; não houve execução de toda a suíte visual desses módulos |

A rodada combinada final `check && lint && test:cognitive && test:patient-safety` terminou com saída 0; depois foram repetidos o teste focal, Functions e lint para a pequena alteração do helper de sessão sintética. Nenhum teste existente foi enfraquecido ou marcado como skip.

O gate de segurança utiliza a exceção já existente para `picomatch` / GHSA-fc5q-39xc-vjpf, válida até 01/12/2026, conforme `docs/audits/SECURITY_EXCEPTION_GHSA-fc5q-39xc-vjpf_2026-11-17.md`. Também há avisos abaixo de high no relatório de dependências. Não se alterou a allowlist. A aprovação local do gate não remove essas pendências existentes.

## O que a suíte nova realmente verifica

1. 12 faixas originais, limites 12 e 239 meses, recusa de 240 meses, escolha funcional independente e geração determinística em 13.680 combinações estruturais.
2. Subida após consistência independente; descida com omissões/apoio; referência fixa; rejeição de tentativas fora da sequência ou fora de execução.
3. Comparação longitudinal conservadora diante de ajuda, parâmetros diferentes e interrupções.
4. Fonte familiar separada, recusa de atribuição de latência digital à mediação e de falsa mensuração pelo software em atividade física.
5. Mudanças de família de raciocínio; memória inversa; percursos solucionáveis verificados por busca em todas as combinações exercitadas de faixa/nível.
6. Migrations existentes, handler LIVE e middleware reais, SQLite, payload cifrado, recuperação exata, replay 200, conflito 409, paciente errado 404, clínica sem acesso 403 e assistente sem escrita 403. Renovação do token de fixture e leitura subsequente também exercitadas.
7. Falha de conexão ou registro incompatível lança erro; não se converte em sucesso nem em histórico vazio.
8. Notas extensas Unicode e trilha de ações fecham a aplicação com margem para interpretação final; o payload resultante é aceito pelo endpoint real dentro do limite de 100 KB.

Saída focal conservada em [testes-funcionais.txt](testes-funcionais.txt). [MANIFEST.sha256](MANIFEST.sha256) identifica os arquivos de implementação/teste entregues; os hashes não são selo de validação clínica.

## Verificação interativa executada

Foi usada a implementação real de `FunctionalLab` em harness local com banco sintético e handlers/middleware reais. O shell de autenticação/paciente era sintético: não se declara homologação da navegação completa autenticada.

| Experiência | Ação observada no navegador | Resultado observado |
|---|---|---|
| Sensório-motor | 18 meses, resposta física, registro humano, pausa, salvar, 503 depois do commit, reenvio, recarga, retomada e segunda oportunidade não avaliável | Registro único recuperado; snapshot mais recente com 2 tentativas e 1 interrupção |
| Atenção | Ativação pelo teclado, resposta correta; depois ausência de resposta com assistência completa | Registro com 2 tentativas, 1 acerto, 1 omissão e 1 apoio; fonte e contexto preservados |
| Memória | Apresentação temporal, botões desabilitados durante sequência; resposta errada deliberada | 1 tentativa registrada, 0 acertos; registro recuperado no histórico |
| Planejamento | Movimento, desfazer e percurso válido até o objetivo | 1 tentativa correta; trilha de ações armazenada |
| Raciocínio | Escolha correta, conclusão, interpretação manual, revisão, salvar e recarregar | Sessão recuperada com revisão registrada, sem duplicar a sessão no histórico |

Após recompilação, a sessão sintética de longa duração expirou e a UI exibiu indisponibilidade, sem alegar ausência de dados. A API retornava `UNAUTHENTICATED`. O harness recebeu renovação de sessão sintética por mecanismo real, sem alterar prazo de tokens ou middleware de produção. Após reiniciar o processo (banco deliberadamente em memória), uma nova aplicação sensório-motora foi salva, recebeu o 503 previsto, reenviada e recuperada como um único registro. Não se afirma teste de 15 minutos adicional da expiração automática após esse ajuste; a emissão/uso do novo token foi exercitada na suíte focal.

Inspeção visual desktop realizada: cartões, formulários, tipografia e estado de seleção renderizaram com os estilos do sistema. Responsividade CSS e controles semânticos existem, mas **não foram homologados em tablet/celular, leitor de tela ou hardware assistivo**. Nenhuma alegação de equivalência visual aos aplicativos de referência.

## Limites da evidência

- Sem dados reais, acesso a banco clínico, deploy, merge ou migração de produção.
- Sem testes de carga, pentest, precisão temporal em múltiplos dispositivos ou atestação de integridade do navegador. O servidor valida estrutura, proveniência e permissão; não reconstitui independentemente toda a execução do cliente.
- Sem `verify:release` integral. As suites e gates acima são os efetivamente executados.
- Nenhum percentil, QI, idade mental, probabilidade diagnóstica ou eficácia clínica foi calculado ou validado.
- Pausa descarta a tentativa ainda em andamento, preserva o conjunto já encerrado e registra a interrupção; uma trilha parcial não se transforma automaticamente em resultado.
