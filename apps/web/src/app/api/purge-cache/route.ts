// Asks the LiteSpeed web server in front of the app to forget every page it has stored.
// Harmless to call: it only makes the next visit to each page fetch a fresh copy from the app.
export const dynamic = "force-dynamic";

export function GET() {
  return new Response("Cache purge requested\n", {
    headers: { "cache-control": "no-store", "x-litespeed-purge": "*" },
  });
}
