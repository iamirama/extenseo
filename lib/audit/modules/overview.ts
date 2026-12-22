/**
 * ScopeSEO — Overview module.
 * Title, meta description, canonical, robots meta + X-Robots-Tag, lang, viewport,
 * word count, H1–H6 distribution, image/link counts, response time, HTML size, status, final URL.
 */

import type { CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import type {
  RawFactsOverview,
  Finding,
  Severity,
} from "@/lib/audit/types";
import { SCORING_TABLE, scoringMap } from "@/lib/audit/scoring-table";

function lengthCheck(
  value: string | null,
  min: number,
  max: number
): { ok: boolean; tooShort: boolean; tooLong: boolean } {
  if (!value) return { ok: false, tooShort: true, tooLong: false };
  const len = value.length;
  return { ok: len >= min && len <= max, tooShort: len < min, tooLong: len > max };
}

export function auditOverview(
  $: CheerioAPI,
  fetchResult: {
    status: number;
    finalUrl: string | null;
    redirectChain: string[];
    responseTimeMs: number | null;
    htmlBytes: number | null;
    htmlHash: string | null;
    headers: Record<string, string>;
  },
  url: string,
  htmlLangValue: string | null
): {
  facts: RawFactsOverview;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();

  // --- Title ---
  const titleEl = $("title").first();
  const titleText = titleEl.length ? titleEl.text().trim() : null;
  const titleLen = titleText ? titleText.length : 0;
  const titleOk = lengthCheck(titleText, 10, 60);

  const titleSeverity: Severity = titleText ? (titleOk.ok ? "ok" : "warning") : "critical";
  findings.push({
    id: "overview.title_present",
    module: "overview",
    severity: titleSeverity,
    title: "Page title",
    whatWeChecked: "Presence of <title> element",
    expected: "Non-empty <title>",
    actual: titleText ?? "missing",
    evidence: { snippet: titleText ?? null, selectorOrPath: "head > title", matchedValue: titleText, position: null },
    whyItMatters: "Title is a primary on-page SEO signal",
    recommendation: "Add a concise, descriptive <title>",
    weight: table.get("overview.title_present")?.weight ?? 9,
    penalty: titleText ? (titleOk.ok ? 0 : table.get("overview.title_present")!.maxPenalty) : table.get("overview.title_present")!.maxPenalty,
    referenceUrl: "https://developers.google.com/search/docs/appearance/title-link",
  });

  findings.push({
    id: "overview.title_length_ok",
    module: "overview",
    severity: titleText ? (titleOk.ok ? "ok" : "warning") : "ok",
    title: "Title length",
    whatWeChecked: "<title> character count (10–60)",
    expected: "10 to 60 characters",
    actual: titleText ? `${titleLen} chars` : "missing",
    evidence: { snippet: titleText ?? null, selectorOrPath: "head > title", matchedValue: String(titleLen), position: null },
    whyItMatters: "Too short/long titles may be truncated or ignored",
    recommendation: "Keep title between 10 and 60 characters",
    weight: table.get("overview.title_length_ok")!.weight,
    penalty: titleText ? (titleOk.ok ? 0 : Math.floor(table.get("overview.title_length_ok")!.maxPenalty * 0.5)) : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/title-link",
  });

  // --- Meta Description ---
  const metaDescEl = $('meta[name="description"]').first();
  const metaDesc = metaDescEl.length ? (metaDescEl.attr("content") ?? null) : null;
  const descLen = metaDesc ? metaDesc.length : 0;
  const descOk = lengthCheck(metaDesc, 50, 160);

  const descSeverity: Severity = metaDesc ? (descOk.ok ? "ok" : "warning") : "critical";
  findings.push({
    id: "overview.meta_description_present",
    module: "overview",
    severity: descSeverity,
    title: "Meta description",
    whatWeChecked: "Presence of meta[name=description]",
    expected: "Non-empty meta description",
    actual: metaDesc ?? "missing",
    evidence: { snippet: metaDesc ?? null, selectorOrPath: 'head > meta[name="description"]', matchedValue: metaDesc, position: null },
    whyItMatters: "Meta description affects CTR from SERPs",
    recommendation: "Add a unique meta description",
    weight: table.get("overview.meta_description_present")!.weight,
    penalty: metaDesc ? (descOk.ok ? 0 : table.get("overview.meta_description_present")!.maxPenalty) : table.get("overview.meta_description_present")!.maxPenalty,
    referenceUrl: "https://developers.google.com/search/docs/appearance/snippet",
  });

  findings.push({
    id: "overview.meta_description_length_ok",
    module: "overview",
    severity: metaDesc ? (descOk.ok ? "ok" : "warning") : "ok",
    title: "Meta description length",
    whatWeChecked: "Meta description character count (50–160)",
    expected: "50 to 160 characters",
    actual: metaDesc ? `${descLen} chars` : "missing",
    evidence: { snippet: metaDesc ?? null, selectorOrPath: 'head > meta[name="description"]', matchedValue: String(descLen), position: null },
    whyItMatters: "Descriptions outside range may be truncated",
    recommendation: "Keep meta description between 50 and 160 characters",
    weight: table.get("overview.meta_description_length_ok")!.weight,
    penalty: metaDesc ? (descOk.ok ? 0 : Math.floor(table.get("overview.meta_description_length_ok")!.maxPenalty * 0.5)) : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/snippet",
  });

  // --- Canonical ---
  const canonicalEl = $('link[rel="canonical"]').first();
  const canonicalHref = canonicalEl.length ? (canonicalEl.attr("href") ?? null) : null;
  let isSelf = false;
  if (canonicalHref) {
    try {
      const canonicalUrl = new URL(canonicalHref, fetchResult.finalUrl ?? url);
      const auditedUrl = new URL(fetchResult.finalUrl ?? url);
      canonicalUrl.hash = "";
      auditedUrl.hash = "";
      isSelf = canonicalUrl.href === auditedUrl.href;
    } catch {
      isSelf = false;
    }
  }

  findings.push({
    id: "overview.canonical_present",
    module: "overview",
    severity: canonicalHref ? "ok" : "warning",
    title: "Canonical tag",
    whatWeChecked: "Presence of <link rel=canonical>",
    expected: "Canonical link present",
    actual: canonicalHref ?? "missing",
    evidence: { snippet: canonicalHref ?? null, selectorOrPath: 'head > link[rel="canonical"]', matchedValue: canonicalHref, position: null },
    whyItMatters: "Prevents duplicate content issues",
    recommendation: "Add self-referencing canonical if missing",
    weight: table.get("overview.canonical_present")!.weight,
    penalty: canonicalHref ? 0 : table.get("overview.canonical_present")!.maxPenalty,
    referenceUrl: "https://developers.google.com/search/docs/crawling-duplicate-content/canonicalization",
  });

  findings.push({
    id: "overview.canonical_self_referencing",
    module: "overview",
    severity: canonicalHref ? (isSelf ? "ok" : "warning") : "ok",
    title: "Canonical self-referencing",
    whatWeChecked: "Canonical equals audited URL",
    expected: "Canonical is self-referencing",
    actual: canonicalHref ? (isSelf ? "yes" : "no") : "N/A",
    evidence: { snippet: canonicalHref ?? null, selectorOrPath: 'head > link[rel="canonical"]', matchedValue: canonicalHref, position: null },
    whyItMatters: "Non-self-referencing canonical may consolidate signals elsewhere",
    recommendation: "Use canonical that points to this URL",
    weight: table.get("overview.canonical_self_referencing")!.weight,
    penalty: canonicalHref ? (isSelf ? 0 : table.get("overview.canonical_self_referencing")!.maxPenalty) : 0,
    referenceUrl: "https://developers.google.com/search/docs/crawling-duplicate-content/canonicalization",
  });

  // --- Robots Meta + X-Robots-Tag ---
  const robotsMetaEl = $('meta[name="robots"]').first();
  const robotsDirectives = robotsMetaEl.length ? ((robotsMetaEl.attr("content") ?? "").split(",").map((s) => s.trim()).filter(Boolean)) : [];
  const xRobotsHeader = (fetchResult.headers?.["x-robots-tag"] ?? fetchResult.headers?.["X-Robots-Tag"] ?? "")
    .split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  const allRobotsDirectives = [...robotsDirectives.map((value) => value.toLowerCase()), ...xRobotsHeader];
  const hasNoindex = allRobotsDirectives.includes("noindex");
  const hasNofollow = allRobotsDirectives.includes("nofollow");

  findings.push({
    id: "overview.robots_meta_valid",
    module: "overview",
    severity: (hasNoindex || hasNofollow) ? "warning" : "ok",
    title: "Robots meta directive",
    whatWeChecked: "meta[name=robots] content",
    expected: "No noindex/nofollow unless intended",
    actual: allRobotsDirectives.length ? allRobotsDirectives.join(", ") : "none",
    evidence: { snippet: allRobotsDirectives.join(", ") || null, selectorOrPath: 'meta[name="robots"] + X-Robots-Tag', matchedValue: allRobotsDirectives.join(", ") || null, position: null },
    whyItMatters: "noindex/nofollow can remove page from search results",
    recommendation: "Remove noindex/nofollow if page should be indexed",
    weight: table.get("overview.robots_meta_valid")!.weight,
    penalty: (hasNoindex || hasNofollow) ? Math.floor(table.get("overview.robots_meta_valid")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag",
  });

  // --- HTML lang ---
  const htmlLang = $("html").attr("lang") ?? htmlLangValue ?? null;
  findings.push({
    id: "overview.html_lang_present",
    module: "overview",
    severity: htmlLang ? "ok" : "warning",
    title: "HTML language",
    whatWeChecked: "lang attribute on <html>",
    expected: "Valid language attribute",
    actual: htmlLang ?? "missing",
    evidence: { snippet: htmlLang, selectorOrPath: "html[lang]", matchedValue: htmlLang, position: null },
    whyItMatters: "Assists screen readers and search engines",
    recommendation: "Add lang attribute to <html>",
    weight: table.get("overview.html_lang_present")!.weight,
    penalty: htmlLang ? 0 : table.get("overview.html_lang_present")!.maxPenalty,
    referenceUrl: "https://www.w3.org/International/questions/qa-html-language-declarations",
  });

  // --- Viewport ---
  const viewportEl = $('meta[name="viewport"]').first();
  const viewport = viewportEl.length ? (viewportEl.attr("content") ?? null) : null;
  findings.push({
    id: "overview.viewport_present",
    module: "overview",
    severity: viewport ? "ok" : "warning",
    title: "Viewport meta tag",
    whatWeChecked: "Presence of meta[name=viewport]",
    expected: "Viewport tag present",
    actual: viewport ?? "missing",
    evidence: { snippet: viewport, selectorOrPath: 'head > meta[name="viewport"]', matchedValue: viewport, position: null },
    whyItMatters: "Critical for mobile-friendly rendering",
    recommendation: "Add viewport meta tag",
    weight: table.get("overview.viewport_present")!.weight,
    penalty: viewport ? 0 : table.get("overview.viewport_present")!.maxPenalty,
    referenceUrl: "https://developer.mozilla.org/docs/Web/HTML/Element/meta/attr/viewport",
  });

  // --- Response time ---
  const rt = fetchResult.responseTimeMs ?? 0;
  const rtSeverity: Severity = rt > 8000 ? "critical" : rt > 3000 ? "warning" : "ok";
  findings.push({
    id: "overview.response_time_ok",
    module: "overview",
    severity: rtSeverity,
    title: "Response time",
    whatWeChecked: "Server response time",
    expected: "< 3000 ms",
    actual: `${rt} ms`,
    evidence: { snippet: `${rt} ms`, matchedValue: String(rt), position: null },
    whyItMatters: "Slow responses hurt crawl budget and UX",
    recommendation: "Investigate server performance if > 3s",
    weight: table.get("overview.response_time_ok")!.weight,
    penalty: rt > 8000 ? table.get("overview.response_time_ok")!.maxPenalty : rt > 3000 ? Math.floor(table.get("overview.response_time_ok")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://web.dev/articles/performance",
  });

  // --- Heading distribution ---
  const dist: Record<string, number> = {};
  for (let i = 1; i <= 6; i++) {
    dist[`H${i}`] = $(`h${i}`).length;
  }

  // --- Image / Link counts ---
  const imageCount = $("img").length;
  const linkCount = $("a[href]").length;

  const facts: RawFactsOverview = {
    httpStatus: fetchResult.status,
    finalUrl: fetchResult.finalUrl,
    redirectChain: fetchResult.redirectChain,
    responseTimeMs: fetchResult.responseTimeMs,
    htmlBytes: fetchResult.htmlBytes,
    htmlHash: fetchResult.htmlHash,
    title: { value: titleText, length: titleLen },
    metaDescription: { value: metaDesc, length: descLen },
    canonical: { href: canonicalHref, isSelfReferencing: isSelf },
    robotsMeta: { directives: robotsDirectives, xRobotsTag: xRobotsHeader },
    htmlLang,
    viewport,
    wordCount: 0, // filled by density module (shared source of truth)
    headingsDistribution: dist,
    imageCount,
    linkCount,
  };

  return { facts, findings };
}
