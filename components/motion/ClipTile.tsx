"use client";
import { useEffect, useRef, useState } from "react";
import { usePaused, useReducedMotion } from "@/lib/motion/play";

export interface ClipTileProps { name: string; className?: string }

const POSTER_AHEAD = "900px 0px";

/** A short silent loop of the real app. Its first frame (the poster) is only fetched once it is near the screen, so the clips never
 *  compete with the first paint; it plays only while on screen and stays a picture with reduced motion. */
export function ClipTile({ name, className = "" }: ClipTileProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const paused = usePaused();
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: POSTER_AHEAD });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const v = ref.current;
    if (!v || paused || reduced) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) void v.play().catch(() => undefined); // autoplay refused: the picture stays
      else v.pause();
    }, { threshold: 0.35 });
    io.observe(v);
    return () => { io.disconnect(); v.pause(); };
  }, [paused, reduced]);
  return (
    <video ref={ref} className={`hm-clip ${className}`} poster={near ? `/clips/${name}.jpg` : undefined} width={560} height={700} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
      <source src={`/clips/${name}.mp4`} type="video/mp4" />
    </video>
  );
}
