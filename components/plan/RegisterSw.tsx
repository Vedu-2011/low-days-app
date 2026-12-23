"use client";
import { useEffect } from "react";

/** Registers the offline helper. Production only (a dev server would fight the cache). Also asks it to keep this page's files. */
export function RegisterSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready).then((reg) => {
      if (cancelled || !reg.active) return;
      const files = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.startsWith(location.origin));
      reg.active.postMessage({ type: "CACHE_URLS", urls: [location.href, ...files] });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  return null;
}
