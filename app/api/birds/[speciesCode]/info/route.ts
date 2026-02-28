import { NextRequest, NextResponse } from "next/server";
import { getCached, setCache } from "@/lib/cache";
import type { BirdInfo, WikipediaSummary } from "@/lib/types";

const CACHE_TTL = 24 * 60 * 60 * 1000;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ speciesCode: string }> }
) {
  const { speciesCode } = await params;
  const name = request.nextUrl.searchParams.get("name");

  if (!name) {
    return NextResponse.json(
      { error: "name query param required" },
      { status: 400 }
    );
  }

  const cacheKey = `bird:info:${speciesCode}`;
  const cached = getCached<BirdInfo>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const title = name.replace(/\s+/g, "_");
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      {
        headers: { "Api-User-Agent": "BirdarApp/1.0 (https://birdar.app)" },
      }
    );

    if (!res.ok) {
      const info: BirdInfo = {
        summary: "No information available.",
        thumbnailUrl: null,
        imageUrl: null,
        wikiUrl: "",
        description: "",
      };
      return NextResponse.json(info);
    }

    const data = (await res.json()) as WikipediaSummary;

    const info: BirdInfo = {
      summary: data.extract,
      thumbnailUrl: data.thumbnail?.source ?? null,
      imageUrl: data.originalimage?.source ?? null,
      wikiUrl: data.content_urls.desktop.page,
      description: data.description ?? "",
    };

    setCache(cacheKey, info, CACHE_TTL);
    return NextResponse.json(info);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
