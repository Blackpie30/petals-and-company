"use client";

import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import { OrdersWorkspaceClient } from "@/components/admin/orders/OrdersWorkspaceClient";

export default function OwnerOrdersPage() {
  return (
    <AdminRouteGuard requireOwner>
      {(staff) => (
        <OrdersWorkspaceClient
          staff={staff}
          heading="Owner Orders & Bulk Dispatch Slips"
        />
      )}
    </AdminRouteGuard>
  );
}
