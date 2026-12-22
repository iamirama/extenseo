// lib/audit/modules/schema.ts
import type { CheerioAPI } from "cheerio";
import type {
  RawFactsSchema,
  JsonLdBlock,
  MicrodataItem,
  HreflangEntry,
  SchemaRequiredMissing,
  Finding,
} from "@/lib/audit/types";
import { scoringMap } from "@/lib/audit/scoring-table";

const REQUIRED_FIELDS: Record<string, string[]> = {
  Article: ["headline", "datePublished", "author"],
  Product: ["name", "offers", "image"],
  Organization: ["name", "url", "logo"],
  BreadcrumbList: ["itemListElement"],
  FAQPage: ["mainEntity"],
  LocalBusiness: ["name", "address", "telephone"],
};

interface JsonLdEntity {
  type: string;
  properties: Record<string, unknown>;
}

function collectJsonLdEntities(value: unknown, out: JsonLdEntity[] = []): JsonLdEntity[] {
  if (Array.isArray(value)) {
    for (const item of value) collectJsonLdEntities(item, out);
    return out;
  }
  if (!value || typeof value !== "object") return out;
  const node = value as Record<string, unknown>;
  const rawType = node["@type"];
  const types = (Array.isArray(rawType) ? rawType : [rawType]).filter((v): v is string => typeof v === "string");
  for (const type of types) out.push({ type: type.split(/[/:]/).pop() ?? type, properties: node });
  if (Array.isArray(node["@graph"])) collectJsonLdEntities(node["@graph"], out);
  if (Array.isArray(node["mainEntity"])) collectJsonLdEntities(node["mainEntity"], out);
  return out;
}

function parseJsonLd($: CheerioAPI): { blocks: JsonLdBlock[]; entities: JsonLdEntity[] } {
  const blocks: JsonLdBlock[] = [];
  const entities: JsonLdEntity[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html()?.trim() ?? "";
    try {
      const parsed = JSON.parse(raw);
      const found = collectJsonLdEntities(parsed);
      entities.push(...found);
      const types = [...new Set(found.map((item) => item.type))];
      blocks.push({ valid: true, snippet: raw.slice(0, 200), type: types.join(", ") || null, parseError: null });
    } catch (err) {
      blocks.push({
        valid: false,
        snippet: raw.slice(0, 300),
        type: null,
        parseError: err instanceof Error ? err.message : "invalid JSON",
      });
    }
  });
  return { blocks, entities };
}

function parseMicrodata($: CheerioAPI): MicrodataItem[] {
  const items: MicrodataItem[] = [];
  const rootItems = $("[itemscope]");
  rootItems.each((_, el) => {
    const itemType = $(el).attr("itemtype") ?? "";
    const props: Record<string, string> = {};
    $(el).find("[itemprop]").each((_, p) => {
      const name = $(p).attr("itemprop") ?? "";
      const val = $(p).attr("content") ?? $(p).text().trim();
      props[name] = val;
    });
    items.push({ type: itemType.split("/").pop() ?? itemType, properties: props });
  });
  return items;
}

function parseHreflang($: CheerioAPI): HreflangEntry[] {
  const entries: HreflangEntry[] = [];
  $('link[rel="alternate"][hreflang]').each((_, el) => {
    const hreflang = $(el).attr("hreflang") ?? "";
    const href = $(el).attr("href") ?? "";
    if (hreflang && href) entries.push({ hreflang, href });
  });
  return entries;
}

function requiredMissingFor(type: string, props: Record<string, string>): SchemaRequiredMissing | null {
  const required = REQUIRED_FIELDS[type];
  if (!required) return null;
  const missing = required.filter((f) => !props[f]);
  return missing.length > 0 ? { type, missing } : null;
}

export function auditSchema(
  $: CheerioAPI,
  linkHeaderAlternates: HreflangEntry[] = []
): {
  facts: RawFactsSchema;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const parsedJsonLd = parseJsonLd($);
  const jsonLd = parsedJsonLd.blocks;
  const jsonLdEntities = parsedJsonLd.entities;
  const microdata = parseMicrodata($);
  const hreflang = parseHreflang($);

  const invalidJsonLd = jsonLd.filter((b) => !b.valid);

  findings.push({
    id: "schema.jsonld_valid",
    module: "schema",
    severity: invalidJsonLd.length > 0 ? "critical" : "ok",
    title: "JSON-LD validity",
    whatWeChecked: "application/ld+json script blocks parse as valid JSON",
    expected: "All JSON-LD blocks valid",
    actual: `${invalidJsonLd.length} invalid`,
    evidence: {
      snippet: invalidJsonLd.map((b) => b.snippet).join("; ") || null,
      selectorOrPath: 'script[type="application/ld+json"]',
      matchedValue: String(invalidJsonLd.length),
      position: null,
    },
    whyItMatters: "Invalid structured data is ignored by search engines",
    recommendation: "Fix JSON-LD syntax errors",
    weight: table.get("schema.jsonld_valid")!.weight,
    penalty: invalidJsonLd.length > 0 ? table.get("schema.jsonld_valid")!.maxPenalty : 0,
    referenceUrl: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
  });

  // Required missing fields across microdata and json-ld types found
  const missingList: SchemaRequiredMissing[] = [];
  for (const item of microdata) {
    const m = requiredMissingFor(item.type, item.properties);
    if (m) missingList.push(m);
  }
  for (const entity of jsonLdEntities) {
    const props = Object.fromEntries(
      Object.entries(entity.properties).filter(([key, value]) => key !== "@type" && value !== null && value !== undefined && value !== "")
    ) as Record<string, string>;
    const m = requiredMissingFor(entity.type, props);
    if (m) missingList.push(m);
  }

  // de-duplicate by type+missing joined
  const seenMissing = new Set<string>();
  const uniqueMissing = missingList.filter((m) => {
    const key = `${m.type}:${m.missing.join(",")}`;
    if (seenMissing.has(key)) return false;
    seenMissing.add(key);
    return true;
  });

  findings.push({
    id: "schema.required_fields_present",
    module: "schema",
    severity: uniqueMissing.length > 0 ? "warning" : "ok",
    title: "Schema required fields",
    whatWeChecked: "Article, Product, Organization, BreadcrumbList, FAQPage, LocalBusiness required fields",
    expected: "All required fields present",
    actual: `${uniqueMissing.length} types with missing fields`,
    evidence: {
      snippet: uniqueMissing.map((m) => `${m.type}: ${m.missing.join(", ")}`).join("; ") || null,
      selectorOrPath: "[itemscope], script[type='application/ld+json']",
      matchedValue: String(uniqueMissing.length),
      position: null,
    },
    whyItMatters: "Missing required fields reduce rich result eligibility",
    recommendation: "Add missing required properties per schema type",
    weight: table.get("schema.required_fields_present")!.weight,
    penalty: Math.min(uniqueMissing.length, 2) * Math.floor(table.get("schema.required_fields_present")!.maxPenalty * 0.5),
    referenceUrl: "https://schema.org/",
  });

  const hasHreflang = hreflang.length > 0 || linkHeaderAlternates.length > 0;
  findings.push({
    id: "schema.hreflang_entries_present",
    module: "schema",
    severity: hasHreflang ? "ok" : "info",
    title: "Hreflang alternates",
    whatWeChecked: "<link rel=alternate hreflang> and Link header entries",
    expected: "Hreflang alternates present for multi-language sites",
    actual: hasHreflang ? "found" : "none",
    evidence: {
      snippet: hreflang.map((h) => `${h.hreflang}: ${h.href}`).join("; ") || null,
      selectorOrPath: 'link[rel="alternate"][hreflang]',
      matchedValue: String(hreflang.length + linkHeaderAlternates.length),
      position: null,
    },
    whyItMatters: "Hreflang helps serve the correct language/region URL",
    recommendation: "Add hreflang alternates if site targets multiple locales",
    weight: table.get("schema.hreflang_entries_present")!.weight,
    penalty: hasHreflang ? 0 : Math.floor(table.get("schema.hreflang_entries_present")!.maxPenalty * 0.25),
    referenceUrl: "https://developers.google.com/search/docs/crawling-indexing/localized-versions",
  });

  const facts: RawFactsSchema = {
    jsonLd,
    microdata,
    hreflang,
    hreflangLinkHeader: linkHeaderAlternates,
    hreflangReciprocal: { status: "not_run", checked: 0, total: 0, results: [] },
    requiredMissing: uniqueMissing,
  };

  return { facts, findings };
}
