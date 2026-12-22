/**
 * ScopeSEO — Headings module.
 * Ordered H1–H6 tree, skipped levels, empty headings, multiple H1s, overlong (>70 chars).
 */

import type { CheerioAPI } from "cheerio";
import type { RawFactsHeadings, Finding, Severity } from "@/lib/audit/types";
import { SCORING_TABLE, scoringMap } from "@/lib/audit/scoring-table";

export function auditHeadings($: CheerioAPI): {
  facts: RawFactsHeadings;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const tree: RawFactsHeadings["tree"] = [];
  let h1Count = 0;
  let skipped = false;
  const emptyHeadings: RawFactsHeadings["emptyHeadings"] = [];
  const overlong: RawFactsHeadings["overlongHeadings"] = [];

  let prevLevel: number | null = null;

  $("h1, h2, h3, h4, h5, h6").each((i, el) => {
    const tag = el.tagName.toUpperCase();
    const level = Number(tag[1]);
    const text = $(el).text().trim();
    const index = i;

    tree.push({ tag, text, level, index });

    if (tag === "H1") h1Count += 1;
    if (text.length === 0) emptyHeadings.push({ tag, index });
    if (text.length > 70) overlong.push({ tag, text, length: text.length });

    if (prevLevel !== null && level > prevLevel + 1) skipped = true;
    prevLevel = level;
  });

  const multipleH1 = h1Count > 1;

  findings.push({
    id: "headings.h1_present",
    module: "headings",
    severity: h1Count === 0 ? "critical" : "ok",
    title: "H1 presence",
    whatWeChecked: "At least one H1 exists",
    expected: "One or more H1",
    actual: h1Count === 0 ? "missing" : `${h1Count} found`,
    evidence: { snippet: h1Count > 0 ? tree.find((t) => t.tag === "H1")?.text ?? null : null, selectorOrPath: "h1", matchedValue: String(h1Count), position: null },
    whyItMatters: "H1 defines the main topic of the page",
    recommendation: "Add a single descriptive H1",
    weight: table.get("headings.h1_present")!.weight,
    penalty: h1Count === 0 ? table.get("headings.h1_present")!.maxPenalty : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/title-link",
  });

  findings.push({
    id: "headings.h1_single",
    module: "headings",
    severity: multipleH1 ? "warning" : "ok",
    title: "Single H1",
    whatWeChecked: "Exactly one H1",
    expected: "1 H1",
    actual: `${h1Count} H1s`,
    evidence: { snippet: null, selectorOrPath: "h1", matchedValue: String(h1Count), position: null },
    whyItMatters: "Multiple H1s can dilute topic focus",
    recommendation: "Use one H1 per page",
    weight: table.get("headings.h1_single")!.weight,
    penalty: multipleH1 ? table.get("headings.h1_single")!.maxPenalty : 0,
    referenceUrl: "https://www.w3.org/WAI/tutorials/page-structure/headings/",
  });

  findings.push({
    id: "headings.no_skipped_levels",
    module: "headings",
    severity: skipped ? "warning" : "ok",
    title: "Heading level sequence",
    whatWeChecked: "No skipped heading levels (e.g. H1 → H3)",
    expected: "Sequential levels",
    actual: skipped ? "skipped levels detected" : "ok",
    evidence: { snippet: null, selectorOrPath: "h1-h6", matchedValue: skipped ? "yes" : "no", position: null },
    whyItMatters: "Skipped levels hurt accessibility and structure",
    recommendation: "Use heading levels in order",
    weight: table.get("headings.no_skipped_levels")!.weight,
    penalty: skipped ? table.get("headings.no_skipped_levels")!.maxPenalty : 0,
    referenceUrl: "https://www.w3.org/WAI/tutorials/page-structure/headings/",
  });

  findings.push({
    id: "headings.no_empty_headings",
    module: "headings",
    severity: emptyHeadings.length > 0 ? "warning" : "ok",
    title: "Empty headings",
    whatWeChecked: "H1–H6 with no text content",
    expected: "No empty headings",
    actual: `${emptyHeadings.length} empty`,
    evidence: { snippet: emptyHeadings.map((e) => `${e.tag}#${e.index}`).join(", ") || null, selectorOrPath: "h1-h6", matchedValue: String(emptyHeadings.length), position: null },
    whyItMatters: "Empty headings create accessibility issues",
    recommendation: "Fill or remove empty headings",
    weight: table.get("headings.no_empty_headings")!.weight,
    penalty: emptyHeadings.length > 0 ? Math.floor(table.get("headings.no_empty_headings")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://www.w3.org/WAI/tutorials/page-structure/headings/",
  });

  findings.push({
    id: "headings.no_overlong_headings",
    module: "headings",
    severity: overlong.length > 0 ? "warning" : "ok",
    title: "Overlong headings",
    whatWeChecked: "Headings longer than 70 characters",
    expected: "≤ 70 chars per heading",
    actual: `${overlong.length} overlong`,
    evidence: { snippet: overlong.map((o) => `${o.tag}: "${o.text}"`).join("; ") || null, selectorOrPath: "h1-h6", matchedValue: String(overlong.length), position: null },
    whyItMatters: "Very long headings may be truncated in SERPs",
    recommendation: "Shorten headings to ≤ 70 characters",
    weight: table.get("headings.no_overlong_headings")!.weight,
    penalty: overlong.length > 0 ? Math.floor(table.get("headings.no_overlong_headings")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/title-link",
  });

  const facts: RawFactsHeadings = {
    tree,
    skippedLevels: skipped,
    emptyHeadings,
    multipleH1,
    overlongHeadings: overlong,
  };

  return { facts, findings };
}
