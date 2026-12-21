import { NextResponse } from "next/server";
import { createSubjectCard, SourcePhotoInput } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      workspaceId?: string;
      name?: string;
      skuCode?: string;
      brandTalentName?: string;
      identityLock?: string;
      photos?: SourcePhotoInput[];
    };

    const card = createSubjectCard({
      surface: "b2b",
      niche: "lookbook_studio",
      workspaceId: body.workspaceId || "ws_brand_main",
      name: body.name || "",
      skuCode: body.skuCode,
      brandTalentName: body.brandTalentName,
      identityLock: body.identityLock || "",
      photos:
        body.photos && body.photos.length > 0
          ? body.photos
          : [
              { filename: "sku_flatlay.png", mimeType: "image/png", role: "garment_flatlay" },
              { filename: "brand_talent.jpg", mimeType: "image/jpeg", role: "brand_model" }
            ]
    });

    return NextResponse.json({ subject: card }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save SKU & Brand Talent Card." },
      { status: 400 }
    );
  }
}
