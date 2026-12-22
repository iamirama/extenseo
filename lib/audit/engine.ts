/**
 * ScopeSEO — Pure audit engine.
 * Zero framework imports. Deterministic.
 */

import { fetchProtected } from "@/lib/audit/fetch";
import { renderPage } from "@/lib/audit/browser-render";
import { fetchRobots } from "@/lib/audit/robots";
import { auditOverview } from "@/lib/audit/modules/overview";
import { auditHeadings } from "@/lib/audit/modules/headings";
import { auditLinks } from "@/lib/audit/modules/links";
import { auditImages } from "@/lib/audit/modules/images";
import { auditSchema } from "@/lib/audit/modules/schema";
import { auditSocial } from "@/lib/audit/modules/social";
import { auditDensity } from "@/lib/audit/modules/density";
import { auditTechnologies } from "@/lib/audit/modules/technologies";
import { checkHreflangReciprocal } from "@/lib/audit/hreflang-reciprocal";
import {
  EngineInput,
  EngineOutput,
  RawFacts,
  Finding,
  ScoreBreakdownEntry,
} from "@/lib/audit/types";
import { SCORING_TABLE, SCORING_TABLE_VERSION, scoringMap, assertChecksInTable } from "@/lib/audit/scoring-table";

const RAW_FACTS_VERSION = "1.0.0";

function mergeFindings(...groups: Finding[][]): Finding[] {
  return groups.flat();
}

function computeScore(findings: Finding[]): { score: number; breakdown: ScoreBreakdownEntry[] } {
  const table = scoringMap();
  const moduleMap = new Map<string, { checksRun: number; passed: number; warnings: number; criticals: number; weight: number; pointsLost: number }>();

  for (const entry of SCORING_TABLE) {
    const current = moduleMap.get(entry.module);
    if (current) current.weight += entry.weight;
    else moduleMap.set(entry.module, {
      checksRun: 0, passed: 0, warnings: 0, criticals: 0,
      weight: entry.weight, pointsLost: 0,
    });
  }

  let totalPenalty = 0;

  for (const f of findings) {
    const mod = moduleMap.get(f.module);
    if (!mod) continue;
    mod.checksRun += 1;
    if (f.severity === "ok") mod.passed += 1;
    else if (f.severity === "warning") mod.warnings += 1;
    else if (f.severity === "critical") mod.criticals += 1;
    const maxPenalty = table.get(f.id)?.maxPenalty ?? f.penalty;
    const appliedPenalty = Math.max(0, Math.min(maxPenalty, f.penalty));
    mod.pointsLost += appliedPenalty;
    totalPenalty += appliedPenalty;
  }

  const breakdown: ScoreBreakdownEntry[] = Array.from(moduleMap.entries()).map(([module, m]) => ({
    module,
    checksRun: m.checksRun,
    passed: m.passed,
    warnings: m.warnings,
    criticals: m.criticals,
    weight: m.weight,
    pointsLost: m.pointsLost,
  }));

  const score = Math.max(0, Math.min(100, 100 - totalPenalty));
  return { score, breakdown };
}

export async function runEngine(input: EngineInput): Promise<EngineOutput> {
  const { url, userAgent } = input;
  const startMs = Date.now();

  // Fetch page
  let fetchResult;
  try {
    fetchResult = await fetchProtected(url, userAgent);
  } catch (err) {
    let code = "UNKNOWN_ERROR";
    let message = err instanceof Error ? err.message : String(err);
    try {
      const parsed = JSON.parse(message);
      code = parsed.code ?? code;
      message = parsed.message ?? message;
    } catch {
      // not JSON
    }
    throw { code, message, status: "failed" as const };
  }

  if (input.renderMode === "browser") {
    try {
      const rendered = await renderPage(fetchResult.finalUrl, userAgent);
      fetchResult.body = rendered.html;
      fetchResult.finalUrl = rendered.finalUrl;
      fetchResult.htmlBytes = Buffer.byteLength(rendered.html, "utf8");
      fetchResult.htmlHash = (await import("node:crypto")).createHash("sha256").update(rendered.html).digest("hex");
      fetchResult.responseTimeMs += rendered.renderTimeMs;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw { code: "BROWSER_RENDER_FAILED", message: `JavaScript rendering failed: ${message}`, status: "failed" as const };
    }
  }

  // Content type check
  const ct = (fetchResult.contentType ?? "").toLowerCase();
  if (!ct.includes("text/html") && !ct.includes("application/xhtml")) {
    throw {
      code: "NON_HTML_CONTENT_TYPE",
      message: `Content-Type ${ct} is not HTML`,
      status: "failed" as const,
    };
  }

  // Robots.txt
  const origin = new URL(fetchResult.finalUrl).origin;
  const robots = await fetchRobots(origin, userAgent);

  // Load cheerio
  const cheerio = (await import("cheerio")).load(fetchResult.body, { xmlMode: false });

  // Modules
  const overviewRes = auditOverview(cheerio, {
    status: fetchResult.status,
    finalUrl: fetchResult.finalUrl,
    redirectChain: fetchResult.redirectChain,
    responseTimeMs: fetchResult.responseTimeMs,
    htmlBytes: fetchResult.htmlBytes,
    htmlHash: fetchResult.htmlHash,
    headers: fetchResult.headers,
  }, url, cheerio("html").attr("lang") ?? null);

  const headingsRes = auditHeadings(cheerio);
  const linksRes = auditLinks(cheerio, fetchResult.finalUrl, false); // broken link check optional; engine can toggle via env if needed
  const imagesRes = auditImages(cheerio);

  // Hreflang link header alternates
  const linkHeaderAlternates: { hreflang: string; href: string }[] = [];
  const linkHeader = fetchResult.headers["link"] || fetchResult.headers["Link"] || "";
  const headerRegex = /<([^>]+)>;\s*rel=["']alternate["'](?:\s*;\s*hreflang=["']([^"']+)["'])?/gi;
  let m: RegExpExecArray | null;
  while ((m = headerRegex.exec(linkHeader)) !== null) {
    linkHeaderAlternates.push({ hreflang: m[2] ?? "", href: m[1] });
  }

  const schemaRes = auditSchema(cheerio, linkHeaderAlternates);
  const socialRes = auditSocial(cheerio);
  const techRes = auditTechnologies(cheerio, fetchResult.headers["server"] ?? null);

  // Density wordCount is shared source of truth with Overview
  // We compute density first to get wordCount, then overwrite overview.facts.wordCount
  const densityRes = auditDensity(cheerio, true, new Set());

  overviewRes.facts.wordCount = densityRes.facts.wordCount;

  // Hreflang reciprocal (bounded by remaining budget)
  const reciprocalTargets = [...schemaRes.facts.hreflang, ...linkHeaderAlternates].map((entry) => {
    try {
      return { ...entry, href: new URL(entry.href, fetchResult.finalUrl).href };
    } catch {
      return entry;
    }
  });
  const reciprocal = await checkHreflangReciprocal(
    reciprocalTargets,
    fetchResult.finalUrl,
    startMs,
    20_000
  );
  schemaRes.facts.hreflangReciprocal = reciprocal.reciprocal;

  // Add hreflang reciprocal finding
  const reciprocalFailures = reciprocal.reciprocal.results.filter((result) => result.reciprocal === false).length;
  const reciprocalHasUnknown = reciprocal.reciprocal.results.some((result) => result.reciprocal === null);
  const reciprocalSeverity = reciprocalFailures > 0
    ? "warning"
    : reciprocal.reciprocal.status !== "run" || reciprocalHasUnknown
      ? "info"
      : "ok";
  const reciprocalFinding: Finding = {
    id: "schema.hreflang_reciprocal",
    module: "schema",
    severity: reciprocalSeverity as Finding["severity"],
    title: "Hreflang reciprocal check",
    whatWeChecked: "Hreflang targets reciprocally link back",
    expected: "Audited URL appears as alternate on target pages",
    actual: reciprocal.reciprocal.status === "not_run"
      ? "not_run (budget < 2s)"
      : `checked ${reciprocal.reciprocal.checked}/${reciprocal.reciprocal.total}; missing reciprocal: ${reciprocalFailures}`,
    evidence: {
      snippet: reciprocal.reciprocal.results.map((r) => `${r.target}: ${r.reciprocal ?? "error"}`).join("; ") || null,
      selectorOrPath: "link[rel=alternate][hreflang]",
      matchedValue: String(reciprocal.reciprocal.checked),
      position: null,
    },
    whyItMatters: "Incorrect hreflang can cause wrong locale in search results",
    recommendation: "Ensure reciprocal hreflang links exist",
    weight: 2,
    penalty: Math.min(2, reciprocalFailures),
    referenceUrl: "https://developers.google.com/search/docs/crawling-indexing/localized-versions",
  };

  const allFindings = mergeFindings(
    overviewRes.findings,
    headingsRes.findings,
    linksRes.findings,
    imagesRes.findings,
    schemaRes.findings,
    socialRes.findings,
    densityRes.findings,
    techRes.findings,
    [reciprocalFinding]
  );

  // Robots finding
  const robotsNote = robots.note ?? (robots.available ? "available" : "unavailable");
  const robotsSeverity = robots.status === 404 ? "ok" : robots.available ? "ok" : "info";
  allFindings.push({
    id: "overview.robots_txt",
    module: "overview",
    severity: robotsSeverity,
    title: "robots.txt",
    whatWeChecked: "robots.txt presence and parseability",
    expected: "Readable robots.txt or 404 (allow all)",
    actual: robotsNote,
    evidence: {
      snippet: robots.note ?? null,
      selectorOrPath: "/robots.txt",
      matchedValue: String(robots.disallowCount),
      position: null,
    },
    whyItMatters: "robots.txt controls crawler access",
    recommendation: "Ensure robots.txt is accessible and correct",
    weight: 3,
    penalty: robots.status === 404 || robots.available ? 0 : 1,
    referenceUrl: "https://developers.google.com/search/docs/crawling-indexing/robots/intro",
  });

  assertChecksInTable(new Set(allFindings.map((f) => f.id)));

  const { score, breakdown } = computeScore(allFindings);

  const rawFacts: RawFacts = {
    overview: overviewRes.facts,
    headings: headingsRes.facts,
    links: linksRes.facts,
    images: imagesRes.facts,
    schema: schemaRes.facts,
    social: socialRes.facts,
    density: densityRes.facts,
    technologies: techRes.facts,
    robots: {
      available: robots.available,
      status: robots.status,
      disallowCount: robots.disallowCount,
      sitemaps: robots.sitemaps,
      note: robots.note,
    },
    ua: {
      diff: {
        status: { default: fetchResult.status, crawler: null },
        htmlBytes: { default: fetchResult.htmlBytes, crawler: null },
        robotsDirectives: { default: overviewRes.facts.robotsMeta.directives, crawler: [] },
        blocked: null,
      },
    },
    meta: {
      version: RAW_FACTS_VERSION,
      scoringTableVersion: SCORING_TABLE_VERSION,
      fetchedAt: new Date(startMs).toISOString(),
      userAgent,
      renderMode: input.renderMode,
    },
  };

  return {
    score,
    scoreBreakdown: breakdown,
    rawFacts,
    findings: allFindings,
  };
}
