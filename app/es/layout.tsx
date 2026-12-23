import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { es } from "@/lib/i18n/es";
import { esResearch } from "@/lib/i18n/es-research";
import { uiEs, xEs } from "./_lib/strings";
import { EsHtmlLang } from "./_components/EsHtmlLang";

export const metadata: Metadata = {
  title: { default: "Low Days: sepa qué días debe cuidarse más durante la quimio", template: "%s · Low Days" },
  description: "Agregue sus fechas de quimio y su código postal. Vea los días en que su cuerpo está más débil y cuándo hay mucha gripe cerca de usted. No es consejo médico.",
};

/**
 * Spanish shell. The root layout (ct1's) is English and wraps every page, so this layout
 * (1) marks everything inside as Spanish with lang="es" and
 * (2) hides the English header, footer and skip link, and shows Spanish ones. :has() is supported by all current browsers.
 * Landmarks: the root <main> still wraps this shell, so header and footer carry explicit role="banner" and role="contentinfo"
 * (screen readers list them; axe only notes them as nested, a moderate best-practice hint). <EsHtmlLang> sets <html lang="es"> in the browser.
 * ct1: a locale-aware root layout (route groups) would replace both stopgaps (see the R3 handoff).
 */
export default function EsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="es-root" lang="es">
      <EsHtmlLang />
      <style>{`
        body:has(.es-root) > .skip, body:has(.es-root) > header.top, body:has(.es-root) > footer.foot { display: none; }
        body:has(.es-root) > main { max-width: none; padding: 0; }
        .es-root .es-main { padding: 4px 20px 48px; max-width: 1216px; margin: 0 auto; }
        .es-root .es-foot-note { max-width: 1216px; margin: 0 auto; padding: 0 20px; }
        @media (min-width: 900px) { .es-root .es-main { padding-left: 48px; padding-right: 48px; } .es-root .es-foot-note { padding-left: 48px; padding-right: 48px; } }
        @media print { .es-root .es-foot-note { display: none; } }
      `}</style>
      <a className="skip" href="#main-es">{uiEs.skip}</a>
      <header className="top" role="banner">
        <Link className="logo" href="/es"><Image src="/brand/logo-mark.svg" alt="" width={32} height={32} priority />{uiEs.siteName}</Link>
        <nav className="main" aria-label={xEs.mainNav}>
          <Link href="/es/start">{uiEs.nav.plan}</Link>
          <Link href="/es/method" className="wide">{uiEs.nav.method}</Link>
          <Link href="/es/about" className="wide">{uiEs.nav.about}</Link>
          <Link href="/" lang="en" hrefLang="en" aria-label="Read this page in English">{uiEs.nav.espanol}</Link>
        </nav>
      </header>
      <div id="main-es" className="es-main" tabIndex={-1}>{children}</div>
      <footer className="foot" role="contentinfo">
        <p>{es.foot}</p>
        <nav aria-label={xEs.footNav}>
          <Link href="/es">{uiEs.footer.home}</Link>
          <Link href="/es/method">{uiEs.footer.method}</Link>
          <Link href="/es/data">{esResearch.footerData}</Link>
          <Link href="/es/research">{esResearch.footerResearch}</Link>
          <Link href="/es/about">{uiEs.footer.about}</Link>
        </nav>
      </footer>
    </div>
  );
}
