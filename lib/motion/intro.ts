"use client";
import { SplitText } from "gsap/SplitText";
import { calendarState } from "./calendarState";
import { PEN_EASE, endIntroWait, setupGsap } from "./gsap";

/** Wide screens: the first 2.3 s as ONE timeline (the number and the button are there from the first paint and rise in CSS). Transforms only, never opacity on text (axe reads mid-states). */
export function heroIntro(splits: SplitText[]): void {
  const gsap = setupGsap();
  const q = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(`.hm-hero ${s}`);
  const tl = gsap.timeline({ onComplete: endIntroWait });
  const line = q("[data-intro=line]");
  const text = q(".hm-line-in"); // split the inner node, so the scroll drift keeps its target after the revert
  const block = q("[data-intro=block]");
  if (block) {
    tl.set(block, { visibility: "visible" }, 0.15)
      .from(block, { y: -240, rotate: 9, scale: 0.86, duration: 1.2, ease: "back.out(1.4)", clearProps: "transform" }, 0.15);
  }
  if (line && text) {
    const split = SplitText.create(text, { type: "lines", mask: "lines", linesClass: "hm-ln", aria: "none" });
    splits.push(split);
    tl.set(line, { visibility: "visible" }, 0.2)
      .from(split.lines, { yPercent: 112, duration: 0.95, stagger: 0.1, ease: PEN_EASE, onComplete: () => split.revert() }, 0.2);
  }
}

/** While the first screen leaves, the number and the sentence part ways and the block turns to face you. */
export function heroLeave(): void {
  const gsap = setupGsap();
  const scrub = () => ({ trigger: ".hm-hero", start: "top top", end: "bottom top", scrub: 0.4 });
  gsap.to(".hm-num-in", { xPercent: -7, ease: "none", scrollTrigger: scrub() });
  gsap.to(".hm-line-in", { xPercent: 3, ease: "none", scrollTrigger: scrub() });
  gsap.to(".hm-block-in", { yPercent: 26, ease: "none", scrollTrigger: scrub() });
  gsap.fromTo(calendarState, { turn: 0 }, { turn: 1, ease: "none", scrollTrigger: { ...scrub(), end: "65% top" } });
}
