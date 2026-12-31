import { csvCell } from "@/lib/decks/transfer";

export interface ClipboardDeck {
  frontLanguage: string;
  backLanguage: string;
  cards: { id: string; front: string; back: string; reviews: number }[];
}

export function byPractice(deck: ClipboardDeck) {
  return deck.cards.toSorted(function (a, b) {
    return a.reviews - b.reviews;
  });
}

export function initialSelection(sorted: ClipboardDeck["cards"]) {
  const selected = new Set<string>();
  for (const card of sorted) {
    if (selected.size >= 20 && card.reviews !== sorted[0].reviews) break;
    selected.add(card.id);
  }
  return selected;
}

export function clipboardCsv(deck: ClipboardDeck, selected: Set<string>) {
  const lines = [csvCell(deck.frontLanguage) + "," + csvCell(deck.backLanguage)];
  for (const card of deck.cards) {
    if (selected.has(card.id)) {
      lines.push(csvCell(card.front) + "," + csvCell(card.back));
    }
  }
  return lines.join("\n");
}
