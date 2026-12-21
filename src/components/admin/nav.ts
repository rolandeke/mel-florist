import type { Permission } from "@/lib/auth/permissions";

export interface AdminNavItem {
  href: string;
  label: string;
  icon:
    | "home"
    | "orders"
    | "products"
    | "inventory"
    | "customers"
    | "reports"
    | "settings"
    | "payments"
    | "delivery"
    | "reviews"
    | "journal"
    | "promo"
    | "requests"
    | "audit"
    | "demo"
    | "refund"
    | "tags";
  permission: Permission;
  demoOnly?: boolean;
}

export const ADMIN_NAV: { group: string; items: AdminNavItem[] }[] = [
  {
    group: "Today",
    items: [
      { href: "/admin", label: "Overview", icon: "home", permission: "dashboard.view" },
      { href: "/admin/orders", label: "Orders", icon: "orders", permission: "orders.view" },
      {
        href: "/admin/custom-orders",
        label: "Custom requests",
        icon: "requests",
        permission: "requests.manage",
      },
      {
        href: "/admin/deliveries",
        label: "Deliveries",
        icon: "delivery",
        permission: "deliveries.manage",
      },
    ],
  },
  {
    group: "Money",
    items: [
      { href: "/admin/payments", label: "Payments", icon: "payments", permission: "payments.view" },
      { href: "/admin/refunds", label: "Refunds", icon: "refund", permission: "refunds.manage" },
      { href: "/admin/reports", label: "Reports", icon: "reports", permission: "reports.view" },
    ],
  },
  {
    group: "Catalogue",
    items: [
      {
        href: "/admin/products",
        label: "Products",
        icon: "products",
        permission: "catalogue.manage",
      },
      {
        href: "/admin/categories",
        label: "Categories",
        icon: "tags",
        permission: "catalogue.manage",
      },
      {
        href: "/admin/occasions",
        label: "Occasions",
        icon: "tags",
        permission: "catalogue.manage",
      },
      { href: "/admin/flowers", label: "Flowers", icon: "tags", permission: "catalogue.manage" },
      { href: "/admin/extras", label: "Extras", icon: "tags", permission: "catalogue.manage" },
      {
        href: "/admin/tributes",
        label: "Funeral tributes",
        icon: "tags",
        permission: "catalogue.manage",
      },
      {
        href: "/admin/inventory",
        label: "Inventory",
        icon: "inventory",
        permission: "inventory.manage",
      },
    ],
  },
  {
    group: "Customers & content",
    items: [
      {
        href: "/admin/customers",
        label: "Customers",
        icon: "customers",
        permission: "customers.view",
      },
      { href: "/admin/reviews", label: "Reviews", icon: "reviews", permission: "reviews.moderate" },
      {
        href: "/admin/promotions",
        label: "Promotions",
        icon: "promo",
        permission: "promotions.manage",
      },
      { href: "/admin/journal", label: "Journal", icon: "journal", permission: "content.manage" },
    ],
  },
  {
    group: "Shop",
    items: [
      {
        href: "/admin/settings",
        label: "Settings",
        icon: "settings",
        permission: "settings.manage",
      },
      { href: "/admin/audit-logs", label: "Audit log", icon: "audit", permission: "audit.view" },
      {
        href: "/admin/demo",
        label: "Demo controls",
        icon: "demo",
        permission: "demo.control",
        demoOnly: true,
      },
    ],
  },
];
