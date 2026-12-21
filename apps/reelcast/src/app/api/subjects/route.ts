import { NextResponse } from "next/server";
import { createSubjectCard, NicheId, SourcePhotoInput } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      niche?: NicheId;
      name?: string;
      identityLock?: string;
      secondaryLock?: string;
      photos?: SourcePhotoInput[];
    };

    const card = createSubjectCard({
      surface: "b2c",
      niche: body.niche || "pet_cinema",
      name: body.name || "",
      identityLock: body.identityLock || "",
      secondaryLock: body.secondaryLock,
      photos:
        body.photos && body.photos.length > 0
          ? body.photos
          : [{ filename: "phone_photo_1.jpg", mimeType: "image/jpeg", role: "primary_subject" }]
    });

    return NextResponse.json({ subject: card }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create Character Card." },
      { status: 400 }
    );
  }
}
