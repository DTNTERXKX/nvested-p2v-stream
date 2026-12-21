import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RunwayLoom · Editorial Fashion & E-Commerce Cinema Studio",
  description:
    "Weave flat-lay garments and lookbook photos into Vogue-grade editorial films, 3-hook paid social ad matrices, and broadcast-mixed campaigns. An NVESTED REALITY LLC product."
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
      <body>{children}</body>
    </html>
  );
}
