/** Which part of the site each role belongs to. The database still enforces every permission; this only steers people. */
export type AppRole =
  | "customer"
  | "worker"
  | "supervisor"
  | "ops_admin"
  | "finance_admin"
  | "super_admin";
export type Area = "portal" | "admin" | "work";

const STAFF: AppRole[] = [
  "supervisor",
  "ops_admin",
  "finance_admin",
  "super_admin",
];

export function areaForRole(role: AppRole): Area {
  if (role === "customer") return "portal";
  if (role === "worker") return "work";
  return "admin";
}

export function homeForRole(role: AppRole): string {
  return `/${areaForRole(role)}`;
}

export function isStaff(role: AppRole): boolean {
  return STAFF.includes(role);
}

export function isAppRole(value: unknown): value is AppRole {
  return (
    typeof value === "string" &&
    (["customer", "worker", ...STAFF] as string[]).includes(value)
  );
}

/** The area a URL path belongs to, or null for public pages. */
export function areaOfPath(pathname: string): Area | null {
  const first = pathname.split("/")[1];
  return first === "portal" || first === "admin" || first === "work"
    ? first
    : null;
}

export const AUTH_PATHS = ["/login", "/register", "/forgot-password"];

/** Only same-site paths are accepted as a "go back to" target, so a crafted link cannot send people elsewhere. */
export function safeNext(value: string | null | undefined): string | null {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return null;
  return value;
}

export type RouteDecision =
  | { action: "allow" }
  | { action: "redirect"; to: string };

/** Decide what to do with a request, given who (if anyone) is signed in. */
export function decideRoute(
  pathname: string,
  role: AppRole | null,
): RouteDecision {
  const area = areaOfPath(pathname);
  if (area) {
    if (!role)
      return {
        action: "redirect",
        to: `/login?next=${encodeURIComponent(pathname)}`,
      };
    if (areaForRole(role) !== area)
      return { action: "redirect", to: homeForRole(role) };
    return { action: "allow" };
  }
  if (role && AUTH_PATHS.includes(pathname))
    return { action: "redirect", to: homeForRole(role) };
  return { action: "allow" };
}
