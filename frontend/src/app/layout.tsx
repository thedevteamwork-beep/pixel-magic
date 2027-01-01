import type { Metadata } from "next";
import { Instrument_Serif, Inter, Space_Grotesk } from "next/font/google";
import { AuthDialogProvider } from "@/components/auth/AuthDialog";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LandingProvider } from "@/components/landing/LandingProvider";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { OutOfCreditsProvider } from "@/components/pricing/OutOfCreditsDialog";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

/** The serif for accent words in headings (`--font-editorial`). It only comes in one weight. */
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const websiteStructuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Pixel Magic",
  url: siteUrl,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Pixel Magic | AI Image & Video Studio",
    template: "%s — Pixel Magic",
  },
  description:
    "Create AI images and videos in one studio. Generate from prompts, animate stills, upscale images, build consistent AI characters, and make product ads.",
  openGraph: {
    title: "Pixel Magic | AI Image & Video Studio",
    description:
      "Create AI images and videos in one studio. Generate from prompts, animate stills, upscale images, build consistent AI characters, and make product ads.",
    type: "website",
    siteName: "Pixel Magic",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pixel Magic | AI Image & Video Studio",
    description:
      "Create AI images and videos in one studio. Generate from prompts, animate stills, upscale images, build consistent AI characters, and make product ads.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${instrumentSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-N8LDSH44" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.dataLayer = window.dataLayer || [];\n" +
              "function gtag(){dataLayer.push(arguments);}\n" +
              "gtag('js', new Date());",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteStructuredData).replace(/</g, "\\u003c") }}
        />
        <LandingProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <AuthDialogProvider>
            <OutOfCreditsProvider>
              <SiteChrome header={<Header />} footer={<Footer />}>
                {children}
              </SiteChrome>
            </OutOfCreditsProvider>
          </AuthDialogProvider>
        </LandingProvider>
      </body>
    </html>
  );
}
