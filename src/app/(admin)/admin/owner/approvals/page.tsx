"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import { getStudioCardLabels } from "@/components/admin/studio/StudioLabels";
import { HeroBannerView } from "@/components/catalog/HeroBannerView";
import { HomepageSectionView } from "@/components/catalog/HomepageSectionView";
import { ProductCardView } from "@/components/catalog/ProductCardView";
import type {
  BannerDTO,
  ExcelImportJobDTO,
  HomepageSectionDTO,
  MerchandisingProposalDTO,
  ProductDetailDTO,
} from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { isPriceInGstCliff } from "@/lib/gst";
import { getApiClient } from "@/services/api";
import { toProductCard } from "@/services/mocks/mock-client";

function getProposalBadge(status: MerchandisingProposalDTO["status"]): string {
  switch (status) {
    case "APPROVED_PUBLISHED":
      return "bg-semantic-success-bg text-semantic-success";
    case "REJECTED":
      return "bg-semantic-error-bg text-semantic-error";
    default:
      return "bg-semantic-cliff-bg text-semantic-warning-ink";
  }
}

function OwnerVisualApprovals() {
  const [proposals, setProposals] = useState<MerchandisingProposalDTO[]>([]);
  const [excelJobs, setExcelJobs] = useState<ExcelImportJobDTO[]>([]);
  const [liveBanners, setLiveBanners] = useState<BannerDTO[]>([]);
  const [liveSections, setLiveSections] = useState<HomepageSectionDTO[]>([]);
  const [liveProducts, setLiveProducts] = useState<ProductDetailDTO[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const api = getApiClient();
    const [propsList, jobs, bannersEn, bannersHi, sectionsEn, catalogEn] =
      await Promise.all([
        api.admin.listStudioProposals(),
        api.admin.listExcelImportJobs(),
        api.catalog.getBanners("en"),
        api.catalog.getBanners("hi"),
        api.catalog.getHomepageSections("en"),
        api.catalog.searchCatalog({ locale: "en", page: 1, per_page: 40 }),
      ]);
    const details = await Promise.all(
      catalogEn.items.map((item) => api.catalog.getProductBySlug(item.slug, "en"))
    );
    setProposals(propsList);
    setExcelJobs(jobs);
    setLiveBanners([...bannersEn, ...bannersHi]);
    setLiveSections(sectionsEn);
    setLiveProducts(
      details.filter((d): d is ProductDetailDTO => d !== null)
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    Promise.all([
      api.admin.listStudioProposals(),
      api.admin.listExcelImportJobs(),
      api.catalog.getBanners("en"),
      api.catalog.getBanners("hi"),
      api.catalog.getHomepageSections("en"),
      api.catalog.searchCatalog({ locale: "en", page: 1, per_page: 40 }),
    ]).then(async ([propsList, jobs, bEn, bHi, sEn, cat]) => {
      const details = await Promise.all(
        cat.items.map((item) => api.catalog.getProductBySlug(item.slug, "en"))
      );
      if (!active) return;
      setProposals(propsList);
      setExcelJobs(jobs);
      setLiveBanners([...bEn, ...bHi]);
      setLiveSections(sEn);
      setLiveProducts(
        details.filter((d): d is ProductDetailDTO => d !== null)
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleReviewProposal = async (
    proposal: MerchandisingProposalDTO,
    decision: "APPROVED_PUBLISHED" | "REJECTED"
  ) => {
    setBusyId(proposal.id);
    setToast(null);
    setErrorMsg(null);
    try {
      await getApiClient().admin.reviewStudioProposal(proposal.id, {
        decision,
        review_notes: notesById[proposal.id]?.trim() || undefined,
      });
      await loadAll();
      setToast(
        decision === "APPROVED_PUBLISHED"
          ? `Approved & Published live: ${proposal.title}`
          : `Returned proposal to ${proposal.proposed_by_name}: ${proposal.title}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not review proposal."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewExcelJob = async (
    job: ExcelImportJobDTO,
    decision: "COMPLETED" | "FAILED"
  ) => {
    setBusyId(job.id);
    setToast(null);
    setErrorMsg(null);
    try {
      await getApiClient().admin.reviewExcelImportJob(job.id, {
        decision,
        review_notes: notesById[job.id]?.trim() || undefined,
      });
      await loadAll();
      setToast(
        decision === "COMPLETED"
          ? `Approved Excel catalog batch: ${job.source_filename}`
          : `Rejected Excel catalog batch: ${job.source_filename}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not review Excel batch."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border-hairline pb-5">
        <p className="text-xs font-semibold tracking-wider uppercase text-brand-teal-link">
          Owner Visual Governance
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading">
          Visual Diff Approvals &amp; Excel Batch Sign-Off
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Compare current live storefront views side-by-side against employee
          Studio proposals and approve pending bulk `.xlsx` catalog imports.
        </p>
      </div>

      {toast && (
        <div
          role="status"
          data-testid="approvals-toast"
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
          Loading merchandising proposals &amp; live comparison baselines...
        </div>
      ) : (
        <>
          {/* Section 1: Merchandising Studio Proposals */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-ink-heading">
              Studio Visual Merchandising Proposals ({proposals.length})
            </h2>

            {proposals.length === 0 ? (
              <div className="rounded-sm border border-border-hairline bg-surface-elevated p-6 text-sm text-ink-muted">
                No merchandising proposals queued right now.
              </div>
            ) : (
              <div className="space-y-5">
                {proposals.map((prop) => {
                  const payload = prop.proposal_payload_json;
                  const proposedBanner =
                    prop.entity_type === "BANNER"
                      ? (payload.banner as BannerDTO | undefined)
                      : undefined;
                  const currentBanner = proposedBanner
                    ? liveBanners.find((b) => b.id === proposedBanner.id) ??
                      liveBanners[0]
                    : undefined;

                  const proposedProduct =
                    prop.entity_type === "PRODUCT"
                      ? (payload.product as ProductDetailDTO | undefined)
                      : undefined;
                  const currentProduct = proposedProduct
                    ? liveProducts.find((p) => p.id === proposedProduct.id)
                    : undefined;

                  const proposedSections =
                    prop.entity_type === "HOMEPAGE_SECTION"
                      ? (payload.sections as HomepageSectionDTO[] | undefined)
                      : undefined;

                  const proposedSellingPaise =
                    typeof payload.selling_price_paise === "number"
                      ? payload.selling_price_paise
                      : proposedProduct?.variants[0]?.selling_price_paise;
                  const gstCliffFlag =
                    typeof proposedSellingPaise === "number" &&
                    isPriceInGstCliff(
                      proposedSellingPaise,
                      Boolean(proposedProduct?.is_fabric_flat_5pct)
                    );

                  return (
                    <article
                      key={prop.id}
                      data-testid={`proposal-card-${prop.id}`}
                      className="space-y-4 rounded-sm border border-border-hairline bg-surface-elevated p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-pill px-2.5 py-0.5 text-xs font-semibold ${getProposalBadge(
                                prop.status
                              )}`}
                            >
                              {prop.status}
                            </span>
                            <span className="rounded-pill bg-surface-card px-2.5 py-0.5 font-mono text-xs text-ink-muted">
                              {prop.entity_type} • {prop.permission_required}
                            </span>
                            {gstCliffFlag && (
                              <span className="rounded-pill bg-semantic-cliff-bg px-2.5 py-0.5 text-xs font-semibold text-semantic-warning-ink">
                                GST 2.0 Cliff Zone (18%)
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-base font-semibold text-ink-heading">
                            {prop.title}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            Proposed by <strong>{prop.proposed_by_name}</strong>{" "}
                            • {new Date(prop.created_at).toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>

                      {/* Side-by-Side Current Live vs Proposed Preview */}
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <div className="rounded-sm border border-border-hairline bg-canvas p-3">
                          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                            Current Live
                          </p>
                          {prop.entity_type === "BANNER" && currentBanner ? (
                            <HeroBannerView
                              banner={currentBanner}
                              previewMode
                            />
                          ) : prop.entity_type === "PRODUCT" ? (
                            currentProduct ? (
                              <div className="max-w-xs">
                                <ProductCardView
                                  item={toProductCard(currentProduct)}
                                  labels={getStudioCardLabels("en")}
                                  previewMode
                                />
                              </div>
                            ) : (
                              <p className="text-xs text-ink-muted">
                                New style listing — no previous live card exists.
                              </p>
                            )
                          ) : prop.entity_type === "HOMEPAGE_SECTION" &&
                            liveSections[0] ? (
                            <HomepageSectionView
                              section={liveSections[0]}
                              labels={{
                                viewAll: "View All",
                                prevSlide: "Prev",
                                nextSlide: "Next",
                                cardLabels: getStudioCardLabels("en"),
                              }}
                              previewMode
                            />
                          ) : (
                            <div className="space-y-1 text-xs text-ink-body">
                              <p>
                                SKU:{" "}
                                <strong>
                                  {String(payload.sku_code ?? "N/A")}
                                </strong>
                              </p>
                              <p>
                                Current Live Note:{" "}
                                {String(
                                  payload.current_price_label ??
                                    "Active catalog baseline"
                                )}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="rounded-sm border-2 border-brand-teal bg-canvas p-3">
                          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-teal-link">
                            Employee Proposed
                          </p>
                          {prop.entity_type === "BANNER" && proposedBanner ? (
                            <HeroBannerView
                              banner={proposedBanner}
                              previewMode
                            />
                          ) : prop.entity_type === "PRODUCT" &&
                            proposedProduct ? (
                            <div className="max-w-xs">
                              <ProductCardView
                                item={toProductCard(proposedProduct)}
                                labels={getStudioCardLabels("en")}
                                previewMode
                              />
                            </div>
                          ) : prop.entity_type === "HOMEPAGE_SECTION" &&
                            proposedSections?.[0] ? (
                            <HomepageSectionView
                              section={proposedSections[0]}
                              labels={{
                                viewAll: "View All",
                                prevSlide: "Prev",
                                nextSlide: "Next",
                                cardLabels: getStudioCardLabels("en"),
                              }}
                              previewMode
                            />
                          ) : (
                            <div className="space-y-1.5 text-xs text-ink-heading">
                              <p>
                                SKU:{" "}
                                <code className="font-mono font-semibold">
                                  {String(payload.sku_code ?? "SKU")}
                                </code>
                              </p>
                              {typeof payload.mrp_paise === "number" && (
                                <p className="price-tabular">
                                  Proposed MRP:{" "}
                                  {formatMinorCurrency(
                                    payload.mrp_paise,
                                    "INR"
                                  )}
                                </p>
                              )}
                              {typeof payload.selling_price_paise ===
                                "number" && (
                                <p className="price-tabular text-sm font-bold text-brand-teal-link">
                                  Proposed Selling Price:{" "}
                                  {formatMinorCurrency(
                                    payload.selling_price_paise,
                                    "INR"
                                  )}
                                </p>
                              )}
                              {typeof payload.reason === "string" && (
                                <p className="text-ink-muted">
                                  Rationale: {payload.reason}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {prop.status === "PENDING_REVIEW" ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-3">
                          <input
                            type="text"
                            aria-label={`Owner review note for ${prop.title}`}
                            value={notesById[prop.id] ?? ""}
                            onChange={(e) =>
                              setNotesById((prev) => ({
                                ...prev,
                                [prop.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional Owner review note (shown if returned)..."
                            className="min-h-11 min-w-64 flex-1 rounded-sm border border-border-input bg-surface-card px-3 text-xs text-ink-heading"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === prop.id}
                              onClick={() =>
                                handleReviewProposal(prop, "REJECTED")
                              }
                              data-testid={`reject-proposal-${prop.id}`}
                              className="min-h-11 rounded-sm border border-semantic-error bg-semantic-error-bg px-4 text-xs font-semibold text-semantic-error hover:opacity-90"
                            >
                              Return with Note
                            </button>
                            <button
                              type="button"
                              disabled={busyId === prop.id}
                              onClick={() =>
                                handleReviewProposal(prop, "APPROVED_PUBLISHED")
                              }
                              data-testid={`approve-proposal-${prop.id}`}
                              className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
                            >
                              Approve &amp; Publish Live
                            </button>
                          </div>
                        </div>
                      ) : (
                        prop.review_notes && (
                          <p className="text-xs text-ink-muted">
                            Owner Note: {prop.review_notes}
                          </p>
                        )
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: Pending Excel Catalog Batches */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-ink-heading">
              Bulk Excel Catalog Import Batches ({excelJobs.length})
            </h2>
            <div className="space-y-3">
              {excelJobs.map((job) => (
                <div
                  key={job.id}
                  data-testid={`excel-job-${job.id}`}
                  className="rounded-sm border border-border-hairline bg-surface-elevated p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-semibold text-ink-heading">
                        {job.source_filename}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Mode: {job.mode} • {job.succeeded_rows}/{job.total_rows}{" "}
                        valid rows • {job.gst_cliff_warnings} GST cliff
                        warning(s)
                      </p>
                    </div>
                    <span
                      className={`rounded-pill px-3 py-1 text-xs font-semibold ${
                        job.status === "COMPLETED"
                          ? "bg-semantic-success-bg text-semantic-success"
                          : job.status === "PENDING_OWNER_APPROVAL"
                            ? "bg-semantic-cliff-bg text-semantic-warning-ink"
                            : "bg-surface-card text-ink-heading"
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>

                  {job.row_errors.length > 0 && (
                    <ul className="mt-3 space-y-1 text-xs">
                      {job.row_errors.map((err, i) => (
                        <li
                          key={`${err.sheet_name}-${err.row_number}-${i}`}
                          className="rounded-sm bg-semantic-cliff-bg px-3 py-1.5 text-semantic-warning-ink"
                        >
                          [{err.sheet_name} Row {err.row_number}]{" "}
                          {err.sku_or_style_code}: {err.error_message}
                        </li>
                      ))}
                    </ul>
                  )}

                  {job.status === "PENDING_OWNER_APPROVAL" && (
                    <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border-hairline pt-3">
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleReviewExcelJob(job, "FAILED")}
                        data-testid={`reject-excel-${job.id}`}
                        className="min-h-11 rounded-sm border border-semantic-error bg-semantic-error-bg px-4 text-xs font-semibold text-semantic-error"
                      >
                        Reject Batch
                      </button>
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleReviewExcelJob(job, "COMPLETED")}
                        data-testid={`approve-excel-${job.id}`}
                        className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
                      >
                        Approve &amp; Publish Batch
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function OwnerVisualApprovalsPage() {
  return (
    <AdminRouteGuard requireOwner>
      {() => <OwnerVisualApprovals />}
    </AdminRouteGuard>
  );
}
