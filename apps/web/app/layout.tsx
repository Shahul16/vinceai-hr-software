import type { Metadata } from "next";
import "./globals.css";

const APP_URL = process.env.APP_URL ?? "https://wf.vinceai.co.uk";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  alternates: {
    canonical: "/"
  },
  title: {
    default: "Vince AI Workforce — UK Sponsor Duty & HR Record Platform",
    template: "%s · Vince AI Workforce"
  },
  description:
    "Synchronise UK HR changes, Right-to-Work statutory excuses, and 10-day / 20-day Home Office SMS reporting deadlines from one Appendix D employee ledger. A product of VINCE AI LTD.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand-assets/svg/favicon.svg", type: "image/svg+xml" },
      { url: "/brand-assets/png/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand-assets/png/favicon-16.png", sizes: "16x16", type: "image/png" }
    ],
    apple: [{ url: "/brand-assets/png/apple-touch-icon.png", sizes: "180x180" }]
  },
  openGraph: {
    siteName: "Vince AI Workforce",
    url: APP_URL,
    title: "Vince AI Workforce — UK Sponsor Duty & HR Record Platform",
    description:
      "Unite Right-to-Work checks, Appendix D files, and UK 4-nation SMS duty tracking on one employee record. Part of VINCE AI LTD (vinceai.co.uk).",
    type: "website",
    locale: "en_GB",
    images: [
      {
        url: "/brand-assets/png/vince-ai-workforce-og-image.png",
        width: 1200,
        height: 630,
        alt: "Vince AI Workforce — Part of VINCE AI LTD"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Vince AI Workforce — UK Sponsor Duty & HR Record Platform",
    description:
      "Unite Right-to-Work checks, Appendix D files, and UK 4-nation SMS duty tracking from £24/mo ex-VAT.",
    images: ["/brand-assets/png/vince-ai-workforce-og-image.png"]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Vince AI Workforce",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: APP_URL,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "GBP",
      lowPrice: "24.00",
      highPrice: "69.00"
    },
    publisher: {
      "@type": "Organization",
      name: "VINCE AI LTD",
      url: "https://www.vinceai.co.uk",
      sameAs: ["https://www.linkedin.com/company/vinceai"],
      email: "support@vinceai.co.uk"
    }
  };

  return (
    <html lang="en-GB" className="scroll-smooth">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {children}
      </body>
    </html>
  );
}
