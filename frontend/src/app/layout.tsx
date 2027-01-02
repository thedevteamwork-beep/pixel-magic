import type { Metadata } from "next";
import { Instrument_Serif, Inter, Space_Grotesk } from "next/font/google";
import { AuthDialogProvider } from "@/components/auth/AuthDialog";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LandingProvider } from "@/components/landing/LandingProvider";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { OutOfCreditsProvider } from "@/components/pricing/OutOfCreditsDialog";
import { HOME_TITLE, isIndexableDeploy, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/metadata";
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
const siteOrigin = new URL(siteUrl).origin;

/** Who makes the site and what it is, for search engines. Keep it true to what the pages show. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteOrigin}/#organization`,
      name: SITE_NAME,
      url: `${siteOrigin}/`,
      logo: `${siteOrigin}/apple-icon.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${siteOrigin}/#website`,
      name: SITE_NAME,
      url: `${siteOrigin}/`,
      publisher: { "@id": `${siteOrigin}/#organization` },
    },
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      url: `${siteOrigin}/`,
      description: SITE_DESCRIPTION,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Any (web browser)",
      publisher: { "@id": `${siteOrigin}/#organization` },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: HOME_TITLE,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  // Netlify deploy previews and branch deploys must not compete with the real site in search.
  ...(isIndexableDeploy ? {} : { robots: { index: false, follow: false } }),
  openGraph: {
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    type: "website",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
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
