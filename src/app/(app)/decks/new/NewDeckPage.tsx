"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import DeckForm from "@/components/forms/DeckForm";
import type { LanguageView } from "@/types/language";

interface NewDeckPageProps {
  languages: LanguageView[];
}

export default function NewDeckPage({
  languages,
}: NewDeckPageProps) {
  const router = useRouter();

  function handleCreated(slug: string) {
    router.push(`/decks/${slug}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="space-y-1">
        <nav className="text-xs text-secondary-foreground">
          <Link href="/decks" className="hover:underline">
            Mis mazos
          </Link>
          <span className="mx-1">/</span>
          <span>Nuevo mazo</span>
        </nav>
        <h1 className="text-2xl font-bold text-primary sm:text-3xl">Nuevo mazo</h1>
      </header>

      <div className="rounded-lg border border-border bg-background p-6">
        <DeckForm
          mode="create"
          languages={languages}
          onSuccess={(deck) => handleCreated(deck.slug)}
          onCancel={() => router.push("/decks")}
        />
      </div>
    </div>
  );
}
