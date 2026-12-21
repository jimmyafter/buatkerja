import { readFileSync } from "node:fs";
import { join } from "node:path";

// Never cached. Shows which build the running server process was started from, and for how long it has been up,
// so "did the app restart after the deploy?" can be answered by opening /api/version.
export const dynamic = "force-dynamic";

function buildId(): string {
  try {
    return readFileSync(
      join(process.cwd(), "apps/web/.next/BUILD_ID"),
      "utf8",
    ).trim();
  } catch {
    try {
      return readFileSync(join(process.cwd(), ".next/BUILD_ID"), "utf8").trim();
    } catch {
      return "unknown";
    }
  }
}

export function GET() {
  return Response.json(
    {
      buildOnDisk: buildId(),
      processUptimeSeconds: Math.round(process.uptime()),
      processStartedAt: new Date(
        Date.now() - process.uptime() * 1000,
      ).toISOString(),
      now: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
