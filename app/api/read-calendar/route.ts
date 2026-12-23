import { handleReadRequest, sharedLimiter } from "@/lib/reader/handleRequest";
import { todayIso } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Calendar photo, PDF or text in; checked dates out. Nothing is stored or logged (see lib/reader/handleRequest.ts). */
export async function POST(req: Request) {
  return handleReadRequest(req, { limiter: sharedLimiter, today: todayIso });
}
