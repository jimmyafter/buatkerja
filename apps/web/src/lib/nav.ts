/** Navigation per area. One source for sidebar and mobile bar. Roles are enforced by the database; hiding links is only convenience. */
export type AreaKey = "portal" | "admin" | "work";
export type NavItem = {
  href: string;
  label: string;
  icon: string;
  description: string;
  /** Shown on the phone's bottom bar. Others go under "More". */
  bottom?: boolean;
};

export const AREAS: Record<
  AreaKey,
  { title: string; subtitle: string; items: NavItem[] }
> = {
  portal: {
    title: "My account",
    subtitle: "Track your repair requests, quotations and bookings.",
    items: [
      {
        href: "/portal",
        bottom: true,
        label: "Home",
        icon: "layout",
        description: "Overview of your account",
      },
      {
        href: "/portal/requests",
        bottom: true,
        label: "Requests",
        icon: "inbox",
        description: "Your service requests",
      },
      {
        href: "/portal/quotations",
        bottom: true,
        label: "Quotations",
        icon: "file",
        description: "Review and approve quotations",
      },
      {
        href: "/portal/bookings",
        label: "Bookings",
        icon: "calendar",
        description: "Scheduled visits",
      },
      {
        href: "/portal/change-orders",
        label: "Extra work",
        icon: "clipboard",
        description: "Approve extra work found on a job",
      },
      {
        href: "/portal/invoices",
        bottom: true,
        label: "Invoices",
        icon: "receipt",
        description: "Invoices and payments",
      },
      {
        href: "/portal/offers",
        label: "Offers",
        icon: "tag",
        description: "Discounts and rewards for you",
      },
      {
        href: "/portal/properties",
        label: "Properties",
        icon: "map",
        description: "Your saved addresses",
      },
      {
        href: "/portal/account",
        label: "Account",
        icon: "users",
        description: "Your account details",
      },
      {
        href: "/portal/support",
        label: "Support",
        icon: "phone",
        description: "Contact the company",
      },
    ],
  },
  admin: {
    title: "Operations",
    subtitle: "Run requests, quotations, bookings and billing.",
    items: [
      {
        href: "/admin",
        label: "Home",
        icon: "layout",
        description: "Today at a glance",
      },
      {
        href: "/admin/requests",
        label: "Requests",
        icon: "inbox",
        description: "New and in-review requests",
      },
      {
        href: "/admin/quotations",
        label: "Quotations",
        icon: "file",
        description: "Draft, send and track quotations",
      },
      {
        href: "/admin/bookings",
        label: "Bookings",
        icon: "calendar",
        description: "Schedule and assign work",
      },
      {
        href: "/admin/jobs",
        label: "Jobs",
        icon: "wrench",
        description: "Progress and verification",
      },
      {
        href: "/admin/change-orders",
        label: "Extra work",
        icon: "clipboard",
        description: "Change orders raised during jobs",
      },
      {
        href: "/admin/workers",
        label: "Pros",
        icon: "users",
        description: "Employees and approved outsourced Pros",
      },
      {
        href: "/admin/invoices",
        label: "Invoices",
        icon: "receipt",
        description: "Invoices and payments",
      },
      {
        href: "/admin/campaigns",
        label: "Campaigns",
        icon: "tag",
        description: "Discounts, coupon codes and rewards",
      },
      {
        href: "/admin/reports",
        label: "Reports",
        icon: "chart",
        description: "Operational and financial reports",
      },
      {
        href: "/admin/my-jobs",
        label: "My jobs",
        icon: "clipboard",
        description: "Jobs you supervise",
      },
      {
        href: "/admin/settings",
        label: "Settings",
        icon: "settings",
        description: "Company settings",
      },
    ],
  },
  work: {
    title: "My work",
    subtitle: "Your assigned jobs and schedule.",
    items: [
      {
        href: "/work",
        label: "Jobs",
        icon: "wrench",
        description: "Jobs assigned to you",
      },
      {
        href: "/work/schedule",
        label: "Schedule",
        icon: "calendar",
        description: "Your upcoming visits",
      },
      {
        href: "/work/profile",
        label: "Profile",
        icon: "users",
        description: "Your details and availability",
      },
    ],
  },
};

export function isActive(
  pathname: string,
  href: string,
  rootHrefs: string[],
): boolean {
  if (rootHrefs.includes(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
