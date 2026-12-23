/** Written by the scroll timeline, read by the 3D scene every frame (no React state, so scrolling never re-renders). */
export const calendarState = { turn: 0 };

/** What a tile on the block stands for. Same states as the plan's own days. */
export type TileKind = "chemo" | "low" | "extra" | "plain";
