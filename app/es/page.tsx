import Link from "next/link";
import { loadPlan } from "@/lib/plan/load";
import { overlapStats } from "@/lib/data/overlap";
import { inTen } from "@/lib/data/claim";
import { num } from "@/app/research/_lib/numbers";
import { actEs, claimWordsEs } from "@/lib/i18n/actions-es";
import { HomeStory, tilesFrom } from "@/components/motion/HomeStory";
import { homeCopyEs } from "@/lib/motion/homeCopy";
import { uiEs, xEs } from "./_lib/strings";
import { AlwaysLineEs } from "./_components/AlwaysLineEs";
import { DayRowEs } from "./_components/DayRowEs";
import { FeverCardEs } from "./_components/FeverCardEs";

export const dynamic = "force-dynamic";

const SAM = "/es/plan?demo=sam";

export default function HomeEs() {
  const plan = loadPlan({ demo: "sam" });
  const stats = overlapStats();
  const pct = Math.round(stats.meanOneCycle * 100);
  const { whole } = inTen(stats.meanOneCycle);
  const sampleDays = plan.ok ? plan.days.slice(0, 7) : [];
  return (
    <>
      <HomeStory
        claim={{ words: claimWordsEs(whole) }}
        aboutWord={actEs.hero.about}
        headline={homeCopyEs.headline}
        cta={{ label: uiEs.home.cta, href: "/es/start" }}
        meaning={{ about: actEs.hero.about, line: actEs.hero.line, where: actEs.hero.where, more: actEs.hero.more, moreHref: "/es/research" }}
        always={<AlwaysLineEs />}
        how={{ title: uiEs.home.headline, steps: [
          { text: uiEs.home.how1, clip: "es-step-dates" }, { text: uiEs.home.how2, clip: "es-step-check" }, { text: uiEs.home.how3, clip: "es-step-print" },
        ] }}
        sample={{
          tag: xEs.sampleTag, title: uiEs.home.sampleTitle, note: uiEs.home.sampleNote, more: { label: uiEs.home.demo.replace(" →", ""), href: SAM },
          rows: sampleDays.map((d) => <DayRowEs key={d.date} day={d} today={plan.today} href={SAM} />),
          tools: [{ title: uiEs.share.title, href: "/es/share?demo=sam", clip: "es-tool-share" }],
        }}
        why={{
          title: "Por qué lo hice",
          stat: num("tai.stays").display,
          statText: actEs.hero.hospital("").trim(),
          fine: <>Mi modelo: con una dosis de quimio, los días habituales de defensas bajas cayeron en una semana de nivel Alto o Muy alto de gripe, COVID o VSR cerca del {pct}% de las veces, en el condado promedio de EE. UU. con un sitio de prueba de agua de alcantarillado ({stats.counties} condados), de nov. de 2025 a feb. de 2026. Es un aviso, no una predicción. Fuente: paquete de investigación de CodeTheCure, overlap.csv. Es una coincidencia de calendarios con datos de zonas. Nunca observé a ningún paciente. <Link href="/es/research">Cómo obtuve esto</Link></>,
        }}
        fever={<FeverCardEs />}
        clips={homeCopyEs.clips}
        close={homeCopyEs.close}
        tiles={plan.ok ? tilesFrom(plan.days) : []}
      />
      <p className="src">{xEs.reviewNote}</p>
    </>
  );
}
