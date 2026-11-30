# Renderizador do app: documentos extensos sem extravasamento

Manter jsPDF, identidade visual, ativos locais, revisão e assinatura. Não alterar o motor Windows, Markdown aprovado, status, manifesto ou dados. Tratar dois limites no paginador existente.

1. Fixar testes para uma palavra/identificador maior que a área útil e para tabela cujo cabeçalho cabe numa página, mas não junto do fecho.
2. Quebrar só palavras que não cabem em uma linha vazia, usando clusters Unicode e a fonte real. Não inserir hífen, mudar o texto original, reduzir fonte ou cortar glifos.
3. Antes de repaginar uma tabela, verificar se uma página nova permitiria avançar uma linha na passagem atual, incluindo a reserva final. Se não, recusar explicitamente; não gerar um PDF parcial ou relaxar a proteção do fecho.
4. Rodar testes de texto, preenchimento e navegador. Conferir posições de texto e imagens de todas as páginas da amostra. Rollback: reverter somente o patch do renderizador; nenhuma migração.
