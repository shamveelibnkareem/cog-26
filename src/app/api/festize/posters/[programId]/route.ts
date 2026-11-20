import { NextRequest, NextResponse } from "next/server";
import { fetchPosterBinary } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string }> }
) {
  const { programId } = await params;

  if (!programId || !/^[a-zA-Z0-9_-]+$/.test(programId)) {
    return NextResponse.json(
      { error: "Invalid program identifier." },
      { status: 400 }
    );
  }

  const result = await fetchPosterBinary(programId);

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

  return new Response(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.contentType || "image/png",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800, immutable",
    },
  });
}
