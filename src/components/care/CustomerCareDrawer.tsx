"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  Locale,
  SupportPresetChipDTO,
  SupportToolAuditEntryDTO,
  SupportTranscriptTurnDTO,
} from "@/contracts";
import { getApiClient } from "@/services/api";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { CloseIcon, SparklesIcon } from "@/components/storefront/pdp/PdpIcons";

interface ChatMessageItem {
  id: string;
  sender: "CUSTOMER" | "ZAPIER" | "AI";
  label?: string;
  text: string;
  citations?: string[];
  tools?: string[];
}

function isValidGuestContact(raw: string): boolean {
  const trimmed = raw.trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  const digits = trimmed.replace(/\s+/g, "");
  const isPhone = /^(\+91)?[6-9]\d{9}$/.test(digits);
  return isEmail || isPhone;
}

export function CustomerCareDrawer({ locale }: { locale: Locale }) {
  const t = useTranslations("customerCare");
  const { customer, closeCareDrawer } = useStorefrontChrome();

  const [presets, setPresets] = useState<SupportPresetChipDTO[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => [
    {
      id: "greeting",
      sender: "AI",
      label: t("aiDisclosureBadge"),
      text: t("aiGreeting"),
    },
  ]);
  const [toolAudits, setToolAudits] = useState<SupportToolAuditEntryDTO[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(
    undefined
  );
  const [inputValue, setInputValue] = useState("");
  const [loadingReply, setLoadingReply] = useState(false);

  const [showEscalationBox, setShowEscalationBox] = useState(false);
  const [guestContact, setGuestContact] = useState("");
  const [escalationError, setEscalationError] = useState<string | null>(null);
  const [escalatedRef, setEscalatedRef] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getApiClient()
      .care.listPresetChips()
      .then((list) => {
        if (active) setPresets(list);
      })
      .catch(() => {
        // Fallback silently
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCareDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeCareDrawer]);

  const handlePresetClick = async (chip: SupportPresetChipDTO) => {
    const chipLabel = locale === "hi" ? chip.label_hi : chip.label_en;
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-q`, sender: "CUSTOMER", text: chipLabel },
    ]);
    setLoadingReply(true);
    try {
      const res = await getApiClient().care.triggerPreset(chip.preset_key, locale);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-z`,
          sender: "ZAPIER",
          label: `Zapier (${res.automation_engine})`,
          text: res.reply_md,
        },
      ]);
      if (chip.preset_key === "BRIDAL_BULK") {
        setShowEscalationBox(true);
      }
    } finally {
      setLoadingReply(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || loadingReply) return;

    setInputValue("");
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, sender: "CUSTOMER", text: trimmed },
    ]);
    setLoadingReply(true);

    try {
      const res = await getApiClient().care.sendAiMessage({
        conversation_id: conversationId,
        locale,
        message: trimmed,
      });
      setConversationId(res.conversation_id);
      if (res.ai_tool_audit_json.length > 0) {
        setToolAudits((prev) => [...prev, ...res.ai_tool_audit_json]);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-ai`,
          sender: "AI",
          label: res.assistant_label,
          text: res.reply_md,
          citations: res.citations,
          tools: res.tools_invoked,
        },
      ]);
      if (res.escalated) {
        setShowEscalationBox(true);
      }
    } finally {
      setLoadingReply(false);
    }
  };

  const handleEscalate = async () => {
    setEscalationError(null);
    if (!customer && !isValidGuestContact(guestContact)) {
      setEscalationError(t("guestContactError"));
      return;
    }

    const transcript: SupportTranscriptTurnDTO[] = messages.map((m) => ({
      sender: m.sender,
      message: m.text,
      created_at: new Date().toISOString(),
      citations: m.citations,
    }));

    const res = await getApiClient().care.escalateConversation({
      conversation_id: conversationId,
      locale,
      account_code: customer?.account_code,
      guest_contact: customer ? undefined : guestContact.trim(),
      reason: "Customer requested Petals Care Team specialist",
      transcript_json: transcript,
      ai_tool_audit_json: toolAudits,
    });
    setEscalatedRef(customer?.account_code ?? res.id.slice(0, 8).toUpperCase());
  };

  return (
    <div
      data-testid="customer-care-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-brand-anchor/45"
    >
      <div className="flex-1" onClick={closeCareDrawer} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="care-drawer-title"
        className="z-60 flex h-full w-96 max-w-full flex-col justify-between rounded-l-2xl bg-surface-elevated p-5 shadow-drawer transition-transform duration-300 ease-out"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-hairline pb-3">
          <div>
            <h2
              id="care-drawer-title"
              className="font-display text-lg font-semibold text-ink-heading"
            >
              {t("drawerTitle")}
            </h2>
            <span
              data-testid="care-ai-disclosure-badge"
              className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-teal-tint px-2.5 py-0.5 text-xs font-semibold text-brand-teal-link"
            >
              <SparklesIcon className="h-3 w-3" />
              <span>{t("aiDisclosureBadge")}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={closeCareDrawer}
            aria-label={t("close")}
            data-testid="care-drawer-close"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-hairline text-brand-anchor hover:bg-brand-teal-tint"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="my-3 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink-heading">
              {t("presetsHeading")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((chip) => (
                <button
                  key={chip.preset_key}
                  type="button"
                  onClick={() => void handlePresetClick(chip)}
                  data-testid={`care-preset-${chip.preset_key}`}
                  className="min-h-11 rounded-pill border border-brand-teal/35 bg-brand-teal-tint px-3 py-1.5 text-left text-xs font-semibold text-brand-teal-link transition-colors hover:border-brand-anchor"
                >
                  {locale === "hi" ? chip.label_hi : chip.label_en}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border-hairline pt-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-sm border p-3 text-xs leading-relaxed ${
                  msg.sender === "CUSTOMER"
                    ? "ml-6 border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "mr-3 border-border-hairline bg-surface-card text-ink-body"
                }`}
              >
                {msg.label && (
                  <p className="mb-1 text-xs font-semibold text-brand-teal-link">
                    {msg.label}
                  </p>
                )}
                <p>{msg.text}</p>
                {msg.citations && msg.citations.length > 0 && (
                  <p className="mt-1.5 text-xs text-ink-muted">
                    {t("citationsLabel")}: {msg.citations.join(", ")}
                  </p>
                )}
              </div>
            ))}
            {loadingReply && (
              <p className="text-xs text-ink-muted">{t("sendingLabel")}</p>
            )}
          </div>

          {showEscalationBox && (
            <div
              data-testid="care-escalation-panel"
              className="space-y-3 rounded-md border border-semantic-warning-border bg-semantic-cliff-bg p-3.5 text-xs"
            >
              <p className="font-semibold text-semantic-warning-ink">
                {t("escalationNotice")}
              </p>

              {!customer && (
                <label className="block space-y-1">
                  <span className="font-medium text-ink-heading">
                    {t("guestContactLabel")}
                  </span>
                  <input
                    type="text"
                    value={guestContact}
                    onChange={(e) => setGuestContact(e.target.value)}
                    placeholder={t("guestContactPlaceholder")}
                    data-testid="care-guest-contact-input"
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-xs text-ink-heading"
                  />
                </label>
              )}

              {escalationError && (
                <p role="alert" className="font-semibold text-semantic-error">
                  {escalationError}
                </p>
              )}

              {escalatedRef ? (
                <p
                  data-testid="care-escalated-confirmation"
                  className="rounded-sm bg-semantic-success-bg px-3 py-2 font-semibold text-semantic-success"
                >
                  {t("escalatedSuccess", { ref: escalatedRef })}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleEscalate()}
                  data-testid="care-escalate-team-btn"
                  className="min-h-11 w-full rounded-sm bg-brand-anchor px-4 font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
                >
                  {t("escalateBtn")}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-border-hairline pt-3">
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t("aiInputPlaceholder")}
              aria-label={t("aiInputPlaceholder")}
              data-testid="care-ai-input"
              className="min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-xs text-ink-heading placeholder:text-ink-placeholder"
            />
            <button
              type="submit"
              disabled={loadingReply}
              data-testid="care-ai-send-btn"
              className="min-h-11 shrink-0 rounded-sm bg-cta-primary px-4 text-xs font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-50"
            >
              {t("sendBtn")}
            </button>
          </form>

          {!showEscalationBox && (
            <button
              type="button"
              onClick={() => setShowEscalationBox(true)}
              data-testid="care-open-escalate-btn"
              className="min-h-11 w-full rounded-sm border border-border-hairline bg-surface-card text-xs font-semibold text-brand-teal-link hover:border-brand-teal"
            >
              {t("escalateBtn")}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
