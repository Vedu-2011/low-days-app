"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { act } from "@/lib/i18n/actions";
import { LAST_PLAN_KEY } from "./SavePlanLocally";

const subscribe = () => () => undefined;

export function OfflineOpen() {
  const saved = useSyncExternalStore(subscribe, () => window.localStorage.getItem(LAST_PLAN_KEY), () => null);
  return saved ? (
    <a className="btn primary" href={`/plan?${saved}`}>{act.install.openPlan}</a>
  ) : (
    <>
      <p>{act.install.noPlan}</p>
      <Link className="btn primary" href="/start">{act.install.start}</Link>
    </>
  );
}
