import type { MetadataRoute } from "next";

/** Only the public landing page is indexable; every app area is behind sign-in. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/portal", "/admin", "/work", "/api"] }] };
}
