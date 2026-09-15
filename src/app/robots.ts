import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/judge",
        "/invigilator",
        "/teamleader",
        "/prize-team",
        "/checkin",
        "/api/",
        "/auth/",
        "/login/",
      ],
    },
    sitemap: "https://cognizium.in/sitemap.xml",
  };
}
