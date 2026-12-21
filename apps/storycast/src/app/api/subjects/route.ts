import { NextResponse } from "next/server";
import { createSubjectCard, SourcePhotoInput } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      identityLock?: string;
      secondaryLock?: string;
      photos?: SourcePhotoInput[];
    };

    const card = createSubjectCard({
      surface: "storycast",
      niche: "family_story",
      workspaceId: "ws_family_stories",
      name: body.name || "",
      identityLock: body.identityLock || "",
      secondaryLock: body.secondaryLock,
      photos:
        body.photos && body.photos.length > 0
          ? body.photos
          : [{ filename: "family_photo.png", mimeType: "image/png", role: "primary_subject" }]
    });

    return NextResponse.json({ subject: card }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save Family Cast Card." },
      { status: 400 }
    );
  }
}
