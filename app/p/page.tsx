import type { Metadata } from "next";
import { ui } from "@/lib/i18n/ui";
import { HelperView } from "@/components/share/HelperView";

export const metadata: Metadata = { title: ui.titles.helper, robots: { index: false, follow: false } };

/** Helper page. The plan is in the part of the address after "#", which never reaches the server, so this page is the same for everyone. */
export default function Helper() {
  return <HelperView lang="en" />;
}
