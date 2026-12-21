import { serverClient } from "@/server/client";
import HomePage from "./HomePage";

interface HomePageDataProps {
  languageId: string;
}

export default async function HomePageData({ languageId }: HomePageDataProps) {
  const { decks } = await serverClient.decks.list({ includeArchived: true, sort: "name", order: "asc" });
  const languages = new Map<string, string>();

  for (const { language } of decks) {
    languages.set(language?.id ?? "none", language?.name ?? "Sin idioma");
  }

  const selected = languages.has(languageId) ? languageId : "";
  const visibleDecks = decks.filter(function (deck) {
    return !selected || (deck.language?.id ?? "none") === selected;
  });

  return <HomePage decks={visibleDecks} languages={Array.from(languages)} languageId={selected} />;
}
