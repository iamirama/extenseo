/**
 * ScopeSEO — Links module.
 * Total, unique, internal vs external, table with attributes.
 * Optional bounded broken-link check (HEAD, max 30, concurrency 5, 8s timeout).
 */

import type { CheerioAPI } from "cheerio";
import type { LinkRow, RawFactsLinks, Finding, Severity } from "@/lib/audit/types";
import { SCORING_TABLE, scoringMap } from "@/lib/audit/scoring-table";

function normalizeUrl(href: string, base: string): string | null {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}

function getRelFlags(rel: string | null): { follow: boolean; sponsored: boolean; ugc: boolean } {
  const r = (rel || "").toLowerCase().split(/\s+/).filter(Boolean);
  return {
    follow: !r.includes("nofollow"),
    sponsored: r.includes("sponsored"),
    ugc: r.includes("ugc"),
  };
}

export function auditLinks(
  $: CheerioAPI,
  auditedUrl: string,
  checkBroken: boolean = false
): {
  facts: RawFactsLinks;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const auditedHost = new URL(auditedUrl).hostname;

  const rows: LinkRow[] = [];
  const seen = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const text = $(el).text().trim();
    const normalized = normalizeUrl(href, auditedUrl);
    if (!normalized) return;

    const rel = $(el).attr("rel") ?? "";
    const flags = getRelFlags(rel);
    const emptyAnchor = text.length === 0;

    const row: LinkRow = {
      url: normalized,
      anchorText: text,
      rel,
      follow: flags.follow,
      sponsored: flags.sponsored,
      ugc: flags.ugc,
      emptyAnchor,
    };

    rows.push(row);
    if (!seen.has(normalized)) seen.add(normalized);
  });

  const internal = rows.filter((r) => {
    try { return new URL(r.url).hostname === auditedHost; } catch { return false; }
  }).length;
  const external = rows.length - internal;

  const emptyAnchorCount = rows.filter((r) => r.emptyAnchor).length;

  findings.push({
    id: "links.no_empty_anchors",
    module: "links",
    severity: emptyAnchorCount > 0 ? "warning" : "ok",
    title: "Empty anchor text",
    whatWeChecked: "Anchor elements with no visible text",
    expected: "No empty anchors",
    actual: `${emptyAnchorCount} empty`,
    evidence: { snippet: emptyAnchorCount > 0 ? `${emptyAnchorCount} links` : null, selectorOrPath: "a[href]", matchedValue: String(emptyAnchorCount), position: null },
    whyItMatters: "Empty anchors provide no context to users or crawlers",
    recommendation: "Add descriptive anchor text",
    weight: table.get("links.no_empty_anchors")!.weight,
    penalty: emptyAnchorCount > 0 ? Math.floor(table.get("links.no_empty_anchors")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/title-link",
  });

  // Broken link check note (optional; actual implementation in engine/bounded check)
  findings.push({
    id: "links.broken_link_check_run",
    module: "links",
    severity: checkBroken ? "ok" : "info",
    title: "Broken link check",
    whatWeChecked: "Bounded HEAD check of up to 30 links",
    expected: "Check performed if enabled",
    actual: checkBroken ? "run" : "not run",
    evidence: { snippet: checkBroken ? "max 30, concurrency 5, 8s timeout" : "disabled", matchedValue: checkBroken ? "run" : "not_run", position: null },
    whyItMatters: "Broken links waste crawl budget and harm UX",
    recommendation: "Enable bounded broken-link check for production audits",
    weight: table.get("links.broken_link_check_run")!.weight,
    penalty: checkBroken ? 0 : Math.floor(table.get("links.broken_link_check_run")!.maxPenalty * 0.25),
    referenceUrl: "https://developers.google.com/search/docs/crawling-indexing/fix-broken-links",
  });

  const facts: RawFactsLinks = {
    total: rows.length,
    unique: seen.size,
    internal,
    external,
    table: rows,
  };

  return { facts, findings };
}
