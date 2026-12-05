import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

const CRM_API_URL = process.env.NEXT_PUBLIC_CRM_API_URL || "http://localhost:3001";

type WebSettings = {
  siteTitle: string;
  faviconUrl: string;
  logo: { url: string; altText: string };
};

async function getWebSettings(): Promise<WebSettings> {
  try {
    const response = await fetch(`${CRM_API_URL}/settings/public/web`, {
      cache: "no-store",
      next: { revalidate: 0 },
    });
    if (!response.ok) {
      throw new Error("Failed to fetch web settings");
    }
    return response.json();
  } catch {
    return {
      siteTitle: "Business Sky",
      faviconUrl: "",
      logo: { url: "", altText: "Business Sky" },
    };
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getWebSettings();
  const siteTitle = settings.siteTitle || "Business Sky";

  const metadataBase = new URL(process.env.NEXT_PUBLIC_CRM_API_URL || "http://localhost:3001");

  return {
    metadataBase,
    title: {
      default: `${siteTitle} - Flight Requests Made Simple`,
      template: `%s | ${siteTitle}`,
    },
    description: "Request flight quotes from trusted travel agents. Fast, free, and no obligation.",
    keywords: ["flight quotes", "travel agent", "business travel", "flight booking", "travel CRM"],
    authors: [{ name: siteTitle }],
    creator: siteTitle,
    publisher: siteTitle,
    robots: "index, follow",
    openGraph: {
      type: "website",
      locale: "en_US",
      url: "https://business-sky.com",
      siteName: siteTitle,
      title: `${siteTitle} - Flight Requests Made Simple`,
      description: "Request flight quotes from trusted travel agents. Fast, free, and no obligation.",
      images: [
        {
          url: "/og-image.svg",
          width: 1200,
          height: 630,
          alt: `${siteTitle} - Flight Requests Made Simple`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${siteTitle} - Flight Requests Made Simple`,
      description: "Request flight quotes from trusted travel agents. Fast, free, and no obligation.",
      images: ["/og-image.svg"],
    },
    verification: {
      google: "your-google-site-verification-code",
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFBFD" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1220" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getWebSettings();

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {settings.faviconUrl && (
          <link rel="icon" href={`${CRM_API_URL}${settings.faviconUrl}`} />
        )}
        {settings.logo.url && (
          <link rel="apple-touch-icon" href={`${CRM_API_URL}${settings.logo.url}`} />
        )}
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        {children}
      </body>
    </html>
  );
}