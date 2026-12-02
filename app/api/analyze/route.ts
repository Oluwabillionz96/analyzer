import { emit, getOrigin, isFullUrl, streamCacheAnalysis} from "@/libs/utils-server";
import { AnalysisStages } from "@/libs/types";
import { NextRequest, NextResponse } from "next/server";
import { analyzePage} from "@/libs/analyze-page";
import {
  addToDB,
  getFromDB,
} from "@/libs/db-utils";
import { checkRateLimit, rateLimitResponse } from "@/libs/rate-limits";
import { resolveSharedOrigin } from "@/libs/url";
import { createHash } from "node:crypto";




export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();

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
    const limited = await checkRateLimit(req)
    if(limited) return rateLimitResponse(limited)

    const origin = getOrigin(url);

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const cachedAnalysis = await getFromDB("origin",origin);

          const announce = (stage: AnalysisStages) =>
            emit(
              controller,
              "stage",
              { success: true, data: { stage } },
              encoder,
            );

          if (cachedAnalysis) {
           await streamCacheAnalysis(cachedAnalysis, controller, announce)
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

export async function GET(req: NextRequest) {
  try {
    const sharedUrl = req.nextUrl.searchParams.get("url")?.trim();

    if (!sharedUrl) {
      return NextResponse.json(
        { error: "URL is required", success: false },
        { status: 400 },
      );
    }

    const origin = resolveSharedOrigin(sharedUrl);

    if (!origin) {
      return NextResponse.json(
        { error: "Invalid URL", success: false },
        { status: 400 },
      );
    }

    const limited = await checkRateLimit(req);
    if (limited) return rateLimitResponse(limited);

    const cachedAnalysis = await getFromDB("origin", origin);

    if (!cachedAnalysis) {
      return NextResponse.json(
        { error: "Analysis not found", success: false },
        { status: 404 },
      );
    }

    const body = JSON.stringify(cachedAnalysis)

    const etag = `"${createHash('sha256').update(body).digest('hex').slice(0,16)}"`
    const lastModified = new Date(cachedAnalysis.updated_at)

    const ifNoneMatch = req.headers.get("if-none-match")
    const ifModifiedSince = req.headers.get("if-modified-since")

    const isFresh = ifNoneMatch? ifNoneMatch === etag : ifModifiedSince && new Date(ifModifiedSince) >= lastModified

    if(isFresh){
      return new Response(null, {status: 304, headers:{
        "Content-Type":"text/event-stream",
        Etag: etag,
        "Last-Modified": lastModified.toUTCString(),
        "Cache-Control": "public, max-age=86400"
      }})
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const announce = (stage: AnalysisStages) =>
          emit(
            controller,
            "stage",
            { success: true, data: { stage } },
            encoder,
          );

        await streamCacheAnalysis(cachedAnalysis, controller, announce, {
          countSearch: false,
        });
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream",
        "Cache-Control": "public, max-age=86400",
        "Last-Modified":lastModified.toUTCString(),
        Etag: etag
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

export const maxDuration = 300;
