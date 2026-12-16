"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  DataPrincipalRequestDTO,
  DataPrincipalRequestType,
  Locale,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { getApiClient } from "@/services/api";
import {
  DPDP_BANNER_PURPOSES,
  type DPDPConsentMap,
  useStorefrontChrome,
} from "@/components/chrome/StorefrontProvider";

const DPR_TYPES: DataPrincipalRequestType[] = [
  "ACCESS",
  "CORRECTION",
  "ERASURE",
  "GRIEVANCE",
  "NOMINATION",
];

export function PrivacyRightsClient() {
  const tPrivacy = useTranslations("account.privacy");
  const tDpdp = useTranslations("dpdp");
  const locale = (useLocale() === "hi" ? "hi" : "en") as Locale;

  const { consents, saveConsents } = useStorefrontChrome();
  const [draftConsents, setDraftConsents] = useState<DPDPConsentMap>(consents);
  const [consentsSaved, setConsentsSaved] = useState(false);

  const [requests, setRequests] = useState<DataPrincipalRequestDTO[]>([]);
  const [requestType, setRequestType] =
    useState<DataPrincipalRequestType>("ACCESS");
  const [detailsMd, setDetailsMd] = useState("");
  const [dprSubmitted, setDprSubmitted] = useState(false);
  const [dprError, setDprError] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      setDraftConsents(consents);
    });
  }, [consents]);

  useEffect(() => {
    let active = true;
    getApiClient()
      .identity.listDataPrincipalRequests()
      .then((list) => {
        if (active) setRequests(list);
      })
      .catch(() => {
        // Ignore offline errors
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConsents = async () => {
    await saveConsents(draftConsents, locale);
    setConsentsSaved(true);
    window.setTimeout(() => setConsentsSaved(false), 2500);
  };

  const handleSubmitDpr = async (e: React.FormEvent) => {
    e.preventDefault();
    setDprError(null);
    if (detailsMd.trim().length < 5) {
      setDprError(tPrivacy("dprDetailsLabel"));
      return;
    }

    const created = await getApiClient().identity.submitDataPrincipalRequest({
      request_type: requestType,
      details_md: detailsMd.trim(),
    });
    setRequests((prev) => [created, ...prev]);
    setDetailsMd("");
    setDprSubmitted(true);
    window.setTimeout(() => setDprSubmitted(false), 3000);
  };

  return (
    <div className="space-y-8" data-testid="dpdp-privacy-portal">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
            {tPrivacy("heading")}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{tPrivacy("subtitle")}</p>
        </div>
        <Link
          href="/account"
          className="inline-flex min-h-11 items-center rounded-sm border border-border-hairline bg-surface-elevated px-4 text-xs font-semibold text-brand-anchor hover:bg-brand-teal-tint"
        >
          {tPrivacy("backToAccount")}
        </Link>
      </div>

      <section className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-6">
        <h2 className="font-display text-lg font-semibold text-ink-heading">
          {tPrivacy("consentHeading")}
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          {DPDP_BANNER_PURPOSES.map((purpose) => (
            <label
              key={purpose}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-border-hairline bg-surface-card p-3"
            >
              <input
                type="checkbox"
                checked={draftConsents[purpose]}
                onChange={() =>
                  setDraftConsents((prev) => ({
                    ...prev,
                    [purpose]: !prev[purpose],
                  }))
                }
                data-testid={`privacy-toggle-${purpose}`}
                className="mt-0.5 h-5 w-5 shrink-0 accent-brand-anchor"
              />
              <span className="flex flex-col gap-0.5 text-left">
                <span className="text-sm font-medium text-ink-heading">
                  {tDpdp(`purposes.${purpose}.label`)}
                </span>
                <span className="text-xs text-ink-muted">
                  {tDpdp(`purposes.${purpose}.desc`)}
                </span>
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleSaveConsents()}
            data-testid="privacy-save-consents-btn"
            className="min-h-11 rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
          >
            {tPrivacy("saveConsentsBtn")}
          </button>
          {consentsSaved && (
            <span className="text-xs font-semibold text-semantic-success">
              {tPrivacy("savedConsentsToast")}
            </span>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink-heading">
            {tPrivacy("dprHeading")}
          </h2>
          <p className="mt-1 text-xs font-medium text-brand-teal-link">
            {tPrivacy("dprSlaNote")}
          </p>
        </div>

        <form onSubmit={handleSubmitDpr} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-heading">
              {tPrivacy("dprTypeLabel")}
            </span>
            <select
              value={requestType}
              onChange={(e) =>
                setRequestType(e.target.value as DataPrincipalRequestType)
              }
              data-testid="dpr-type-select"
              className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
            >
              {DPR_TYPES.map((typeCode) => (
                <option key={typeCode} value={typeCode}>
                  {tPrivacy(`types.${typeCode}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-heading">
              {tPrivacy("dprDetailsLabel")}
            </span>
            <textarea
              rows={3}
              required
              minLength={5}
              value={detailsMd}
              onChange={(e) => setDetailsMd(e.target.value)}
              data-testid="dpr-details-input"
              className="w-full rounded-sm border border-border-input bg-surface-elevated p-3 text-sm text-ink-heading"
            />
          </label>

          {dprError && (
            <p className="text-xs font-medium text-semantic-error">{dprError}</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              data-testid="dpr-submit-btn"
              className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
            >
              {tPrivacy("dprSubmitBtn")}
            </button>
            {dprSubmitted && (
              <span className="text-xs font-semibold text-semantic-success">
                {tPrivacy("dprSubmittedToast")}
              </span>
            )}
          </div>
        </form>

        <div className="border-t border-border-hairline pt-4">
          <h3 className="text-sm font-semibold text-ink-heading">
            {tPrivacy("dprHistoryHeading")}
          </h3>
          {requests.length === 0 ? (
            <p className="mt-2 text-xs text-ink-muted">{tPrivacy("dprEmpty")}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {requests.map((req) => (
                <li
                  key={req.id}
                  data-testid={`dpr-item-${req.request_code}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-hairline bg-surface-card px-3 py-2 text-xs"
                >
                  <div>
                    <span className="price-tabular font-semibold text-ink-heading">
                      {req.request_code}
                    </span>{" "}
                    <span className="font-medium text-brand-teal-link">
                      ({req.request_type})
                    </span>
                    <p className="text-ink-muted">{req.details_md}</p>
                  </div>
                  <span className="rounded-pill bg-semantic-success-bg px-2.5 py-0.5 font-semibold text-semantic-success">
                    {req.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
