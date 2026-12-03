export const motorLimits = "Esta observação não mede força, tônus, reflexos ou amplitude articular. Não solicite esforço, não use resistência, não mobilize articulações e não proponha testes de equilíbrio. Se houver dor, desconforto ou recusa, pare.";

type MotorGuide = {
  title: string;
  mode: "spontaneous" | "voluntary";
  focus: "hand" | "arms" | "feet";
  observe: string;
  record: string;
};
const movement = (mode: MotorGuide["mode"], focus: MotorGuide["focus"], title: string, observe: string, record: string): MotorGuide => ({
  mode, focus, title, observe, record,
});
const natural = (...args: Parameters<typeof movement> extends [unknown, ...infer Rest] ? Rest : never) => movement("spontaneous", ...args);
const option = (...args: Parameters<typeof movement> extends [unknown, ...infer Rest] ? Rest : never) => movement("voluntary", ...args);

const guides: Record<string, MotorGuide> = {
  "Nascimento a 27 dias": natural("hand", "Mãos visíveis no colo", "Sem mudar a posição do bebê, deixe a mão aparecer espontaneamente. Observe se a mão visível mudou de posição durante a vigília tranquila.", "Qual mão estava visível, estado de vigília e qual movimento de fato ocorreu."),
  "28 dias a 2 meses": natural("feet", "Pés no apoio habitual", "Se os pés já estiverem à vista, observe um movimento espontâneo. Não retire roupa, mova o pé nem induza chute.", "Qual pé se moveu e se o outro ficou visível ou encoberto."),
  "3 a 5 meses": natural("arms", "Braço durante a interação", "Quando o cuidador falar, observe se um braço se movimenta espontaneamente. Não mude a posição do bebê nem induza alcance.", "O que já acontecia antes da fala, qual braço foi visto e o que aconteceu depois."),
  "6 a 8 meses": natural("hand", "Mãos na linha média", "No apoio que já usa, veja se aproxima ou afasta as mãos por iniciativa própria. Não junte as mãos dele.", "O movimento visto, de uma ou duas mãos, e o apoio que já estava presente."),
  "9 a 11 meses": natural("arms", "Aceno ou outro gesto", "Se fizer um gesto espontâneo durante a troca com o cuidador, observe de onde começou e como terminou. Não conduza o braço.", "Qual gesto apareceu, em que momento e se foi antes ou depois do gesto do adulto."),
  "12 a 14 meses": natural("hand", "Abrir a mão durante a troca", "Se abrir ou fechar a mão espontaneamente ao interagir, descreva a ação. Não coloque nada na mão nem tente examinar preensão.", "O que a mão fez e se havia exemplo do cuidador antes."),
  "15 a 17 meses": natural("hand", "Participar do turno com o próprio gesto", "Durante a pausa do cuidador, observe se oferece a mão, aponta ou usa outro gesto próprio. Não peça que se levante ou repita.", "Como iniciou ou encerrou o gesto e o que o cuidador já havia feito."),
  "18 a 23 meses": natural("hand", "Aproximar as mãos sem ajuda física", "Se responder ao convite do cuidador com um movimento próprio, descreva apenas se e como as mãos se aproximaram, sem guiá-las.", "Qual parte do gesto apareceu e se houve imitação, repetição verbal ou ausência de oportunidade."),
  "2 anos": option("hand", "Uma marca na prancha", "Se quiser tocar, faça uma marca livre na tela. Também pode mostrar sua ideia sem tocar.", "Onde iniciou o contato, como interrompeu e se o adulto operou o tablet."),
  "3 anos": option("hand", "Do começo ao fim do traço", "Ao desenhar livremente, observe o início e a parada do gesto; não exija repetir o modelo.", "Se fez em um movimento, em segmentos ou não usou a prancha, com o apoio efetivamente dado."),
  "4 anos": option("hand", "Escolher e tentar um traço", "Na atividade reto ou ondulado, observe como inicia o traço escolhido, sem completar por ele.", "Traço escolhido, gesto feito com o dedo, pausas e qualquer estabilização do tablet."),
  "5 anos": option("hand", "Retomar o desenho depois da troca", "No desenho em turnos, veja como volta a fazer uma marca depois da vez do outro, se aceitar continuar.", "Apoio de lembrança da regra e se o gesto de retomada foi voluntário."),
  "6 a 8 anos": option("hand", "Ajustar um trajeto na tela", "Ao mostrar o caminho na prancha, pode traçar ou apontar. Registre mudança natural de direção, sem pedir velocidade.", "Se apontou ou traçou, onde mudou de direção e se o tablet precisou ser reposicionado."),
  "9 a 11 anos": option("arms", "Mostrar uma etapa do jogo", "Ao explicar, pode usar um gesto próprio com os braços confortáveis ou desenhar. Nenhum gesto é obrigatório.", "Descreva o gesto ou traço realizado e se sua execução foi pelo participante ou pelo aplicador."),
  "12 a 14 anos": option("hand", "Alternar entre duas áreas da tela", "Se escolher a prancha em dois passos, veja como passa de uma área para a outra. Sem exigir alternância de mãos.", "Modo escolhido, pausa e eventual ajuste espontâneo de mão ou posição; sem comparar força entre lados."),
  "15 a 17 anos": option("hand", "Reorganizar uma marca ou gesto", "Se durante a explicação decidir corrigir uma marca ou mudar o gesto, observe como faz isso em sua postura habitual.", "Qual ajuste foi realizado, se foi espontâneo e qual apoio de acesso foi usado."),
  "18 a 19 anos": option("hand", "Sequenciar dois gestos voluntários", "Durante a preparação do compromisso fictício, se usar a prancha, observe como faz as marcas escolhidas sem exigir rapidez ou amplitude.", "Ordem, pausas, mudança de estratégia e se a execução ocorreu de fato ou foi apenas descrita."),
};

export function motorGuideForBand(band: string): MotorGuide | undefined {
  return Object.hasOwn(guides, band) ? guides[band] : undefined;
}
