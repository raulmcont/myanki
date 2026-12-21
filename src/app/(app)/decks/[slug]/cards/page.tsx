import { redirect } from "next/navigation";

interface CardsRouteProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CardsRoute({ params, searchParams }: CardsRouteProps) {
  const { slug } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
    else if (value) for (const item of value) query.append(key, item);
  }
  redirect(`/decks/${encodeURIComponent(slug)}${query.size ? "?" + query : ""}`);
}
