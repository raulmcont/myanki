"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CardFilters from "@/components/cards/CardFilters";
import CardList from "@/components/cards/CardList";
import CardPagination from "@/components/cards/CardPagination";
import type { CardListResult, CardListFilters } from "@/types/card";
import type { CardsPageDeck } from "./CardsPageData";

interface CardsPageProps {
  result: CardListResult;
  filters: CardListFilters;
  deck: CardsPageDeck;
}

export default function CardsPage({ result, filters, deck }: CardsPageProps) {
  const router = useRouter();
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function handleChanged(message: string) {
    setToast({ type: "success", text: message });
    router.refresh();
  }

  return (
    <div className="space-y-4">

      <CardFilters
        filters={filters}
        statusCounts={result.statusCounts}
        totalCards={result.totalCards}
        deckTotalCards={result.deckTotalCards}
      />

      <CardList
        cards={result.cards}
        deckId={deck.id}
        deckSlug={deck.slug}
        deckName={deck.name}
        deckLanguage={deck.language}
        onChanged={handleChanged}
      />

      {result.totalPages > 1 && (
        <CardPagination
          page={result.page}
          totalPages={result.totalPages}
          pageSize={result.pageSize}
          totalCards={result.totalCards}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.type === "success"
              ? "border-green-500 bg-green-50 text-green-700"
              : "border-red-500 bg-red-50 text-red-700"
          }`}
          role="status"
        >
          {toast.text}
          <button type="button" onClick={() => setToast(null)} aria-label="Cerrar aviso" className="font-bold">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
