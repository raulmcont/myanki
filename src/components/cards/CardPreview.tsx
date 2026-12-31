"use client";

import Markdown from "@/components/ui/Markdown";

interface CardPreviewProps {
  front: string;
  clamp?: number;
  /** Añade un prefijo como "Reverso:" al contenido renderizado. */
  label?: string;
  className?: string;
}

export default function CardPreview({
  front,
  clamp,
  label,
  className = "",
}: CardPreviewProps) {
  return (
    <div className={`min-w-0 ${className}`.trim()}>
      {label && <span className="sr-only">{label}</span>}
      <Markdown clamp={clamp}>{front}</Markdown>
    </div>
  );
}
