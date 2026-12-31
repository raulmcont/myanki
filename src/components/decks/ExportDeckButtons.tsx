"use client";

import { useState } from "react";
import CopyCsvDialog from "./CopyCsvDialog";
import type { ClipboardDeck } from "@/lib/decks/clipboard";
import { clipboardCardsAction, exportDeckAction } from "@/server/actions";
import { getErrorMessage, isError } from "@/lib/orpc";
import { downloadFile } from "@/lib/download";

interface ExportDeckButtonsProps {
  deckId: string;
}

const labels = {
  json: "JSON",
  csv: "CSV",
  copy: "Copiar CSV",
};

type ExportMode = keyof typeof labels;

export default function ExportDeckButtons({ deckId }: ExportDeckButtonsProps) {
  const [loading, setLoading] = useState<ExportMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deck, setDeck] = useState<ClipboardDeck | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleExport(mode: ExportMode) {
    setLoading(mode);
    setError(null);
    setCopied(false);

    try {
      if (mode === "copy") {
        const result = await clipboardCardsAction({ id: deckId });
        if (isError(result)) {
          setError(getErrorMessage(result[1].message, "No se pudieron cargar las tarjetas."));
        } else if (!result[0].cards.length) {
          setError("El mazo no tiene tarjetas para copiar.");
        } else {
          setDeck(result[0]);
        }
        return;
      }

      const result = await exportDeckAction({ id: deckId, format: mode });
      if (isError(result)) {
        setError(getErrorMessage(result[1].message, "No se pudo exportar el mazo"));
        return;
      }

      const { fileName, mimeType, content } = result[0];
      downloadFile(fileName, mimeType, content);
    } catch {
      setError("No se pudo exportar el mazo.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-xs font-medium text-secondary-foreground">Exportar:</span>
        {(Object.keys(labels) as ExportMode[]).map(function (mode) {
          return (
            <button
              key={mode}
              type="button"
              onClick={function () { void handleExport(mode); }}
              disabled={loading !== null}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {loading === mode ? "Generando..." : labels[mode]}
            </button>
          );
        })}
      </div>
      {deck && (
        <CopyCsvDialog
          deck={deck}
          onClose={function () { setDeck(null); }}
          onCopied={function () {
            setDeck(null);
            setCopied(true);
          }}
        />
      )}
      {copied && <p role="status" className="text-xs text-primary">CSV copiado al portapapeles.</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
