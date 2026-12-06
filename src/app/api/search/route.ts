import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { search } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(status === 401 && { "WWW-Authenticate": "Bearer" }),
    },
  });
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function GET(request: NextRequest) {
  const key = process.env.PEDWORK_SEARCH_API_KEY?.trim();
  if (!key) return json({ error: "search_not_configured" }, 503);

  const token = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token || !timingSafeEqual(digest(token), digest(key))) {
    return json({ error: "unauthorized" }, 401);
  }

  const queries = request.nextUrl.searchParams.getAll("q");
  const query = queries[0]?.trim();
  if (queries.length !== 1 || !query || Array.from(query).length > 500) {
    return json({ error: "invalid_query", message: "Provide one q with 1–500 characters." }, 400);
  }

  try {
    return json(await search(query));
  } catch {
    return json({ error: "search_unavailable" }, 502);
  }
}
