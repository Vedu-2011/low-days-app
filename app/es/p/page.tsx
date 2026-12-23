import type { Metadata } from "next";
import { uiEs } from "../_lib/strings";
import { HelperView } from "@/components/share/HelperView";

export const metadata: Metadata = { title: uiEs.titles.helper, robots: { index: false, follow: false } };

/** Spanish helper page. Same idea as /p: the plan is after the "#" and never reaches the server. */
export default function HelperEs() {
  return <HelperView lang="es" />;
}
