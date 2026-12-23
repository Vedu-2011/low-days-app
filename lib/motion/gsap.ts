"use client";
// The one place GSAP and its plugins are set up (house style, round 2). GSAP and every plugin used here are free,
// including SplitText and CustomEase.
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** The house ease: slow out of the gate, a long soft landing (VEDHANTH-TASTE rule 3). */
export const PEN_EASE = "pen";
/** Things that arrive (cards, the search): fast start, long settle. */
export const OUT_EASE = "jg-out";

let registered = false;

/** Register the plugins once, on the client only. */
export function setupGsap(): typeof gsap {
  if (!registered && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
    CustomEase.create(PEN_EASE, "0.65,0,0.35,1");
    // Round 5 (MOTION-SYSTEM.md): the strong ease-out for things that arrive.
    CustomEase.create(OUT_EASE, "0.23,1,0.32,1");
    registered = true;
  }
  return gsap;
}

/** True when the visitor asked the system for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Fired once the first-screen timeline is over (or skipped), so the 3D block can load without janking it. */
export const INTRO_DONE_EVENT = "ld:intro-done";

/** The inline head script puts `mw` (motion wait) on <html> for wide screens with motion on; this takes it off again. */
export function endIntroWait(): void {
  document.documentElement.classList.remove("mw");
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}
