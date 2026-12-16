"use client";

import { useRouter } from "@/i18n/navigation";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { DualAuthPanel } from "./DualAuthPanel";

export function LoginRouteClient({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath, "/account");

  return (
    <DualAuthPanel
      onSuccess={() => {
        router.push(safeNext);
      }}
    />
  );
}
