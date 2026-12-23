"use client";
import { useSyncExternalStore } from "react";
import { PHONE_KEY } from "@/lib/plan/phone";

const CHANGED = "ld-phone-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(CHANGED, onChange); };
}

/** The saved care-team number, read from this browser only. null on the server and before one is saved. */
export function useSavedPhone(): string | null {
  return useSyncExternalStore(subscribe, () => window.localStorage.getItem(PHONE_KEY), () => null);
}

export function savePhone(value: string) {
  window.localStorage.setItem(PHONE_KEY, value);
  window.dispatchEvent(new Event(CHANGED));
}
