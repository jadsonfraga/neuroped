import { motorGuideForBand } from "./assistantTabletMotor";

export const neuroDomains = [
  { id: "tone", title: "Tônus", status: "presencial", limit: "Postura visível não mede tônus. Sem mover o membro passivamente; avaliação clínica presencial." },
  { id: "strength", title: "Força", status: "indireta", limit: "Movimento espontâneo ou voluntário não gradua força. Sem resistência, carga ou exigência de amplitude." },
  { id: "balance", title: "Equilíbrio", status: "indireta", limit: "Apenas postura e ajuste espontâneo no apoio habitual; não testar equilíbrio com olhos fechados, apoio unipodal, mudança de superfície ou marcha provocada." },
  { id: "cranial", title: "Pares cranianos", status: "parcial", limit: "Olhar, mímica e voz são pistas visíveis ou audíveis, não exame completo. Não testar pupilas, sensibilidade corneana, audição ou deglutição neste roteiro." },
  { id: "plantar", title: "Reflexo cutâneo-plantar", status: "presencial", limit: "Não substituir por observação dos dedos ou reação ao toque na tela. Manobra e interpretação cabem ao profissional habilitado, presencialmente, considerando idade e contexto." },
] as const;

type AgeSituation = readonly [posture: string, balance: string, cranial: string, voluntary?: string];
const situations: Record<string, AgeSituation> = {
  "Nascimento a 27 dias": ["Cabeça e membros no colo habitual, sem reposicionar.", "Descreva o apoio de cabeça e tronco já oferecido; não desencadeie ajustes.", "Durante a interação espontânea, descreva o que ficou visível da face e se houve reação à voz familiar."],
  "28 dias a 2 meses": ["Observe posição de mãos e pernas sem descobri-las ou mudar o apoio.", "No colo, registre o apoio mantido e qualquer ajuste espontâneo visível da cabeça.", "Quando o cuidador disser oi, descreva eventual alteração do olhar ou da expressão naquela ocasião."],
  "3 a 5 meses": ["Observe a postura dos braços e do tronco na posição que o bebê já usa.", "Descreva um ajuste espontâneo da cabeça no apoio habitual, sem sustentá-la de outra maneira.", "Diante do rosto habitual do cuidador, descreva o olhar espontâneo e a expressão facial, sem mover a cabeça do bebê."],
  "6 a 8 meses": ["Registre posição ou mudança espontânea dos membros durante a interação.", "Se já estiver sentado com apoio, acompanhe o alinhamento de tronco e o apoio usado, sem removê-lo.", "Em uma troca de voz, descreva para onde olhou e se vocalizou; se não houve oportunidade, não conclua."],
  "9 a 11 meses": ["Durante o gesto de despedida, observe como os braços se organizam sem conduzi-los.", "Se mudar de posição por iniciativa própria, anote qual postura adotou e qual apoio permaneceu.", "Observe expressão facial e direção do olhar durante um aceno familiar espontâneo."],
  "12 a 14 meses": ["Na atividade com o cuidador, descreva a postura inicial da mão e se ela mudou espontaneamente.", "Observe somente uma transferência de peso que já ocorra, no apoio de costume; não coloque a criança em pé.", "Durante a história oral, descreva como volta o olhar para o cuidador e eventual som ou movimento facial."],
  "15 a 17 meses": ["No turno com o cuidador, descreva os membros visíveis antes e durante o gesto.", "Se já estiver em pé com apoio e mudar de posição por iniciativa própria, registre o apoio e o ajuste.", "Se atentar ao rosto do cuidador durante a pausa, descreva olhar, expressão e som espontâneo."],
  "18 a 23 meses": ["Se houver gesto próprio, descreva a posição inicial e final dos braços.", "Observe ajustes naturais durante uma troca de gestos, sem pedir alcance distante ou retirada de apoio.", "Durante o convite oral, observe direção do olhar e mímica espontânea, sem pedir demonstração ao bebê."],
  "2 anos": ["Na prancha, observe posição de mão e antebraço sem corrigi-la.", "Enquanto faz ou indica uma marca, descreva o apoio sentado e eventual ajuste espontâneo do tronco.", "Quando escolhe ou indica uma figura, note como alterna o olhar entre a tela e a pessoa, se isso ocorrer.", "Se fizer marca livre, descreva como levou a mão à tela e retirou-a. Se outra pessoa tocou, registre a ajuda."],
  "3 anos": ["Descreva a posição de punho e braço durante um traço livre; não julgue tônus por essa posição.", "Ao escolher casa ou árvore, observe se mantém ou ajusta a postura sentada com o apoio habitual.", "Se descrever o destino escolhido, observe mímica espontânea e voz habitual, sem exigir fala.", "Se desenhar, observe o início e a parada do gesto, sem pedir que pressione mais a tela."],
  "4 anos": ["Durante o traço escolhido, descreva como o membro repousa entre as tentativas, se visível.", "Ao passar de observar a desenhar, veja se houve ajuste espontâneo do tronco. Sem pedir que se incline.", "Durante a história da garrafa e copo, observe espontaneamente se acompanha ambas as figuras com o olhar e como usa a voz.", "Se desenhar com o dedo, observe se ele alcança a área escolhida e completa seu próprio gesto, sem exigência de força."],
  "5 anos": ["Observe a posição dos braços durante a espera e a retomada da prancha.", "Na troca de turnos, descreva mudanças espontâneas de postura, sem retirar apoios.", "Se falar ou expressar desejo de iniciar, descreva rosto e voz naquele turno, sem exigir mímica.", "Na própria vez, descreva se faz a marca sem apoio físico ou com ajuda, sem inferir força normal."],
  "6 a 8 anos": ["Observe como posiciona mão e antebraço enquanto escolhe a rota.", "Se ajustar a postura ao traçar o mapa, descreva o apoio e o ajuste, sem pedir que se levante.", "Durante a escolha de caminho, observe a alternância espontânea do olhar entre dois pontos e a pessoa, se visível.", "Descreva o gesto voluntário de apontar ou traçar e se o aplicador posicionou a tela."],
  "9 a 11 anos": ["Durante a explicação do jogo, descreva a posição dos braços em repouso e no gesto escolhido.", "Observe como se reorganiza na cadeira ao voltar ao roteiro, com pés apoiados se já for a posição de costume.", "Ao explicar a primeira etapa, descreva a mímica, a voz ou a direção do olhar que puder observar, sem concluir sobre nervo específico.", "Se escolher mostrar a regra com as mãos, descreva se levantou o braço para gesticular ou se usou apoio."],
  "12 a 14 anos": ["Se usar a prancha, observe como apoia antebraço e mão antes de alternar as áreas.", "Ao trocar de área na prancha, anote mudanças de posição que ocorreram naturalmente, sem teste postural.", "Se escolher falar, observe voz e articulação durante a explicação. CAA, silêncio ou recusa não equivalem a alteração.", "Se tocar duas áreas, descreva os dois alcances voluntários e qualquer ajuste de posição ou ajuda."],
  "15 a 17 anos": ["Anote a postura espontânea do membro ao corrigir um traço, sem comparar tônus entre lados.", "Durante a instrução lida ou ouvida, registre o apoio e eventual ajuste do tronco que ocorreu sem provocação.", "Na mesma instrução lida ou ouvida, descreva olhar, expressão e voz quando disponíveis; a diferença entre formatos não avalia audição.", "Ao corrigir uma marca, diga se moveu a mão ou braço por conta própria e como o apoio foi usado."],
  "18 a 19 anos": ["Descreva a posição de descanso e a posição durante as marcas planejadas, quando ambas forem visíveis.", "Observe o ajuste espontâneo para interagir com a prancha no apoio habitual, sem inventar um percurso.", "Ao orientar alguém ou pedir explicação, descreva eventual mudança observável da voz, mímica ou olhar, sem atribuição topográfica.", "Se fizer duas marcas, descreva quais movimentos produziu e o que foi feito ou mediado por outra pessoa."],
};

export function briefNeuroForBand(band: string) {
  if (!Object.hasOwn(situations, band)) return undefined;
  const [posture, balance, cranial, voluntary] = situations[band];
  const motor = motorGuideForBand(band);
  if (!motor) return undefined;
  const examples: Record<typeof neuroDomains[number]["id"], string> = {
    tone: posture,
    strength: voluntary ?? motor.observe,
    balance,
    cranial,
    plantar: "Não estimule a planta do pé. Deixe o reflexo como não examinado no modo Só tablet.",
  };
  return neuroDomains.map(x => ({ ...x, observe: examples[x.id] }));
}
