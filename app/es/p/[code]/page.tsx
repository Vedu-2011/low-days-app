import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { uiEs } from "../../_lib/strings";

export const metadata: Metadata = { title: uiEs.titles.helper, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Old-style links (/es/p/<code>) were kept on a server. They are gone: show the friendly "no encontramos ese plan" page. */
export default function OldHelperLinkEs() {
  notFound();
}
