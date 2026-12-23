"use client";
import { useEffect, useState } from "react";
import { act } from "@/lib/i18n/actions";

export const LAST_PLAN_KEY = "ld-last-plan";
const WORKER_WAIT_MS = 4000;

/** Tells the offline helper to stop saving, finish what it is doing and wipe its copies. Waits for its answer (but not forever). */
async function askWorkerToClear(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const first = await navigator.serviceWorker.getRegistration();
  const starting = first?.installing ?? first?.waiting;
  // First visit: the helper is still saving its first copies. Let it finish, then ask it to wipe them.
  if (starting && starting.state !== "activated") {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, WORKER_WAIT_MS);
      starting.addEventListener("statechange", () => {
        if (starting.state === "activated" || starting.state === "redundant") { window.clearTimeout(timer); resolve(); }
      });
    });
  }
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active) return;
  await new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(resolve, WORKER_WAIT_MS);
    channel.port1.onmessage = () => { window.clearTimeout(timer); resolve(); };
    reg.active?.postMessage({ type: "CLEAR" }, [channel.port2]);
  });
}

/** Keeps the plan's address on this phone only, so the offline page can open it. Nothing is sent anywhere. */
export function SavePlanLocally({ query }: { query: string }) {
  const [msg, setMsg] = useState("");
  const [gone, setGone] = useState(false);
  useEffect(() => { try { window.localStorage.setItem(LAST_PLAN_KEY, window.location.search.replace(/^\?/, "") || query); } catch { /* private mode: the plan still works online */ } }, [query]);
  async function clear() {
    try { window.localStorage.removeItem(LAST_PLAN_KEY); } catch { /* nothing saved */ }
    await askWorkerToClear();
    if ("caches" in window) { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k.startsWith("ld-")).map((k) => caches.delete(k))); }
    setGone(true); setMsg(act.install.cleared);
  }
  return (
    <div className="noprint">
      {gone ? null : <p className="src">{act.install.saved}</p>}
      {gone ? null : <button className="btn second" type="button" onClick={clear}>{act.install.clear}</button>}
      <p role="status" aria-live="polite" className="src">{msg}</p>
    </div>
  );
}
