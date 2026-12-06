import { load } from "cheerio";

type SearchResult = { title: string; link: string; snippet: string };
type WikipediaPage = {
  title: string;
  fullurl: string;
  extract?: string;
  index?: number;
};

const maxResults = 5;
const maxHtmlBytes = 4 * 1024 * 1024;
const webProviders = [
  {
    name: "brave",
    endpoint: "https://search.brave.com/search",
    results: "#mixed-main .snippet[data-type='web']",
    title: ".search-snippet-title",
    snippet: ".generic-snippet .content",
  },
  {
    name: "bing",
    endpoint: "https://www.bing.com/search",
    results: "#b_results li.b_algo",
    title: "h2 a[href]",
    snippet: ".b_caption p",
  },
] as const;

async function fetchResults(url: URL, accept: string) {
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4_000),
    headers: {
      Accept: accept,
      "Accept-Language": "th,en;q=0.9",
      "User-Agent": "PedworkSearch/1.0 (https://github.com/duckfollow/pedwork)",
    },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Search provider returned an error");
  }
  return response;
}

async function readHtml(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Search provider returned no body");
  const decoder = new TextDecoder();
  let bytes = 0;
  let html = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return html + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxHtmlBytes) {
        await reader.cancel();
        throw new Error("Search response exceeded the size limit");
      }
      html += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

function httpsLink(href: string): string | undefined {
  try {
    const url = new URL(href);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}

function uniqueResults(results: SearchResult[]) {
  const unique = new Map<string, SearchResult>();
  for (const result of results) {
    if (!unique.has(result.link)) unique.set(result.link, result);
    if (unique.size === maxResults) break;
  }
  return [...unique.values()];
}

async function searchWeb(provider: (typeof webProviders)[number], query: string) {
  const url = new URL(provider.endpoint);
  url.searchParams.set("q", query);
  const $ = load(await readHtml(await fetchResults(url, "text/html")));
  const results: SearchResult[] = [];

  for (const node of $(provider.results).toArray()) {
    const heading = $(node).find(provider.title).first();
    const href = heading.closest("a").attr("href") ?? "";
    const link = httpsLink(provider.name === "brave" && href.startsWith("/go/v1/")
      ? new URL(href, url).href
      : href);
    const title = heading.text().trim();
    const snippet = $(node).find(provider.snippet).first().text().trim();
    if (link && title && snippet) results.push({ title, link, snippet });
  }
  return uniqueResults(results);
}

async function searchWikipedia(language: "th" | "en", query: string) {
  const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "0",
    gsrlimit: String(maxResults),
    prop: "extracts|info",
    inprop: "url",
    exintro: "1",
    explaintext: "1",
    exchars: "700",
    exlimit: String(maxResults),
  }).toString();
  const data: { error?: unknown; query?: { pages?: WikipediaPage[] } } =
    await (await fetchResults(url, "application/json")).json();
  if (data.error) throw new Error("Wikipedia returned an error");

  return (data.query?.pages ?? [])
    .sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity))
    .flatMap(page => {
      const title = page.title.trim();
      const link = httpsLink(page.fullurl);
      const snippet = page.extract?.trim();
      return title && link && snippet ? [{ title, link, snippet }] : [];
    });
}

export async function search(query: string) {
  for (const provider of webProviders) {
    const results = await searchWeb(provider, query).catch(() => []);
    if (results.length) return { provider: provider.name, results };
  }

  const languages = /\p{Script=Thai}/u.test(query) ? ["th", "en"] as const : ["en", "th"] as const;
  const wiki = await Promise.allSettled(languages.map(language => searchWikipedia(language, query)));
  if (wiki.every(result => result.status === "rejected")) {
    throw new Error("No search provider available");
  }
  return {
    provider: "wikipedia",
    results: uniqueResults(wiki.flatMap(result => result.status === "fulfilled" ? result.value : [])),
  };
}
