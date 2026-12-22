// lib/audit/modules/images.ts
import type { CheerioAPI } from "cheerio";
import type { ImageRow, RawFactsImages, Finding, Severity } from "@/lib/audit/types";
import { scoringMap } from "@/lib/audit/scoring-table";

export function auditImages($: CheerioAPI): {
  facts: RawFactsImages;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const list: ImageRow[] = [];

  let missingAlt = 0;
  let emptyAlt = 0;
  let altOver120 = 0;
  let missingDimensions = 0;

  $("img").each((_, el) => {
    const src = $(el).attr("src") ?? "";
    const alt = $(el).attr("alt");
    const width = $(el).attr("width");
    const height = $(el).attr("height");

    const w = width ? Number(width) : null;
    const h = height ? Number(height) : null;

    const row: ImageRow = {
      src,
      alt: alt ?? null,
      width: w,
      height: h,
    };
    list.push(row);

    if (alt === undefined) missingAlt += 1;
    else if (alt === "") emptyAlt += 1;
    else if (alt.length > 120) altOver120 += 1;

    if (!width || !height) missingDimensions += 1;
  });

  const total = list.length;

  findings.push({
    id: "images.alt_present",
    module: "images",
    severity: (missingAlt + emptyAlt) > 0 ? "warning" : "ok",
    title: "Image alt text",
    whatWeChecked: "img elements with missing or empty alt",
    expected: "All images have descriptive alt",
    actual: `${missingAlt + emptyAlt} of ${total} missing/empty`,
    evidence: {
      snippet: list.filter((i) => !i.alt).map((i) => i.src).join(", ") || null,
      selectorOrPath: "img",
      matchedValue: String(missingAlt + emptyAlt),
      position: null,
    },
    whyItMatters: "Alt text is required for accessibility and image SEO",
    recommendation: "Add meaningful alt attributes to all images",
    weight: table.get("images.alt_present")!.weight,
    penalty: ((missingAlt + emptyAlt) / Math.max(total, 1)) * table.get("images.alt_present")!.maxPenalty,
    referenceUrl: "https://developers.google.com/search/docs/advanced/images/alt-text",
  });

  findings.push({
    id: "images.alt_length_ok",
    module: "images",
    severity: altOver120 > 0 ? "warning" : "ok",
    title: "Alt length",
    whatWeChecked: "alt text longer than 120 characters",
    expected: "≤ 120 chars",
    actual: `${altOver120} overlong`,
    evidence: { snippet: null, selectorOrPath: "img[alt]", matchedValue: String(altOver120), position: null },
    whyItMatters: "Very long alt text may be truncated",
    recommendation: "Keep alt text under 120 characters",
    weight: table.get("images.alt_length_ok")!.weight,
    penalty: altOver120 > 0 ? Math.floor(table.get("images.alt_length_ok")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://web.dev/articles/alt-text",
  });

  findings.push({
    id: "images.dimensions_present",
    module: "images",
    severity: missingDimensions > 0 ? "warning" : "ok",
    title: "Image dimensions",
    whatWeChecked: "img width and height attributes",
    expected: "All images have width/height",
    actual: `${missingDimensions} missing dimensions`,
    evidence: { snippet: null, selectorOrPath: "img", matchedValue: String(missingDimensions), position: null },
    whyItMatters: "Missing dimensions cause layout shift",
    recommendation: "Add width and height to all images",
    weight: table.get("images.dimensions_present")!.weight,
    penalty: missingDimensions > 0 ? Math.floor(table.get("images.dimensions_present")!.maxPenalty * 0.5) : 0,
    referenceUrl: "https://web.dev/articles/optimize-cls",
  });

  const facts: RawFactsImages = {
    total,
    missingAlt,
    emptyAlt,
    altOver120,
    missingDimensions,
    list,
  };

  return { facts, findings };
}
