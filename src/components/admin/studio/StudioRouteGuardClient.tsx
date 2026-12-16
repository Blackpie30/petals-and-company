"use client";

import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import { StudioWorkspaceClient } from "./StudioWorkspaceClient";

export function StudioRouteGuardClient({
  initialMode,
}: {
  initialMode?: string;
}) {
  return (
    <AdminRouteGuard>
      {(staff) => <StudioWorkspaceClient staff={staff} initialMode={initialMode} />}
    </AdminRouteGuard>
  );
}
