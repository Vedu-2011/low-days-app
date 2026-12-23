import fs from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "public-data", "research");
const NOT_FOUND = "We can’t find that file.";

const TYPES: Record<string, string> = {
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
};
const INLINE = new Set([".png"]);

/** Only a file that really sits in public-data/research can be asked for, by its exact name. */
function listed(): Set<string> {
  return new Set(fs.readdirSync(DIR).filter((n) => path.extname(n) in TYPES));
}

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!listed().has(name)) return new Response(NOT_FOUND, { status: 404 });
  let body: Buffer;
  try {
    body = fs.readFileSync(path.join(DIR, name));
  } catch {
    return new Response(NOT_FOUND, { status: 404 });
  }
  const ext = path.extname(name);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": TYPES[ext],
      "content-disposition": `${INLINE.has(ext) ? "inline" : "attachment"}; filename="${name}"`,
      "x-content-type-options": "nosniff",
    },
  });
}
