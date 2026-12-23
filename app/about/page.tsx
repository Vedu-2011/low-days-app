import type { Metadata } from "next";
import { en } from "@/lib/i18n/en";
export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <div className="paper">
      <h1>About Low Days</h1>
      <p>I made Low Days for the CodeTheCure Winter Hackathon. I am a high school student. I built it on my own, with AI tools helping me write code.</p>
      <p>The idea is small on purpose: show which days after chemo are usually low-count days, next to how much flu, COVID and RSV is going around, and say what you can do.</p>
      <h2>What it is not</h2>
      <p>{en["foot"]}</p>
      <p>Every patient in this demo is made up. The virus levels on the demo pages are SAMPLE numbers unless the page says they are CDC numbers.</p>
      <h2>Your privacy</h2>
      <p>{en["priv-photo"]} The photo is read by an AI reader (Anthropic’s Claude), once.</p>
      <p>{en["priv-phone"]}</p>
      <p>A share link holds a locked copy of the plan (weekdays and marks only) after the # in its address. It does not show your ZIP code or your chemo dates in plain words, and no database keeps it.</p>
      <h2>Who could hand it out</h2>
      <p>The print page is a one-page sheet for the fridge. A clinic, a pharmacy or a patient navigator could print it and hand it to someone.</p>
      <h2>Credits</h2>
      <p>CDC National Wastewater Surveillance System, WastewaterSCAN (CC BY-NC 4.0), US Census Bureau, Lucide icons, Atkinson Hyperlegible Next and Red Hat Display fonts, and the GSAP, Lenis, three.js and react-three-fiber code libraries. More on the <a href="/data">data page</a>.</p>
    </div>
  );
}
