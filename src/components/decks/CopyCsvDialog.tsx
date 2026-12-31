"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { byPractice, clipboardCsv, initialSelection, type ClipboardDeck } from "@/lib/decks/clipboard";

interface CopyCsvDialogProps {
  deck: ClipboardDeck;
  onClose: () => void;
  onCopied: () => void;
}

export default function CopyCsvDialog({ deck, onClose, onCopied }: CopyCsvDialogProps) {
  const [cards] = useState(function () { return byPractice(deck); });
  const [selected, setSelected] = useState(function () { return initialSelection(cards); });
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState(false);

  function toggleCard(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function selectAll() {
    setSelected(new Set(cards.map(function (card) { return card.id; })));
  }

  async function copy() {
    setCopying(true);
    setError(false);
    try {
      await navigator.clipboard.writeText(clipboardCsv(deck, selected));
      onCopied();
    } catch {
      setError(true);
      setCopying(false);
    }
  }

  return (
    <Modal
      isOpen
      size="lg"
      title="Copiar CSV"
      description="Las menos practicadas están preseleccionadas. Marca o desmarca tarjetas para ajustar la selección."
      onClose={onClose}
      footer={
        <>
          {error && <p role="alert" className="mb-2 text-sm text-red-600">No se pudo copiar. Revisa los permisos del portapapeles.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span aria-live="polite">{selected.size} de {cards.length} seleccionadas</span>
            <div className="flex gap-2">
              <button type="button" className="rounded-lg border border-border px-3 py-2 hover:bg-secondary" onClick={onClose}>Cancelar</button>
              <button type="button" disabled={copying || !selected.size} onClick={copy} className="rounded-lg bg-primary px-4 py-2 font-medium text-background disabled:opacity-50">
                {copying ? "Copiando…" : "Copiar"}
              </button>
            </div>
          </div>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap gap-4 text-sm font-medium text-primary">
        <button type="button" className="hover:underline" onClick={selectAll}>Seleccionar todo</button>
        <button type="button" className="hover:underline" onClick={function () { setSelected(new Set()); }}>Desmarcar todo</button>
        <button type="button" className="hover:underline" onClick={function () { setSelected(initialSelection(cards)); }}>Menos practicadas</button>
      </div>
      <div className="divide-y divide-border">
        {cards.map(function (card) {
          return (
            <label key={card.id} className="flex cursor-pointer items-center gap-3 py-3 text-sm hover:bg-secondary">
              <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={selected.has(card.id)} onChange={function () { toggleCard(card.id); }} />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="block font-medium text-primary">{card.front}</span>
                <span className="block text-secondary-foreground">{card.back}</span>
              </span>
              <span className="shrink-0 text-xs text-secondary-foreground">{card.reviews} {card.reviews === 1 ? "repaso" : "repasos"}</span>
            </label>
          );
        })}
      </div>
    </Modal>
  );
}
