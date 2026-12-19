import type { LegalMetrologyDTO, ProductComponentDTO } from "@/contracts";

export interface ComponentTextileLabels {
  componentMatrixTitle: string;
  componentMatrixSubtitle: string;
  fabricLabel: string;
  fiberLabel: string;
  liningLabel: string;
  noLining: string;
  gsmLabel: string;
  opacityLabel: string;
  cutLengthLabel: string;
  craftLabel: string;
}

export interface LegalMetrologyLabels {
  legalMetrologyTitle: string;
  lmNetQty: string;
  lmPackContains: string;
  lmOrigin: string;
  lmManufacture: string;
  lmManufacturer: string;
  lmGstin: string;
  lmCare: string;
}

interface ComponentTextileCardProps {
  components: ReadonlyArray<ProductComponentDTO>;
  labels: ComponentTextileLabels;
}

const ROLE_DISPLAY: Record<ProductComponentDTO["component_role"], string> = {
  KURTA: "Kurta",
  BOTTOM: "Bottomwear",
  DUPATTA: "Dupatta / Stole",
  LINING: "Lining",
  JACKET_SHRUG: "Jacket / Shrug",
  BLOUSE: "Blouse",
};

export function ComponentTextileCard({
  components,
  labels,
}: ComponentTextileCardProps) {
  return (
    <section
      aria-labelledby="pdp-component-matrix-heading"
      data-testid="pdp-component-matrix"
      className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-4 sm:p-5"
    >
      <div>
        <h2
          id="pdp-component-matrix-heading"
          className="font-display text-lg font-semibold text-ink-heading"
        >
          {labels.componentMatrixTitle}
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          {labels.componentMatrixSubtitle}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {components.map((comp) => {
          const fiberParts = Object.entries(comp.fiber_composition ?? {})
            .map(([fiber, pct]) => `${pct}% ${fiber}`)
            .join(" • ");

          return (
            <div
              key={comp.id}
              className="space-y-2 rounded-sm border border-border-hairline bg-surface-elevated p-3.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-border-hairline pb-1.5">
                <span className="font-semibold tracking-wide text-brand-anchor uppercase">
                  {ROLE_DISPLAY[comp.component_role]}
                </span>
                {comp.opacity_score !== null && comp.opacity_score !== undefined && (
                  <span className="price-tabular font-medium text-ink-muted">
                    {labels.opacityLabel}: {comp.opacity_score}/5
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-3 gap-x-2 gap-y-1.5">
                <dt className="text-ink-muted">{labels.fabricLabel}</dt>
                <dd className="col-span-2 font-medium text-ink-heading">
                  {comp.fabric_name}
                </dd>

                <dt className="text-ink-muted">{labels.fiberLabel}</dt>
                <dd className="col-span-2 text-ink-body">{fiberParts}</dd>

                <dt className="text-ink-muted">{labels.liningLabel}</dt>
                <dd className="col-span-2 text-ink-body">
                  {comp.has_lining ? comp.lining_fabric ?? "Cotton" : labels.noLining}
                </dd>

                {comp.fabric_gsm && (
                  <>
                    <dt className="text-ink-muted">{labels.gsmLabel}</dt>
                    <dd className="price-tabular col-span-2 text-ink-body">
                      {comp.fabric_gsm} GSM
                    </dd>
                  </>
                )}

                {comp.cut_length_meters && (
                  <>
                    <dt className="text-ink-muted">{labels.cutLengthLabel}</dt>
                    <dd className="price-tabular col-span-2 font-semibold text-brand-anchor">
                      {comp.cut_length_meters.toFixed(2)} m
                    </dd>
                  </>
                )}

                {comp.pattern_or_embroidery && (
                  <>
                    <dt className="text-ink-muted">{labels.craftLabel}</dt>
                    <dd className="col-span-2 text-ink-body">
                      {comp.pattern_or_embroidery}
                    </dd>
                  </>
                )}
              </dl>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function LegalMetrologyBlock({
  metrology,
  labels,
}: {
  metrology: LegalMetrologyDTO;
  labels: LegalMetrologyLabels;
}) {
  return (
    <section
      aria-labelledby="pdp-legal-metrology-heading"
      data-testid="pdp-legal-metrology"
      className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-4 sm:p-5"
    >
      <h2
        id="pdp-legal-metrology-heading"
        className="font-display text-base font-semibold text-ink-heading"
      >
        {labels.legalMetrologyTitle}
      </h2>
      <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">{labels.lmNetQty}</dt>
          <dd className="mt-0.5 font-medium text-ink-heading">
            {metrology.net_quantity}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{labels.lmPackContains}</dt>
          <dd className="mt-0.5 font-medium text-ink-heading">
            {metrology.pack_contains}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{labels.lmOrigin}</dt>
          <dd className="mt-0.5 font-medium text-ink-heading">
            {metrology.country_of_origin}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{labels.lmManufacture}</dt>
          <dd className="price-tabular mt-0.5 font-medium text-ink-heading">
            {metrology.month_year_of_manufacture}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-ink-muted">{labels.lmManufacturer}</dt>
          <dd className="mt-0.5 text-ink-body">
            {metrology.manufacturer_name}, {metrology.manufacturer_address} (
            {metrology.packer_name})
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{labels.lmGstin}</dt>
          <dd className="price-tabular mt-0.5 font-medium text-ink-heading">
            {metrology.seller_gstin}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{labels.lmCare}</dt>
          <dd className="mt-0.5 text-ink-body">
            {metrology.consumer_care_email} • {metrology.consumer_care_phone}
          </dd>
        </div>
      </dl>
    </section>
  );
}
