import Link from "next/link";
import { ui } from "@/lib/i18n/ui";
import { act } from "@/lib/i18n/actions";
import { loadPlan } from "@/lib/plan/load";
import { isLowCountDay } from "@/lib/plan/runs";
import { AlwaysLine } from "@/components/AlwaysLine";
import { DayRow } from "@/components/DayRow";
import { FeverCard } from "@/components/FeverCard";
import { HomeStory, tilesFrom } from "@/components/motion/HomeStory";
import { homeCopyEn } from "@/lib/motion/homeCopy";
import { overlapStats } from "@/lib/data/overlap";
import { inTen } from "@/lib/data/claim";
import { num } from "@/app/research/_lib/numbers";

export const dynamic = "force-dynamic";

const SAM = "/plan?demo=sam";

export default function Home() {
  const plan = loadPlan({ demo: "sam" });
  const stats = overlapStats();
  const pct = Math.round(stats.meanOneCycle * 100);
  const claim = inTen(stats.meanOneCycle);
  // Three days, starting at the first low-count day so the cards show what the app is for.
  const firstLow = plan.ok ? plan.days.findIndex(isLowCountDay) : -1;
  const sampleDays = plan.ok ? plan.days.slice(Math.max(0, firstLow), Math.max(0, firstLow) + 3) : [];
  return (
    <HomeStory
      claim={{ words: claim.words }}
      aboutWord={act.hero.about}
      headline={homeCopyEn.headline}
      cta={{ label: ui.home.cta, href: "/start" }}
      meaning={{ about: act.hero.about, line: act.hero.line, where: act.hero.where, more: act.hero.more, moreHref: "/research" }}
      always={<AlwaysLine />}
      how={{ title: ui.home.headline, steps: [
        { text: ui.home.how1, clip: "step-dates" }, { text: ui.home.how2, clip: "step-check" }, { text: ui.home.how3, clip: "step-print" },
      ] }}
      sample={{
        tag: "SAMPLE", title: ui.home.sampleTitle, note: ui.home.sampleNote, more: { label: ui.home.demo.replace(" →", ""), href: SAM },
        rows: sampleDays.map((d) => <DayRow key={d.date} day={d} today={plan.today} href={SAM} />),
        tools: [
          { title: act.remind.title, href: SAM, clip: "tool-remind" },
          { title: act.helpers.title, href: "/plan/helpers?demo=sam", clip: "tool-helpers" },
          { title: act.questions.title, href: "/plan/questions?demo=sam", clip: "tool-questions" },
        ],
      }}
      why={{
        title: "Why I made it",
        stat: num("tai.stays").display,
        // the shared sentence with its number taken out, because the number is the big type above it
        statText: act.hero.hospital("").trim(),
        fine: <>My model: for one chemo dose, the usual low-count days landed in a High or Very High flu, COVID or RSV week about {pct}% of the time, in the average US county with a sewer test site ({stats.counties} counties), Nov 2025 – Feb 2026. A heads-up, not a prediction. Source: CodeTheCure research pack, overlap.csv. A calendar overlap in area data. I never observed a patient. <Link href="/research">How I got this</Link></>,
      }}
      fever={<FeverCard />}
      clips={homeCopyEn.clips}
      close={homeCopyEn.close}
      tiles={plan.ok ? tilesFrom(plan.days) : []}
    />
  );
}
