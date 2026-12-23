import { NextResponse } from "next/server";

/** Old "stop sharing" calls. There is no server copy any more, so there is nothing to stop. */
const gone = () => NextResponse.json({ error: "Share links are not saved on a server any more." }, { status: 410, headers: { "cache-control": "no-store" } });
export const DELETE = gone;
export const GET = gone;
export const POST = gone;
