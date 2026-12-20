export const dynamic = "force-dynamic";

/** Liveness probe for hosting and CI smoke tests. Reveals nothing about the environment. */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
