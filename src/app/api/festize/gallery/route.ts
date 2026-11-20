import { NextResponse } from "next/server";
import { fetchOfficialFestizeGallery } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await fetchOfficialFestizeGallery();

  return NextResponse.json(result, {
    status: result.success ? 200 : result.isStale ? 200 : 503,
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300, stale-if-error=86400",
    },
  });
}
