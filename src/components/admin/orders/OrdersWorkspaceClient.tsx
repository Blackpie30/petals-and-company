"use client";

import { useEffect, useMemo, useState } from "react";
import type { OrderDTO, StaffUserDTO } from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import {
  filterAndSortAdminOrders,
  formatIstDateTime,
  type AdminOrderPaymentFilter,
  type AdminOrderSortOption,
  type IstDatePreset,
} from "@/lib/orders-utils";
import { getApiClient } from "@/services/api";
import { OrderSlipPrintView } from "./OrderSlipPrintView";

const DATE_PRESETS: Array<{ value: IstDatePreset; label: string }> = [
  { value: "ALL", label: "All Dates" },
  { value: "TODAY", label: "Today" },
  { value: "YESTERDAY", label: "Yesterday" },
  { value: "LAST_7_DAYS", label: "Last 7 Days" },
  { value: "LAST_30_DAYS", label: "Last 30 Days" },
  { value: "THIS_MONTH", label: "This Month" },
  { value: "CUSTOM", label: "Custom Range" },
];

export function OrdersWorkspaceClient({
  staff,
  heading = "Orders & Dispatch Slips",
}: {
  staff: StaffUserDTO;
  heading?: string;
}) {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters & Sorting
  const [datePreset, setDatePreset] = useState<IstDatePreset>("ALL");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [paymentFilter, setPaymentFilter] =
    useState<AdminOrderPaymentFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState<"ALL" | "WEB" | "POS">(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<AdminOrderSortOption>("NEWEST");

  // Selection & Print modal
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [printOrders, setPrintOrders] = useState<OrderDTO[] | null>(null);

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.listOrdersAdmin()
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch((err) => {
        if (active) {
          setToast(
            err instanceof Error ? err.message : "Failed to load orders."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredOrders = useMemo(
    () =>
      filterAndSortAdminOrders(orders, {
        datePreset,
        customFrom,
        customTo,
        paymentFilter,
        statusFilter,
        channelFilter,
        searchQuery,
        sortBy,
      }),
    [
      channelFilter,
      customFrom,
      customTo,
      datePreset,
      orders,
      paymentFilter,
      searchQuery,
      sortBy,
      statusFilter,
    ]
  );

  const allFilteredSelected =
    filteredOrders.length > 0 &&
    filteredOrders.every((o) => selectedIds.has(o.id));

  function toggleSelectAllFiltered() {
    if (allFilteredSelected) {
      const next = new Set(selectedIds);
      for (const o of filteredOrders) next.delete(o.id);
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      for (const o of filteredOrders) next.add(o.id);
      setSelectedIds(next);
    }
  }

  function toggleRowSelection(orderId: string) {
    const next = new Set(selectedIds);
    if (next.has(orderId)) next.delete(orderId);
    else next.add(orderId);
    setSelectedIds(next);
  }

  async function handleStatusAction(
    orderId: string,
    payload: {
      order_status?: string;
      payment_verification_status?: "VERIFIED";
    },
    successLabel: string
  ) {
    setBusyId(orderId);
    setToast(null);
    try {
      const updated =
        await getApiClient().admin.updateOrderFulfillmentStatus(
          orderId,
          payload
        );
      setOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? updated : o))
      );
      setToast(successLabel);
    } catch (err) {
      setToast(
        err instanceof Error ? err.message : "Unable to update order."
      );
    } finally {
      setBusyId(null);
    }
  }

  const selectedFilteredOrders = filteredOrders.filter((o) =>
    selectedIds.has(o.id)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border-hairline pb-4">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            {staff.role === "OWNER" ? "Owner Fulfillment" : "Employee Fulfillment"}{" "}
            • IST (Asia/Kolkata)
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
            {heading}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="admin-orders-count"
            className="price-tabular rounded-full border border-border-hairline bg-surface-card px-4 py-2 text-xs font-semibold text-ink-heading"
          >
            Showing {filteredOrders.length}{" "}
            {filteredOrders.length === 1 ? "order" : "orders"}
          </span>

          <button
            type="button"
            disabled={selectedFilteredOrders.length === 0}
            data-testid="orders-print-selected-btn"
            onClick={() => setPrintOrders(selectedFilteredOrders)}
            className="inline-flex min-h-11 items-center rounded-full border border-brand-anchor bg-surface-elevated px-4 text-xs font-semibold text-brand-anchor transition-colors hover:bg-surface-card disabled:opacity-40"
          >
            Print Selected ({selectedFilteredOrders.length})
          </button>

          <button
            type="button"
            disabled={filteredOrders.length === 0}
            data-testid="orders-print-all-filtered-btn"
            onClick={() => setPrintOrders(filteredOrders)}
            className="inline-flex min-h-11 items-center rounded-full bg-cta-primary px-5 text-xs font-semibold text-ink-inverse transition-colors hover:bg-cta-hover disabled:opacity-40"
          >
            Print All Filtered ({filteredOrders.length})
          </button>
        </div>
      </div>

      {toast && (
        <p
          role="status"
          className="rounded-xl border border-brand-teal/40 bg-brand-teal-tint px-4 py-2.5 text-xs font-semibold text-brand-teal-link"
        >
          {toast}
        </p>
      )}

      {/* Filter & Date Toolbar */}
      <div className="space-y-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
        <div className="flex flex-wrap gap-1.5">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              data-testid={`orders-date-${preset.value}`}
              onClick={() => setDatePreset(preset.value)}
              className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                datePreset === preset.value
                  ? "bg-brand-anchor text-ink-inverse"
                  : "border border-border-hairline bg-surface-elevated text-ink-heading hover:bg-canvas"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {datePreset === "CUSTOM" && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 font-semibold text-ink-heading">
              From
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex items-center gap-2 font-semibold text-ink-heading">
              To
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order #, name, phone, PIN"
            data-testid="orders-search-input"
            className="min-h-10 rounded-full border border-border-input bg-surface-elevated px-4 text-xs text-ink-heading placeholder:text-ink-placeholder lg:col-span-2"
          />

          <select
            value={paymentFilter}
            onChange={(e) =>
              setPaymentFilter(e.target.value as AdminOrderPaymentFilter)
            }
            data-testid="orders-payment-filter"
            className="min-h-10 rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold text-ink-heading"
          >
            <option value="ALL">All Payments</option>
            <option value="PREPAID">Prepaid</option>
            <option value="UPI">UPI</option>
            <option value="COD">COD</option>
            <option value="PARTIAL_COD">Partial COD</option>
            <option value="POS">POS</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="orders-status-filter"
            className="min-h-10 rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold text-ink-heading"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_PAYMENT_VERIFICATION">
              Pending Payment Verification
            </option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PACKED">Packed</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <div className="flex gap-2">
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as "ALL" | "WEB" | "POS")
              }
              className="min-h-10 flex-1 rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold text-ink-heading"
            >
              <option value="ALL">All Channels</option>
              <option value="WEB">WEB</option>
              <option value="POS">POS</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as AdminOrderSortOption)
              }
              data-testid="orders-sort-select"
              className="min-h-10 flex-1 rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold text-ink-heading"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
              <option value="TOTAL_DESC">Total High → Low</option>
              <option value="TOTAL_ASC">Total Low → High</option>
              <option value="PAYMENT_MODE">Payment Mode</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-surface-elevated">
        {loading ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            Loading orders…
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            No orders match the selected date and filter criteria.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-surface-card text-ink-heading">
              <tr>
                <th className="border-b border-border-hairline px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all filtered orders"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    className="h-4 w-4 accent-brand-anchor"
                  />
                </th>
                <th className="border-b border-border-hairline px-3 py-3 font-semibold">
                  Order / Date (IST)
                </th>
                <th className="border-b border-border-hairline px-3 py-3 font-semibold">
                  Customer &amp; City
                </th>
                <th className="border-b border-border-hairline px-3 py-3 font-semibold">
                  Payment
                </th>
                <th className="border-b border-border-hairline px-3 py-3 font-semibold">
                  Status
                </th>
                <th className="border-b border-border-hairline px-3 py-3 text-right font-semibold">
                  Total
                </th>
                <th className="border-b border-border-hairline px-3 py-3 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const isBusy = busyId === order.id;
                const needsPaymentVerify =
                  order.payment_verification_status === "PENDING_VERIFICATION" ||
                  order.order_status === "PENDING_PAYMENT_VERIFICATION";

                return (
                  <tr
                    key={order.id}
                    data-testid={`admin-order-row-${order.order_number}`}
                    className="border-b border-border-hairline last:border-b-0 hover:bg-canvas/70"
                  >
                    <td className="px-3 py-3 align-top">
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.order_number}`}
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleRowSelection(order.id)}
                        className="h-4 w-4 accent-brand-anchor"
                      />
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="price-tabular font-bold text-ink-heading">
                        {order.order_number}
                      </p>
                      <p className="price-tabular text-ink-muted">
                        {formatIstDateTime(order.placed_at)}
                      </p>
                      <p className="text-ink-muted">
                        {order.sales_channel} • {order.items.length}{" "}
                        {order.items.length === 1 ? "item" : "items"}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-semibold text-ink-heading">
                        {order.shipping_recipient_name ?? "Customer"}
                      </p>
                      <p className="price-tabular text-ink-muted">
                        {order.shipping_phone_e164 ?? "—"}
                      </p>
                      <p className="text-ink-muted">
                        {[order.shipping_city, order.shipping_postal_code]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                          order.payment_mode === "COD"
                            ? "bg-semantic-warning-bg text-semantic-warning-ink"
                            : order.payment_mode === "PARTIAL_COD"
                              ? "bg-cta-tint text-brand-anchor"
                              : "bg-semantic-success-bg text-semantic-success"
                        }`}
                      >
                        {order.payment_mode}
                      </span>
                      {order.payment_reference && (
                        <p className="price-tabular mt-1 text-ink-muted">
                          Ref: {order.payment_reference}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                          needsPaymentVerify
                            ? "bg-semantic-warning-bg text-semantic-warning-ink"
                            : "bg-surface-card text-ink-heading"
                        }`}
                      >
                        {order.order_status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="price-tabular px-3 py-3 text-right align-top font-bold text-ink-heading">
                      {formatMinorCurrency(
                        order.grand_total_minor,
                        order.currency_code
                      )}
                    </td>
                    <td className="px-3 py-3 text-right align-top">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {needsPaymentVerify && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusAction(
                                order.id,
                                {
                                  payment_verification_status: "VERIFIED",
                                  order_status: "CONFIRMED",
                                },
                                `Marked ${order.order_number} payment verified.`
                              )
                            }
                            className="min-h-8 rounded-full bg-semantic-success px-3 font-semibold text-ink-inverse hover:opacity-90 disabled:opacity-50"
                          >
                            Verify Payment
                          </button>
                        )}
                        {order.order_status === "CONFIRMED" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusAction(
                                order.id,
                                { order_status: "PACKED" },
                                `Marked ${order.order_number} packed.`
                              )
                            }
                            className="min-h-8 rounded-full border border-brand-anchor px-3 font-semibold text-brand-anchor hover:bg-surface-card disabled:opacity-50"
                          >
                            Mark Packed
                          </button>
                        )}
                        {order.order_status === "PACKED" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusAction(
                                order.id,
                                { order_status: "IN_TRANSIT" },
                                `Marked ${order.order_number} dispatched.`
                              )
                            }
                            className="min-h-8 rounded-full border border-brand-teal px-3 font-semibold text-brand-teal-link hover:bg-brand-teal-tint disabled:opacity-50"
                          >
                            Mark Dispatched
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintOrders([order])}
                          data-testid={`print-slip-${order.order_number}`}
                          className="min-h-8 rounded-full bg-brand-anchor px-3 font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
                        >
                          Print Slip
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {printOrders && (
        <OrderSlipPrintView
          orders={printOrders}
          onClose={() => setPrintOrders(null)}
        />
      )}
    </div>
  );
}
