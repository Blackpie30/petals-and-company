import { Suspense } from "react";
import { StudioRouteGuardClient } from "@/components/admin/studio/StudioRouteGuardClient";

async function StudioRouteContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const sp = await searchParams;
  const mode = Array.isArray(sp.mode) ? sp.mode[0] : sp.mode;

  return <StudioRouteGuardClient initialMode={mode} />;
}

export default function AdminStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-96 max-w-7xl animate-pulse rounded-md bg-surface-shimmer" />
      }
    >
      <StudioRouteContent searchParams={searchParams} />
    </Suspense>
  );
}
