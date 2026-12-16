export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-sm border border-border-hairline bg-surface-elevated"
    >
      <div className="aspect-4/5 w-full animate-pulse bg-surface-shimmer" />
      <div className="flex flex-col gap-2 p-3.5">
        <div className="h-3 w-20 animate-pulse rounded-sm bg-surface-shimmer" />
        <div className="h-4 w-full animate-pulse rounded-sm bg-surface-shimmer" />
        <div className="h-4 w-24 animate-pulse rounded-sm bg-surface-shimmer" />
      </div>
    </div>
  );
}
