"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getApiClient } from "@/services/api";

export function FooterNewsletterForm() {
  const locale = useLocale() as "en" | "hi";
  const tFooter = useTranslations("footer");

  const [email, setEmail] = useState("");
  // DPDP Rules 2025: unbundled consent MUST start unticked
  const [consented, setConsented] = useState(false);
  const [status, setStatus] = useState<
    { type: "idle" } | { type: "error"; message: string } | { type: "success"; message: string }
  >({ type: "idle" });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus({ type: "error", message: tFooter("newsletterEmailInvalid") });
      return;
    }
    if (!consented) {
      setStatus({
        type: "error",
        message: tFooter("newsletterConsentRequired"),
      });
      return;
    }

    setSubmitting(true);
    try {
      await getApiClient().identity.updateConsents({
        locale,
        consents: [{ purpose_code: "MARKETING_EMAIL", consent_given: true }],
      });
      setStatus({ type: "success", message: tFooter("newsletterSuccess") });
      setEmail("");
    } catch {
      setStatus({
        type: "error",
        message: tFooter("newsletterEmailInvalid"),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3" noValidate>
      <p className="text-sm font-semibold text-ink-inverse">
        {tFooter("newsletterTitle")}
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="footer-newsletter-email" className="sr-only">
          {tFooter("newsletterEmailLabel")}
        </label>
        <input
          id="footer-newsletter-email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status.type !== "idle") setStatus({ type: "idle" });
          }}
          placeholder={tFooter("newsletterEmailPlaceholder")}
          className="min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-body placeholder:text-ink-placeholder"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover active:bg-cta-active disabled:opacity-60"
        >
          {tFooter("newsletterSubmit")}
        </button>
      </div>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink-inverse/90">
        <input
          type="checkbox"
          checked={consented}
          onChange={(e) => {
            setConsented(e.target.checked);
            if (status.type !== "idle") setStatus({ type: "idle" });
          }}
          className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border border-border-input accent-brand-teal"
        />
        <span>{tFooter("newsletterConsentLabel")}</span>
      </label>

      {status.type === "error" && (
        <p
          role="alert"
          className="rounded-sm bg-semantic-error-bg px-3 py-2 text-xs font-semibold text-semantic-error"
        >
          {status.message}
        </p>
      )}
      {status.type === "success" && (
        <p
          role="status"
          className="rounded-sm bg-semantic-success-bg px-3 py-2 text-xs font-semibold text-semantic-success"
        >
          {status.message}
        </p>
      )}
    </form>
  );
}
