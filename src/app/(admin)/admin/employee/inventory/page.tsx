"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import { BulkExcelImporterModal } from "@/components/admin/employee/BulkExcelImporterModal";
import type {
  AdminInventoryRowDTO,
  ExcelImportJobDTO,
  OutboundMessageLogDTO,
  StaffUserDTO,
} from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";
import { SEED_CUSTOMER } from "@/services/mocks/fixtures/customer-orders-returns.fixtures";

const QUICK_TRIGGER_TEMPLATES = [
  {
    key: "ORDER_CONFIRMED" as const,
    label: "Send Order Confirmed",
    entityType: "ORDER" as const,
  },
  {
    key: "DISPATCH_TRACKING" as const,
    label: "Send Dispatch Tracking",
    entityType: "ORDER" as const,
  },
  {
    key: "COD_CONFIRM_PROMPT" as const,
    label: "Send COD Confirm Prompt",
    entityType: "ORDER" as const,
  },
  {
    key: "RESTOCK_ALERT" as const,
    label: "Send Restock Alert",
    entityType: "VARIANT" as const,
  },
];

function EmployeeInventoryWorkspace({ staff }: { staff: StaffUserDTO }) {
  const [rows, setRows] = useState<AdminInventoryRowDTO[]>([]);
  const [outboundLogs, setOutboundLogs] = useState<OutboundMessageLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [cliffOnly, setCliffOnly] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [conflictAlert, setConflictAlert] = useState<string | null>(null);
  const [importerOpen, setImporterOpen] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);

  const loadData = useCallback(async () => {
    const api = getApiClient();
    const [inv, logs] = await Promise.all([
      api.admin.listInventory("en"),
      api.admin.listOutboundMessageLogs(),
    ]);
    setRows(inv);
    setOutboundLogs(logs);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    Promise.all([
      api.admin.listInventory("en"),
      api.admin.listOutboundMessageLogs(),
    ]).then(([inv, logs]) => {
      if (!active) return;
      setRows(inv);
      setOutboundLogs(logs);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to mock SSE inventory stream for unique products
  const firstProductId = rows[0]?.product_id ?? null;
  useEffect(() => {
    if (!firstProductId) return;
    const productIds = Array.from(new Set(rows.map((r) => r.product_id)));
    const api = getApiClient();
    Promise.resolve().then(() => setSseConnected(true));
    const unsubs = productIds.map((pid) =>
      api.inventoryStream.subscribe(pid, (ev) => {
        setRows((prev) =>
          prev.map((row) =>
            row.variant_id === ev.variant_id && row.node_id === ev.node_id
              ? {
                  ...row,
                  available_qty: ev.available_qty,
                  version: Math.max(row.version, ev.version),
                }
              : row
          )
        );
      })
    );
    return () => {
      for (const unsub of unsubs) unsub();
    };
    // Subscribe whenever distinct product count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstProductId, rows.length]);

  const handleAdjustStock = async (
    row: AdminInventoryRowDTO,
    deltaQty: number
  ) => {
    const key = `${row.variant_id}-${row.node_id}`;
    setBusyKey(key);
    setConflictAlert(null);
    setToast(null);
    try {
      const updated = await getApiClient().admin.adjustInventoryQty({
        variant_id: row.variant_id,
        node_id: row.node_id,
        delta_qty: deltaQty,
        expected_version: row.version,
      });
      setRows((prev) =>
        prev.map((r) =>
          r.variant_id === row.variant_id && r.node_id === row.node_id
            ? updated
            : r
        )
      );
      setToast(
        `Updated ${updated.sku_code} (${updated.node_code}) to ${updated.available_qty} available (v${updated.version}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Inventory update failed.";
      if (msg.includes("OPTIMISTIC_LOCK_CONFLICT") || msg.includes("409")) {
        setConflictAlert(
          `Version conflict detected on ${row.sku_code}. Reloading latest warehouse counts...`
        );
        await loadData();
      } else {
        setConflictAlert(msg);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickTrigger = async (
    row: AdminInventoryRowDTO,
    templateKey: (typeof QUICK_TRIGGER_TEMPLATES)[number]["key"],
    entityType: (typeof QUICK_TRIGGER_TEMPLATES)[number]["entityType"]
  ) => {
    const btnKey = `${row.variant_id}-${templateKey}`;
    setBusyKey(btnKey);
    setToast(null);
    setConflictAlert(null);
    try {
      const log = await getApiClient().admin.dispatchCustomerMessage({
        customer_id: SEED_CUSTOMER.id,
        channel: "WHATSAPP",
        category: "UTILITY",
        template_key: templateKey,
        entity_ref_type: entityType,
        entity_ref_id: row.variant_id,
        variables: {
          sku: row.sku_code,
          style_title: row.title,
          available_qty: String(row.available_qty),
        },
      });
      setOutboundLogs((prev) => [log, ...prev]);
      setToast(
        `Dispatched ${log.template_key} via ${log.channel} (${log.category}) — Idempotency ${(
          log.idempotency_key ?? log.id
        ).slice(0, 18)}...`
      );
    } catch (err) {
      setConflictAlert(
        err instanceof Error ? err.message : "Message dispatch failed."
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportCommitted = (job: ExcelImportJobDTO) => {
    setToast(
      `Excel batch ${job.source_filename} submitted (${job.status}, ${job.succeeded_rows}/${job.total_rows} rows).`
    );
    loadData();
  };

  const filteredRows = rows.filter((row) => {
    if (cliffOnly && !row.gst_cliff_warning) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      row.style_code.toLowerCase().includes(q) ||
      row.sku_code.toLowerCase().includes(q) ||
      row.title.toLowerCase().includes(q) ||
      row.node_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-brand-teal-tint px-3 py-1 text-xs font-semibold text-brand-teal-link">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? "bg-brand-cobalt" : "bg-ink-muted"
                }`}
              />
              {sseConnected ? "Live SSE Stock Sync Active" : "Syncing Stock..."}
            </span>
            <span className="rounded-pill border border-border-hairline bg-surface-card px-2.5 py-1 text-xs font-medium text-ink-muted">
              {outboundLogs.length} Outbound Messages Logged
            </span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink-heading">
            Inventory, Bulk Excel Importer &amp; Dispatch Triggers
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Adjust warehouse quantities with optimistic locking, run 3-tab
            Excel bulk ingestion, or trigger customer WhatsApp notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/studio?mode=new"
            className="inline-flex min-h-11 items-center rounded-sm border border-brand-teal bg-brand-teal-tint px-4 text-sm font-semibold text-brand-teal-link hover:opacity-95"
          >
            + Guided New Style in Studio
          </Link>
          <button
            type="button"
            onClick={() => setImporterOpen(true)}
            data-testid="open-excel-importer-btn"
            className="min-h-11 rounded-sm bg-cta-primary px-4 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
          >
            Bulk Excel (.xlsx) Importer
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          data-testid="inventory-toast"
          className="rounded-sm border border-semantic-success bg-semantic-success-bg px-4 py-3 text-sm text-semantic-success"
        >
          {toast}
        </div>
      )}

      {conflictAlert && (
        <div
          role="alert"
          className="rounded-sm border border-semantic-error bg-semantic-error-bg px-4 py-3 text-sm text-semantic-error"
        >
          {conflictAlert}
        </div>
      )}

      {/* Search & GST Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border-hairline bg-surface-elevated p-4">
        <div className="flex min-w-64 flex-1 items-center gap-3">
          <label htmlFor="inv-search" className="sr-only">
            Search SKU, style code, or node
          </label>
          <input
            id="inv-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by style code, SKU, title, or node (e.g. SKD2601, JPR-HQ)..."
            className="min-h-11 w-full rounded-sm border border-border-input bg-surface-card px-3 text-sm text-ink-heading placeholder:text-ink-muted"
          />
        </div>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border border-border-hairline bg-surface-card px-3 text-xs font-semibold text-ink-heading">
          <input
            type="checkbox"
            checked={cliffOnly}
            onChange={(e) => setCliffOnly(e.target.checked)}
            className="h-4 w-4 accent-cta-primary"
          />
          Show GST Cliff Warnings (₹2,626–₹2,950) Only
        </label>
      </div>

      {/* Live Inventory Matrix */}
      <div className="overflow-x-auto rounded-sm border border-border-hairline bg-surface-elevated">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border-hairline bg-surface-card text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Style &amp; SKU</th>
              <th className="px-4 py-3">Size / Node</th>
              <th className="px-4 py-3">Price &amp; GST Status</th>
              <th className="px-4 py-3">Live Stock (v)</th>
              <th className="px-4 py-3">Click-to-Send Customer Triggers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                  Loading live inventory nodes...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                  No inventory variants match your current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const rowKey = `${row.variant_id}-${row.node_id}`;
                return (
                  <tr
                    key={rowKey}
                    data-testid={`inv-row-${row.sku_code}-${row.node_code}`}
                    className="align-top"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-heading">
                        {row.title}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-ink-muted">
                        {row.sku_code} • {row.color_display_name}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-pill border border-border-hairline bg-surface-card px-2.5 py-0.5 text-xs font-semibold text-ink-heading">
                        {row.size_code}
                      </span>
                      <p className="mt-1 text-xs text-ink-muted">
                        Node: {row.node_code}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="price-tabular font-semibold text-ink-heading">
                        {formatMinorCurrency(row.selling_price_paise, "INR")}
                      </p>
                      <p className="price-tabular text-xs text-ink-muted line-through">
                        {formatMinorCurrency(row.mrp_paise, "INR")}
                      </p>
                      {row.gst_cliff_warning && (
                        <span className="mt-1 inline-block rounded-pill bg-semantic-cliff-bg px-2 py-0.5 text-xs font-semibold text-semantic-warning-ink">
                          GST 2.0 Cliff (18%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(row, -1)}
                          disabled={
                            busyKey === rowKey || row.on_hand_qty === 0
                          }
                          aria-label={`Decrease stock for ${row.sku_code} at ${row.node_code}`}
                          data-testid={`stock-dec-${row.sku_code}-${row.node_code}`}
                          className="min-h-11 min-w-11 rounded-sm border border-border-input bg-surface-card text-sm font-bold text-ink-heading hover:bg-surface-shimmer disabled:opacity-40"
                        >
                          -1
                        </button>
                        <div className="min-w-16 text-center">
                          <p
                            className="price-tabular text-base font-bold text-ink-heading"
                            data-testid={`stock-avail-${row.sku_code}-${row.node_code}`}
                          >
                            {row.available_qty}
                          </p>
                          <p className="text-xs text-ink-muted">
                            avail (v{row.version})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(row, 1)}
                          disabled={busyKey === rowKey}
                          aria-label={`Increase stock for ${row.sku_code} at ${row.node_code}`}
                          data-testid={`stock-inc-${row.sku_code}-${row.node_code}`}
                          className="min-h-11 min-w-11 rounded-sm border border-border-input bg-surface-card text-sm font-bold text-ink-heading hover:bg-surface-shimmer disabled:opacity-40"
                        >
                          +1
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        On hand: {row.on_hand_qty} • Reserved:{" "}
                        {row.reserved_qty}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_TRIGGER_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.key}
                            type="button"
                            onClick={() =>
                              handleQuickTrigger(row, tpl.key, tpl.entityType)
                            }
                            disabled={
                              busyKey === `${row.variant_id}-${tpl.key}`
                            }
                            data-testid={`trigger-${row.sku_code}-${tpl.key}`}
                            className="min-h-11 rounded-sm border border-brand-teal/50 bg-brand-teal-tint px-2.5 text-xs font-semibold text-brand-teal-link hover:bg-brand-teal hover:text-ink-inverse disabled:opacity-50"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Quick Outbound Notification Recent Preview */}
      {outboundLogs.length > 0 && (
        <section className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-heading">
              Latest Dispatched Customer Notifications (WhatsApp / DLT / Email)
            </h2>
            {staff.role === "OWNER" && (
              <Link
                href="/admin/owner/staff"
                className="text-xs font-semibold text-brand-teal-link underline"
              >
                Full Ledger in Owner Staff Portal →
              </Link>
            )}
          </div>
          <ul className="mt-3 space-y-2 text-xs">
            {outboundLogs.slice(0, 4).map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-hairline bg-surface-card px-3 py-2"
              >
                <span className="font-semibold text-ink-heading">
                  {log.template_key} ({log.channel} • {log.category})
                </span>
                <span className="text-ink-muted">
                  Status: {log.delivery_status} • Cost:{" "}
                  {formatMinorCurrency(log.estimated_cost_paise, "INR")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <BulkExcelImporterModal
        open={importerOpen}
        staff={staff}
        inventoryRows={rows}
        onClose={() => setImporterOpen(false)}
        onImportCommitted={handleImportCommitted}
      />
    </div>
  );
}

export default function EmployeeInventoryPage() {
  return (
    <AdminRouteGuard>
      {(staff) => <EmployeeInventoryWorkspace staff={staff} />}
    </AdminRouteGuard>
  );
}
