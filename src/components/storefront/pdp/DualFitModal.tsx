"use client";

import { useEffect, useState } from "react";
import { CloseIcon, RulerIcon } from "./PdpIcons";
import type { ModelReferenceDTO, SizeChartDTO } from "@/contracts";

export interface DualFitLabels {
  dualFitTitle: string;
  dualFitEaseNote: string;
  dualFitInches: string;
  dualFitCm: string;
  dualFitBodyTab: string;
  dualFitGarmentTab: string;
  dualFitModelPrefix: string;
  dualFitWears: string;
  dualFitTranslatorTitle: string;
  close: string;
}

interface DualFitModalProps {
  open: boolean;
  sizeChart: SizeChartDTO;
  modelReference?: ModelReferenceDTO | null;
  labels: DualFitLabels;
  onClose: () => void;
}

function formatMeasure(val: number | null | undefined, unit: "in" | "cm"): string {
  if (val === null || val === undefined) return "—";
  if (unit === "cm") {
    return `${(val * 2.54).toFixed(1)} cm`;
  }
  return `${val} in`;
}

export function DualFitModal({
  open,
  sizeChart,
  modelReference,
  labels,
  onClose,
}: DualFitModalProps) {
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [fitMode, setFitMode] = useState<"body" | "garment">("body");

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const brandEntries = Object.entries(sizeChart.brand_mapping_json ?? {});

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dual-fit-modal-title"
      data-testid="pdp-dual-fit-modal"
      className="fixed inset-0 z-70 flex items-center justify-center overflow-hidden bg-brand-anchor/65 p-3 sm:p-4"
    >
      <div className="flex max-h-full w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-2xl bg-surface-elevated shadow-modal">
        <div className="flex items-start justify-between gap-4 border-b border-border-hairline px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-teal-link uppercase">
              <RulerIcon className="h-4 w-4" />
              <span>{sizeChart.chart_code}</span>
            </div>
            <h2
              id="dual-fit-modal-title"
              className="mt-1 font-display text-lg font-semibold text-ink-heading"
            >
              {labels.dualFitTitle}
            </h2>
            {sizeChart.bust_ease_inches > 0 && (
              <p className="mt-1 text-xs font-medium text-brand-teal-link">
                {labels.dualFitEaseNote.replace(
                  "{ease}",
                  String(sizeChart.bust_ease_inches)
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            data-testid="pdp-dual-fit-close"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm border border-border-hairline text-ink-body hover:bg-brand-teal-tint"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="min-w-0 space-y-5 overflow-y-auto p-4 sm:p-5">
          {modelReference && (
            <div className="rounded-sm border border-border-hairline bg-surface-card px-4 py-2.5 text-xs text-ink-body">
              <span className="font-semibold text-ink-heading">
                {labels.dualFitModelPrefix}:
              </span>{" "}
              {modelReference.height_display} ({modelReference.height_cm} cm,{" "}
              {formatMeasure(modelReference.bust_in, unit)}){" "}
              {labels.dualFitWears}{" "}
              <span className="font-semibold text-brand-anchor">
                {modelReference.size_worn}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={fitMode === "body"}
                onClick={() => setFitMode("body")}
                data-testid="dual-fit-tab-body"
                className={`min-h-11 rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
                  fitMode === "body"
                    ? "bg-brand-anchor text-ink-inverse"
                    : "text-ink-body hover:bg-surface-elevated"
                }`}
              >
                {labels.dualFitBodyTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={fitMode === "garment"}
                onClick={() => setFitMode("garment")}
                data-testid="dual-fit-tab-garment"
                className={`min-h-11 rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
                  fitMode === "garment"
                    ? "bg-brand-anchor text-ink-inverse"
                    : "text-ink-body hover:bg-surface-elevated"
                }`}
              >
                {labels.dualFitGarmentTab}
              </button>
            </div>

            <div className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-1">
              <button
                type="button"
                onClick={() => setUnit("in")}
                aria-pressed={unit === "in"}
                data-testid="dual-fit-unit-in"
                className={`min-h-11 rounded-sm px-3 py-2 text-xs font-semibold ${
                  unit === "in"
                    ? "bg-brand-anchor text-ink-inverse"
                    : "text-ink-body"
                }`}
              >
                {labels.dualFitInches}
              </button>
              <button
                type="button"
                onClick={() => setUnit("cm")}
                aria-pressed={unit === "cm"}
                data-testid="dual-fit-unit-cm"
                className={`min-h-11 rounded-sm px-3 py-2 text-xs font-semibold ${
                  unit === "cm"
                    ? "bg-brand-anchor text-ink-inverse"
                    : "text-ink-body"
                }`}
              >
                {labels.dualFitCm}
              </button>
            </div>
          </div>

          <div className="max-w-full overflow-x-auto rounded-xl border border-border-hairline">
            <table className="price-tabular w-full border-collapse text-left text-xs">
              <thead className="bg-surface-card text-ink-heading">
                <tr>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Size
                  </th>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Bust
                  </th>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Waist
                  </th>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Hip
                  </th>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Kurta Len
                  </th>
                  <th className="border-b border-border-hairline px-3 py-2.5 font-semibold">
                    Bottom Len
                  </th>
                </tr>
              </thead>
              <tbody>
                {sizeChart.rows.map((row) => (
                  <tr
                    key={row.size_code}
                    className="border-b border-border-hairline last:border-b-0"
                  >
                    <td className="px-3 py-2.5 font-semibold whitespace-nowrap text-brand-anchor">
                      {row.size_code}
                    </td>
                    <td className="px-3 py-2.5 text-ink-body">
                      {formatMeasure(
                        fitMode === "body" ? row.body_bust_in : row.garment_bust_in,
                        unit
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-ink-body">
                      {formatMeasure(
                        fitMode === "body" ? row.body_waist_in : row.garment_waist_in,
                        unit
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-ink-body">
                      {formatMeasure(
                        fitMode === "body" ? row.body_hip_in : row.garment_hip_in,
                        unit
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-ink-body">
                      {formatMeasure(row.garment_kurta_length_in, unit)}
                    </td>
                    <td className="px-3 py-2.5 text-ink-body">
                      {formatMeasure(row.garment_bottom_length_in, unit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {brandEntries.length > 0 && (
            <div className="rounded-md border border-border-hairline bg-brand-teal-tint/60 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-ink-heading uppercase">
                {labels.dualFitTranslatorTitle}
              </h3>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {brandEntries.map(([brand, mappedSize]) => (
                  <div
                    key={brand}
                    className="rounded-sm border border-border-hairline bg-surface-elevated px-3 py-2"
                  >
                    <div className="text-xs text-ink-muted">{brand}</div>
                    <div className="price-tabular mt-0.5 text-sm font-semibold text-brand-anchor">
                      {mappedSize}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sizeChart.fit_guidance_note && (
            <p className="text-xs leading-relaxed text-ink-muted">
              {sizeChart.fit_guidance_note}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
