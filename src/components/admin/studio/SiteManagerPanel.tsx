"use client";

import { useState } from "react";
import type { SiteConfigDTO, StaffUserDTO } from "@/contracts";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { getApiClient } from "@/services/api";
import { CrispQrSvg } from "@/components/shared/CrispQrSvg";
import { MediaDropzoneUploader } from "./MediaDropzoneUploader";

type SiteSectionSubTab =
  | "header"
  | "hero"
  | "sections"
  | "categories"
  | "footer"
  | "payments";

export function SiteManagerPanel({
  staff,
  config,
  onChange,
  onSaved,
  onError,
}: {
  staff: StaffUserDTO;
  config: SiteConfigDTO;
  onChange: (next: SiteConfigDTO) => void;
  onSaved: (saved: SiteConfigDTO, message: string) => void;
  onError: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<SiteSectionSubTab>("header");
  const [saving, setSaving] = useState(false);

  const canPublishSite = canPublishDirectly(staff, "site:manage");

  async function handleSaveSiteConfig() {
    setSaving(true);
    try {
      const api = getApiClient();
      if (canPublishSite) {
        const saved = await api.admin.updateSiteConfig(config);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("petals:site-config-updated"));
        }
        onSaved(
          saved,
          "Published live Site Manager changes to /en and /hi."
        );
      } else {
        await api.admin.executeStudioAction({
          permission: "banners:publish",
          entity_type: "BANNER",
          entity_id: "18181818-1818-4181-8181-181818181012",
          title: `Site Manager update (${config.nav_items.length} nav links, ${config.homepage_sections.length} sections)`,
          payload: {
            brand_wordmark: config.brand_wordmark,
            announcement_enabled: config.announcement_enabled,
            hero_desktop_url: config.hero_desktop_url ?? null,
          },
        });
        onSaved(
          config,
          "Submitted Site Manager changes to Owner Approval Queue (/admin/owner/approvals)."
        );
      }
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to save Site Manager config."
      );
    } finally {
      setSaving(false);
    }
  }

  function moveArrayItem<T>(arr: T[], idx: number, delta: -1 | 1): T[] {
    const target = idx + delta;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed!);
    return copy;
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation + Publish / Submit CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["header", "Header & Logo"],
              ["hero", "Hero & Lineup"],
              ["sections", "Homepage Sections"],
              ["categories", "Categories"],
              ["footer", "Footer & Contact"],
              ["payments", "Payments & UPI QR"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`min-h-10 rounded-full px-4 text-xs font-semibold transition-colors duration-150 ${
                subTab === key
                  ? "bg-brand-anchor text-ink-inverse"
                  : "border border-border-hairline bg-canvas text-ink-body hover:bg-surface-card"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          data-testid="site-manager-save-btn"
          onClick={() => void handleSaveSiteConfig()}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-cta-primary px-6 text-xs font-semibold text-ink-inverse shadow-card-hover transition-colors duration-150 hover:bg-cta-hover disabled:opacity-50"
        >
          {saving
            ? "Saving…"
            : canPublishSite
              ? "Publish Site Changes Live"
              : "Submit Proposal to Owner"}
        </button>
      </div>

      {/* 1. HEADER & BRANDING */}
      {subTab === "header" && (
        <div className="grid grid-cols-1 gap-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Brand Wordmark, Logo &amp; Ribbon
            </h3>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-heading">
              Wordmark Text
              <input
                type="text"
                value={config.brand_wordmark}
                onChange={(e) =>
                  onChange({ ...config, brand_wordmark: e.target.value })
                }
                className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-sm font-normal text-ink-body"
              />
            </label>

            <MediaDropzoneUploader
              label="Upload Brand Logo (SVG or PNG)"
              helperText="Optional custom logo replacing centered wordmark"
              role="LOGO"
              allowSvg
              onUploaded={(uploaded) => {
                if (uploaded[0]) {
                  onChange({ ...config, brand_logo_url: uploaded[0].url });
                }
              }}
            />

            {config.brand_logo_url && (
              <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface-elevated p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={config.brand_logo_url}
                  alt={config.brand_wordmark}
                  className="h-8 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => onChange({ ...config, brand_logo_url: null })}
                  className="rounded-full bg-semantic-error-bg px-3 py-1 text-xs font-semibold text-semantic-error"
                >
                  Remove Logo
                </button>
              </div>
            )}

            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-ink-heading">
              <input
                type="checkbox"
                checked={config.announcement_enabled}
                onChange={(e) =>
                  onChange({
                    ...config,
                    announcement_enabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-brand-anchor"
              />
              Show Top Announcement Bar (hidden by default)
            </label>

            {config.announcement_enabled && (
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={config.announcement_en}
                  onChange={(e) =>
                    onChange({ ...config, announcement_en: e.target.value })
                  }
                  placeholder="English announcement text"
                  className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs text-ink-body"
                />
                <input
                  type="text"
                  value={config.announcement_hi}
                  onChange={(e) =>
                    onChange({ ...config, announcement_hi: e.target.value })
                  }
                  placeholder="Hindi announcement text"
                  className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs text-ink-body"
                />
              </div>
            )}

            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-ink-heading">
              <input
                type="checkbox"
                checked={config.search_enabled}
                onChange={(e) =>
                  onChange({ ...config, search_enabled: e.target.checked })
                }
                className="h-4 w-4 accent-brand-anchor"
              />
              Show Header Search Pill
            </label>
          </div>

          {/* Nav Links CRUD */}
          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink-heading">
                Header Navigation Links
              </h3>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    nav_items: [
                      ...config.nav_items,
                      {
                        id: `nav-${Date.now()}`,
                        label_en: "Festive Edit",
                        label_hi: "उत्सव संग्रह",
                        href: "/c/festive-party-wear",
                        has_mega_menu: false,
                        is_visible: true,
                        sort_order: config.nav_items.length + 1,
                      },
                    ],
                  })
                }
                className="shrink-0 rounded-full bg-brand-anchor px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-ink-inverse"
              >
                + Add Link
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {config.nav_items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-xl border border-border-hairline bg-surface-elevated p-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={item.label_en}
                      aria-label="English label"
                      onChange={(e) => {
                        const next = [...config.nav_items];
                        next[idx] = { ...item, label_en: e.target.value };
                        onChange({ ...config, nav_items: next });
                      }}
                      className="min-h-9 w-full rounded-lg border border-border-input/60 px-2.5 text-xs"
                    />
                    <input
                      type="text"
                      value={item.label_hi}
                      aria-label="Hindi label"
                      onChange={(e) => {
                        const next = [...config.nav_items];
                        next[idx] = { ...item, label_hi: e.target.value };
                        onChange({ ...config, nav_items: next });
                      }}
                      className="min-h-9 w-full rounded-lg border border-border-input/60 px-2.5 text-xs"
                    />
                    <input
                      type="text"
                      value={item.href}
                      aria-label="Destination URL"
                      onChange={(e) => {
                        const next = [...config.nav_items];
                        next[idx] = { ...item, href: e.target.value };
                        onChange({ ...config, nav_items: next });
                      }}
                      className="min-h-9 w-full rounded-lg border border-border-input/60 px-2.5 text-xs sm:col-span-2"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={item.is_visible}
                          onChange={(e) => {
                            const next = [...config.nav_items];
                            next[idx] = { ...item, is_visible: e.target.checked };
                            onChange({ ...config, nav_items: next });
                          }}
                        />
                        Visible
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={item.has_mega_menu}
                          onChange={(e) => {
                            const next = [...config.nav_items];
                            next[idx] = {
                              ...item,
                              has_mega_menu: e.target.checked,
                            };
                            onChange({ ...config, nav_items: next });
                          }}
                        />
                        Mega-Menu
                      </label>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onChange({
                            ...config,
                            nav_items: moveArrayItem(config.nav_items, idx, -1).map(
                              (n, i) => ({ ...n, sort_order: i + 1 })
                            ),
                          })
                        }
                        className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.nav_items.length - 1}
                        onClick={() =>
                          onChange({
                            ...config,
                            nav_items: moveArrayItem(config.nav_items, idx, 1).map(
                              (n, i) => ({ ...n, sort_order: i + 1 })
                            ),
                          })
                        }
                        className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...config,
                            nav_items: config.nav_items
                              .filter((_, i) => i !== idx)
                              .map((n, i) => ({ ...n, sort_order: i + 1 })),
                          })
                        }
                        className="rounded-full bg-semantic-error-bg px-2.5 py-0.5 font-semibold text-semantic-error"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. HERO & LINEUP SWAPPER */}
      {subTab === "hero" && (
        <div className="grid grid-cols-1 gap-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Hero Editorial Copy (Leave blank to hide block)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Eyebrow (EN)
                <input
                  type="text"
                  value={config.hero_eyebrow_en}
                  onChange={(e) =>
                    onChange({ ...config, hero_eyebrow_en: e.target.value })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Eyebrow (HI)
                <input
                  type="text"
                  value={config.hero_eyebrow_hi}
                  onChange={(e) =>
                    onChange({ ...config, hero_eyebrow_hi: e.target.value })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Headline Line 1 (EN)
                <input
                  type="text"
                  value={config.hero_headline_line1_en}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      hero_headline_line1_en: e.target.value,
                    })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Headline Line 2 (EN)
                <input
                  type="text"
                  value={config.hero_headline_line2_en}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      hero_headline_line2_en: e.target.value,
                    })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Subtitle (EN)
              <input
                type="text"
                value={config.hero_subtitle_en}
                onChange={(e) =>
                  onChange({ ...config, hero_subtitle_en: e.target.value })
                }
                className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                CTA Button Label (EN)
                <input
                  type="text"
                  value={config.hero_cta_label_en}
                  onChange={(e) =>
                    onChange({ ...config, hero_cta_label_en: e.target.value })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                CTA Button Link
                <input
                  type="text"
                  value={config.hero_cta_href}
                  onChange={(e) =>
                    onChange({ ...config, hero_cta_href: e.target.value })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-ink-heading">
                Hero Picture Swapper &amp; Framing
              </h3>
              <button
                type="button"
                data-testid="reset-hero-default-btn"
                onClick={() =>
                  onChange({
                    ...config,
                    hero_desktop_url: "/images/hero-lineup.jpg",
                    hero_mobile_url: null,
                    hero_focal_point: "TOP",
                    hero_headroom_crop_pct: 18,
                    hero_edge_blend: true,
                  })
                }
                className="shrink-0 rounded-full border border-border-hairline bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-brand-anchor hover:bg-brand-blush/35"
              >
                Reset Default
              </button>
            </div>

            <MediaDropzoneUploader
              label="Upload Desktop Hero Lineup Image"
              helperText="Wide studio photo (JPEG/PNG/WebP/AVIF)"
              role="HERO_DESKTOP"
              testId="hero-desktop-upload-input"
              onUploaded={(uploaded) => {
                if (uploaded[0]) {
                  onChange({ ...config, hero_desktop_url: uploaded[0].url });
                }
              }}
            />

            <MediaDropzoneUploader
              label="Upload Optional Mobile Hero Image (3:4)"
              helperText="Leave empty to use the swipeable 8-look panoramic strip"
              role="HERO_MOBILE"
              testId="hero-mobile-upload-input"
              onUploaded={(uploaded) => {
                if (uploaded[0]) {
                  onChange({ ...config, hero_mobile_url: uploaded[0].url });
                }
              }}
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Focal Alignment
                <select
                  value={config.hero_focal_point}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      hero_focal_point: e.target.value as
                        | "TOP"
                        | "CENTER"
                        | "BOTTOM",
                    })
                  }
                  className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
                >
                  <option value="TOP">Top (Protect Model Heads)</option>
                  <option value="CENTER">Center</option>
                  <option value="BOTTOM">Bottom</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                Headroom Trim ({config.hero_headroom_crop_pct}%)
                <input
                  type="range"
                  min={0}
                  max={28}
                  value={config.hero_headroom_crop_pct}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      hero_headroom_crop_pct: Number(e.target.value),
                    })
                  }
                  className="mt-2 accent-brand-anchor"
                />
              </label>
            </div>

            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-ink-heading">
              <input
                type="checkbox"
                checked={config.hero_edge_blend}
                onChange={(e) =>
                  onChange({ ...config, hero_edge_blend: e.target.checked })
                }
                className="h-4 w-4 accent-brand-anchor"
              />
              Seamless Studio Edge Blend into Ivory Canvas
            </label>
          </div>
        </div>
      )}

      {/* 3. HOMEPAGE SECTIONS BUILDER */}
      {subTab === "sections" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Homepage Sections Order &amp; Visibility
            </h3>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...config,
                  homepage_sections: [
                    ...config.homepage_sections,
                    {
                      id: `sec-custom-${Date.now()}`,
                      section_key: "HOME_EDITORIAL_MID",
                      kind: "EDITORIAL_STRIP",
                      title_en: "Seasonal Trunk Show",
                      title_hi: "मौसमी प्रदर्शनी",
                      subtitle_en: "Book a private Jaipur atelier styling session.",
                      subtitle_hi: "निजी जयपुर एटेलियर स्टाइलिंग सत्र बुक करें।",
                      cta_label_en: "Book Styling",
                      cta_label_hi: "सत्र बुक करें",
                      cta_href: "/about-us",
                      media_url: null,
                      is_visible: true,
                      sort_order: config.homepage_sections.length + 1,
                      is_custom: true,
                    },
                  ],
                })
              }
              className="rounded-full bg-brand-anchor px-4 py-1.5 text-xs font-semibold text-ink-inverse"
            >
              + Add Editorial Section
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {config.homepage_sections.map((sec, idx) => (
              <div
                key={sec.id}
                data-testid={`site-section-row-${sec.section_key}`}
                className="flex flex-col gap-2 rounded-xl border border-border-hairline bg-surface-elevated p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-brand-blush/50 px-2.5 py-0.5 text-xs font-semibold text-brand-anchor">
                      {sec.kind}
                    </span>
                    <input
                      type="text"
                      value={sec.title_en}
                      aria-label="Section English title"
                      onChange={(e) => {
                        const next = [...config.homepage_sections];
                        next[idx] = { ...sec, title_en: e.target.value };
                        onChange({ ...config, homepage_sections: next });
                      }}
                      className="min-h-8 rounded-lg border border-border-input/60 px-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={sec.is_visible}
                        onChange={(e) => {
                          const next = [...config.homepage_sections];
                          next[idx] = { ...sec, is_visible: e.target.checked };
                          onChange({ ...config, homepage_sections: next });
                        }}
                      />
                      Visible
                    </label>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        onChange({
                          ...config,
                          homepage_sections: moveArrayItem(
                            config.homepage_sections,
                            idx,
                            -1
                          ).map((s, i) => ({ ...s, sort_order: i + 1 })),
                        })
                      }
                      className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.homepage_sections.length - 1}
                      onClick={() =>
                        onChange({
                          ...config,
                          homepage_sections: moveArrayItem(
                            config.homepage_sections,
                            idx,
                            1
                          ).map((s, i) => ({ ...s, sort_order: i + 1 })),
                        })
                      }
                      className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                    >
                      ↓
                    </button>
                    {sec.is_custom && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...config,
                            homepage_sections: config.homepage_sections
                              .filter((_, i) => i !== idx)
                              .map((s, i) => ({ ...s, sort_order: i + 1 })),
                          })
                        }
                        className="rounded-full bg-semantic-error-bg px-2.5 py-0.5 font-semibold text-semantic-error"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. CATEGORIES MANAGER */}
      {subTab === "categories" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Categories Manager ({config.categories.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...config,
                  categories: [
                    ...config.categories,
                    {
                      id: `cat-${Date.now()}`,
                      slug: `new-edit-${config.categories.length + 1}`,
                      name_en: "Bridal Lehenga Sets",
                      name_hi: "ब्राइडल लहंगा सेट",
                      piece_badge_en: "Custom Atelier",
                      piece_badge_hi: "कस्टम एटेलियर",
                      image_url: "/images/catalog/SKD26AW0142-hero.svg",
                      is_visible: true,
                      sort_order: config.categories.length + 1,
                    },
                  ],
                })
              }
              className="rounded-full bg-brand-anchor px-4 py-1.5 text-xs font-semibold text-ink-inverse"
            >
              + Add Category
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {config.categories.map((cat, idx) => (
              <div
                key={cat.id}
                className="flex flex-col gap-2 rounded-xl border border-border-hairline bg-surface-elevated p-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={cat.name_en}
                    aria-label="Category EN name"
                    onChange={(e) => {
                      const next = [...config.categories];
                      next[idx] = { ...cat, name_en: e.target.value };
                      onChange({ ...config, categories: next });
                    }}
                    className="min-h-8 rounded-lg border border-border-input/60 px-2.5 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={cat.name_hi}
                    aria-label="Category HI name"
                    onChange={(e) => {
                      const next = [...config.categories];
                      next[idx] = { ...cat, name_hi: e.target.value };
                      onChange({ ...config, categories: next });
                    }}
                    className="min-h-8 rounded-lg border border-border-input/60 px-2.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={cat.is_visible}
                      onChange={(e) => {
                        const next = [...config.categories];
                        next[idx] = { ...cat, is_visible: e.target.checked };
                        onChange({ ...config, categories: next });
                      }}
                    />
                    Visible in Carousel &amp; Menu
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        onChange({
                          ...config,
                          categories: moveArrayItem(config.categories, idx, -1).map(
                            (c, i) => ({ ...c, sort_order: i + 1 })
                          ),
                        })
                      }
                      className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.categories.length - 1}
                      onClick={() =>
                        onChange({
                          ...config,
                          categories: moveArrayItem(config.categories, idx, 1).map(
                            (c, i) => ({ ...c, sort_order: i + 1 })
                          ),
                        })
                      }
                      className="rounded-full border border-border-hairline px-2 py-0.5 disabled:opacity-40"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          categories: config.categories
                            .filter((_, i) => i !== idx)
                            .map((c, i) => ({ ...c, sort_order: i + 1 })),
                        })
                      }
                      className="rounded-full bg-semantic-error-bg px-2.5 py-0.5 font-semibold text-semantic-error"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. FOOTER, SOCIAL & CONTACT */}
      {subTab === "footer" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Footer Columns &amp; Links
            </h3>
            {config.footer_columns.map((col, cIdx) => (
              <div
                key={col.id}
                className="flex flex-col gap-2 rounded-xl border border-border-hairline bg-surface-elevated p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={col.title_en}
                    onChange={(e) => {
                      const next = [...config.footer_columns];
                      next[cIdx] = { ...col, title_en: e.target.value };
                      onChange({ ...config, footer_columns: next });
                    }}
                    className="min-h-8 flex-1 rounded-lg border border-border-input/60 px-2.5 text-xs font-semibold"
                  />
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={col.is_visible}
                      onChange={(e) => {
                        const next = [...config.footer_columns];
                        next[cIdx] = { ...col, is_visible: e.target.checked };
                        onChange({ ...config, footer_columns: next });
                      }}
                    />
                    Visible
                  </label>
                </div>
                <p className="text-xs text-ink-muted">
                  {col.links.filter((l) => l.is_visible).length} of{" "}
                  {col.links.length} links visible
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Contact, Social &amp; Copyright
            </h3>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Phone
              <input
                type="text"
                value={config.contact_phone}
                onChange={(e) =>
                  onChange({ ...config, contact_phone: e.target.value })
                }
                className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Email
              <input
                type="text"
                value={config.contact_email}
                onChange={(e) =>
                  onChange({ ...config, contact_email: e.target.value })
                }
                className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Studio Address (EN)
              <input
                type="text"
                value={config.studio_address_en}
                onChange={(e) =>
                  onChange({ ...config, studio_address_en: e.target.value })
                }
                className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Copyright (EN)
              <input
                type="text"
                value={config.copyright_en}
                onChange={(e) =>
                  onChange({ ...config, copyright_en: e.target.value })
                }
                className="min-h-9 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
          </div>
        </div>
      )}
      {/* 6. PAYMENTS & COMPANY UPI QR */}
      {subTab === "payments" && (
        <div
          data-testid="site-manager-payments-panel"
          className="grid grid-cols-1 gap-5 lg:grid-cols-2"
        >
          <div className="flex flex-col gap-4 rounded-2xl border border-border-hairline bg-surface-card p-5">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              Company UPI QR Code
            </h3>
            <p className="text-xs leading-relaxed text-ink-muted">
              Shown during Step 2 of Checkout for UPI, RuPay Credit on UPI, and
              Partial COD deposit payments. Upload a square PNG/JPG/WebP QR from
              your bank or payment app.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              {config.upi_qr_image_url ? (
                <div className="inline-flex h-40 w-40 items-center justify-center overflow-hidden rounded-xl border border-border-hairline bg-surface-elevated p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={config.upi_qr_image_url}
                    alt="Uploaded Company UPI QR"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <CrispQrSvg
                  value={`upi://pay?pa=${config.upi_id || "petalsandcompany@upi"}&pn=${config.upi_payee_name || "Petals & Company"}&cu=INR`}
                  sizeClass="h-40 w-40"
                  label="Default Company UPI QR Preview"
                />
              )}

              <div className="flex flex-1 flex-col gap-2">
                <MediaDropzoneUploader
                  label="Upload Company UPI QR Image"
                  helperText="Square PNG, JPG, or WebP recommended."
                  role="LOGO"
                  testId="site-manager-upi-qr-upload"
                  onUploaded={(files) => {
                    const first = files[0];
                    if (first) {
                      onChange({ ...config, upi_qr_image_url: first.url });
                    }
                  }}
                />
                {config.upi_qr_image_url && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ ...config, upi_qr_image_url: null })
                    }
                    className="inline-flex min-h-10 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated px-4 text-xs font-semibold text-ink-heading hover:bg-canvas"
                  >
                    Reset to Default QR
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-5">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              UPI Details &amp; Partial COD Deposit
            </h3>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-heading">
              UPI ID
              <input
                type="text"
                value={config.upi_id ?? "petalsandcompany@upi"}
                onChange={(e) =>
                  onChange({ ...config, upi_id: e.target.value })
                }
                data-testid="site-manager-upi-id-input"
                className="price-tabular min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-heading">
              Payee Name
              <input
                type="text"
                value={config.upi_payee_name ?? "Petals & Company"}
                onChange={(e) =>
                  onChange({ ...config, upi_payee_name: e.target.value })
                }
                className="min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-heading">
              Partial COD Upfront Deposit (₹)
              <input
                type="number"
                min={100}
                max={1000}
                step={50}
                value={Math.round(
                  (config.partial_cod_deposit_paise ?? 30000) / 100
                )}
                onChange={(e) => {
                  const rupees = Math.max(
                    100,
                    Math.min(1000, Number(e.target.value) || 300)
                  );
                  onChange({
                    ...config,
                    partial_cod_deposit_paise: rupees * 100,
                  });
                }}
                className="price-tabular min-h-10 rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal"
              />
            </label>
            <p className="text-xs text-ink-muted">
              Click <strong>Publish Live</strong> above so shoppers immediately
              see the updated UPI QR and deposit amount at checkout.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
