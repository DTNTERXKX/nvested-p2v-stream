import { NextResponse } from "next/server";
import {
  generateStorybookPdfs,
  getShootJob,
  getSubjectCard,
  getTemplateById,
  LuluShippingAddress,
  submitLuluHardcoverPrintJob,
  verifyPaidOrder
} from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Generates Lulu-compliant 24-page 8.5x8.5" Hardcover Interior + Casewrap Cover PDFs
 * and submits the print job to Lulu Print API (contact_email: admin@nvestedreality.com).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      orderId?: string;
      shippingAddress?: LuluShippingAddress;
      shippingLevel?: "MAIL" | "PRIORITY_MAIL" | "GROUND_HD" | "EXPEDITED" | "EXPRESS";
      quantity?: number;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "A paid StoryCast order is required before submitting a hardcover print job." },
        { status: 402 }
      );
    }

    try {
      await verifyPaidOrder(body.orderId, "storycast");
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification required." },
        { status: 402 }
      );
    }

    const addr = body.shippingAddress;
    if (!addr?.name || !addr.street1 || !addr.city || !addr.state_code || !addr.postal_code || !addr.phone_number) {
      return NextResponse.json(
        { error: "Please fill in your full shipping name, street, city, state, ZIP code, and phone number." },
        { status: 400 }
      );
    }

    const job = getShootJob(id);
    if (!job) {
      return NextResponse.json({ error: "Story job not found." }, { status: 404 });
    }
    const template = getTemplateById(job.templateId);
    const subject = getSubjectCard(job.subjectCardId);

    const pdfs = await generateStorybookPdfs(id, "/api/media");
    const origin = (
      process.env.PUBLIC_APP_URL ||
      req.headers.get("origin") ||
      "http://localhost:3093"
    ).replace(/\/$/, "");

    const printJob = await submitLuluHardcoverPrintJob({
      externalId: `${job.id}_${body.orderId}`,
      title: `${template?.title || "Holiday Keepsake"} - Starring ${subject?.name || "Our Family"}`,
      interiorPdfUrl: `${origin}${pdfs.luluInteriorPdfUrl}`,
      coverPdfUrl: `${origin}${pdfs.luluCoverPdfUrl}`,
      shippingAddress: {
        ...addr,
        country_code: addr.country_code || "US"
      },
      shippingLevel: body.shippingLevel || "MAIL",
      quantity: body.quantity || 1
    });

    return NextResponse.json({
      printJob,
      pdfs: {
        digitalPdfUrl: pdfs.digitalPdfUrl,
        luluInteriorPdfUrl: pdfs.luluInteriorPdfUrl,
        luluCoverPdfUrl: pdfs.luluCoverPdfUrl,
        pageCount: pdfs.pageCount
      }
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not submit hardcover print order." },
      { status: 400 }
    );
  }
}
