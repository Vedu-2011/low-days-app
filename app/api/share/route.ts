import { NextResponse } from "next/server";

const GONE = { error: "Share links are made on your phone now, and nothing is saved on a server. Please open the Send to my helper page and make a new link." };
const NO_STORE = { "cache-control": "no-store" };

/** Share links no longer use a server store (they live in the part of the address after "#"). Old callers get a clear 410. */
const gone = () => NextResponse.json(GONE, { status: 410, headers: NO_STORE });
export const POST = gone;
export const GET = gone;
export const DELETE = gone;
