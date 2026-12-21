import fs from "node:fs";
import { NextResponse } from "next/server";
import { generateColoringBookPdf } from "@p2v/core";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const pdf = await generateColoringBookPdf(id, "/api/media");
    const bytes = fs.readFileSync(pdf.coloringPdfPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="CasualMemories_Coloring_Book_${id}.pdf"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate Coloring Book PDF." },
      { status: 400 }
    );
  }
}
