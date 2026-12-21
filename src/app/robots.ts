import type { MetadataRoute } from "next";

// The shop and product pages may be indexed; payment pages and tracking pages may not.
// /admin is left out on purpose: listing it here would tell everyone it exists. Admin pages answer
// 404 to the public and carry noindex themselves.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/pay", "/track", "/api", "/cart", "/checkout"] }],
  };
}
