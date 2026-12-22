import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { load, type CheerioAPI } from "cheerio";
import { auditDensity } from "@/lib/audit/modules/density";
import { auditOverview } from "@/lib/audit/modules/overview";
import { auditHeadings } from "@/lib/audit/modules/headings";
import { auditImages } from "@/lib/audit/modules/images";
import { auditSchema } from "@/lib/audit/modules/schema";
import { auditSocial } from "@/lib/audit/modules/social";
import { auditLinks } from "@/lib/audit/modules/links";
import { parseRobotsTxt, parseRobotsSitemaps, isBlockedByRobots } from "@/lib/audit/robots";
import { SCORING_TABLE, SCORING_TABLE_VERSION, scoringMap, assertChecksInTable } from "@/lib/audit/scoring-table";
import { normalizeCrawlUrl } from "@/lib/audit/crawler";

const FIXTURE_DIR = join(process.cwd(), "tests/fixtures");

function loadFixture(name: string): CheerioAPI {
  return load(readFileSync(join(FIXTURE_DIR, name), "utf8"));
}

describe("Scoring table integrity", () => {
  it("should export a typed constant with version", () => {
    expect(SCORING_TABLE_VERSION).toBeDefined();
    expect(Array.isArray(SCORING_TABLE)).toBe(true);
    expect(SCORING_TABLE.length).toBeGreaterThan(0);
  });

  it("should have unique checkIds", () => {
    const ids = SCORING_TABLE.map((e) => e.checkId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("should have non-negative weights and penalties", () => {
    for (const entry of SCORING_TABLE) {
      expect(entry.weight).toBeGreaterThanOrEqual(0);
      expect(entry.maxPenalty).toBeGreaterThanOrEqual(0);
      expect(typeof entry.formula).toBe("string");
    }
  });
});

describe("Module: Overview", () => {
  it("perfect page should pass title and meta description", () => {
    const $ = loadFixture("perfect.html");
    const { findings } = auditOverview($, {
      status: 200,
      finalUrl: "https://example.com/",
      redirectChain: ["https://example.com/"],
      responseTimeMs: 200,
      htmlBytes: 1000,
      htmlHash: "abc",
      headers: {},
    }, "https://example.com/", "en");

    const titlePresent = findings.find((f: any) => f.id === "overview.title_present");
    expect(titlePresent!.severity).toBe("ok");
    expect(titlePresent!.penalty).toBe(0);
  });

  it("missing title should be critical", () => {
    const $ = loadFixture("missing-title.html");
    const { findings } = auditOverview($, {
      status: 200,
      finalUrl: "https://example.com/",
      redirectChain: [],
      responseTimeMs: 100,
      htmlBytes: 500,
      htmlHash: "abc",
      headers: {},
    }, "https://example.com/", "en");

    const titlePresent = findings.find((f: any) => f.id === "overview.title_present");
    expect(titlePresent!.severity).toBe("critical");
  });
});

describe("Module: Headings", () => {
  it("should detect three H1s", () => {
    const $ = loadFixture("three-h1.html");
    const { facts, findings } = auditHeadings($);

    expect(facts.multipleH1).toBe(true);
    const h1Single = findings.find((f: any) => f.id === "headings.h1_single");
    expect(h1Single!.severity).toBe("warning");
  });

  it("should detect skipped heading level", () => {
    const $ = loadFixture("skipped-level.html");
    const { facts } = auditHeadings($);

    expect(facts.skippedLevels).toBe(true);
  });
});

describe("Module: Images", () => {
  it("should detect missing and empty alt", () => {
    const $ = loadFixture("missing-alt.html");
    const { facts } = auditImages($);

    expect(facts.missingAlt).toBe(1);
    expect(facts.emptyAlt).toBe(1);
    expect(facts.total).toBe(3);
  });
});

describe("Module: Schema", () => {
  it("should detect invalid JSON-LD", () => {
    const $ = loadFixture("invalid-jsonld.html");
    const { facts } = auditSchema($);

    const invalid = facts.jsonLd.filter((b: any) => !b.valid);
    expect(invalid.length).toBeGreaterThan(0);
    expect(invalid[0].parseError).toBeDefined();
  });

  it("should detect missing og:image as info/warning in social", () => {
    const $ = loadFixture("missing-og-image.html");
    const { findings } = auditSocial($);

    const ogComplete = findings.find((f: any) => f.id === "social.og_complete");
    expect(ogComplete!.severity).toBe("warning");
  });
});

describe("Module: Links", () => {
  it("should detect empty anchor", () => {
    const $ = loadFixture("empty-anchor.html");
    const { facts } = auditLinks($, "https://example.com/");

    const empty = facts.table.filter((l: any) => l.emptyAnchor);
    expect(empty.length).toBe(1);
  });
});

describe("Engine assertChecksInTable", () => {
  it("should throw when findings contain checkIds absent from SCORING_TABLE", () => {
    const table = scoringMap();
    expect(() => assertChecksInTable(new Set(["nonexistent.check"]))).toThrow();
  });

  it("should pass when all checkIds exist in table", () => {
    const ids = new Set(SCORING_TABLE.map((e) => e.checkId));
    expect(() => assertChecksInTable(ids)).not.toThrow();
  });
});


describe("Persian text analysis", () => {
  it("counts Persian words instead of dropping them", () => {
    const $ = load("<html><body><main><p>سئو تکنیکال و بهینه‌سازی سایت فارسی</p></main></body></html>");
    const { facts } = auditDensity($);
    expect(facts.wordCount).toBe(6);
    expect(facts.ngrams.some((item) => item.gram === "سئو")).toBe(true);
  });
});


describe("robots.txt parsing", () => {
  it("parses user-agent rules", () => {
    const rules = parseRobotsTxt("User-agent: *\nDisallow: /private\nSitemap: https://example.com/a.xml\nSitemap: https://example.com/b.xml");
    expect(rules).toHaveLength(1);
    expect(rules[0].userAgents).toEqual(["*"]);
    expect(parseRobotsSitemaps("Sitemap: https://example.com/a.xml\nSitemap: https://example.com/b.xml"))
      .toEqual(["https://example.com/a.xml", "https://example.com/b.xml"]);
  });

  it("applies the matching user-agent group", () => {
    const rules = parseRobotsTxt("User-agent: *\nDisallow: /\n\nUser-agent: ScopeSEOBot\nAllow: /");
    expect(isBlockedByRobots(rules, [], "ScopeSEOBot/1.0", "/").blocked).toBe(false);
    expect(isBlockedByRobots(rules, [], "OtherBot", "/").blocked).toBe(true);
  });
});


describe("Domain crawler URL scope", () => {
  it("keeps same-origin HTML URLs and strips fragments", () => {
    expect(normalizeCrawlUrl("/products/item#details", "https://example.com/", "https://example.com"))
      .toBe("https://example.com/products/item");
  });

  it("rejects off-origin URLs and common static assets", () => {
    expect(normalizeCrawlUrl("https://other.example/page", "https://example.com/", "https://example.com")).toBeNull();
    expect(normalizeCrawlUrl("/image.webp", "https://example.com/", "https://example.com")).toBeNull();
  });
});
