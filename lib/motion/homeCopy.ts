// The few home-page lines that are not in lib/i18n yet. The number itself is never typed here: the page passes it in from overlap.csv.
// ⚑ The Spanish lines are MACHINE-WRITTEN and not yet read by a native speaker (same status as the rest of /es).
export interface HomeCopy { headline: string; close: string; clips: { pause: string; play: string } }

export const homeCopyEn: HomeCopy = {
  headline: "modeled chemo starts last winter had low-count days touching a high-virus week.",
  close: "Put your chemo dates on the calendar.",
  clips: { pause: "Pause the clips", play: "Play the clips" },
};

export const homeCopyEs: HomeCopy = {
  headline: "inicios de quimio modelados del invierno pasado tuvieron días de defensas bajas que tocaron una semana de virus alto.",
  close: "Ponga sus fechas de quimio en el calendario.",
  clips: { pause: "Pausar los videos", play: "Reproducir los videos" },
};
