import { NextResponse } from "next/server";
import { readHealth } from "@/lib/levels/health";

export const dynamic = "force-dynamic";

/** Is the virus-level data there and how old is it? Counts only, nothing about any person. */
export async function GET() {
  try {
    return NextResponse.json(readHealth(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("health check failed", e);
    return NextResponse.json({ status: "error", message: "The virus-level files could not be read." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
