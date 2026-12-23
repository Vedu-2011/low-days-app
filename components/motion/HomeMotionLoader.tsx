"use client";
// Loads the home page's motion code (GSAP, Lenis, SplitText) after the page is usable, so the first paint and first tap never wait on it.
// Wide screens load it at once: their first-screen timeline is waiting for it (the head script shows everything anyway if it is late).
// Phones have no timeline, only scroll effects, so they load it on the first scroll or touch (or after a few seconds). Reduced motion never loads it.
import { useEffect, useState, type ComponentType } from "react";

const WIDE = "(min-width: 768px)";
const REDUCED = "(prefers-reduced-motion: reduce)";
const PHONE_FALLBACK_MS = 6000;
const FIRST_TOUCH = ["scroll", "touchstart", "keydown", "pointerdown"] as const;

export function HomeMotionLoader() {
  const [Motion, setMotion] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (window.matchMedia(REDUCED).matches) return;
    let gone = false;
    // a failed download leaves the plain page
    const load = () => { void import("./HomeMotion").then((m) => { if (!gone) setMotion(() => m.HomeMotion); }, () => undefined); };
    if (window.matchMedia(WIDE).matches) { load(); return () => { gone = true; }; }
    FIRST_TOUCH.forEach((e) => window.addEventListener(e, load, { once: true, passive: true }));
    const t = window.setTimeout(load, PHONE_FALLBACK_MS);
    return () => { gone = true; FIRST_TOUCH.forEach((e) => window.removeEventListener(e, load)); window.clearTimeout(t); };
  }, []);
  return Motion ? <Motion /> : null;
}
