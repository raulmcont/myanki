"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DeckEditorModal from "@/components/decks/DeckEditorModal";
import DeleteDeckDialog from "@/components/decks/DeleteDeckDialog";
import {
  listLanguagesAction,
  setDeckArchivedAction,
} from "@/server/actions";
import { getErrorMessage, isError, isSuccess } from "@/lib/orpc";
import { formatDate, formatNumber } from "@/lib/format";
import type { DeckSummary } from "@/types/deck";
import type { LanguageView } from "@/types/language";

interface DeckListProps {
  decks: DeckSummary[];
  hasSearch: boolean;
}

interface Toast {
  type: "success" | "error";
  text: string;
}

interface DeckRowProps {
  deck: DeckSummary;
  onEdit: (deck: DeckSummary) => void;
  onDelete: (deck: DeckSummary) => void;
  onToggleArchive: (deck: DeckSummary) => void;
  busyDeckId: string | null;
}

function DeckRow({
  deck,
  onEdit,
  onDelete,
  onToggleArchive,
  busyDeckId,
}: DeckRowProps) {
  const isBusy = busyDeckId === deck.id;

  return (
      <li className="border-b border-border last:border-b-0">
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 transition-colors hover:bg-secondary"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/decks/${deck.slug}`}
                className="truncate text-sm font-semibold text-primary hover:underline"
              >
                {deck.name}
              </Link>

              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground-foreground">
                {deck.language
                  ? `${deck.language.flag ? `${deck.language.flag} ` : ""}${deck.language.name}`
                  : "Sin idioma"}
              </span>

              {deck.isArchived && (
                <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-medium text-yellow-700">
                  Archivado
                </span>
              )}

            </div>

            {deck.description && (
              <p className="mt-0.5 truncate text-xs text-secondary-foreground">{deck.description}</p>
            )}

            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-foreground">
              <span>
                Tarjetas:{" "}
                <strong className="font-semibold text-primary">{formatNumber(deck.stats.total)}</strong>
              </span>
              <span>
                Nuevas: <strong className="font-semibold text-primary">{formatNumber(deck.stats.new)}</strong>
              </span>
              <span>
                Hoy:{" "}
                <strong
                  className={`font-semibold ${deck.stats.dueToday > 0 ? "text-blue-600" : "text-primary"}`}
                >
                  {formatNumber(deck.stats.dueToday)}
                </strong>
              </span>
              <span>Último estudio: {formatDate(deck.lastStudiedAt)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">

            <button
              type="button"
              onClick={() => onEdit(deck)}
              disabled={isBusy}
              className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-secondary disabled:opacity-50"
            >
              Editar
            </button>

            <button
              type="button"
              onClick={() => onToggleArchive(deck)}
              disabled={isBusy}
              className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {deck.isArchived ? "Desarchivar" : "Archivar"}
            </button>

            <button
              type="button"
              onClick={() => onDelete(deck)}
              disabled={isBusy}
              className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              Eliminar
            </button>
          </div>
        </div>
      </li>
  );
}

export default function DeckList({ decks, hasSearch }: DeckListProps) {
  const router = useRouter();
  const [editingDeck, setEditingDeck] = useState<DeckSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeckSummary | null>(null);
  const [busyDeckId, setBusyDeckId] = useState<string | null>(null);
  const [languages, setLanguages] = useState<LanguageView[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);

  // El catálogo de idiomas del usuario se carga una vez para poblar el editor de
  // mazo; los selectores de idioma no se guardan en la URL porque cambian con la BD.
  useEffect(() => {
    let isActive = true;

    async function loadLanguages() {
      const result = await listLanguagesAction();

      if (isSuccess(result) && isActive) {
        setLanguages(result[0].languages);
      }
    }

    loadLanguages();

    return () => {
      isActive = false;
    };
  }, []);

  function handleEdit(deck: DeckSummary) {
    setEditingDeck(deck);
  }

  async function handleToggleArchive(deck: DeckSummary) {
    setBusyDeckId(deck.id);

    const result = await setDeckArchivedAction({ id: deck.id, isArchived: !deck.isArchived });

    setBusyDeckId(null);

    if (isError(result)) {
      setToast({
        type: "error",
        text: getErrorMessage(result[1].message, "No se pudo actualizar el mazo"),
      });
      return;
    }

    setToast({
      type: "success",
      text: deck.isArchived ? "Mazo desarchivado" : "Mazo archivado",
    });
    router.refresh();
  }

  function handleSaved(deckName: string) {
    setEditingDeck(null);
    setToast({ type: "success", text: `Mazo "${deckName}" guardado` });
    router.refresh();
  }

  function handleDeleted(deckName: string) {
    setDeleteTarget(null);
    setToast({ type: "success", text: `Mazo "${deckName}" eliminado` });
    router.refresh();
  }

  if (decks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-background p-10 text-center">
        <p className="text-sm text-secondary-foreground">
          {hasSearch
            ? "Ningún mazo coincide con los filtros aplicados."
            : "Todavía no tienes mazos. Crea el primero para empezar a estudiar."}
        </p>
        {!hasSearch && (
          <Link
            href="/decks/new"
            className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Crear mi primer mazo
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <ul>
        {decks.map((deck) => (
          <DeckRow
            key={deck.id}
            deck={deck}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
            onToggleArchive={handleToggleArchive}
            busyDeckId={busyDeckId}
          />
        ))}
      </ul>

      {editingDeck && (
        <DeckEditorModal
          isOpen
          mode="edit"
          title="Editar mazo"
          initialValues={{
            id: editingDeck.id,
            name: editingDeck.name,
            description: editingDeck.description ?? "",
            languageId: editingDeck.language?.id ?? "",
          }}
          languages={languages}
          onClose={() => setEditingDeck(null)}
          onSaved={(deck) => handleSaved(deck.name)}
        />
      )}

      {deleteTarget && (
        <DeleteDeckDialog
          isOpen
          deckId={deleteTarget.id}
          deckName={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => handleDeleted(deleteTarget.name)}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.type === "success"
              ? "border-green-500 bg-green-50 text-green-700"
              : "border-red-500 bg-red-50 text-red-700"
          }`}
          role="status"
        >
          <div className="flex items-center gap-3">
            {toast.text}
            <button type="button" onClick={() => setToast(null)} aria-label="Cerrar aviso" className="font-bold">
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
