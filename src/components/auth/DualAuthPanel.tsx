"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { AuthSessionDTO } from "@/contracts";
import { getApiClient } from "@/services/api";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";

interface DualAuthPanelProps {
  onSuccess?: (session: AuthSessionDTO) => void;
}

export function DualAuthPanel({ onSuccess }: DualAuthPanelProps) {
  const t = useTranslations("auth");
  const locale = useLocale() === "hi" ? "hi" : "en";
  const { applyAuthSession } = useStorefrontChrome();

  const [tab, setTab] = useState<"email" | "otp">("email");
  const [emailMode, setEmailMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("ananya.sharma@example.in");
  const [password, setPassword] = useState("PetalsAtelier2026");
  const [verifyCode, setVerifyCode] = useState("123456");

  const [phoneDigits, setPhoneDigits] = useState("9829012345");
  const [otpChannel, setOtpChannel] = useState<"SMS" | "WHATSAPP">("SMS");
  const [otpRequestId, setOtpRequestId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mergedNotice, setMergedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const finishSession = async (session: AuthSessionDTO) => {
    await applyAuthSession(session);
    setMergedNotice(
      t("mergedBanner", {
        accountCode: session.customer.account_code,
        cartCount: session.merged_cart_items_count,
        wishlistCount: session.merged_wishlist_count,
      })
    );
    onSuccess?.(session);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes("@") || password.trim().length < 8) {
      setError(t("invalidEmail"));
      return;
    }

    setSubmitting(true);
    try {
      const session =
        emailMode === "signin"
          ? await getApiClient().identity.loginWithEmail({
              email: email.trim(),
              password,
            })
          : await getApiClient().identity.registerWithEmail({
              full_name: fullName.trim() || "Atelier Guest",
              email: email.trim(),
              password,
              preferred_locale: locale,
              email_verification_code: /^\d{6}$/.test(verifyCode)
                ? verifyCode
                : "123456",
            });
      await finishSession(session);
    } catch {
      setError(t("invalidEmail"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    const cleaned = phoneDigits.replace(/\D/g, "").slice(0, 10);
    if (cleaned.length !== 10) {
      setError(t("invalidPhone"));
      return;
    }
    setSubmitting(true);
    try {
      const res = await getApiClient().identity.sendOtp({
        phone_e164: `+91${cleaned}`,
        channel: otpChannel,
        purpose: "LOGIN",
      });
      setOtpRequestId(res.request_id);
      setResendSeconds(30);
    } catch {
      setError(t("invalidPhone"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpRequestId || !/^\d{6}$/.test(otpCode.trim())) {
      setError(t("invalidOtp"));
      return;
    }
    setSubmitting(true);
    try {
      const session = await getApiClient().identity.verifyOtp({
        request_id: otpRequestId,
        otp: otpCode.trim(),
      });
      await finishSession(session);
    } catch {
      setError(t("invalidOtp"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="dual-auth-panel">
      <div
        role="tablist"
        aria-label={t("modalTitle")}
        className="grid grid-cols-2 rounded-sm border border-border-hairline bg-surface-card p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "email"}
          onClick={() => {
            setTab("email");
            setError(null);
          }}
          data-testid="auth-tab-email"
          className={`min-h-11 rounded-sm px-3 text-xs font-semibold transition-colors ${
            tab === "email"
              ? "bg-brand-anchor text-ink-inverse"
              : "text-ink-body hover:bg-surface-elevated"
          }`}
        >
          {t("tabEmail")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "otp"}
          onClick={() => {
            setTab("otp");
            setError(null);
          }}
          data-testid="auth-tab-otp"
          className={`min-h-11 rounded-sm px-3 text-xs font-semibold transition-colors ${
            tab === "otp"
              ? "bg-brand-anchor text-ink-inverse"
              : "text-ink-body hover:bg-surface-elevated"
          }`}
        >
          {t("tabOtp")}
        </button>
      </div>

      {mergedNotice && (
        <div
          role="status"
          data-testid="auth-merged-banner"
          className="rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3.5 py-2.5 text-xs font-medium text-semantic-success"
        >
          {mergedNotice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-testid="auth-error-banner"
          className="rounded-sm border border-semantic-error/30 bg-semantic-error-bg px-3.5 py-2.5 text-xs font-medium text-semantic-error"
        >
          {error}
        </div>
      )}

      {tab === "email" ? (
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div className="inline-flex gap-2">
            <button
              type="button"
              onClick={() => setEmailMode("signin")}
              className={`min-h-11 rounded-pill border px-4 text-xs font-semibold ${
                emailMode === "signin"
                  ? "border-brand-anchor bg-brand-teal-tint text-brand-anchor"
                  : "border-border-hairline text-ink-muted"
              }`}
            >
              {t("signInMode")}
            </button>
            <button
              type="button"
              onClick={() => setEmailMode("signup")}
              data-testid="auth-email-signup-toggle"
              className={`min-h-11 rounded-pill border px-4 text-xs font-semibold ${
                emailMode === "signup"
                  ? "border-brand-anchor bg-brand-teal-tint text-brand-anchor"
                  : "border-border-hairline text-ink-muted"
              }`}
            >
              {t("signUpMode")}
            </button>
          </div>

          {emailMode === "signup" && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-ink-heading">
                {t("fullNameLabel")}
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium text-ink-heading">
              {t("emailLabel")}
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="auth-email-input"
              className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-ink-heading">
              {t("passwordLabel")}
            </span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="auth-password-input"
              className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
            />
          </label>

          {emailMode === "signup" && (
            <div className="space-y-1">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-heading">
                  {t("verifyCodeLabel")}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) =>
                    setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                />
              </label>
              <p className="text-xs text-brand-teal-link">
                {t("sendVerificationNote")}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="auth-email-submit"
            className="min-h-11 w-full rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover disabled:opacity-50"
          >
            {emailMode === "signin"
              ? t("emailLoginBtn")
              : t("emailRegisterBtn")}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="flex gap-2">
            {(["SMS", "WHATSAPP"] as const).map((channel) => (
              <button
                key={channel}
                type="button"
                onClick={() => setOtpChannel(channel)}
                className={`min-h-11 flex-1 rounded-sm border px-3 text-xs font-semibold ${
                  otpChannel === channel
                    ? "border-brand-anchor bg-brand-teal-tint text-brand-anchor"
                    : "border-border-hairline text-ink-muted"
                }`}
              >
                {channel === "SMS" ? t("channelSms") : t("channelWhatsApp")}
              </button>
            ))}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-ink-heading">
              {t("phoneLabel")}
            </span>
            <div className="flex items-center gap-2">
              <span className="price-tabular inline-flex min-h-11 items-center rounded-sm border border-border-hairline bg-surface-card px-3 text-sm font-semibold text-ink-heading">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phoneDigits}
                onChange={(e) =>
                  setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                data-testid="auth-phone-input"
                className="price-tabular min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
              />
            </div>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={submitting || resendSeconds > 0}
              onClick={handleSendOtp}
              data-testid="auth-send-otp-btn"
              className="min-h-11 rounded-sm border border-brand-anchor bg-canvas px-4 text-xs font-semibold text-brand-anchor transition-colors hover:bg-brand-teal-tint disabled:opacity-50"
            >
              {resendSeconds > 0
                ? t("resendIn", { seconds: resendSeconds })
                : otpRequestId
                  ? t("resendReady")
                  : t("sendOtpBtn")}
            </button>
          </div>

          {otpRequestId && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-heading">
                  {t("otpInputLabel")}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="123456"
                  data-testid="auth-otp-input"
                  className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm tracking-widest text-ink-heading"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-verify-otp-btn"
                className="min-h-11 w-full rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover disabled:opacity-50"
              >
                {t("verifyOtpBtn")}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
