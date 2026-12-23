import type { AreaKey } from "@/lib/nav";

/** Where a saved notification points, per area. */
export function notificationHref(
  area: AreaKey,
  entityType: string | null,
  entityId: string | null,
): string {
  const base = `/${area}`;
  if (!entityType || !entityId) return base;
  if (area === "portal") {
    if (entityType === "service_request") return `${base}/requests/${entityId}`;
    if (entityType === "invoice") return `${base}/invoices/${entityId}`;
    if (entityType === "change_order") return `${base}/change-orders/${entityId}`;
    return `${base}/bookings`;
  }
  if (area === "work") {
    return entityType === "job" ? `${base}/jobs/${entityId}` : base;
  }
  const seg: Record<string, string> = {
    service_request: "requests",
    invoice: "invoices",
    change_order: "change-orders",
    job: "jobs",
  };
  return seg[entityType] ? `${base}/${seg[entityType]}/${entityId}` : base;
}
