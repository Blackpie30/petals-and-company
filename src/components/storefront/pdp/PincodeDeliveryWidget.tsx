"use client";

import {
  CheckCircleIcon,
  MapPinIcon,
  ShieldAlertIcon,
  TruckIcon,
} from "./PdpIcons";
import type { ServiceabilityDTO } from "@/contracts";

export interface PincodeLabels {
  pincodeTitle: string;
  pincodePlaceholder: string;
  pincodeCheckBtn: string;
  pincodeInvalid: string;
  pincodeEdd: string;
  pincodeCodAllowed: string;
  pincodePartialCod: string;
  pincodeBopis: string;
}

interface PincodeDeliveryWidgetProps {
  pincode: string;
  onPincodeChange: (val: string) => void;
  onCheckPincode: (pincode: string) => void;
  serviceability: ServiceabilityDTO | null;
  loading?: boolean;
  error?: string | null;
  labels: PincodeLabels;
  previewMode?: boolean;
}

export function PincodeDeliveryWidget({
  pincode,
  onPincodeChange,
  onCheckPincode,
  serviceability,
  loading = false,
  error = null,
  labels,
  previewMode = false,
}: PincodeDeliveryWidgetProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) return;
    onCheckPincode(pincode.trim());
  };

  return (
    <div
      data-testid="pdp-pincode-widget"
      className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-4"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-ink-heading">
        <TruckIcon className="h-4 w-4 text-brand-teal-link" />
        <span>{labels.pincodeTitle}</span>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={pincode}
          onChange={(e) =>
            onPincodeChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
          }
          placeholder={labels.pincodePlaceholder}
          aria-label={labels.pincodeTitle}
          data-testid="pdp-pincode-input"
          className="price-tabular min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading placeholder:text-ink-placeholder"
        />
        <button
          type="submit"
          disabled={loading || previewMode}
          data-testid="pdp-pincode-check"
          className="min-h-11 shrink-0 rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover disabled:opacity-50"
        >
          {labels.pincodeCheckBtn}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          data-testid="pdp-pincode-error"
          className="text-xs font-medium text-semantic-error"
        >
          {error}
        </p>
      )}

      {serviceability && !error && (
        <div
          data-testid="pdp-pincode-result"
          className="space-y-2 rounded-sm border border-border-hairline bg-surface-elevated p-3 text-xs"
        >
          <div className="flex items-start gap-2 font-medium text-ink-heading">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-semantic-success" />
            <span>
              {labels.pincodeEdd
                .replace("{minDate}", serviceability.edd_min_date)
                .replace("{maxDate}", serviceability.edd_max_date)
                .replace("{carrier}", serviceability.preferred_forward_3pl)}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {serviceability.cod_serviceable &&
              !serviceability.partial_cod_required && (
                <span className="inline-flex items-center gap-1 rounded-full bg-semantic-success-bg px-2.5 py-1 font-semibold text-semantic-success">
                  {labels.pincodeCodAllowed}
                </span>
              )}

            {serviceability.partial_cod_required && (
              <span className="price-tabular inline-flex items-center gap-1 rounded-full bg-semantic-warning-bg px-2.5 py-1 font-semibold text-semantic-warning-ink">
                <ShieldAlertIcon className="h-3.5 w-3.5" />
                {labels.pincodePartialCod.replace(
                  "{deposit}",
                  String(Math.round(serviceability.partial_cod_deposit_paise / 100))
                )}
              </span>
            )}
          </div>

          {serviceability.bopis_stores.map((store) => (
            <div
              key={store.node_code}
              className="flex items-center gap-1.5 text-ink-muted"
            >
              <MapPinIcon className="h-3.5 w-3.5 text-brand-teal-link" />
              <span>{labels.pincodeBopis.replace("{store}", store.name)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
