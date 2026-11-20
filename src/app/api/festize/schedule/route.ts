import { NextResponse } from "next/server";
import { fetchOfficialSchedule } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await fetchOfficialSchedule();

  return NextResponse.json(result, {
    status: result.success ? 200 : result.isStale ? 200 : 503,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=180, stale-if-error=86400",
    },
  });
}
