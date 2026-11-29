export type RecognitionUpper = 9 | 20;

/** Um estímulo por número, sem sequência crescente ou repetição da ordem anterior. */
export function makeRecognitionDeck(upper: RecognitionUpper, previous?: number[], random = Math.random) {
  const deck = Array.from({ length: upper + 1 }, (_, i) => i);
  for (let i = upper; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  while (deck.every((value, index) => value === index) ||
    (previous?.length === deck.length && deck.every((value, index) => value === previous[index]))) {
    deck.push(deck.shift()!);
  }
  return deck;
}
