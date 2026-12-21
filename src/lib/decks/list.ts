import type { DeckSummary, DeckStatsView } from "@/types/deck";
export const EMPTY_STATS: DeckStatsView = {
  total: 0,
  new: 0,
  learning: 0,
  review: 0,
  dueToday: 0,
};

export interface DeckFilters {
  search: string | null;
  /** Id del idioma por el que se filtra. */
  languageId: string | null;
  includeArchived: boolean;
}
export function filterDecks(
  nodes: DeckSummary[],
  filters: DeckFilters
): DeckSummary[] {
  const normalizedSearch = filters.search ? filters.search.toLowerCase() : null;

  function matchesSelf(node: DeckSummary): boolean {
    if (filters.includeArchived === false && node.isArchived) {
      return false;
    }

    if (filters.languageId && node.language?.id !== filters.languageId) {
      return false;
    }

    if (normalizedSearch && !node.name.toLowerCase().includes(normalizedSearch)) {
      return false;
    }

    return true;
  }
  return nodes.filter(matchesSelf);
}

export function sortDecks(
  nodes: DeckSummary[],
  sort: "name" | "createdAt" | "cards",
  order: "asc" | "desc"
): DeckSummary[] {
  const direction = order === "asc" ? 1 : -1;

  function compare(a: DeckSummary, b: DeckSummary): number {
    let result = 0;

    if (sort === "name") {
      result = a.name.localeCompare(b.name, "es", { sensitivity: "base" });
    } else if (sort === "createdAt") {
      result = a.createdAt.localeCompare(b.createdAt);
    } else {
      result = a.stats.total - b.stats.total;
    }

    return result * direction || a.name.localeCompare(b.name, "es");
  }

  return [...nodes].sort(compare);
}
