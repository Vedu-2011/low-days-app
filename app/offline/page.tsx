import type { Metadata } from "next";
import { act } from "@/lib/i18n/actions";
import { OfflineOpen } from "@/components/plan/OfflineOpen";

export const metadata: Metadata = { title: act.install.offlineTitle, robots: { index: false } };

export default function Offline() {
  return (
    <>
      <h1>{act.install.offlineTitle}</h1>
      <p>{act.install.offlineLede}</p>
      <OfflineOpen />
    </>
  );
}
