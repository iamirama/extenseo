import { load } from "cheerio";
import { fetchProtected } from "@/lib/audit/fetch";
import { fetchRobots, isBlockedByRobots } from "@/lib/audit/robots";
import { runEngine } from "@/lib/audit/engine";
import type { EngineOutput } from "@/lib/audit/types";

export interface CrawlPageResult {
  url: string;
  status: "completed" | "failed" | "blocked";
  score: number | null;
  error?: string;
  output?: EngineOutput;
}
export interface CrawlResult {
  startUrl: string;
  pages: CrawlPageResult[];
  discovered: number;
  queued: number;
  skippedRobots: number;
  maxPages: number;
  renderMode: "static" | "browser";
  durationMs: number;
  completedCount: number;
  failedCount: number;
  averageScore: number | null;
  timeBudgetReached: boolean;
}

export function normalizeCrawlUrl(raw: string, base: string, origin: string): string | null {
  try {
    const u = new URL(raw, base);
    if (!["http:", "https:"].includes(u.protocol) || u.origin !== origin) return null;
    if (u.username || u.password) return null;
    u.hash = "";
    // Avoid common non-document resources and binary files.
    if (/\.(?:png|jpe?g|gif|webp|svg|ico|pdf|zip|rar|7z|mp4|mp3|woff2?|ttf|css|js|xml)(?:$|\?)/i.test(u.pathname)) return null;
    return u.href;
  } catch { return null; }
}

async function sitemapUrls(sitemapUrl: string, origin: string, userAgent: string, depth = 0): Promise<string[]> {
  if (depth > 1) return [];
  try {
    const response = await fetchProtected(sitemapUrl, userAgent, { timeoutMs: 6000, bodyCapBytes: 1_000_000, maxRedirects: 2 });
    if (response.status < 200 || response.status >= 300) return [];
    const $ = load(response.body, { xmlMode: true });
    const locations = $("loc").toArray().map((el) => $(el).text().trim()).filter(Boolean).slice(0, 500);
    const result: string[] = [];
    for (const location of locations) {
      let parsed: URL;
      try { parsed = new URL(location); } catch { continue; }
      if (parsed.origin !== origin) continue;
      if (/sitemap(?:[-_].*)?\.xml(?:\.gz)?$/i.test(parsed.pathname) && depth < 1) {
        result.push(...await sitemapUrls(parsed.href, origin, userAgent, depth + 1));
      } else {
        result.push(parsed.href);
      }
      if (result.length >= 1000) break;
    }
    return result;
  } catch { return []; }
}

export async function crawlSite(input: {
  url: string;
  userAgent: string;
  renderMode: "static" | "browser";
  maxPages: number;
}): Promise<CrawlResult> {
  const started = Date.now();
  const start = new URL(input.url);
  const origin = start.origin;
  const maxPages = Math.max(1, Math.min(50, Math.floor(input.maxPages)));
  const robots = await fetchRobots(origin, input.userAgent);
  const queue: string[] = [start.href];
  const sitemapSources = robots.sitemaps.length ? robots.sitemaps.slice(0, 5) : [new URL("/sitemap.xml", origin).href];
  for (const sitemap of sitemapSources) {
    const candidates = await sitemapUrls(sitemap, origin, input.userAgent);
    queue.push(...candidates.slice(0, maxPages * 4));
    if (queue.length >= maxPages * 5) break;
  }
  const queued = new Set(queue);
  const visited = new Set<string>();
  const pages: CrawlPageResult[] = [];
  let skippedRobots = 0;
  let timeBudgetReached = false;
  const timeBudgetMs = 240_000;

  while (queue.length && pages.length < maxPages) {
    if (Date.now() - started >= timeBudgetMs) { timeBudgetReached = true; break; }
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    const parsed = new URL(current);
    const robotsCheck = isBlockedByRobots(robots.rules, robots.sitemaps, input.userAgent, `${parsed.pathname}${parsed.search}`);
    if (robotsCheck.blocked === true) {
      skippedRobots += 1;
      pages.push({ url: current, status: "blocked", score: null, error: `Blocked by robots.txt: ${robotsCheck.reason}` });
      continue;
    }

    try {
      const output = await runEngine({ url: current, userAgent: input.userAgent, renderMode: input.renderMode });
      const finalUrl = output.rawFacts.overview.finalUrl || current;
      pages.push({ url: finalUrl, status: "completed", score: output.score, output });
      for (const link of output.rawFacts.links.table) {
        if (!link.follow) continue;
        const candidate = normalizeCrawlUrl(link.url, finalUrl, origin);
        if (candidate && !queued.has(candidate) && !visited.has(candidate) && queue.length + pages.length < maxPages * 5) {
          queued.add(candidate);
          queue.push(candidate);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      pages.push({ url: current, status: "failed", score: null, error: message.slice(0, 500) });
    }
    // Be polite to the origin and avoid bursty crawling.
    if (queue.length && pages.length < maxPages) await new Promise((resolve) => setTimeout(resolve, 200));
  }

  return {
    startUrl: start.href,
    pages,
    discovered: queued.size,
    queued: queue.length,
    skippedRobots,
    maxPages,
    renderMode: input.renderMode,
    durationMs: Date.now() - started,
    completedCount: pages.filter((page) => page.status === "completed").length,
    failedCount: pages.filter((page) => page.status === "failed").length,
    averageScore: (() => { const scores = pages.flatMap((page) => page.status === "completed" && page.score !== null ? [page.score] : []); return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null; })(),
    timeBudgetReached,
  };
}
