import { describe, expect, it } from "vitest";
import { CategorySchema, ProductDetailSchema, SiteConfigSchema } from "@/contracts";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { resolveAdminProxyAction } from "@/lib/admin-proxy-gate";
import { validateImageFileMetadata } from "@/lib/media-upload";
import { SEED_STAFF_OWNER, SEED_STAFF_USERS } from "@/services/mocks/fixtures/admin.fixtures";
import { getDefaultSiteConfig } from "@/services/mocks/fixtures/merchandising.fixtures";
import { PetalsApiError } from "@/services/api/http-client";
import { SEED_PRODUCTS_EN } from "@/services/mocks/fixtures/catalog.fixtures";
import { createMockApiClient } from "@/services/mocks/mock-client";

describe("Pre-Stage B: Unified Login, /admin Proxy Gate & 7 Categories", () => {
  it("resolves Customer, Employee, and Owner through loginUnified + MFA and blocks Pending/Suspended staff", async () => {
    const client = createMockApiClient();

    // 1. Customer by username
    const customerRes = await client.identity.loginUnified({
      identifier: "ananya",
      password: "PetalsAtelier2026",
    });
    expect(customerRes.kind).toBe("CUSTOMER");
    if (customerRes.kind === "CUSTOMER") {
      expect(customerRes.session.customer.account_code).toMatch(/^PNC-ACC-/);
    }

    // 2. Owner by email -> STAFF_MFA_REQUIRED -> completes MFA to OWNER
    const ownerChallenge = await client.identity.loginUnified({
      identifier: "owner@petalsandcompany.in",
      password: "AtelierMfa2026",
    });
    expect(ownerChallenge.kind).toBe("STAFF_MFA_REQUIRED");
    if (ownerChallenge.kind === "STAFF_MFA_REQUIRED") {
      const ownerStaff = await client.identity.completeUnifiedStaffMfa({
        challenge_token: ownerChallenge.challenge_token,
        totp_code: "123456",
      });
      expect(ownerStaff.role).toBe("OWNER");
    }

    // 3. Approved Employee by username -> STAFF_MFA_REQUIRED -> completes MFA to EMPLOYEE
    const empChallenge = await client.identity.loginUnified({
      identifier: "aarav",
      password: "AtelierMfa2026",
    });
    expect(empChallenge.kind).toBe("STAFF_MFA_REQUIRED");
    if (empChallenge.kind === "STAFF_MFA_REQUIRED") {
      const empStaff = await client.identity.completeUnifiedStaffMfa({
        challenge_token: empChallenge.challenge_token,
        totp_code: "123456",
      });
      expect(empStaff.role).toBe("EMPLOYEE");
    }

    // 4. Pending & Suspended blocked
    await expect(
      client.identity.loginUnified({
        identifier: "priya.merch@petalsandcompany.in",
        password: "AtelierMfa2026",
      })
    ).rejects.toBeInstanceOf(PetalsApiError);

    await expect(
      client.identity.loginUnified({
        identifier: "rohan.former@petalsandcompany.in",
        password: "AtelierMfa2026",
      })
    ).rejects.toBeInstanceOf(PetalsApiError);
  });

  it("gates /admin paths in admin-proxy-gate without exposing /admin/login", () => {
    expect(
      resolveAdminProxyAction({
        pathname: "/admin/login",
        locale: "en",
      })
    ).toEqual({ type: "REDIRECT", destination: "/en/login" });

    expect(
      resolveAdminProxyAction({
        pathname: "/admin/owner/finance",
        locale: "hi",
      })
    ).toEqual({ type: "REDIRECT", destination: "/hi/login" });

    expect(
      resolveAdminProxyAction({
        pathname: "/admin",
        locale: "en",
        rawStaffCookie: "OWNER%3Aaaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa001",
      })
    ).toEqual({ type: "REDIRECT", destination: "/admin/owner/finance" });

    expect(
      resolveAdminProxyAction({
        pathname: "/admin/owner/finance",
        locale: "en",
        rawStaffCookie: "OWNER%3Aaaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaa001",
      })
    ).toEqual({ type: "ALLOW" });
  });

  it("serves all 7 bilingual categories with real products and preserves legacy slug aliases", async () => {
    const client = createMockApiClient();

    for (const product of SEED_PRODUCTS_EN) {
      expect(() => ProductDetailSchema.parse(product)).not.toThrow();
    }

    const categoriesEn = await client.catalog.getCategories("en");
    const categoriesHi = await client.catalog.getCategories("hi");
    expect(categoriesEn).toHaveLength(10);
    expect(categoriesHi).toHaveLength(10);

    const expectedSlugs = [
      "3-pcs-kurti-set",
      "2-pcs-kurti-set",
      "indo-western",
      "co-ord-set",
      "kaftan",
      "festive-party-wear",
      "daily-wear",
      "unstitched-suit-materials",
      "casual-wear",
      "gowns-and-dresses",
    ];
    expect(categoriesEn.map((c) => c.slug)).toEqual(expectedSlugs);
    for (const cat of categoriesEn) {
      CategorySchema.parse(cat);
      const res = await client.catalog.searchCatalog({
        locale: "en",
        category: cat.slug,
      });
      expect(res.items.length).toBeGreaterThanOrEqual(1);
    }

    // Legacy alias continuity
    const legacySuitRes = await client.catalog.searchCatalog({
      locale: "en",
      category: "suit-sets",
    });
    expect(legacySuitRes.items.length).toBeGreaterThanOrEqual(1);
  });

  it("validates SiteConfigDTO defaults, image upload MIME/size caps, and site:manage RBAC", async () => {
    const defaultCfg = SiteConfigSchema.parse(getDefaultSiteConfig());
    expect(defaultCfg.hero_desktop_url).toBe("/images/hero-lineup.jpg");
    expect(defaultCfg.announcement_enabled).toBe(false);
    expect(defaultCfg.nav_items.some((n) => n.has_mega_menu)).toBe(true);

    expect(
      validateImageFileMetadata({
        name: "kurta.webp",
        type: "image/webp",
        size: 120_000,
      }).valid
    ).toBe(true);

    expect(
      validateImageFileMetadata({
        name: "evil.html",
        type: "text/html",
        size: 1200,
      }).valid
    ).toBe(false);

    expect(
      validateImageFileMetadata(
        {
          name: "logo.svg",
          type: "image/svg+xml",
          size: 2048,
        },
        false
      ).valid
    ).toBe(false);

    expect(
      validateImageFileMetadata(
        {
          name: "logo.svg",
          type: "image/svg+xml",
          size: 2048,
        },
        true
      ).valid
    ).toBe(true);

    const aarav = SEED_STAFF_USERS.find(
      (s) => s.email === "aarav.ops@petalsandcompany.in"
    )!;
    expect(canPublishDirectly(SEED_STAFF_OWNER, "site:manage")).toBe(true);
    expect(canPublishDirectly(aarav, "site:manage")).toBe(false);
  });
});
