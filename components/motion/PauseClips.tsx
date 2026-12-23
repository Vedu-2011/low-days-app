"use client";
import { togglePaused, usePaused } from "@/lib/motion/play";

/** Stops and restarts every looping clip on the page. Hidden with reduced motion, where the clips are pictures already. */
export function PauseClips({ pause, play }: { pause: string; play: string }) {
  const paused = usePaused();
  return <button type="button" className="hm-pause" onClick={togglePaused}>{paused ? play : pause}</button>;
}
