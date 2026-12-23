"use client";
import { useEffect } from "react";

/**
 * The root layout (ct1) writes <html lang="en"> on every page. While a Spanish page is on screen this sets it to "es",
 * and puts it back when the reader leaves (the root layout does not re-render on client navigation, so it would stay "es").
 * Stopgap until the root layout knows the language. Without JS the page keeps lang="en" on <html>, but the body is wrapped in lang="es".
 */
export function EsHtmlLang() {
  useEffect(() => {
    const root = document.documentElement;
    const before = root.lang;
    root.lang = "es";
    return () => { root.lang = before || "en"; };
  }, []);
  return null;
}
