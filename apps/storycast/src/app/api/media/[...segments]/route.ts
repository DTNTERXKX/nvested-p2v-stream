import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDataRoot } from "@p2v/core";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ segments: string[] }> }
) {
  const { segments } = await context.params;
  const mediaRoot = path.resolve(getDataRoot(), "media");
  const target = path.resolve(mediaRoot, ...segments);

  if (!target.startsWith(mediaRoot) || !fs.existsSync(target)) {
    return NextResponse.json({ error: "Media file not found." }, { status: 404 });
  }

  const ext = path.extname(target).toLowerCase();
  const contentType =
    ext === ".mp4"
      ? "video/mp4"
      : ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : "application/octet-stream";

  return new NextResponse(fs.readFileSync(target), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store"
    }
  });
}
