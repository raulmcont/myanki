import type { LanguageRef, LanguageView } from "@/types/language";

export type { LanguageRef, LanguageView };

export interface DeckStatsView {
  total: number;
  new: number;
  learning: number;
  review: number;
  dueToday: number;
}

export interface DeckSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  language: LanguageRef | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastStudiedAt: string | null;
  stats: DeckStatsView;
}

export interface DeckOption {
  id: string;
  name: string;
  slug: string;
  language: LanguageRef | null;
}

export interface DeckListFilters {
  /** Id del idioma por el que se filtra, o `null` para no filtrar. */
  languageId: string | null;
  search: string | null;
  sort: "name" | "createdAt" | "cards";
  order: "asc" | "desc";
  includeArchived: boolean;
}

export interface DeckListResult {
  decks: DeckSummary[];
  totalDecks: number;
  matchingDecks: number;
}

export interface DeckDeleteImpact {
  cardCount: number;
}

export interface DeckDetailResult {
  deck: DeckSummary;
  impact: DeckDeleteImpact;
}

export interface ImportResult {
  deckId: string;
  deckSlug: string;
  createdDeck: boolean;
  createdCards: number;
  updatedCards: number;
  skippedCards: number;
}
