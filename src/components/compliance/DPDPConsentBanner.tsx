"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  CloseIcon,
  ShieldCheckIcon,
} from "@/components/storefront/pdp/PdpIcons";
import type { Locale } from "@/contracts";
import {
  DEFAULT_UNBUNDLED_CONSENTS,
  DPDP_BANNER_PURPOSES,
  type DPDPConsentMap,
  useStorefrontChrome,
} from "@/components/chrome/StorefrontProvider";

interface DPDPConsentBannerProps {
  locale: Locale;
}

export function DPDPConsentBanner({ locale }: DPDPConsentBannerProps) {
  const t = useTranslations("dpdp");
  const {
    consents,
    consentHydrated,
    consentBannerOpen,
    openConsentPreferences,
    closeConsentPreferences,
    saveConsents,
  } = useStorefrontChrome();

  const [draft, setDraft] = useState<DPDPConsentMap>(
    DEFAULT_UNBUNDLED_CONSENTS
  );
  const [saving, setSaving] = useState(false);

  const handleOpen = () => {
    setDraft({ ...consents });
    openConsentPreferences();
  };

  const togglePurpose = (purpose: (typeof DPDP_BANNER_PURPOSES)[number]) => {
    setDraft((prev) => ({
      ...prev,
      [purpose]: !prev[purpose],
    }));
  };

  const commitConsents = async (next: DPDPConsentMap) => {
    setSaving(true);
    try {
      await saveConsents(next, locale);
    } finally {
      setSaving(false);
    }
  };

  const handleEssentialOnly = () => {
    void commitConsents({ ...DEFAULT_UNBUNDLED_CONSENTS });
  };

  const handleAcceptAll = () => {
    const allTrue: DPDPConsentMap = {
      ORDER_FULFILMENT: true,
      ANALYTICS_ENGAGEMENT: true,
      MARKETING_WHATSAPP: true,
      MARKETING_EMAIL: true,
      AD_PERSONALIZATION: true,
    };
    setDraft(allTrue);
    void commitConsents(allTrue);
  };

  const handleSaveSelected = () => {
    void commitConsents(draft);
  };

  if (!consentHydrated) {
    return null;
  }

  return (
    <>
      {!consentBannerOpen && (
        <button
          type="button"
          onClick={handleOpen}
          data-testid="dpdp-reopen-trigger"
          className="fixed bottom-20 left-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-border-input bg-canvas px-3.5 py-2 text-xs font-medium text-ink-body shadow-card-hover transition-colors hover:border-brand-anchor hover:bg-brand-teal-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-cobalt md:bottom-4"
        >
          <ShieldCheckIcon className="h-4 w-4 text-brand-teal-link" />
          <span>{t("reopenTrigger")}</span>
        </button>
      )}

      {consentBannerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dpdp-consent-title"
          data-testid="dpdp-consent-banner"
          className="fixed inset-x-0 bottom-0 z-70 mx-auto max-w-4xl p-3 sm:bottom-4 sm:p-4"
        >
          <div className="max-h-screen overflow-y-auto rounded-2xl border border-border-hairline bg-surface-elevated p-5 shadow-modal sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-brand-teal-link uppercase">
                  <ShieldCheckIcon className="h-4 w-4" />
                  <span>DPDP 2025</span>
                </div>
                <h2
                  id="dpdp-consent-title"
                  className="font-display text-lg font-semibold text-ink-heading sm:text-xl"
                >
                  {t("title")}
                </h2>
                <p className="text-sm text-ink-muted">{t("subtitle")}</p>
              </div>
              <button
                type="button"
                onClick={closeConsentPreferences}
                aria-label="Close"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-hairline text-ink-body transition-colors hover:bg-brand-teal-tint"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {DPDP_BANNER_PURPOSES.map((purpose) => {
                const checked = draft[purpose];
                return (
                  <label
                    key={purpose}
                    htmlFor={`dpdp-purpose-${purpose}`}
                    className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-hairline bg-surface-card p-3 transition-colors hover:border-brand-anchor"
                  >
                    <input
                      id={`dpdp-purpose-${purpose}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePurpose(purpose)}
                      data-purpose={purpose}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-brand-anchor"
                    />
                    <span className="flex flex-col gap-0.5 text-left">
                      <span className="text-sm font-medium text-ink-heading">
                        {t(`purposes.${purpose}.label`)}
                      </span>
                      <span className="text-xs leading-relaxed text-ink-muted">
                        {t(`purposes.${purpose}.desc`)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-5 flex flex-col gap-2.5 border-t border-border-hairline pt-4 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleEssentialOnly}
                data-testid="dpdp-essential-only"
                className="min-h-11 rounded-full border border-border-input bg-canvas px-4 py-2 text-sm font-medium text-ink-body transition-colors hover:bg-surface-card disabled:opacity-50"
              >
                {t("essentialOnly")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSelected}
                data-testid="dpdp-save-selected"
                className="min-h-11 rounded-full border border-brand-anchor bg-canvas px-4 py-2 text-sm font-medium text-brand-anchor transition-colors hover:bg-brand-teal-tint disabled:opacity-50"
              >
                {t("savePreferences")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleAcceptAll}
                data-testid="dpdp-accept-all"
                className="min-h-11 rounded-full bg-brand-anchor px-5 py-2 text-sm font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover disabled:opacity-50"
              >
                {t("acceptAll")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
