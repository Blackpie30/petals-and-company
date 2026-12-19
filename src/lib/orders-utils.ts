import type { OrderDTO } from "@/contracts";

export type IstDatePreset =
  | "TODAY"
  | "YESTERDAY"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "THIS_MONTH"
  | "ALL"
  | "CUSTOM";

export type AdminOrderPaymentFilter =
  | "ALL"
  | "PREPAID"
  | "UPI"
  | "COD"
  | "PARTIAL_COD"
  | "POS";

export type AdminOrderSortOption =
  | "NEWEST"
  | "OLDEST"
  | "TOTAL_DESC"
  | "TOTAL_ASC"
  | "PAYMENT_MODE";

const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const IST_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function getIstDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  return IST_DATE_FORMATTER.format(date);
}

export function formatIstDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${IST_DATETIME_FORMATTER.format(date)} IST`;
}

function shiftIstDateKey(baseDateKey: string, deltaDays: number): string {
  const [y, m, d] = baseDateKey.split("-").map(Number);
  const utc = Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + deltaDays, 12, 0, 0);
  return getIstDateKey(new Date(utc));
}

export function matchesIstDateFilter(
  placedAtIso: string,
  preset: IstDatePreset,
  customFrom?: string,
  customTo?: string,
  nowDate: Date = new Date()
): boolean {
  if (preset === "ALL") return true;
  const orderKey = getIstDateKey(placedAtIso);
  if (!orderKey) return false;

  const todayKey = getIstDateKey(nowDate);
  if (preset === "TODAY") {
    return orderKey === todayKey;
  }
  if (preset === "YESTERDAY") {
    return orderKey === shiftIstDateKey(todayKey, -1);
  }
  if (preset === "LAST_7_DAYS") {
    return orderKey >= shiftIstDateKey(todayKey, -6) && orderKey <= todayKey;
  }
  if (preset === "LAST_30_DAYS") {
    return orderKey >= shiftIstDateKey(todayKey, -29) && orderKey <= todayKey;
  }
  if (preset === "THIS_MONTH") {
    return orderKey.slice(0, 7) === todayKey.slice(0, 7);
  }
  if (preset === "CUSTOM") {
    const from = customFrom?.trim() || "";
    const to = customTo?.trim() || "";
    if (from && orderKey < from) return false;
    if (to && orderKey > to) return false;
    return true;
  }
  return true;
}

export interface AdminOrderFilterCriteria {
  datePreset: IstDatePreset;
  customFrom?: string;
  customTo?: string;
  paymentFilter: AdminOrderPaymentFilter;
  statusFilter: string;
  channelFilter: "ALL" | "WEB" | "POS";
  searchQuery?: string;
  sortBy: AdminOrderSortOption;
  nowDate?: Date;
}

export function filterAndSortAdminOrders(
  orders: ReadonlyArray<OrderDTO>,
  criteria: AdminOrderFilterCriteria
): OrderDTO[] {
  const q = criteria.searchQuery?.trim().toLowerCase() ?? "";

  const filtered = orders.filter((order) => {
    if (
      !matchesIstDateFilter(
        order.placed_at,
        criteria.datePreset,
        criteria.customFrom,
        criteria.customTo,
        criteria.nowDate
      )
    ) {
      return false;
    }

    if (criteria.channelFilter !== "ALL") {
      if (order.sales_channel !== criteria.channelFilter) return false;
    }

    if (criteria.statusFilter !== "ALL") {
      if (order.order_status !== criteria.statusFilter) return false;
    }

    if (criteria.paymentFilter === "PREPAID") {
      if (order.payment_mode !== "PREPAID") return false;
    } else if (criteria.paymentFilter === "UPI") {
      const detail = (order.payment_method_detail ?? "").toUpperCase();
      if (!detail.includes("UPI") && order.payment_mode !== "PARTIAL_COD") {
        return false;
      }
    } else if (criteria.paymentFilter === "COD") {
      if (order.payment_mode !== "COD") return false;
    } else if (criteria.paymentFilter === "PARTIAL_COD") {
      if (order.payment_mode !== "PARTIAL_COD") return false;
    } else if (criteria.paymentFilter === "POS") {
      if (order.sales_channel !== "POS") return false;
    }

    if (q) {
      const haystack = [
        order.order_number,
        order.invoice_number ?? "",
        order.shipping_recipient_name ?? "",
        order.shipping_phone_e164 ?? "",
        order.shipping_postal_code ?? "",
        order.shipping_address_summary ?? "",
        order.payment_reference ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  if (criteria.sortBy === "NEWEST") {
    sorted.sort(
      (a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at)
    );
  } else if (criteria.sortBy === "OLDEST") {
    sorted.sort(
      (a, b) => Date.parse(a.placed_at) - Date.parse(b.placed_at)
    );
  } else if (criteria.sortBy === "TOTAL_DESC") {
    sorted.sort((a, b) => b.grand_total_minor - a.grand_total_minor);
  } else if (criteria.sortBy === "TOTAL_ASC") {
    sorted.sort((a, b) => a.grand_total_minor - b.grand_total_minor);
  } else if (criteria.sortBy === "PAYMENT_MODE") {
    sorted.sort((a, b) => a.payment_mode.localeCompare(b.payment_mode));
  }

  return sorted;
}

export function buildUpiPayUri(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note: string;
}): string {
  const amountInr = (params.amountPaise / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId,
    pn: params.payeeName,
    am: amountInr,
    cu: "INR",
    tn: params.note,
  });
  return `upi://pay?${query.toString()}`;
}
