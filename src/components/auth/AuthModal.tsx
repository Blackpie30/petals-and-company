"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { CloseIcon } from "@/components/storefront/pdp/PdpIcons";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { DualAuthPanel } from "./DualAuthPanel";

export function AuthModal() {
  const t = useTranslations("auth");
  const { isAuthModalOpen, closeAuthModal } = useStorefrontChrome();

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="petals-auth-modal-title"
      data-testid="auth-modal"
      className="fixed inset-0 z-70 flex items-center justify-center bg-brand-anchor/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-border-hairline bg-surface-elevated p-6 shadow-modal">
        <div className="flex items-start justify-between gap-3 border-b border-border-hairline pb-3">
          <div>
            <h2
              id="petals-auth-modal-title"
              className="font-display text-xl font-semibold text-ink-heading"
            >
              {t("modalTitle")}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{t("modalSubtitle")}</p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label={t("close")}
            data-testid="auth-modal-close"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-hairline text-ink-body hover:bg-brand-teal-tint"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <DualAuthPanel enableStaffLogin={false} onSuccess={closeAuthModal} />
        </div>
      </div>
    </div>
  );
}
