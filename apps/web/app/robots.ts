import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.APP_URL ?? "https://wf.vinceai.co.uk";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing", "/privacy", "/terms", "/login", "/signup"],
        disallow: ["/api/", "/dashboard", "/employees", "/workers", "/duties", "/timesheets", "/leave", "/announcements", "/settings", "/subscription", "/payslips"]
      }
    ],
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
