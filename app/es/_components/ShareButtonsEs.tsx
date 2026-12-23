"use client";
import { ShareLink } from "@/components/share/ShareLink";
import type { SharedPlan } from "@/lib/share/snapshot";

/** Spanish share button. The link is made in the browser (see components/share/ShareLink.tsx). */
export function ShareButtonsEs({ query, plan }: { query: string; plan: SharedPlan }) {
  return <ShareLink lang="es" plan={plan} query={query} />;
}
