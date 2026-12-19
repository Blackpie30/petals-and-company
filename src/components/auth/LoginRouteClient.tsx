"use client";

import { useRouter as useNextRouter } from "next/navigation";
import { useRouter as useIntlRouter } from "@/i18n/navigation";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { DualAuthPanel } from "./DualAuthPanel";

export function LoginRouteClient({ nextPath }: { nextPath?: string }) {
  const intlRouter = useIntlRouter();
  const nextRouter = useNextRouter();
  const rawSafeNext = sanitizeNextPath(nextPath, "/account");
  const safeNext = rawSafeNext.replace(/^\/(en|hi)(?=\/|$)/, "") || "/account";

  return (
    <DualAuthPanel
      enableStaffLogin
      onSuccess={() => {
        intlRouter.push(safeNext);
      }}
      onStaffSuccess={(staff) => {
        nextRouter.push(
          staff.role === "OWNER"
            ? "/admin/owner/finance"
            : "/admin/employee/inventory"
        );
      }}
    />
  );
}
