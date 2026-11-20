import { NextRequest, NextResponse } from "next/server";
import { fetchOfficialTeamScores } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get("categoryId") || undefined;

  const result = await fetchOfficialTeamScores(categoryId);

  return NextResponse.json(result, {
    status: result.success ? 200 : result.isStale ? 200 : 503,
    headers: {
      "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120, stale-if-error=86400",
    },
  });
}
