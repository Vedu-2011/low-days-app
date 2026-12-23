// The home page, English and Spanish: one first screen (headline + one way in), then the scroll story.
// Every number and safety line comes in from the page (data files and the shared strings); nothing medical is written here.
import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import type { DayRisk } from "@/lib/schema";
import type { TileKind } from "@/lib/motion/calendarState";
import { CalendarStage } from "@/components/three/CalendarStage";
import { ClipTile } from "./ClipTile";
import { PauseClips } from "./PauseClips";
import { HomeMotionLoader } from "./HomeMotionLoader";
import "./home.css";

export interface StoryStep { text: string; clip: string }
export interface StoryTool { title: string; href: string; clip: string }
export interface HomeStoryProps {
  /** "6 in 10", from overlap.csv. */
  claim: { words: string };
  /** "About" / "Cerca de": said before the number for screen readers, because the number is rounded. */
  aboutWord: string;
  clips: { pause: string; play: string };
  headline: string;
  cta: { label: string; href: string };
  /** The first reveal: what the number means and what it does not. */
  meaning: { about: string; line: string; where: string; more: string; moreHref: string };
  always: ReactNode;
  how: { title: string; steps: readonly StoryStep[] };
  sample: { tag: string; title: string; note: string; more: { label: string; href: string }; rows: ReactNode; tools: readonly StoryTool[] };
  why: { title: string; stat: string; statText: string; fine: ReactNode };
  fever: ReactNode;
  close: string;
  tiles: readonly TileKind[];
}

/** The day keys on the 3D block, from the same plan days the page lists. */
export function tilesFrom(days: readonly DayRisk[]): TileKind[] {
  return days.slice(0, 21).map((d) => {
    if (d.state === "extra_care" || d.extraCare) return "extra";
    if (d.state === "chemo") return "chemo";
    return d.state === "low" || d.state === "low_care_team" ? "low" : "plain";
  });
}

export function HomeStory(p: HomeStoryProps) {
  return (
    <div className="hm">
      <section className="hm-hero">
        <h1 className="hm-h1" data-testid="claim">
          <span className="sr-only">{p.aboutWord} {p.claim.words} {p.headline}</span>
          <span className="hm-num" data-intro="num" aria-hidden="true"><span className="hm-num-in claim-num">{p.claim.words}</span></span>
          <span className="hm-line" data-intro="line" aria-hidden="true"><span className="hm-line-in">{p.headline}</span></span>
        </h1>
        <div className="hm-block" data-intro="block"><div className="hm-block-in"><CalendarStage tiles={p.tiles} /></div></div>
        <div className="hm-way" data-intro="way"><Link className="btn primary" href={p.cta.href}>{p.cta.label}</Link></div>
      </section>

      <section className="hm-mean" data-testid="meaning">
        <p className="hm-statement" data-scrub-fill>{p.meaning.about} {p.claim.words} {p.meaning.line}</p>
        <div className="hm-mean-side">
          {p.always}
          <p>{p.meaning.where} <Link href={p.meaning.moreHref}>{p.meaning.more}</Link></p>
        </div>
      </section>

      <section className="hm-steps" aria-labelledby="how" data-steps>
        <div className="hm-steps-in">
          <div className="hm-steps-text">
            <h2 id="how">{p.how.title}</h2>
            <ol>
              {p.how.steps.map((s) => (
                <li key={s.clip} data-step>
                  <p>{s.text}</p>
                  <div className="hm-shot-in"><ClipTile name={s.clip} /></div>
                </li>
              ))}
            </ol>
            <PauseClips {...p.clips} />
          </div>
          <div className="hm-screens" aria-hidden="true">
            {p.how.steps.map((s) => <div key={s.clip} className="hm-screen" data-screen><ClipTile name={s.clip} /></div>)}
          </div>
        </div>
      </section>

      <section className="hm-reel" aria-labelledby="sample" data-reel>
        <div className="hm-reel-head">
          <h2 id="sample">{p.sample.title}</h2>
          <div>
            <p><b className="hm-tag">{p.sample.tag}</b> {p.sample.note} <Link className="tap" href={p.sample.more.href}>{p.sample.more.label}</Link></p>
            <PauseClips {...p.clips} />
          </div>
        </div>
        <div className="hm-reel-view" data-reel-view>
          <div className="hm-reel-track" data-reel-track>
            {p.sample.rows}
            {p.sample.tools.map((t) => (
              <Link key={t.clip} className="hm-tool" href={t.href}>
                <ClipTile name={t.clip} />
                <span className="hm-tool-t">{t.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="hm-why" aria-labelledby="why">
        <h2 id="why">{p.why.title}</h2>
        <p className="hm-pct">{p.why.stat}</p>
        <p className="hm-why-text">{p.why.statText}</p>
        <p className="hm-fine">{p.why.fine}</p>
      </section>

      <div className="hm-fever">{p.fever}</div>

      <section className="hm-close">
        <div className="hm-bgword" data-bgword data-word="Low Days" aria-hidden="true" />
        <Image className="hm-close-block" src="/clips/calendar-block.png" alt="" width={1000} height={900} loading="lazy" sizes="420px" />
        <h2>{p.close}</h2>
        <Link className="btn primary" href={p.cta.href}>{p.cta.label}</Link>
      </section>
      <HomeMotionLoader />
    </div>
  );
}
