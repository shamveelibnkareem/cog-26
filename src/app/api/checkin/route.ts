import { NextResponse } from "next/server";
import { verifyAndCheckinCandidate } from "@/lib/supabaseData";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { qr_hash, event_id } = body;

    if (!qr_hash) {
      return NextResponse.json(
        {
          success: false,
          code: "NOT_FOUND",
          message: "Missing required parameter: qr_hash",
        },
        { status: 400 }
      );
    }

    const result = await verifyAndCheckinCandidate(qr_hash, event_id);

    let statusCode = 200;
    if (result.code === "NOT_FOUND") statusCode = 404;
    else if (result.code === "NOT_REGISTERED") statusCode = 400;
    else if (result.code === "ALREADY_CHECKED_IN") statusCode = 409;
    else if (result.code === "SERVER_ERROR") statusCode = 500;

    return NextResponse.json(result, { status: statusCode });
  } catch (error: any) {
    console.error("API error during checkin verification:", error);
    return NextResponse.json(
      {
        success: false,
        code: "SERVER_ERROR",
        message: error?.message || "Internal server error during QR check-in processing",
      },
      { status: 500 }
    );
  }
}
