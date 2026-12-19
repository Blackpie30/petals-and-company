import type {
  StaffPermission,
  StaffUserDTO,
  ToggleableEmployeePermission,
} from "@/contracts";

export const TOGGLEABLE_EMPLOYEE_PERMISSIONS: ReadonlyArray<{
  key: ToggleableEmployeePermission;
  label: string;
  description: string;
}> = [
  {
    key: "inventory:stock_update",
    label: "Inventory Stock Update",
    description:
      "Adjust live warehouse quantities directly with optimistic version locking.",
  },
  {
    key: "returns:validate",
    label: "Return Validation",
    description:
      "Audit customer return proofs against account_id lifetime dossiers and issue decisions.",
  },
  {
    key: "catalog:publish",
    label: "Catalog Publish",
    description:
      "Publish product copy, fabrics, and style visibility live in /admin/studio.",
  },
  {
    key: "pricing:publish",
    label: "Pricing Publish",
    description:
      "Update live variant MRP/selling prices (with GST 2.0 cliff checks & variant_price_history).",
  },
  {
    key: "banners:publish",
    label: "Banners Publish",
    description:
      "Publish announcement ribbon and seasonal campaign banners directly.",
  },
  {
    key: "homepage:publish",
    label: "Homepage Publish",
    description:
      "Publish homepage carousel slots and editorial merchandising order directly.",
  },
  {
    key: "site:manage",
    label: "Site Manager & Media",
    description:
      "Add, edit, or hide header links, categories, hero imagery, sections, and footer blocks live.",
  },
];

const OWNER_ONLY_PERMISSION_SET = new Set<StaffPermission>([
  "finance:read",
  "finance:export",
  "catalog:approve_publish",
  "catalog:delete",
  "rma:override",
  "staff:manage",
  "audit:read",
]);

const TOGGLEABLE_PERMISSION_SET = new Set<StaffPermission>(
  TOGGLEABLE_EMPLOYEE_PERMISSIONS.map((p) => p.key)
);

export function isOwnerOnlyPermission(permission: StaffPermission): boolean {
  return OWNER_ONLY_PERMISSION_SET.has(permission);
}

/**
 * Strips any OWNER-only permissions (such as finance:read) so they can never be
 * persisted into an employee's `permissions_json`.
 */
export function sanitizeEmployeePermissions(
  permissions: ReadonlyArray<StaffPermission>
): ToggleableEmployeePermission[] {
  const unique = new Set<ToggleableEmployeePermission>();
  for (const perm of permissions) {
    if (!isOwnerOnlyPermission(perm) && TOGGLEABLE_PERMISSION_SET.has(perm)) {
      unique.add(perm as ToggleableEmployeePermission);
    }
  }
  return Array.from(unique);
}

/**
 * Enforces the /admin login gate: requires BOTH approval_status === 'APPROVED'
 * AND is_active === true.
 */
export function evaluateStaffLoginAccess(staff: StaffUserDTO): {
  allowed: boolean;
  code?: "STAFF_NOT_APPROVED" | "STAFF_SUSPENDED" | "STAFF_INACTIVE";
  message?: string;
} {
  if (staff.approval_status === "PENDING_APPROVAL") {
    return {
      allowed: false,
      code: "STAFF_NOT_APPROVED",
      message:
        "Account is pending Owner approval. An Owner must approve your access in /admin/owner/staff before login.",
    };
  }
  if (staff.approval_status === "SUSPENDED") {
    return {
      allowed: false,
      code: "STAFF_SUSPENDED",
      message:
        "This staff account has been suspended by the Owner and cannot access /admin.",
    };
  }
  if (!staff.is_active) {
    return {
      allowed: false,
      code: "STAFF_INACTIVE",
      message: "This staff account is deactivated.",
    };
  }
  return { allowed: true };
}

/**
 * Determines whether a staff member can execute a Studio or Admin action directly
 * ("Publish Live") vs. routing it to Owner review ("Submit Proposal to Owner").
 */
export function canPublishDirectly(
  staff: StaffUserDTO | null | undefined,
  permission: StaffPermission
): boolean {
  if (!staff) return false;
  if (!staff.is_active || staff.approval_status !== "APPROVED") return false;
  if (staff.role === "OWNER") return true;
  if (isOwnerOnlyPermission(permission)) return false;
  return staff.permissions_json.includes(permission);
}
