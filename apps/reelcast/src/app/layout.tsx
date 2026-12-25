import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://popcornsnap-prod.onrender.com"),
  title: "PopcornSnap · Snap a Photo, Pop Out a Movie",
  description:
    "Drop a few phone photos of your pet, partner, or weekend crew, approve every still frame first, and pop out a short cinema movie with a real score. An NVESTED REALITY LLC product.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    shortcut: "/brand/favicon.svg",
    apple: "/brand/apple-touch-icon.png"
  },
  openGraph: {
    title: "PopcornSnap · Snap a Photo, Pop Out a Movie",
    description:
      "Drop a casual photo, approve every frame first, and pop out a short cinema movie.",
    images: [{ url: "/brand/popcornsnap-og.png", width: 1200, height: 630, alt: "PopcornSnap" }]
  }
};

function sanitizePixelId(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  return /^[A-Za-z0-9_-]{4,40}$/.test(trimmed) ? trimmed : null;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = sanitizePixelId(process.env.NEXT_PUBLIC_GA_ID);
  const metaPixelId = sanitizePixelId(process.env.NEXT_PUBLIC_META_PIXEL_ID);

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Fraunces:ital,opsz,wght@1,9..144,600;1,9..144,700&family=IBM+Plex+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        {children}

        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ps-ga4" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}', { send_page_view: true });`}
            </Script>
          </>
        )}

        {metaPixelId && (
          <Script id="ps-meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${metaPixelId}');
fbq('track', 'PageView');`}
          </Script>
        )}
      </body>
    </html>
  );
}
