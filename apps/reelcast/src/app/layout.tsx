import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://popcornsnap-prod.onrender.com"),
  title: "PopcornSnap · Turn Casual Photos Into Playful Cinema Mini-Movies",
  description:
    "Snap a few casual photos of your pet, partner, or family, approve every frame first, and pop out a fun cinema mini-movie with orchestral sound. An NVESTED REALITY LLC product.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: "/brand/favicon.svg",
    apple: "/brand/apple-touch-icon.png"
  },
  openGraph: {
    title: "PopcornSnap · Turn Casual Photos Into Playful Cinema Mini-Movies",
    description:
      "Snap a casual photo, approve every frame first, and pop out a cinema mini-movie.",
    images: [{ url: "/brand/popcornsnap-og.png", width: 1200, height: 630, alt: "PopcornSnap" }]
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
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
