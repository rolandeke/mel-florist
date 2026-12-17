export type Role = "owner" | "admin" | "staff" | "customer";

export const PERMISSIONS = [
  "dashboard.view",
  "orders.view",
  "orders.update",
  "orders.cancel",
  "payments.view",
  "payments.record_offline",
  "refunds.manage",
  "catalogue.manage",
  "inventory.manage",
  "requests.manage",
  "customers.view",
  "deliveries.manage",
  "reviews.moderate",
  "content.manage",
  "promotions.manage",
  "reports.view",
  "settings.manage",
  "settings.payments",
  "audit.view",
  "demo.control",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const STAFF: Permission[] = [
  "dashboard.view",
  "orders.view",
  "orders.update",
  "payments.view",
  "inventory.manage",
  "requests.manage",
  "customers.view",
  "deliveries.manage",
];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  // Admins run the shop day to day but cannot change the payment policy.
  admin: PERMISSIONS.filter((p) => p !== "settings.payments"),
  staff: STAFF,
  customer: [],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return role ? ROLE_PERMISSIONS[role].includes(permission) : false;
}

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === "owner" || role === "admin" || role === "staff";
}
