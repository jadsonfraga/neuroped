# Entrada de laudo no Filtro de Escalas
- Preservar a seleção manual de queixas, condições e sintomas. Acrescentar entrada assistida por texto colado, com campos de relato familiar e medicação em uso separados.
- Derivar apenas sinais reconhecidos por regras conservadoras e rastreáveis. Revisar um trecho por sugestão; nenhuma marcação automática ou diagnóstico inferido. Medicação não alimenta o reconhecimento.
- Reusar o motor de escolha direta, idade exata, respondente e limites já vigentes. Mostrar até três opções e lacunas, sem completar vagas artificialmente.
- Evitar gravação da entrada e de seus critérios derivados na URL ou no estado persistido. Não há upload, OCR, dados reais ou mudança do ranking. Testar primeiro contexto, depois navegação no navegador. Reversão pelo revert do PR, sem migração.
