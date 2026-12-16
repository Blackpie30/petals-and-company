"use client";

import { useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import type { SupportConversationDTO } from "@/contracts";
import { getApiClient } from "@/services/api";

function getStatusPillClass(status: SupportConversationDTO["status"]): string {
  switch (status) {
    case "RESOLVED":
      return "bg-semantic-success-bg text-semantic-success";
    case "ESCALATED":
      return "bg-semantic-error-bg text-semantic-error";
    default:
      return "bg-brand-teal-tint text-brand-teal-link";
  }
}

function EscalatedCareInbox() {
  const [conversations, setConversations] = useState<SupportConversationDTO[]>(
    []
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [dispatchChannel, setDispatchChannel] = useState<"WHATSAPP" | "EMAIL">(
    "WHATSAPP"
  );
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getApiClient()
      .care.listConversations()
      .then((list) => {
        if (!active) return;
        setConversations(list);
        const escalatedFirst =
          list.find((c) => c.status === "ESCALATED") ?? list[0] ?? null;
        setSelectedId(escalatedFirst?.id ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selected =
    conversations.find((c) => c.id === selectedId) ?? conversations[0] ?? null;

  const handleDispatchReply = async (resolve: boolean) => {
    if (!selected) return;
    if (replyText.trim().length < 2) {
      setErrorMsg("Enter a reply message (at least 2 characters).");
      return;
    }
    setSending(true);
    setErrorMsg(null);
    setToast(null);
    try {
      const updated = await getApiClient().admin.replySupportConversation(
        selected.id,
        {
          reply_message: replyText.trim(),
          dispatch_channel: dispatchChannel,
          resolve,
        }
      );
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      setReplyText("");
      setToast(
        `Reply dispatched via ${dispatchChannel} (${
          resolve ? "Conversation marked RESOLVED" : "Kept open for follow-up"
        }).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not send support reply."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-brand-teal-link">
            Customer Care Desk
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading">
            Escalated Customer Care Inbox
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chats escalated from the storefront AI Stylist or Zapier preset flows
            appear here with customer identity and read-only AI tool audits.
          </p>
        </div>

        <span className="rounded-pill bg-semantic-error-bg px-3 py-1 text-xs font-semibold text-semantic-error">
          {conversations.filter((c) => c.status === "ESCALATED").length}{" "}
          Escalated
        </span>
      </div>

      {toast && (
        <div
          role="status"
          data-testid="support-reply-toast"
          className="rounded-sm border border-semantic-success bg-semantic-success-bg px-4 py-3 text-sm text-semantic-success"
        >
          {toast}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-sm border border-semantic-error bg-semantic-error-bg px-4 py-3 text-sm text-semantic-error"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-8 text-center text-sm text-ink-muted">
          Loading escalated conversations...
        </div>
      ) : conversations.length === 0 ? (
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-8 text-center">
          <p className="text-sm font-semibold text-ink-heading">
            No support conversations queued yet
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            When shoppers click &ldquo;Talk to Petals Care Team&rdquo; in the
            storefront drawer, escalated threads appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Conversation List */}
          <aside
            aria-label="Conversation Threads"
            className="space-y-2 lg:col-span-4"
          >
            {conversations.map((conv) => {
              const isSelected = selected?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  data-testid={`support-thread-${conv.id}`}
                  className={`w-full rounded-sm border p-4 text-left transition-colors ${
                    isSelected
                      ? "border-2 border-brand-teal bg-brand-teal-tint/40"
                      : "border-border-hairline bg-surface-elevated hover:bg-surface-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-ink-heading">
                      {conv.account_code ??
                        conv.guest_contact ??
                        "Guest Shopper"}
                    </span>
                    <span
                      className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${getStatusPillClass(
                        conv.status
                      )}`}
                    >
                      {conv.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {conv.channel} • {conv.handled_by}
                  </p>
                  {conv.escalation_reason && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-ink-body">
                      {conv.escalation_reason}
                    </p>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Active Thread & Reply Panel */}
          {selected && (
            <section
              aria-label="Conversation Transcript and Reply"
              className="space-y-5 rounded-sm border border-border-hairline bg-surface-elevated p-5 lg:col-span-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-3">
                <div>
                  <h2 className="text-base font-semibold text-ink-heading">
                    Customer:{" "}
                    <span className="font-mono text-brand-teal-link">
                      {selected.account_code ??
                        selected.guest_contact ??
                        "Guest"}
                    </span>
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Channel: {selected.channel} • Handled by:{" "}
                    {selected.handled_by} • Updated{" "}
                    {new Date(selected.updated_at).toLocaleString("en-IN")}
                  </p>
                  {selected.escalation_reason && (
                    <p className="mt-1 text-xs font-medium text-semantic-warning-ink">
                      Escalation Reason: {selected.escalation_reason}
                    </p>
                  )}
                </div>
                <span
                  data-testid="active-thread-status"
                  className={`rounded-pill px-3 py-1 text-xs font-semibold ${getStatusPillClass(
                    selected.status
                  )}`}
                >
                  {selected.status}
                </span>
              </div>

              {/* Transcript */}
              <div className="max-h-72 space-y-2 overflow-y-auto rounded-sm border border-border-hairline bg-surface-card p-4">
                {selected.transcript_json.map((turn, idx) => (
                  <div
                    key={`${turn.created_at}-${idx}`}
                    className={`rounded-sm border p-3 text-xs ${
                      turn.sender === "CUSTOMER"
                        ? "border-border-hairline bg-surface-elevated"
                        : turn.sender === "EMPLOYEE"
                          ? "border-brand-teal bg-brand-teal-tint/40"
                          : "border-brand-cobalt/50 bg-surface-card"
                    }`}
                  >
                    <div className="flex items-center justify-between text-ink-muted">
                      <span className="font-semibold text-ink-heading">
                        {turn.sender}
                      </span>
                      <span>
                        {new Date(turn.created_at).toLocaleTimeString("en-IN")}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-ink-body">
                      {turn.message}
                    </p>
                  </div>
                ))}
              </div>

              {/* Read-Only AI Tool Audit Trail */}
              <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-heading">
                  Read-Only AI Tool Audit Trail (
                  {selected.ai_tool_audit_json.length})
                </h3>
                {selected.ai_tool_audit_json.length === 0 ? (
                  <p className="mt-1 text-xs text-ink-muted">
                    No AI tools invoked in this thread.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1 text-xs">
                    {selected.ai_tool_audit_json.map((audit, idx) => (
                      <li
                        key={`${audit.tool_name}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 font-mono text-ink-body"
                      >
                        <span>
                          [{audit.tool_name}] {audit.input_summary}
                        </span>
                        <span className="text-ink-muted">
                          {new Date(audit.timestamp).toLocaleTimeString(
                            "en-IN"
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Employee Reply & Click-to-Send Composer */}
              <div className="space-y-3 rounded-sm border border-border-hairline bg-surface-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="care-reply-textarea"
                    className="text-xs font-semibold text-ink-heading"
                  >
                    Care Team Reply &amp; Customer Dispatch
                  </label>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="care-channel-select"
                      className="text-xs text-ink-muted"
                    >
                      Notify via:
                    </label>
                    <select
                      id="care-channel-select"
                      value={dispatchChannel}
                      onChange={(e) =>
                        setDispatchChannel(
                          e.target.value as "WHATSAPP" | "EMAIL"
                        )
                      }
                      className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-2.5 text-xs font-semibold text-ink-heading"
                    >
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="EMAIL">Email</option>
                    </select>
                  </div>
                </div>

                <textarea
                  id="care-reply-textarea"
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your specialist resolution message (logged to transcript and outbound_message_logs)..."
                  className="w-full rounded-sm border border-border-input bg-surface-elevated p-3 text-sm text-ink-heading"
                />

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleDispatchReply(false)}
                    data-testid="care-send-reply-btn"
                    className="min-h-11 rounded-sm border border-brand-teal bg-brand-teal-tint px-4 text-xs font-semibold text-brand-teal-link hover:opacity-90 disabled:opacity-50"
                  >
                    Send Reply (Keep Open)
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => handleDispatchReply(true)}
                    data-testid="care-resolve-btn"
                    className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-50"
                  >
                    Resolve &amp; Dispatch Reply
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function EmployeeSupportInboxPage() {
  return (
    <AdminRouteGuard>
      {() => <EscalatedCareInbox />}
    </AdminRouteGuard>
  );
}
