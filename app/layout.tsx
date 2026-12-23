import type { Metadata, Viewport } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import Image from "next/image";
import "./globals.css";
import { ui } from "@/lib/i18n/ui";
import { en } from "@/lib/i18n/en";
import { SITE_URL } from "@/lib/site";
import { RegisterSw } from "@/components/plan/RegisterSw";
import { HEAD_SCRIPT } from "@/lib/motion/headScript";

/** The one display face (SIL Open Font License), served from this site and preloaded, with a size-matched fallback so nothing jumps. */
const display = localFont({ src: "../node_modules/@fontsource-variable/red-hat-display/files/red-hat-display-latin-wght-normal.woff2", weight: "300 900", variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Low Days — know which days to take extra care during chemo", template: "%s · Low Days" },
  description: "Add your chemo dates and ZIP code. See the days your body is weakest and when flu is high near you. Not medical advice.",
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }], apple: "/apple-touch-icon-180.png" },
  appleWebApp: { capable: true, title: "Low Days", statusBarStyle: "default" },
  openGraph: { title: "Low Days", description: "Know which days to take extra care during chemo.", images: ["/og-image.png"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FBF6EE", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
        <a className="skip" href="#main">{ui.skip}</a>
        <header className="top">
          <Link className="logo" href="/"><Image src="/brand/logo-mark.svg" alt="" width={32} height={32} priority />{ui.siteName}</Link>
          <nav className="main" aria-label="Main">
            <Link href="/start">{ui.nav.plan}</Link>
            <Link href="/data" className="wide">{ui.nav.data}</Link>
            <Link href="/research" className="wide">{ui.nav.research}</Link>
            <Link href="/about" className="wide">{ui.nav.about}</Link>
            <Link href="/es" lang="es" hrefLang="es">{ui.nav.espanol}</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <RegisterSw />
        <footer className="foot">
          <p>{en.foot}</p>
          <nav aria-label="Footer">
            <Link href="/">{ui.footer.home}</Link>
            <Link href="/method">{ui.footer.method}</Link>
            <Link href="/data">{ui.footer.data}</Link>
            <Link href="/research">{ui.footer.research}</Link>
            <Link href="/about">{ui.footer.about}</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
