import { NextRequest, NextResponse } from "next/server";
import { fetchOfficialParticipant, checkParticipantRateLimit } from "@/lib/festize";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chestNumber: string }> }
) {
  const { chestNumber } = await params;
  const cleanChest = (chestNumber || "").trim().toUpperCase();

  // 1. Validate basic input format and length BEFORE consuming any resources
  if (!cleanChest || cleanChest.length > 30 || !/^[A-Z0-9_-]+$/.test(cleanChest)) {
    return NextResponse.json(
      {
        success: false,
        notFound: true,
        error: "Invalid chest number format. Please provide an alphanumeric chest number.",
      },
      {
        status: 400,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  // 2. Perform distributed rate-limit check (FIND-02 Remediation)
  // Ensures upstream Festize API quota is protected across multi-instance Vercel Serverless
  const rateLimit = await checkParticipantRateLimit(request);

  // 3. Fail-Closed Handling: If rate limit storage is down, reject with safe 503
  if (rateLimit.storageError) {
    return NextResponse.json(
      {
        success: false,
        error: "Participant lookup service is temporarily unavailable. Please try again shortly.",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  // 4. Rate Limit Exceeded: Return HTTP 429 Too Many Requests with Retry-After
  if (!rateLimit.allowed) {
    const resetEpochSeconds = Math.ceil(new Date(rateLimit.resetAt).getTime() / 1000);

    return NextResponse.json(
      {
        success: false,
        rateLimited: true,
        error: "Too many requests. Please try again shortly.",
        retryAfter: rateLimit.retryAfter,
      },
      {
        status: 429,
        headers: {
          "Retry-After": rateLimit.retryAfter.toString(),
          "X-RateLimit-Limit": rateLimit.limit.toString(),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": resetEpochSeconds.toString(),
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  // 5. Authorized Lookup: Query official Festize participant API
  const result = await fetchOfficialParticipant(cleanChest);

  const resetEpochSeconds = Math.ceil(new Date(rateLimit.resetAt).getTime() / 1000);
  const rateLimitHeaders = {
    "X-RateLimit-Limit": rateLimit.limit.toString(),
    "X-RateLimit-Remaining": rateLimit.remaining.toString(),
    "X-RateLimit-Reset": resetEpochSeconds.toString(),
  };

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
          ...rateLimitHeaders,
          "Cache-Control": "private, no-store",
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
          ...rateLimitHeaders,
          "Cache-Control": "private, no-store",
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
        ...rateLimitHeaders,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    }
  );
}
