import { describe, expect, it } from "vitest";
import {
  BannerSchema,
  ExcelImportJobSchema,
  OwnerFinanceSummarySchema,
  ReturnDossierSchema,
} from "@/contracts";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { isPriceInGstCliff } from "@/lib/gst";
import { PetalsApiError } from "@/services/api/http-client";
import { SEED_STAFF_USERS } from "@/services/mocks/fixtures/admin.fixtures";
import {
  SEED_CUSTOMER,
  SEED_ORDERS,
} from "@/services/mocks/fixtures/customer-orders-returns.fixtures";
import { createBlankProductDraft } from "@/components/admin/studio/StudioLabels";
import { createMockApiClient } from "@/services/mocks/mock-client";

const VALID_TOTP = "123456";

describe("Step 8 Admin RBAC, Visual Studio, Excel Importer, Return Dossier & Governance", () => {
  it("enforces login approval_status blocks and restricts OWNER-only endpoints from employees", async () => {
    const client = createMockApiClient();
    const pendingStaff = SEED_STAFF_USERS[2]!; // PRIYA (PENDING_APPROVAL)
    const suspendedStaff = SEED_STAFF_USERS[3]!; // ROHAN (SUSPENDED)
    const restrictedEmployee = SEED_STAFF_USERS[4]!; // MEERA (APPROVED, [])

    await expect(
      client.admin.loginStaff({
        email: pendingStaff.email,
        password: "demo",
        totp_code: VALID_TOTP,
      })
    ).rejects.toBeInstanceOf(PetalsApiError);

    await expect(
      client.admin.loginStaff({
        email: suspendedStaff.email,
        password: "demo",
        totp_code: VALID_TOTP,
      })
    ).rejects.toBeInstanceOf(PetalsApiError);

    const loggedInEmployee = await client.admin.loginStaff({
      email: restrictedEmployee.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    expect(loggedInEmployee.role).toBe("EMPLOYEE");
    expect(canPublishDirectly(loggedInEmployee, "pricing:publish")).toBe(false);
    expect(canPublishDirectly(loggedInEmployee, "finance:read")).toBe(false);

    await expect(client.admin.getOwnerFinanceSummary()).rejects.toMatchObject({
      status: 403,
    });
    await expect(client.admin.listStaffUsers()).rejects.toMatchObject({
      status: 403,
    });
  });

  it("flips Studio from Proposal to Live Publish when Owner toggles employee permissions and updates live catalog/banners", async () => {
    const client = createMockApiClient();
    const owner = SEED_STAFF_USERS[0]!;
    const meera = SEED_STAFF_USERS[4]!;

    // 1. Restricted employee submits banner edit -> PROPOSAL_SUBMITTED
    await client.admin.loginStaff({
      email: meera.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    const liveBannersBefore = await client.catalog.getBanners("en");
    const heroBanner = liveBannersBefore.find(
      (b) => b.placement === "HOME_HERO"
    )!;
    const proposedBanner = BannerSchema.parse({
      ...heroBanner,
      title: "Chanderi Twilight Edit (Proposed)",
    });

    const proposalRes = await client.admin.executeStudioAction({
      permission: "banners:publish",
      entity_type: "BANNER",
      entity_id: heroBanner.id,
      title: "Update Hero Headline",
      payload: { banner: proposedBanner },
    });
    expect(proposalRes.mode).toBe("PROPOSAL_SUBMITTED");
    expect(proposalRes.proposal?.status).toBe("PENDING_REVIEW");

    // 2. Owner logs in, reviews & publishes proposal, and grants Meera banners:publish + pricing:publish
    await client.admin.loginStaff({
      email: owner.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    const reviewed = await client.admin.reviewStudioProposal(
      proposalRes.proposal!.id,
      { decision: "APPROVED_PUBLISHED", review_notes: "Approved festive hero." }
    );
    expect(reviewed.status).toBe("APPROVED_PUBLISHED");

    const liveBannersAfterApproval = await client.catalog.getBanners("en");
    expect(
      liveBannersAfterApproval.find((b) => b.id === heroBanner.id)?.title
    ).toBe("Chanderi Twilight Edit (Proposed)");

    const updatedMeera = await client.admin.updateStaffPermissions(meera.id, {
      permissions_json: ["banners:publish", "pricing:publish"],
    });
    expect(canPublishDirectly(updatedMeera, "banners:publish")).toBe(true);
    expect(canPublishDirectly(updatedMeera, "pricing:publish")).toBe(true);

    // 3. Meera logs back in and directly publishes a GST-cliff-flagged price update
    await client.admin.loginStaff({
      email: meera.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    expect(isPriceInGstCliff(275000, false)).toBe(true);
    expect(isPriceInGstCliff(275000, true)).toBe(false);

    const directPriceRes = await client.admin.executeStudioAction({
      permission: "pricing:publish",
      entity_type: "VARIANT_PRICE",
      title: "Test GST Cliff Live Pricing",
      payload: {
        sku_code: "SKD26AW0142-RNI-34M",
        mrp_paise: 349900,
        selling_price_paise: 275000,
      },
    });
    expect(directPriceRes.mode).toBe("PUBLISHED_LIVE");
    expect(directPriceRes.price_history_entry?.selling_price_paise).toBe(
      275000
    );
  });

  it("runs Excel dry-run with GST cliff warning, commits PENDING_OWNER_APPROVAL, and lets Owner approve", async () => {
    const client = createMockApiClient();
    const restrictedEmployee = SEED_STAFF_USERS[4]!;
    const owner = SEED_STAFF_USERS[0]!;

    await client.admin.loginStaff({
      email: restrictedEmployee.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });

    const dryRun = ExcelImportJobSchema.parse(
      await client.admin.runExcelImport({
        filename: "aw26_batch.xlsx",
        mode: "DRY_RUN",
      })
    );
    expect(dryRun.gst_cliff_warnings).toBeGreaterThanOrEqual(1);

    const committed = ExcelImportJobSchema.parse(
      await client.admin.runExcelImport({
        filename: "aw26_batch.xlsx",
        mode: "COMMIT",
      })
    );
    expect(committed.status).toBe("PENDING_OWNER_APPROVAL");

    await client.admin.loginStaff({
      email: owner.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    const approvedJob = await client.admin.reviewExcelImportJob(committed.id, {
      decision: "COMPLETED",
    });
    expect(approvedJob.status).toBe("COMPLETED");
  });

  it("bridges Step 7 returns & escalated care chats live into Step 8 Employee workbenches and outbound logs", async () => {
    const client = createMockApiClient();

    // Shopper submits a new return request (Step 7)
    const eligibleOrder = SEED_ORDERS[0]!;
    const eligibleItem = eligibleOrder.items[0]!;
    const elig = await client.ordersReturns.validateReturnEligibility({
      order_id: eligibleOrder.id,
      order_item_id: eligibleItem.id,
    });
    expect(elig.eligible).toBe(true);

    const createdReturn = await client.ordersReturns.createReturnRequest({
      order_id: eligibleOrder.id,
      order_item_id: eligibleItem.id,
      request_type: "SIZE_EXCHANGE",
      reason_code: "SIZE_ISSUE",
      customer_note: "Need next size up",
      exchange_variant_id: eligibleOrder.items[0]!.variant_id,
      tc_document_id: elig.tc_document!.id,
      tc_accepted: true,
      proof_photo_keys: ["front.jpg", "tag.jpg"],
    });

    // Shopper escalates support chat (Step 7)
    const escalated = await client.care.escalateConversation({
      locale: "en",
      account_code: SEED_CUSTOMER.account_code,
      reason: "Damaged box stitching on delivery",
      transcript_json: [
        {
          sender: "CUSTOMER",
          message: "My kurta box arrived torn.",
          created_at: new Date().toISOString(),
        },
      ],
      ai_tool_audit_json: [
        {
          tool_name: "escalate_to_employee",
          input_summary: "Damaged parcel inquiry",
          timestamp: new Date().toISOString(),
        },
      ],
    });

    // Approved Senior Employee inspects return dossier & approves + replies to escalated chat (Step 8)
    const seniorEmployee = SEED_STAFF_USERS[1]!; // AARAV (returns:validate = true)
    await client.admin.loginStaff({
      email: seniorEmployee.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });

    const returnsQueue = await client.admin.listReturnsAdmin();
    expect(returnsQueue.some((r) => r.id === createdReturn.id)).toBe(true);

    const dossier = ReturnDossierSchema.parse(
      await client.admin.getReturnDossier(createdReturn.id)
    );
    expect(dossier.risk_summary.account_code).toBe(SEED_CUSTOMER.account_code);

    const reviewedDossier = await client.admin.submitReturnDecision(
      createdReturn.id,
      {
        decision: "APPROVED",
        proof_quality_verdict: "VALID",
        review_notes: "Tag barcode clear and eligible for hand-in-hand swap.",
        dispatch_notification: true,
        book_reverse_carrier: "SHADOWFAX",
      }
    );
    expect(reviewedDossier.return_request.rma_status).toBe(
      "APPROVED_PICKUP_SCHEDULED"
    );

    const resolvedChat = await client.admin.replySupportConversation(
      escalated.id,
      {
        reply_message: "Replacement courier dispatch scheduled for tomorrow.",
        dispatch_channel: "WHATSAPP",
        resolve: true,
      }
    );
    expect(resolvedChat.status).toBe("RESOLVED");

    const outboundLogs = await client.admin.listOutboundMessageLogs();
    expect(
      outboundLogs.some((l) => l.template_key === "RETURN_APPROVED_PICKUP")
    ).toBe(true);
    expect(
      outboundLogs.some((l) => l.template_key === "CARE_SPECIALIST_REPLY")
    ).toBe(true);

    // Owner verifies finance summary schema
    await client.admin.loginStaff({
      email: SEED_STAFF_USERS[0]!.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });
    const finance = OwnerFinanceSummarySchema.parse(
      await client.admin.getOwnerFinanceSummary()
    );
    expect(finance.gross_gmv_paise).toBeGreaterThan(0);
  });

  it("publishes a brand-new custom product from Studio and retrieves it via getProductBySlug in en and hi with case-insensitive normalized slug", async () => {
    const client = createMockApiClient();
    const owner = SEED_STAFF_USERS[0]!;
    await client.admin.loginStaff({
      email: owner.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });

    const customDraft = createBlankProductDraft();
    customDraft.title = "Jaipur Crimson Bandhej Pure Silk Suit Set";
    customDraft.slug = "  Jaipur Crimson Bandhej Pure Silk Suit Set!  ";

    const res = await client.admin.executeStudioAction({
      permission: "catalog:publish",
      entity_type: "PRODUCT",
      entity_id: customDraft.id,
      title: `${customDraft.style_code}: ${customDraft.title}`,
      payload: { product: customDraft },
    });
    expect(res.mode).toBe("PUBLISHED_LIVE");

    const expectedSlug = "jaipur-crimson-bandhej-pure-silk-suit-set";
    const foundEn = await client.catalog.getProductBySlug(expectedSlug, "en");
    const foundHi = await client.catalog.getProductBySlug(expectedSlug, "hi");
    const foundUpper = await client.catalog.getProductBySlug(
      expectedSlug.toUpperCase(),
      "en"
    );

    expect(foundEn).not.toBeNull();
    expect(foundEn?.slug).toBe(expectedSlug);
    expect(foundEn?.title).toBe("Jaipur Crimson Bandhej Pure Silk Suit Set");
    expect(foundHi).not.toBeNull();
    expect(foundHi?.title).toBe("Jaipur Crimson Bandhej Pure Silk Suit Set");
    expect(foundUpper?.id).toBe(customDraft.id);

    const searchRes = await client.catalog.searchCatalog({
      locale: "en",
      per_page: 24,
    });
    expect(searchRes.items.some((item) => item.slug === expectedSlug)).toBe(
      true
    );
  });
});
