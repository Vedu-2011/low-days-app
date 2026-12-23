import { NextResponse } from "next/server";
import { zipToCounty, ZIP_SOURCE } from "@/lib/zip";

export async function GET(_: Request, { params }: { params: Promise<{ zip: string }> }) {
  const { zip } = await params;
  const c = /^\d{5}$/.test(zip) ? zipToCounty(zip) : null;
  if (!c) return NextResponse.json({ error: "We can’t find that ZIP code." }, { status: 404 });
  return NextResponse.json({ zip, ...c, source: ZIP_SOURCE });
}
