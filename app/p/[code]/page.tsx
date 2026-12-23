import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ui } from "@/lib/i18n/ui";

export const metadata: Metadata = { title: ui.titles.helper, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Old-style links (/p/<code>) were kept on a server. They are gone: show the friendly "can't find that plan" page. */
export default function OldHelperLink() {
  notFound();
}
