import DashboardSkeleton from "@/components/layout/DashboardSkeleton";

type DeckDetailLoadingProps = Record<string, never>;

export default function DeckDetailLoading({}: DeckDetailLoadingProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-4 w-32 rounded bg-secondary" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="w-full max-w-sm space-y-2">
            <div className="h-8 w-2/3 rounded bg-secondary sm:h-9" />
            <div className="h-5 rounded bg-secondary" />
            <div className="h-4 w-1/2 rounded bg-secondary" />
          </div>
          <div className="flex w-full max-w-xs flex-col items-end gap-2">
            <div className="h-8 w-full rounded-lg bg-secondary" />
            <div className="h-7 w-1/2 rounded-lg bg-secondary" />
          </div>
        </div>
      </div>
      <DashboardSkeleton cards={4} />
    </div>
  );
}
