import type { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/lobby", "/account", "/episodes"],
      },
    ],
    sitemap: "https://clawcast.dev/sitemap.xml",
  }
}
