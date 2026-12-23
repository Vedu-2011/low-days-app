"use client";
// The home page's scroll scenes (house motion system, round 5). Text is never faded with opacity: a statement fills by changing
// -webkit-text-fill-color, and its pale colour is opaque so it still passes contrast for large text at every scroll position.
// Callers run these inside gsap.matchMedia, so reduced motion never gets here.
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { OUT_EASE, PEN_EASE, setupGsap } from "./gsap";

/** Pale and full ink for the fill (ink = --ink). */
const FILL = { dim: "rgb(138 124 114)", lit: "rgb(42 36 32)" } as const;
const STEPS = 3;
/** Scroll distance of the pinned scene, in screens. */
const PIN_SCREENS = 2.4;

/** (a) Each [data-scrub-fill] fills word by word as it crosses the middle of the screen. */
export function scrubStatement(splits: SplitText[]): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-scrub-fill]").forEach((el) => {
    const split = SplitText.create(el, { type: "words", aria: "none" });
    splits.push(split);
    gsap.set(split.words, { webkitTextFillColor: FILL.dim });
    gsap.to(split.words, {
      webkitTextFillColor: FILL.lit, stagger: 0.08, ease: "none",
      scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 62%", scrub: 0.5 },
    });
  });
}

/** (b) The app doing its job in three steps: the section pins, each step's real screen wipes up over the last one. */
export function stepsScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const steps = gsap.utils.toArray<HTMLElement>("[data-step]", sec);
  const screens = gsap.utils.toArray<HTMLElement>("[data-screen]", sec);
  if (steps.length !== STEPS || screens.length !== STEPS) return () => {};
  sec.classList.add("is-pinned");
  const mark = (at: number) => steps.forEach((s, i) => s.classList.toggle("is-on", i === at));
  mark(0);
  const tl = gsap.timeline({
    defaults: { ease: PEN_EASE, duration: 0.5 },
    scrollTrigger: {
      trigger: sec, start: "top top", end: () => `+=${window.innerHeight * PIN_SCREENS}`, pin: true, pinSpacing: true, scrub: 0.5, invalidateOnRefresh: true,
      onUpdate: (self) => mark(Math.min(STEPS - 1, Math.floor(self.progress * STEPS))),
    },
  });
  for (let i = 1; i < STEPS; i++) {
    const at = i - 0.25;
    tl.fromTo(screens[i], { clipPath: "inset(100% 0% 0% 0% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 28px)" }, at)
      .fromTo(screens[i - 1], { scale: 1 }, { scale: 0.92 }, at);
  }
  tl.to({}, { duration: 0.01 }, STEPS);
  return () => { sec.classList.remove("is-pinned"); steps.forEach((s) => s.classList.remove("is-on")); };
}

/** (c) The row pins and slides left by its overflow. Keyboard focus moves the page to the card that has it. */
export function reelScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const view = sec.querySelector<HTMLElement>("[data-reel-view]");
  const track = sec.querySelector<HTMLElement>("[data-reel-track]");
  if (!view || !track) return () => {};
  sec.classList.add("is-pinned");
  const distance = () => Math.max(0, track.scrollWidth - view.clientWidth);
  const tween = gsap.to(track, {
    x: () => -distance(), ease: "none",
    scrollTrigger: { trigger: sec, start: "top top", end: () => `+=${distance()}`, pin: true, pinSpacing: true, scrub: 0.5, invalidateOnRefresh: true },
  });
  gsap.from(track.children, {
    y: 110, rotate: 2.5, duration: 0.9, ease: OUT_EASE, stagger: 0.07, clearProps: "transform",
    scrollTrigger: { trigger: sec, start: "top 62%", once: true },
  });
  const onFocus = (e: FocusEvent) => {
    if (!(e.target as HTMLElement).matches(":focus-visible")) return; // a mouse press must not move the row under the pointer
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-reel-track] > *");
    const st = tween.scrollTrigger as ScrollTrigger | undefined;
    if (!card || !st) return;
    view.scrollLeft = 0; // the browser scrolls the clipped box to the focused link; the pin does that job here
    const want = Math.min(distance(), Math.max(0, card.offsetLeft - (view.clientWidth - card.offsetWidth) / 2));
    window.scrollTo({ top: st.start + want });
  };
  track.addEventListener("focusin", onFocus);
  return () => { track.removeEventListener("focusin", onFocus); sec.classList.remove("is-pinned"); };
}

/** (d) The giant pale word behind the close drifts sideways at its own speed. */
export function backgroundWord(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-bgword]").forEach((el) => {
    gsap.fromTo(el, { xPercent: 8 }, { xPercent: -16, ease: "none", scrollTrigger: { trigger: el.closest("section") ?? el, start: "top bottom", end: "bottom top", scrub: 0.6 } });
  });
}
