import fs from "node:fs";
import { NextResponse } from "next/server";
import { generateStorybookPdfs } from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Generates (or reuses) and downloads the Instant Printable Keepsake Storybook PDF.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const pdfs = await generateStorybookPdfs(id, "/api/media");
    const bytes = fs.readFileSync(pdfs.digitalPdfPath);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="CasualMemories_${id}_Keepsake_Storybook.pdf"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate Keepsake Storybook PDF." },
      { status: 400 }
    );
  }
}
