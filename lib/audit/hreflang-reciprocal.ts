/**
 * ScopeSEO — Hreflang reciprocal check.
 * Bounded: max 10 targets, concurrency 3, 6s timeout each, 500KB body cap.
 * Shares the 20s total audit budget; degrades to not_run rather than extending.
 */

import { fetchProtected } from "@/lib/audit/fetch";
import type { HreflangEntry, HreflangReciprocalResult } from "@/lib/audit/types";

function normalizeUrl(u: string, base?: string): string {
  try {
    return new URL(u, base).href;
  } catch {
    return u;
  }
}

export async function checkHreflangReciprocal(
  targets: HreflangEntry[],
  auditedUrl: string,
  auditStartMs: number,
  auditBudgetMs = 20_000
): Promise<{
  reciprocal: {
    status: "run" | "not_run" | "partial";
    checked: number;
    total: number;
    results: HreflangReciprocalResult[];
  };
  timeUsedMs: number;
}> {
  const normalizedAudited = normalizeUrl(auditedUrl);
  // Check same-host and cross-host alternates; both can be reciprocal.
  const distinctTargets: HreflangEntry[] = [];
  const seen = new Set<string>();
  for (const t of targets) {
    if (seen.has(t.href)) continue;
    try {
      new URL(t.href);
    } catch {
      continue;
    }
    seen.add(t.href);
    distinctTargets.push(t);
  }

  const total = distinctTargets.length;
  const toCheck = distinctTargets.slice(0, 10);
  const results: HreflangReciprocalResult[] = [];

  const now = Date.now();
  const remaining = auditBudgetMs - (now - auditStartMs);

  if (remaining < 2000) {
    return {
      reciprocal: {
        status: "not_run",
        checked: 0,
        total,
        results: [],
      },
      timeUsedMs: Date.now() - auditStartMs,
    };
  }

  const concurrency = 3;
  const targetTimeout = 6000;

  for (let i = 0; i < toCheck.length; i += concurrency) {
    const batch = toCheck.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (t) => {
        const batchStart = Date.now();
        try {
          const res = await fetchProtected(t.href, "ScopeSEOBot/1.0", { timeoutMs: targetTimeout, bodyCapBytes: 500 * 1024 });
          // Parse only <link rel=alternate hreflang> + Link header from fetched HTML
          // We reuse a tiny cheerio-less regex parse here to keep module dependency light
          const linkRegex = /<link[^>]+rel=["']alternate["'][^>]*>/gi;
          const hrefRegex = /href=["']([^"']+)["']/i;
          const hreflangRegex = /hreflang=["']([^"']+)["']/i;

          const found: HreflangEntry[] = [];
          let m: RegExpExecArray | null;
          while ((m = linkRegex.exec(res.body)) !== null) {
            const tag = m[0];
            const hMatch = tag.match(hrefRegex);
            const lMatch = tag.match(hreflangRegex);
            if (hMatch && lMatch) {
              found.push({ hreflang: lMatch[1], href: hMatch[1] });
            }
          }

          // Also Link header
          const linkHeader = res.headers["link"] || res.headers["Link"] || "";
          const headerRegex = /<([^>]+)>;\s*rel=["']alternate["'](?:\s*;\s*hreflang=["']([^"']+)["'])?/gi;
          let hm: RegExpExecArray | null;
          while ((hm = headerRegex.exec(linkHeader)) !== null) {
            found.push({ hreflang: hm[2] ?? "", href: hm[1] });
          }

          const reciprocal = found.some((f) => normalizeUrl(f.href, t.href) === normalizedAudited);

          results.push({
            target: t.href,
            status: res.status,
            reciprocal,
          });
        } catch (err) {
          let status: number | null = null;
          let error: string | null = null;
          if (err instanceof Error) {
            try {
              const parsed = JSON.parse(err.message);
              if (parsed.code === "TIMEOUT") status = null;
              else status = null;
              error = parsed.message || err.message;
            } catch {
              error = err.message;
            }
          }
          results.push({
            target: t.href,
            status,
            reciprocal: null,
            error,
          });
        }
      })
    );

    // Budget guard between batches
    if (Date.now() - auditStartMs > auditBudgetMs - 2000) break;
  }

  let status: "run" | "not_run" | "partial" = "run";
  if (total > 10) status = "partial";
  if (results.length === 0 && total > 0 && remaining < 2000) status = "not_run";

  return {
    reciprocal: {
      status,
      checked: results.length,
      total,
      results,
    },
    timeUsedMs: Date.now() - auditStartMs,
  };
}
