import { NextRequest, NextResponse } from "next/server";
import { fetchPosterBinary } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string }> }
) {
  const { programId } = await params;
  const templateId = request.nextUrl.searchParams.get("template")?.trim() || undefined;

  if (!programId || !/^[a-zA-Z0-9_-]+$/.test(programId)) {
    return NextResponse.json(
      { error: "Invalid program identifier." },
      { status: 400 }
    );
  }

  if (templateId && !/^[a-zA-Z0-9_-]+$/.test(templateId)) {
    return NextResponse.json(
      { error: "Invalid template identifier." },
      { status: 400 }
    );
  }

  const result = await fetchPosterBinary(programId, templateId);

  if (!result.ok || !result.buffer) {
    if (result.status === 503) {
      return NextResponse.json(
        { error: "Too many posters rendering at once. Try again in a few seconds." },
        {
          status: 503,
          headers: {
            "Retry-After": "5",
            "Cache-Control": "no-store",
          },
        }
      );
    }

    return NextResponse.json(
      { error: result.error || "Poster not available." },
      {
        status: result.status || 404,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const safeProgramId = encodeURIComponent(programId.replace(/[^a-zA-Z0-9_-]/g, ""));
  const safeTemplateId = templateId ? `-${encodeURIComponent(templateId.replace(/[^a-zA-Z0-9_-]/g, ""))}` : "";
  const filename = `cognizium-result-${safeProgramId}${safeTemplateId}.png`;

  return new Response(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.contentType || "image/png",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800, immutable",
    },
  });
}
