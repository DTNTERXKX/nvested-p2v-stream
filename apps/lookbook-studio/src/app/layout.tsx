import type { Metadata } from "next";
import "./globals.css";
import AnalyticsScripts from "../components/AnalyticsScripts";

export const metadata: Metadata = {
  metadataBase: new URL("https://runwayloom-prod.onrender.com"),
  title: "RunwayLoom · Editorial Fashion & E-Commerce Cinema Studio",
  description:
    "Weave flat-lay garments and lookbook photos into Vogue-grade editorial films, 3-hook paid social ad matrices, and broadcast-mixed campaigns. An NVESTED REALITY LLC product.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: "/brand/favicon.svg",
    apple: "/brand/apple-touch-icon.png"
  },
  openGraph: {
    title: "RunwayLoom · Editorial Fashion & E-Commerce Cinema Studio",
    description:
      "Weave garment flat-lays into runway cinema & 3-hook paid social ad films.",
    images: [{ url: "/brand/runwayloom-og.png", width: 1200, height: 630, alt: "RunwayLoom" }]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <AnalyticsScripts />
        {children}
      </body>
    </html>
  );
}
