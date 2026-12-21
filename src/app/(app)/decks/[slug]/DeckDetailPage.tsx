"use client";

import { useState, type ReactNode } from "react";
import BatchCardsDialog from "@/components/cards/BatchCardsDialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DeckEditorModal from "@/components/decks/DeckEditorModal";
import DeleteDeckDialog from "@/components/decks/DeleteDeckDialog";
import ImportCardsDialog from "@/components/decks/ImportCardsDialog";
import ExportDeckButtons from "@/components/decks/ExportDeckButtons";
import { listLanguagesAction, setDeckArchivedAction } from "@/server/actions";
import { getErrorMessage, isError, isSuccess } from "@/lib/orpc";
import { formatDate, formatNumber } from "@/lib/format";
import type {
  DeckDeleteImpact,
  DeckSummary,
  ImportResult,
} from "@/types/deck";
import type { LanguageView } from "@/types/language";

interface DeckDetailPageProps {
  deck: DeckSummary;
  impact: DeckDeleteImpact;
  children: ReactNode;
}

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}

function StatCard({ label, value, hint, accent = false }: StatCardProps) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-xs font-medium text-secondary-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent ? "text-blue-600" : "text-primary"}`}>{value}</p>
      <p className="mt-1 text-xs text-secondary-foreground">{hint}</p>
    </div>
  );
}

export default function DeckDetailPage({
  deck,
  impact,
  children,
}: DeckDetailPageProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [languages, setLanguages] = useState<LanguageView[]>([]);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleOpenEdit() {
    setIsEditOpen(true);
    const languagesResult = await listLanguagesAction();

    if (isSuccess(languagesResult)) {
      setLanguages(languagesResult[0].languages);
    }
  }

  async function handleToggleArchive() {
    setIsBusy(true);

    const result = await setDeckArchivedAction({ id: deck.id, isArchived: !deck.isArchived });

    setIsBusy(false);

    if (isError(result)) {
      setToast({ type: "error", text: getErrorMessage(result[1].message, "No se pudo actualizar el mazo") });
      return;
    }

    setToast({
      type: "success",
      text: deck.isArchived ? "Mazo desarchivado" : "Mazo archivado. No aparecerá en el estudio.",
    });
    router.refresh();
  }

  function handleSaved(updatedDeck: DeckSummary) {
    setIsEditOpen(false);
    setToast({ type: "success", text: "Mazo actualizado" });

    if (updatedDeck.slug !== deck.slug) {
      router.push(`/decks/${updatedDeck.slug}`);
    }

    router.refresh();
  }

  function handleDeleted() {
    setIsDeleteOpen(false);
    router.push("/decks");
    router.refresh();
  }

  function handleBatchCreated(batchResult: { created: number; failed: { line: number; message: string }[] }) {
    setIsBatchOpen(false);

    if (batchResult.failed.length > 0) {
      setToast({
        type: "error",
        text: `${batchResult.created} creadas, ${batchResult.failed.length} línea(s) con errores.`,
      });
    } else {
      setToast({ type: "success", text: `${batchResult.created} tarjetas creadas` });
    }

    router.refresh();
  }

  function handleImported(result: ImportResult) {
    setIsImportOpen(false);
    setToast({
      type: "success",
      text: `Importación completada: ${result.createdCards} creadas, ${result.updatedCards} actualizadas, ${result.skippedCards} omitidas.`,
    });
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-3">
        <nav className="flex flex-wrap items-center gap-1 text-xs text-secondary-foreground">
          <Link href="/decks" className="hover:underline">
            Mis mazos
          </Link>
          <span className="flex items-center gap-1">
            <span>/</span>
            <span className="font-medium text-primary">{deck.name}</span>
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-primary sm:text-3xl">{deck.name}</h1>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground-foreground">
                {deck.language
                  ? `${deck.language.flag ? `${deck.language.flag} ` : ""}${deck.language.name}`
                  : "Sin idioma"}
              </span>
              {deck.isArchived && (
                <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-700">
                  Archivado
                </span>
              )}
            </div>

            {deck.description && <p className="max-w-2xl text-sm text-secondary-foreground">{deck.description}</p>}

            <p className="text-xs text-secondary-foreground">
              Creado el {formatDate(deck.createdAt)} · Último estudio: {formatDate(deck.lastStudiedAt)}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link
                href={`/study/deck/${deck.slug}`}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Estudiar
              </Link>

              <button
                type="button"
                onClick={handleOpenEdit}
                disabled={isBusy}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-secondary disabled:opacity-50"
              >
                Editar
              </button>

              <button
                type="button"
                onClick={handleToggleArchive}
                disabled={isBusy}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-secondary disabled:opacity-50"
              >
                {deck.isArchived ? "Desarchivar" : "Archivar"}
              </button>

              <button
                type="button"
                onClick={() => setIsDeleteOpen(true)}
                disabled={isBusy}
                title={`Se eliminarán este mazo y ${formatNumber(impact.cardCount)} tarjeta(s)`}
                className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                Eliminar
              </button>
            </div>

            <ExportDeckButtons deckId={deck.id} />
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Tarjetas"
          value={formatNumber(impact.cardCount)}
          hint="Incluye las suspendidas"
        />
        <StatCard
          label="Nuevas"
          value={formatNumber(deck.stats.new)}
          hint="Sin estudiar todavía"
        />
        <StatCard
          label="Pendientes hoy"
          value={formatNumber(deck.stats.dueToday)}
          hint="Repasos programados"
          accent={deck.stats.dueToday > 0}
        />
        <StatCard
          label="Último estudio"
          value={deck.lastStudiedAt ? formatDate(deck.lastStudiedAt) : "Nunca"}
          hint="Última sesión de estudio"
        />
      </section>

      <section className="rounded-lg border border-border bg-background">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-primary">Tarjetas</h2>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={function () { setIsImportOpen(true); }} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-secondary">
              Importar tarjetas
            </button>
            <button type="button" onClick={function () { setIsBatchOpen(true); }} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-secondary">
              Crear en lote
            </button>
            <Link
              href={`/study/deck/${deck.slug}`}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-secondary"
            >
              Estudiar este mazo
            </Link>
            <Link
              href={`/decks/${deck.slug}/cards/new`}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Añadir tarjeta
            </Link>
          </div>
        </div>

        <div className="p-4">{children}</div>
      </section>

      {isBatchOpen && (
        <BatchCardsDialog
          isOpen
          deckId={deck.id}
          deckName={deck.name}
          deckLanguage={deck.language}
          onClose={function () { setIsBatchOpen(false); }}
          onCreated={handleBatchCreated}
        />
      )}

      {isEditOpen && (
        <DeckEditorModal
          isOpen
          mode="edit"
          title="Editar mazo"
          initialValues={{
            id: deck.id,
            name: deck.name,
            description: deck.description ?? "",
            languageId: deck.language?.id ?? "",
          }}
          languages={languages}
          onClose={() => setIsEditOpen(false)}
          onSaved={handleSaved}
        />
      )}

      {isDeleteOpen && (
        <DeleteDeckDialog
          isOpen
          deckId={deck.id}
          deckName={deck.name}
          onClose={() => setIsDeleteOpen(false)}
          onDeleted={handleDeleted}
        />
      )}

      {isImportOpen && (
        <ImportCardsDialog
          isOpen
          deckId={deck.id}
          deckName={deck.name}
          onClose={() => setIsImportOpen(false)}
          onImported={handleImported}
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
