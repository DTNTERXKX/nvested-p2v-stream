import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getAudioLibraryDir } from "@p2v/core";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const audioRoot = path.resolve(getAudioLibraryDir());
  const target = path.resolve(audioRoot, path.basename(filename));

  if (!target.startsWith(audioRoot) || !fs.existsSync(target)) {
    return NextResponse.json({ error: "Audio track not found." }, { status: 404 });
  }

  const ext = path.extname(target).toLowerCase();
  const contentType =
    ext === ".wav" ? "audio/wav" : ext === ".m4a" ? "audio/mp4" : "audio/mpeg";

  return new NextResponse(fs.readFileSync(target), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store"
    }
  });
}
