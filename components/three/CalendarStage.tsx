"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";
import { INTRO_DONE_EVENT } from "@/lib/motion/gsap";
import { INTRO_WAIT_MS } from "@/lib/motion/headScript";
import { useReducedMotion } from "@/lib/motion/play";
import { SceneBoundary } from "./SceneBoundary";
import type { TileKind } from "@/lib/motion/calendarState";

const CalendarScene = dynamic(() => import("./CalendarScene"), { ssr: false, loading: () => null });
const MIN_3D_WIDTH = 768;

function webglOk(): boolean {
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

/** The calendar block. A still picture of the same scene paints first, and stays on phones, without WebGL and with reduced motion. */
export function CalendarStage({ tiles }: { tiles: readonly TileKind[] }) {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();
  const show = live && !reduced;
  // when the live scene goes away (reduced motion switched on) the still shows again until a new scene reports it has drawn
  useEffect(() => () => setReady(false), [show]);
  useEffect(() => {
    if (window.innerWidth < MIN_3D_WIDTH || reduced || !webglOk()) return;
    let idle = 0;
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      idle = window.requestIdleCallback ? window.requestIdleCallback(() => setLive(true), { timeout: 800 }) : window.setTimeout(() => setLive(true), 200);
    };
    window.addEventListener(INTRO_DONE_EVENT, start, { once: true });
    const late = window.setTimeout(start, INTRO_WAIT_MS + 100);
    return () => {
      window.removeEventListener(INTRO_DONE_EVENT, start);
      window.clearTimeout(late);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
    };
  }, [reduced]);
  return (
    <div className={`hm-stage${show && ready ? " is-live" : ""}`} aria-hidden="true">
      <Image className="hm-still" src="/clips/calendar-block.png" alt="" width={1000} height={900} priority sizes="(min-width: 768px) 42vw, 80vw" />
      {show ? <div className="hm-canvas"><SceneBoundary onFail={() => setReady(false)}><CalendarScene tiles={tiles} onReady={() => setReady(true)} /></SceneBoundary></div> : null}
    </div>
  );
}
