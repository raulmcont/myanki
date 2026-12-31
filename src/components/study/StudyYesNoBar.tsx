"use client";

import { SRS_YES_NO_OPTIONS } from "@/constants/srs";
import type { SrsRating } from "@/constants/srs";

interface StudyYesNoBarProps {
  disabled: boolean;
  onRate: (rating: SrsRating) => void;
}

export default function StudyYesNoBar({
  disabled,
  onRate,
}: StudyYesNoBarProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {SRS_YES_NO_OPTIONS.map((option) => {
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onRate(option.rating)}
            title={option.hint}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-4 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${option.buttonClassName}`}
          >
            <span>{option.label}</span>
            <span className="text-[10px] font-normal uppercase opacity-70">
              {option.shortcuts[0]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
