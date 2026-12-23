"use client";
// One switch for the silent clips: the visitor's own pause, plus the system's reduced-motion setting (also when it changes mid-visit).
import { useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();
let paused = false;

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function subscribeReduced(fn: () => void): () => void {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}

export function togglePaused(): void {
  paused = !paused;
  listeners.forEach((fn) => fn());
}
export function usePaused(): boolean {
  return useSyncExternalStore(subscribe, () => paused, () => false);
}
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
}
