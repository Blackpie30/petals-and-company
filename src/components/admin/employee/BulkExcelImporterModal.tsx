"use client";

import { useEffect, useState } from "react";
import type {
  AdminInventoryRowDTO,
  ExcelImportJobDTO,
  OrphanMediaAssetDTO,
  StaffUserDTO,
} from "@/contracts";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { getApiClient } from "@/services/api";

interface BulkExcelImporterModalProps {
  open: boolean;
  staff: StaffUserDTO;
  inventoryRows: AdminInventoryRowDTO[];
  onClose: () => void;
  onImportCommitted: (job: ExcelImportJobDTO) => void;
}

const TEMPLATE_SCHEMA_TABS = [
  {
    name: "Products",
    columns: [
      "style_code",
      "title_en",
      "title_hi",
      "category_slug",
      "gst_regime (STITCHED | UNSTITCHED_FLAT_5)",
      "is_returnable_default",
      "mrp_inr",
      "selling_price_inr",
      "image_url_or_sku_match",
    ],
  },
  {
    name: "Components",
    columns: [
      "style_code",
      "component_type (KURTA | BOTTOM | DUPATTA | LINING)",
      "fabric_name",
      "weave_craft",
      "composition",
      "cut_length_meters",
      "opacity_1_to_5",
    ],
  },
  {
    name: "Variants_Stock",
    columns: [
      "style_code",
      "sku_code",
      "size_code (S - 36..5XL - 50 | FREE_SIZE)",
      "color_code",
      "node_code (JPR-HQ | DEL-01)",
      "on_hand_qty",
    ],
  },
] as const;

const SAMPLE_TEMPLATE_CSV = [
  "style_code,title_en,category_slug,gst_regime,mrp_inr,selling_price_inr,image_url",
  "SKD2601,Chandni Chanderi Kurta Set,festive-wedding,STITCHED,4200,3290,SKD2601-RNI_01_HERO.jpg",
  "SKD2699,Gulab Muslin Co-ord,kurtas-coords,STITCHED,3400,2750,https://cdn.petals.example/SKD2699.jpg",
  "UST2601,Meenakari Unstitched 3-Piece,unstitched-couture,UNSTITCHED_FLAT_5,2990,2690,UST2601-KSR_01_HERO.jpg",
].join("\n");

export function BulkExcelImporterModal({
  open,
  staff,
  inventoryRows,
  onClose,
  onImportCommitted,
}: BulkExcelImporterModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [filename, setFilename] = useState("petals_aw26_batch.xlsx");
  const [dryRunJob, setDryRunJob] = useState<ExcelImportJobDTO | null>(null);
  const [commitJob, setCommitJob] = useState<ExcelImportJobDTO | null>(null);
  const [orphanMedia, setOrphanMedia] = useState<OrphanMediaAssetDTO[]>([]);
  const [skuFilenames, setSkuFilenames] = useState<string[]>([
    "SKD2601-RNI_01_HERO.jpg",
    "SKD2601-RNI_02_EMBROIDERY.jpg",
  ]);
  const [cloudUrlPreview, setCloudUrlPreview] = useState(
    "https://cdn.petals.example/aw26/SKD2699_HERO.jpg"
  );
  const [selectedBindProduct, setSelectedBindProduct] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getApiClient()
      .admin.listOrphanMedia()
      .then((assets) => {
        if (active) setOrphanMedia(assets);
      })
      .catch(() => {
        // Ignore silent fetch issue in modal open
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const uniqueProducts = Array.from(
    new Map(
      inventoryRows.map((row) => [
        row.product_id,
        {
          product_id: row.product_id,
          style_code: row.style_code,
          title: row.title,
        },
      ])
    ).values()
  );

  const canPublishDirect = canPublishDirectly(staff, "catalog:publish");

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_TEMPLATE_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "petals_3tab_catalog_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunDryRun = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const job = await getApiClient().admin.runExcelImport({
        filename: filename.trim() || "petals_aw26_batch.xlsx",
        mode: "DRY_RUN",
      });
      setDryRunJob(job);
      setStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Dry-run failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleBindOrphan = async (assetId: string) => {
    const targetProductId =
      selectedBindProduct[assetId] ?? uniqueProducts[0]?.product_id;
    if (!targetProductId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const updated = await getApiClient().admin.bindOrphanMedia(
        assetId,
        targetProductId
      );
      setOrphanMedia((prev) =>
        prev.map((item) => (item.id === assetId ? updated : item))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to bind orphan asset."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCommitBatch = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const job = await getApiClient().admin.runExcelImport({
        filename: filename.trim() || "petals_aw26_batch.xlsx",
        mode: "COMMIT",
      });
      setCommitJob(job);
      onImportCommitted(job);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Commit failed. Please retry."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-importer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-anchor/70 p-4"
      data-testid="bulk-excel-importer-modal"
    >
      <div className="max-h-full w-full max-w-4xl overflow-y-auto rounded-sm border border-border-hairline bg-surface-elevated p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-brand-teal-link">
              3-Tab Catalog Bulk Ingestion
            </p>
            <h2
              id="excel-importer-title"
              className="mt-1 font-display text-xl font-semibold text-ink-heading"
            >
              Bulk Excel (.xlsx) Importer &amp; Image Pairing
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 rounded-sm border border-border-input bg-surface-card px-3 text-sm font-medium text-ink-heading hover:bg-surface-shimmer"
          >
            Close
          </button>
        </div>

        {/* 3-Step Progress Strip */}
        <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            { num: 1 as const, label: "1. Template & Upload" },
            { num: 2 as const, label: "2. Dry-Run & GST Cliff Check" },
            { num: 3 as const, label: "3. Image Pairing & Submit" },
          ].map((item) => {
            const active = step === item.num;
            return (
              <li
                key={item.num}
                className={`rounded-sm border px-3 py-2 text-xs font-semibold ${
                  active
                    ? "border-brand-teal bg-brand-teal-tint text-brand-teal-link"
                    : "border-border-hairline bg-surface-card text-ink-muted"
                }`}
              >
                {item.label}
              </li>
            );
          })}
        </ol>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-sm border border-semantic-error bg-semantic-error-bg px-4 py-3 text-sm text-semantic-error"
          >
            {errorMsg}
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div className="mt-5 space-y-5">
            <div className="rounded-sm border border-semantic-warning-ink/40 bg-semantic-cliff-bg p-4 text-sm text-semantic-warning-ink">
              <p className="font-semibold">
                Important Image Rule: Never use Excel &ldquo;Place in Cell&rdquo;
                embedded pictures
              </p>
              <p className="mt-1 text-xs">
                Embedded workbook cells cannot be reliably indexed by CDN
                workers. Upload SKU-named files (e.g.{" "}
                <code>SKD2601-RNI_01_HERO.jpg</code>) or paste HTTPS cloud URLs
                in Step 3, or resolve unmatched photos in the Orphan-Image
                Staging Drawer.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {TEMPLATE_SCHEMA_TABS.map((tab) => (
                <div
                  key={tab.name}
                  className="rounded-sm border border-border-hairline bg-surface-card p-3"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-heading">
                    Tab: {tab.name}
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs text-ink-body">
                    {tab.columns.map((col) => (
                      <li key={col} className="truncate font-mono text-xs">
                        • {col}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="rounded-sm border border-border-hairline bg-surface-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink-heading">
                    Select Workbook (.xlsx / .csv)
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Mandatory Dry-Run validates GST 2.0 thresholds and
                    unstitched cut lengths before committing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-4 text-xs font-semibold text-ink-heading hover:bg-surface-shimmer"
                >
                  Download 3-Tab Sample CSV
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="excel-file-input"
                    className="block text-xs font-semibold text-ink-heading"
                  >
                    Upload .xlsx Workbook
                  </label>
                  <input
                    id="excel-file-input"
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) setFilename(file.name);
                    }}
                    className="mt-1 block w-full rounded-sm border border-border-input bg-surface-elevated px-3 py-2 text-xs text-ink-body"
                  />
                </div>
                <div>
                  <label
                    htmlFor="excel-filename-mock"
                    className="block text-xs font-semibold text-ink-heading"
                  >
                    Batch Filename
                  </label>
                  <input
                    id="excel-filename-mock"
                    type="text"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleRunDryRun}
                  disabled={loading}
                  data-testid="excel-run-dryrun-btn"
                  className="min-h-11 rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-60"
                >
                  {loading
                    ? "Running Dry-Run..."
                    : "Run Mandatory Dry-Run Validation"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && dryRunJob && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
                <p className="text-xs text-ink-muted">Total Rows</p>
                <p className="price-tabular mt-1 text-lg font-bold text-ink-heading">
                  {dryRunJob.total_rows}
                </p>
              </div>
              <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
                <p className="text-xs text-ink-muted">Valid Rows</p>
                <p className="price-tabular mt-1 text-lg font-bold text-semantic-success">
                  {dryRunJob.succeeded_rows}
                </p>
              </div>
              <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
                <p className="text-xs text-ink-muted">Blocking Errors</p>
                <p className="price-tabular mt-1 text-lg font-bold text-semantic-error">
                  {dryRunJob.failed_rows}
                </p>
              </div>
              <div className="rounded-sm border border-semantic-warning-ink/40 bg-semantic-cliff-bg p-3">
                <p className="text-xs text-semantic-warning-ink">
                  GST Cliff Warnings
                </p>
                <p className="price-tabular mt-1 text-lg font-bold text-semantic-warning-ink">
                  {dryRunJob.gst_cliff_warnings}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-sm border border-border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline bg-surface-card text-ink-muted uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Sheet</th>
                    <th className="px-3 py-2.5">Row</th>
                    <th className="px-3 py-2.5">SKU / Style</th>
                    <th className="px-3 py-2.5">Severity</th>
                    <th className="px-3 py-2.5">Validation Finding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline bg-surface-elevated">
                  {dryRunJob.row_errors.map((err, idx) => (
                    <tr key={`${err.sheet_name}-${err.row_number}-${idx}`}>
                      <td className="px-3 py-2.5 font-medium text-ink-heading">
                        {err.sheet_name}
                      </td>
                      <td className="price-tabular px-3 py-2.5 text-ink-body">
                        {err.row_number}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink-heading">
                        {err.sku_or_style_code ?? "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block rounded-pill px-2.5 py-0.5 font-semibold ${
                            err.severity === "ERROR"
                              ? "bg-semantic-error-bg text-semantic-error"
                              : "bg-semantic-cliff-bg text-semantic-warning-ink"
                          }`}
                        >
                          {err.severity}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-ink-body">
                        {err.error_message}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-11 rounded-sm border border-border-input bg-surface-card px-4 text-sm font-medium text-ink-heading hover:bg-surface-shimmer"
              >
                ← Back to Upload
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                data-testid="excel-proceed-images-btn"
                className="min-h-11 rounded-sm bg-brand-teal-link px-5 text-sm font-semibold text-ink-inverse hover:opacity-95"
              >
                Continue to Step 3: Image Pairing &amp; Orphan Media →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-sm border border-border-hairline bg-surface-card p-4">
                <h3 className="text-sm font-semibold text-ink-heading">
                  Mode A: SKU-Named Multi-File Upload
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Files matching <code>STYLE-COLOR_SEQ_VIEW.jpg</code> bind
                  directly via S3 Presigned POST.
                </p>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []).map(
                      (f) => f.name
                    );
                    if (files.length > 0) setSkuFilenames(files);
                  }}
                  className="mt-3 block w-full rounded-sm border border-border-input bg-surface-elevated px-3 py-2 text-xs text-ink-body"
                />
                <ul className="mt-3 space-y-1 text-xs text-ink-body">
                  {skuFilenames.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between rounded-sm bg-surface-elevated px-2.5 py-1.5"
                    >
                      <span className="font-mono">{name}</span>
                      <span className="rounded-pill bg-semantic-success-bg px-2 py-0.5 text-xs font-semibold text-semantic-success">
                        AUTO_MATCHED
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-sm border border-border-hairline bg-surface-card p-4">
                <h3 className="text-sm font-semibold text-ink-heading">
                  Mode B: Cloud URL Column Preview
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  External Drive/CDN URLs are verified and mirrored to S3 on
                  commit.
                </p>
                <label
                  htmlFor="cloud-url-preview"
                  className="mt-3 block text-xs font-medium text-ink-heading"
                >
                  Sample Cloud Asset URL
                </label>
                <input
                  id="cloud-url-preview"
                  type="url"
                  value={cloudUrlPreview}
                  onChange={(e) => setCloudUrlPreview(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-xs text-ink-body"
                />
              </div>
            </div>

            {/* Orphan-Image Staging Drawer */}
            <div
              className="rounded-sm border border-brand-teal bg-surface-card p-4"
              data-testid="orphan-media-drawer"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink-heading">
                    Orphan-Image Staging Drawer (`media_staging_assets`)
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Bind any unmatched packshot or embroidery macro image to an
                    active catalog style.
                  </p>
                </div>
                <span className="rounded-pill bg-brand-teal-tint px-2.5 py-1 text-xs font-semibold text-brand-teal-link">
                  {orphanMedia.filter((m) => m.match_status === "UNMATCHED").length}{" "}
                  Unmatched
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {orphanMedia.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border-hairline bg-surface-elevated p-3"
                  >
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.preview_url}
                        alt={asset.original_filename}
                        className="h-14 w-11 rounded-sm border border-border-hairline object-cover"
                      />
                      <div>
                        <p className="font-mono text-xs font-semibold text-ink-heading">
                          {asset.original_filename}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {asset.width_px}×{asset.height_px} • Status:{" "}
                          <span className="font-semibold text-ink-body">
                            {asset.match_status}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Select style for ${asset.original_filename}`}
                        value={
                          selectedBindProduct[asset.id] ??
                          uniqueProducts[0]?.product_id ??
                          ""
                        }
                        onChange={(e) =>
                          setSelectedBindProduct((prev) => ({
                            ...prev,
                            [asset.id]: e.target.value,
                          }))
                        }
                        className="min-h-11 rounded-sm border border-border-input bg-surface-card px-2.5 text-xs text-ink-heading"
                      >
                        {uniqueProducts.map((p) => (
                          <option key={p.product_id} value={p.product_id}>
                            {p.style_code} — {p.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleBindOrphan(asset.id)}
                        disabled={loading}
                        data-testid={`bind-orphan-${asset.id}`}
                        className="min-h-11 rounded-sm border border-brand-teal bg-brand-teal-tint px-3 text-xs font-semibold text-brand-teal-link hover:opacity-90"
                      >
                        {asset.match_status === "MANUALLY_BOUND"
                          ? "Rebind Asset"
                          : "Bind to Style"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {commitJob && (
              <div
                role="status"
                data-testid="excel-commit-status"
                className="rounded-sm border border-semantic-success bg-semantic-success-bg p-4 text-sm text-semantic-success"
              >
                <p className="font-semibold">
                  Import Batch Submitted — Status: {commitJob.status}
                </p>
                <p className="mt-1 text-xs">
                  {commitJob.status === "PENDING_OWNER_APPROVAL"
                    ? "Queued in Owner Visual Diff Approvals (/admin/owner/approvals) because catalog:publish requires Owner sign-off or batch review."
                    : "Catalog batch committed directly to live store."}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-11 rounded-sm border border-border-input bg-surface-card px-4 text-sm font-medium text-ink-heading hover:bg-surface-shimmer"
              >
                ← Back to Dry-Run
              </button>
              <button
                type="button"
                onClick={handleCommitBatch}
                disabled={loading || commitJob !== null}
                data-testid="excel-commit-btn"
                className="min-h-11 rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-60"
              >
                {loading
                  ? "Submitting..."
                  : canPublishDirect
                    ? "Commit & Publish Batch Live"
                    : "Commit Batch for Owner Approval"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
