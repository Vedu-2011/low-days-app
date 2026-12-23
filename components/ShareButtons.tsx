"use client";
import { ShareLink } from "./share/ShareLink";
import type { SharedPlan } from "@/lib/share/snapshot";

/** English share button. The link is made in the browser (see components/share/ShareLink.tsx). */
export function ShareButtons({ query, plan }: { query: string; plan: SharedPlan }) {
  return <ShareLink lang="en" plan={plan} query={query} />;
}
