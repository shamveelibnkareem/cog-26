import { NextRequest, NextResponse } from "next/server";
import { fetchOfficialParticipant } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chestNumber: string }> }
) {
  const { chestNumber } = await params;

  if (!chestNumber) {
    return NextResponse.json(
      { success: false, notFound: true, error: "Chest number required." },
      { status: 400 }
    );
  }

  const result = await fetchOfficialParticipant(chestNumber);

  if (result.notFound) {
    return NextResponse.json(
      {
        success: false,
        notFound: true,
        error: result.error || "No student found with that chest number. Please verify and try again.",
      },
      {
        status: 404,
        headers: {
          "Cache-Control": "no-store, private",
        },
      }
    );
  }

  if (!result.success || !result.data) {
    return NextResponse.json(
      {
        success: false,
        error: result.error || "Student profile service is temporarily unavailable.",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store, private",
        },
      }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: result.data,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    }
  );
}
