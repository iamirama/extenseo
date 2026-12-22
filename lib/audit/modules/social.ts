// lib/audit/modules/social.ts
import type { CheerioAPI } from "cheerio";
import type { RawFactsSocial, Finding } from "@/lib/audit/types";
import { scoringMap } from "@/lib/audit/scoring-table";

const OG_FIELDS = ["og:title", "og:type", "og:image", "og:url", "og:description", "og:site_name"];
const TWITTER_FIELDS = ["twitter:card", "twitter:title", "twitter:description", "twitter:image"];

export function auditSocial($: CheerioAPI): {
  facts: RawFactsSocial;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const og: Record<string, string | null> = {};
  const twitter: Record<string, string | null> = {};

  for (const field of OG_FIELDS) {
    const el = $(`meta[property="${field}"]`).first();
    og[field] = el.length ? (el.attr("content") ?? null) : null;
  }
  for (const field of TWITTER_FIELDS) {
    const el = $(`meta[name="${field}"]`).first();
    twitter[field] = el.length ? (el.attr("content") ?? null) : null;
  }

  const missingOg = OG_FIELDS.filter((f) => !og[f]);

  findings.push({
    id: "social.og_complete",
    module: "social",
    severity: missingOg.length > 0 ? "warning" : "ok",
    title: "Open Graph completeness",
    whatWeChecked: "og:title, og:type, og:image, og:url presence",
    expected: "Core OG fields present",
    actual: `${missingOg.length} missing`,
    evidence: {
      snippet: missingOg.join(", ") || null,
      selectorOrPath: 'meta[property^="og:"]',
      matchedValue: String(missingOg.length),
      position: null,
    },
    whyItMatters: "Open Graph controls how links appear on social platforms",
    recommendation: "Add missing Open Graph meta tags",
    weight: table.get("social.og_complete")!.weight,
    penalty: missingOg.length * Math.floor(table.get("social.og_complete")!.maxPenalty * 0.5),
    referenceUrl: "https://ogp.me/",
  });

  const hasTwitterCard = !!twitter["twitter:card"];
  findings.push({
    id: "social.twitter_card_present",
    module: "social",
    severity: hasTwitterCard ? "ok" : "warning",
    title: "Twitter Card",
    whatWeChecked: "twitter:card presence",
    expected: "twitter:card defined",
    actual: twitter["twitter:card"] ?? "missing",
    evidence: {
      snippet: twitter["twitter:card"] || null,
      selectorOrPath: 'meta[name="twitter:card"]',
      matchedValue: twitter["twitter:card"] || null,
      position: null,
    },
    whyItMatters: "Twitter Card enables rich tweets",
    recommendation: "Add twitter:card meta tag",
    weight: table.get("social.twitter_card_present")!.weight,
    penalty: hasTwitterCard ? 0 : Math.floor(table.get("social.twitter_card_present")!.maxPenalty * 0.5),
    referenceUrl: "https://developer.twitter.com/en/docs/twitter-for-websites/cards/overview/markup",
  });

  const facts: RawFactsSocial = { og, twitter };
  return { facts, findings };
}
