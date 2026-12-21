import { Suspense } from "react";
import { parseCardFilters } from "@/lib/cards/filters";
import CardsPageData from "./cards/CardsPageData";
import { notFound } from "next/navigation";
import { serverClient } from "@/server/client";
import DeckDetailPage from "./DeckDetailPage";

interface DeckDetailRouteProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  params: Promise<{ slug: string }>;
}

export default async function DeckDetail({ params, searchParams }: DeckDetailRouteProps) {
  const { slug } = await params;

  const detail = await serverClient.decks.detail({ slug }).catch(function () { return null; });

  if (!detail) {
    notFound();
  }

  return (
    <DeckDetailPage
      deck={detail.deck}
      impact={detail.impact}
    >
      <Suspense fallback={<p role="status">Cargando tarjetas…</p>}>
        <CardsPageData deck={detail.deck} filters={parseCardFilters(await searchParams)} />
      </Suspense>
    </DeckDetailPage>
  );
}