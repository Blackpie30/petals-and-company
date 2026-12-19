export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-xl border border-border-hairline bg-surface-elevated"
    >
      <div className="petals-shimmer aspect-4/5 w-full rounded-t-xl" />
      <div className="flex flex-col gap-2.5 p-3.5">
        <div className="petals-shimmer h-3 w-24 rounded-full" />
        <div className="petals-shimmer h-4 w-full rounded-full" />
        <div className="flex gap-1.5 pt-0.5">
          <div className="petals-shimmer h-5 w-10 rounded-full" />
          <div className="petals-shimmer h-5 w-10 rounded-full" />
          <div className="petals-shimmer h-5 w-10 rounded-full" />
        </div>
        <div className="petals-shimmer h-4 w-28 rounded-full" />
      </div>
    </div>
  );
}
