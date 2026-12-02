import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Vince AI Workforce — UK Sponsor Licence & Workforce Compliance Software",
    template: "%s · Vince AI Workforce"
  },
  description:
    "Manage UK workforce records, UKVI sponsor licence duties, right-to-work checks and HR operations on one shared employee record.",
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
    title: "Vince AI Workforce — UK Sponsor Licence & Workforce Compliance",
    description:
      "One shared employee record across HR operations, UKVI sponsor licence compliance and regulatory change monitoring.",
    type: "website",
    images: [
      {
        url: "/brand-assets/png/vince-ai-workforce-og-image.png",
        width: 1200,
        height: 630,
        alt: "Vince AI Workforce — People and AI, working together."
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Vince AI Workforce — UK Sponsor Licence & Workforce Compliance",
    description:
      "One shared employee record across HR operations, UKVI sponsor licence compliance and regulatory change monitoring.",
    images: ["/brand-assets/png/vince-ai-workforce-og-image.png"]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className="scroll-smooth">
      <body>{children}</body>
    </html>
  );
}
