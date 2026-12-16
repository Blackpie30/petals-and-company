import { describe, expect, it } from "vitest";
import { StaffUserSchema } from "@/contracts";
import {
  canPublishDirectly,
  evaluateStaffLoginAccess,
  sanitizeEmployeePermissions,
} from "../admin-rbac";
import { createMockApiClient } from "@/services/mocks/mock-client";
import { PetalsApiError } from "@/services/api/http-client";
import { SEED_STAFF_USERS } from "@/services/mocks/fixtures/admin.fixtures";

describe("Owner-Approved Per-Employee RBAC & Studio Gate", () => {
  it("validates all seeded staff users against StaffUserSchema", () => {
    for (const staff of SEED_STAFF_USERS) {
      expect(() => StaffUserSchema.parse(staff)).not.toThrow();
    }
  });

  it("blocks login unless approval_status === APPROVED and is_active === true", async () => {
    const mock = createMockApiClient();

    await expect(
      mock.admin.loginStaff({
        email: "priya.merch@petalsandcompany.in",
        password: "Password#1",
        totp_code: "123456",
      })
    ).rejects.toBeInstanceOf(PetalsApiError);

    await expect(
      mock.admin.loginStaff({
        email: "rohan.former@petalsandcompany.in",
        password: "Password#1",
        totp_code: "123456",
      })
    ).rejects.toBeInstanceOf(PetalsApiError);

    const aarav = await mock.admin.loginStaff({
      email: "aarav.ops@petalsandcompany.in",
      password: "Password#1",
      totp_code: "123456",
    });
    expect(aarav.approval_status).toBe("APPROVED");
    expect(aarav.is_active).toBe(true);
  });

  it("evaluates canPublishDirectly and strips OWNER-only finance:read from employees", () => {
    const owner = SEED_STAFF_USERS[0]!;
    const aarav = SEED_STAFF_USERS[1]!;
    const priya = SEED_STAFF_USERS[2]!;

    expect(canPublishDirectly(owner, "finance:read")).toBe(true);
    expect(canPublishDirectly(owner, "pricing:publish")).toBe(true);

    expect(canPublishDirectly(aarav, "catalog:publish")).toBe(true);
    expect(canPublishDirectly(aarav, "pricing:publish")).toBe(false);
    expect(canPublishDirectly(aarav, "finance:read")).toBe(false);

    expect(canPublishDirectly(priya, "catalog:publish")).toBe(false);
    expect(evaluateStaffLoginAccess(priya).allowed).toBe(false);

    const sanitized = sanitizeEmployeePermissions([
      "catalog:publish",
      "finance:read",
      "staff:manage",
      "pricing:publish",
    ]);
    expect(sanitized).toEqual(["catalog:publish", "pricing:publish"]);
  });

  it("routes Studio actions to Publish Live when ON and Submit Proposal when OFF", async () => {
    const mock = createMockApiClient();

    // 1. Owner approves Priya and toggles pricing:publish ON for Aarav
    const priyaApproved = await mock.admin.updateStaffApproval(
      SEED_STAFF_USERS[2]!.id,
      { approval_status: "APPROVED", is_active: true }
    );
    expect(priyaApproved.approval_status).toBe("APPROVED");
    expect(priyaApproved.approved_by_owner_id).toBe(SEED_STAFF_USERS[0]!.id);
    expect(priyaApproved.approved_at).not.toBeNull();

    const aaravUpdated = await mock.admin.updateStaffPermissions(
      SEED_STAFF_USERS[1]!.id,
      {
        permissions_json: [
          "inventory:stock_update",
          "returns:validate",
          "catalog:publish",
          "pricing:publish",
        ],
      }
    );
    expect(aaravUpdated.permissions_updated_at).not.toBeNull();

    // 2. Sign in as Aarav (Employee)
    await mock.admin.loginStaff({
      email: "aarav.ops@petalsandcompany.in",
      password: "Password#1",
      totp_code: "654321",
    });

    // Employee strictly blocked from finance:read and /admin/owner/staff mutations
    await expect(mock.admin.getOwnerFinanceSummary()).rejects.toBeInstanceOf(
      PetalsApiError
    );
    await expect(mock.admin.listStaffUsers()).rejects.toBeInstanceOf(
      PetalsApiError
    );

    // pricing:publish is ON -> Publish Live + writes audit log & variant_price_history
    const liveRes = await mock.admin.executeStudioAction({
      permission: "pricing:publish",
      entity_type: "VARIANT_PRICE",
      title: "Adjust SKD26AW0142-RNI-34M price",
      payload: {
        sku_code: "SKD26AW0142-RNI-34M",
        mrp_paise: 549900,
        selling_price_paise: 479900,
      },
    });
    expect(liveRes.mode).toBe("PUBLISHED_LIVE");
    expect(liveRes.audit_log?.action).toBe("DIRECT_PUBLISH_LIVE");
    expect(liveRes.price_history_entry?.selling_price_paise).toBe(479900);

    // banners:publish is OFF -> Submit Proposal to Owner
    const propRes = await mock.admin.executeStudioAction({
      permission: "banners:publish",
      entity_type: "BANNER",
      title: "Festive Ribbon Update",
      payload: { banner_text: "Festive Drop Live" },
    });
    expect(propRes.mode).toBe("PROPOSAL_SUBMITTED");
    expect(propRes.proposal?.status).toBe("PENDING_REVIEW");
  });
});
