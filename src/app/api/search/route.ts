import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { search } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const startedAt = performance.now();

  function json(
    data: unknown,
    status: number,
    outcome: { error: string } | { provider: string; resultCount: number },
  ) {
    console.info(JSON.stringify({
      event: "pedwork.search",
      requestId,
      status,
      durationMs: Math.round(performance.now() - startedAt),
      ...outcome,
    }));
    return Response.json(data, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Pedwork-Request-Id": requestId,
        ...(status === 401 && { "WWW-Authenticate": "Bearer" }),
      },
    });
  }

  const key = process.env.PEDWORK_SEARCH_API_KEY?.trim();
  if (!key) {
    const error = { error: "search_not_configured" };
    return json(error, 503, error);
  }

  const token = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token || !timingSafeEqual(digest(token), digest(key))) {
    const error = { error: "unauthorized" };
    return json(error, 401, error);
  }

  const queries = request.nextUrl.searchParams.getAll("q");
  const query = queries[0]?.trim();
  if (queries.length !== 1 || !query || Array.from(query).length > 500) {
    const error = { error: "invalid_query" };
    return json({ ...error, message: "Provide one q with 1–500 characters." }, 400, error);
  }

  try {
    const result = await search(query);
    return json(result, 200, { provider: result.provider, resultCount: result.results.length });
  } catch {
    const error = { error: "search_unavailable" };
    return json(error, 502, error);
  }
}
