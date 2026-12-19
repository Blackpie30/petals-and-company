"use client";

import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import { OrdersWorkspaceClient } from "@/components/admin/orders/OrdersWorkspaceClient";

export default function EmployeeOrdersPage() {
  return (
    <AdminRouteGuard>
      {(staff) => (
        <OrdersWorkspaceClient
          staff={staff}
          heading="Orders & Dispatch Slips"
        />
      )}
    </AdminRouteGuard>
  );
}
