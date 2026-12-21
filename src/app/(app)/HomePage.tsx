"use client";

import Link from "next/link";
import { formatNumber } from "@/lib/format";
import type { DeckSummary } from "@/types/deck";

interface HomePageProps {
  decks: DeckSummary[];
  languages: [string, string][];
  languageId: string;
}

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  accent: boolean;
}

function StatCard({ label, value, hint, accent }: StatCardProps) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-xs font-medium text-secondary-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent ? "text-blue-600" : "text-primary"}`}>{value}</p>
      <p className="mt-1 text-xs text-secondary-foreground">{hint}</p>
    </div>
  );
}

export default function HomePage({ decks, languages, languageId }: HomePageProps) {
  const totals = { cards: 0, newCards: 0, dueToday: 0 };
  for (const { stats } of decks) {
    totals.cards += stats.total;
    totals.newCards += stats.new;
    totals.dueToday += stats.dueToday;
  }

  const options: [string, string][] = [["", "Todos"], ...languages];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Mazos" value={formatNumber(decks.length)} hint={languageId ? "En este idioma" : "En tu biblioteca"} accent={false} />
        <StatCard label="Tarjetas" value={formatNumber(totals.cards)} hint="Activas" accent={false} />
        <StatCard label="Nuevas" value={formatNumber(totals.newCards)} hint="Sin estudiar todavía" accent={false} />
        <StatCard label="Pendientes hoy" value={formatNumber(totals.dueToday)} hint="Repasos programados" accent={totals.dueToday > 0} />
      </section>

      {languages.length > 0 && (
        <nav aria-label="Idioma del anverso" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-primary">Idioma del anverso</span>
          {options.map(function ([id, label]) {
            const active = id === languageId;
            return (
              <Link
                key={id}
                href={id ? `/?idioma=${encodeURIComponent(id)}` : "/"}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-primary hover:bg-secondary"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      )}

      <section className="rounded-lg border border-border bg-background">
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <h2 className="text-lg font-semibold text-primary">Mis mazos</h2>
          <Link href="/decks/new" className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-secondary">
            Crear mazo
          </Link>
        </div>
        {decks.length === 0 && (
          <p className="p-6 text-center text-sm text-secondary-foreground">
            Crea tu primer mazo para empezar a añadir tarjetas.
          </p>
        )}
        <ul className="divide-y divide-border">
          {decks.map(function (deck) {
            return (
              <li key={deck.id} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/50">
                <Link href={`/decks/${deck.slug}`} className="group min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-all font-semibold text-primary group-hover:underline">{deck.name}</h3>
                    {deck.isArchived && <span className="rounded bg-secondary px-2 py-1 text-xs text-secondary-foreground">Archivado</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-secondary-foreground">
                    <span>{deck.language?.name ?? "Sin idioma"}</span>
                    <span>{formatNumber(deck.stats.total)} {deck.stats.total === 1 ? "tarjeta activa" : "tarjetas activas"}</span>
                    {deck.stats.dueToday > 0 && (
                      <span className="font-medium text-primary">{formatNumber(deck.stats.dueToday)} para hoy</span>
                    )}
                  </div>
                </Link>
                <Link
                  href={`/study/deck/${deck.slug}`}
                  aria-label={`Estudiar ${deck.name}`}
                  className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Estudiar
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
