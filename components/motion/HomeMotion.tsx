"use client";
// Runs the home page's motion: Lenis on the GSAP ticker, the first-screen timeline, then the scroll scenes in page order.
// With prefers-reduced-motion nothing here runs: no Lenis, no timeline, the server's page is already the final state.
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect, useLayoutEffect } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SplitText } from "gsap/SplitText";
import { endIntroWait, prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";
import { heroIntro, heroLeave } from "@/lib/motion/intro";
import { backgroundWord, reelScene, scrubStatement, stepsScene } from "@/lib/motion/scenes";

const MOTION_OK = "(prefers-reduced-motion: no-preference)";
const LENIS_LERP = 0.11;
const LAG_THRESHOLD_MS = 500;
const LAG_ADJUSTED_MS = 33;
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function HomeMotion() {
  useBeforePaint(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    const gsap = setupGsap();
    const splits: SplitText[] = [];
    // the timeline only runs while the head script's wait is still on; a late script finds the final state and leaves it
    const waiting = document.documentElement.classList.contains("mw") && window.scrollY < 10;
    const ctx = gsap.context(() => {
      if (waiting) heroIntro(splits);
      else endIntroWait();
    });

    const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: LENIS_LERP });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // reduced motion switched on mid-visit: plain scrolling again (matchMedia below takes the scenes off)
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReduced = () => { if (reduced.matches) { gsap.ticker.remove(tick); lenis.destroy(); } };
    reduced.addEventListener("change", onReduced);

    const mm = gsap.matchMedia();
    // scenes measure text, so they wait for the display face
    let gone = false;
    void document.fonts.ready.then(() => {
      if (gone) return;
      mm.add({ wide: `(min-width: 1024px) and (min-height: 640px) and ${MOTION_OK}`, any: MOTION_OK }, (c) => {
        const cleanups: (() => void)[] = [];
        const own: SplitText[] = [];
        const wide = Boolean(c.conditions?.wide);
        scrubStatement(own);
        if (wide) {
          heroLeave();
          const steps = document.querySelector<HTMLElement>("[data-steps]");
          const reel = document.querySelector<HTMLElement>("[data-reel]");
          if (steps) cleanups.push(stepsScene(steps));
          if (reel) cleanups.push(reelScene(reel));
        }
        backgroundWord();
        ScrollTrigger.refresh();
        return () => { cleanups.forEach((f) => f()); own.forEach((s) => s.revert()); };
      });
    });

    return () => {
      gone = true;
      reduced.removeEventListener("change", onReduced);
      mm.revert();
      ctx.revert();
      splits.forEach((s) => s.revert());
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(LAG_THRESHOLD_MS, LAG_ADJUSTED_MS);
      lenis.destroy();
    };
  }, []);
  return null;
}
