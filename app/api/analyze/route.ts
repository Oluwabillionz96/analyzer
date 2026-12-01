import {
  emit,
  getOrigin,
  isFullUrl,
  streamCacheAnalysis,
} from "@/libs/utils-server";
import { AnalysisStages } from "@/libs/types";
import { NextRequest, NextResponse } from "next/server";
import { analyzePage } from "@/libs/analyze-page";
import { addToDB, getFromDB } from "@/libs/db-utils";
import { checkRateLimit, rateLimitResponse } from "@/libs/rate-limits";

async function handleAnalysis(req: NextRequest) {
  try {
    const url = req.nextUrl.searchParams.get("url")?.trim();

    if (!url) {
      return NextResponse.json(
        { error: "URL is required", success: false },
        { status: 400 },
      );
    }

    if (
      !isFullUrl(url) ||
      !(url.startsWith("https://") || url.startsWith("http://"))
    ) {
      return NextResponse.json(
        { error: "Invalid URL", success: false },
        { status: 400 },
      );
    }
    const limited = await checkRateLimit(req);
    if (limited) return rateLimitResponse(limited);

    const origin = getOrigin(url);

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const cachedAnalysis = await getFromDB("origin", origin);

          const announce = (stage: AnalysisStages) =>
            emit(
              controller,
              "stage",
              { success: true, data: { stage } },
              encoder,
            );

          if (cachedAnalysis) {
            await streamCacheAnalysis(cachedAnalysis, controller, announce);
            return;
          }

          const analysis = await analyzePage(origin, announce);

          try {
            await addToDB(analysis, origin);
          } catch (dbError) {
            console.warn({ dbError });
          }
          emit(
            controller,
            "analysis",
            {
              success: true,
              data: analysis as unknown as Record<string, unknown>,
            },
            encoder,
          );
          controller.close();
        } catch (err) {
          emit(
            controller,
            "error",
            { success: false, error: String(err) },
            encoder,
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream",
      },
    });
  } catch (error) {
    console.error({ error });
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : String(error),
        success: false,
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  return handleAnalysis(req);
}

export const maxDuration = 300;
