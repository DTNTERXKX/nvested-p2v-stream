import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PopcornSnap · Turn Casual Photos Into Playful Cinema Mini-Movies",
  description:
    "Snap a few casual photos of your pet, partner, or family, approve every frame first, and pop out a fun cinema mini-movie with orchestral sound. An NVESTED REALITY LLC product."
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
