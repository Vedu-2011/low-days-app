import { ANTHROPIC_RETENTION_URL, readerEs } from "@/lib/reader/strings";
import type { Metadata } from "next";
import Link from "next/link";
import { es } from "@/lib/i18n/es";
import { xEs } from "../_lib/strings";

export const metadata: Metadata = { title: "Acerca de" };

export default function AboutEs() {
  return (
    <div className="paper">
      <h1>{xEs.aboutTitle}</h1>
      <p>{xEs.aboutP1}</p>
      <p>{xEs.aboutP2}</p>
      <h2>{xEs.aboutNot}</h2>
      <p>{es.foot}</p>
      <p>{xEs.aboutMadeUp}</p>
      <h2>{xEs.aboutPrivacy}</h2>
      <p>{readerEs["rd-priv-1"]}</p>
      <p>{readerEs["rd-priv-keep"]} <a href={ANTHROPIC_RETENTION_URL} target="_blank" rel="noreferrer">{readerEs["rd-priv-link"]}</a></p>
      <p>{readerEs["rd-text-priv"]}</p>
      <p>{es["priv-phone"]}</p>
      <p>{es["priv-share"]}</p>
      <h2>{xEs.aboutCredits}</h2>
      <p>{xEs.aboutCreditsText} {xEs.aboutMoreOn} <Link href="/data">{xEs.aboutDataLink}</Link>.</p>
      <p className="src">{xEs.reviewNote}</p>
    </div>
  );
}
