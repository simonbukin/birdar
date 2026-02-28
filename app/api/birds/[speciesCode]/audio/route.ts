import { NextRequest, NextResponse } from "next/server";
import { getCached, setCache } from "@/lib/cache";
import type { BirdAudio, BirdAudioEmpty, XenoCantoResponse } from "@/lib/types";

const CACHE_TTL = 24 * 60 * 60 * 1000;

async function fetchXenoCanto(
  name: string,
  qualityFilter: string
): Promise<XenoCantoResponse> {
  const query = `en:"${name}" ${qualityFilter} type:song`;
  const url = new URL("https://xeno-canto.org/api/3/recordings");
  url.searchParams.set("query", query);
  url.searchParams.set("key", process.env.XENO_CANTO_API_KEY!);
  url.searchParams.set("per_page", "50");

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`XenoCanto API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<XenoCantoResponse>;
}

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

  const cacheKey = `bird:audio:${speciesCode}`;
  const cached = getCached<BirdAudio | BirdAudioEmpty>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    let data = await fetchXenoCanto(name, "q:A");

    if (parseInt(data.numRecordings) === 0) {
      data = await fetchXenoCanto(name, "q_gt:C");
    }

    if (parseInt(data.numRecordings) === 0) {
      const empty: BirdAudioEmpty = { audioUrl: null };
      setCache(cacheKey, empty, CACHE_TTL);
      return NextResponse.json(empty);
    }

    const recording = data.recordings[0];
    const audio: BirdAudio = {
      audioUrl: recording.file,
      recordist: recording.rec,
      licenseUrl: recording.lic,
      duration: recording.length,
      type: recording.type,
    };

    setCache(cacheKey, audio, CACHE_TTL);
    return NextResponse.json(audio);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
