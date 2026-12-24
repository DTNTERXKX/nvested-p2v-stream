import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const displayFont = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display"
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://casualmemories.com"),
  title: "CasualMemories · Turn One Family Photo Into an Animated Keepsake Movie",
  description:
    "Upload a casual phone photo of your family or kids and turn it into a 3D or 2D animated Christmas or bedtime keepsake movie and printable storybook. An NVESTED REALITY LLC product.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: "/brand/favicon.svg",
    apple: "/brand/apple-touch-icon.png"
  },
  openGraph: {
    title: "CasualMemories · Turn One Family Photo Into an Animated Keepsake Movie",
    description:
      "Turn casual family photos into a 3-to-5 minute animated keepsake movie and printable storybook.",
    images: [{ url: "/brand/casualmemories-og.png", width: 1200, height: 320, alt: "CasualMemories" }]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
