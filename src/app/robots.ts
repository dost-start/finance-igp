import type { MetadataRoute } from "next";

// The shop and product pages may be indexed; the back office, payment pages and tracking pages may not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/pay", "/track", "/api", "/cart", "/checkout"] }],
  };
}
