/**
 * ScopeSEO — Published scoring table.
 *
 * Every weight/penalty is a reviewable artifact. Changing any numeric value
 * MUST bump SCORING_TABLE_VERSION.
 *
 * Formula convention:
 *   - "missing => maxPenalty"           -> absent check costs full penalty
 *   - "present && len < N => maxPenalty" -> present but too short costs full
 *   - "present && len > N => maxPenalty * 0.5" -> partial penalty
 *   - "count > 1 => maxPenalty * (count - 1)" -> scaled by occurrence
 *
 * score = 100 - SUM(penalties), clamped to 0..100.
 */

export const SCORING_TABLE_VERSION = "1.0.0";

export type ModuleId =
  | "overview"
  | "headings"
  | "links"
  | "images"
  | "schema"
  | "social"
  | "density"
  | "technologies"
  | "robots"
  | "ua";

export type CheckId = string;

export interface ScoringEntry {
  readonly checkId: CheckId;
  readonly module: ModuleId;
  readonly weight: number;        // relative importance (0..100 scale not required)
  readonly maxPenalty: number;    // maximum points deducted for this check
  readonly formula: string;       // human-readable one-line penalty rule
}

export const SCORING_TABLE: ReadonlyArray<ScoringEntry> = [
  // --- Overview ---
  {
    checkId: "overview.http_status_200",
    module: "overview",
    weight: 10,
    maxPenalty: 10,
    formula: "status !== 200 => maxPenalty",
  },
  {
    checkId: "overview.title_present",
    module: "overview",
    weight: 9,
    maxPenalty: 9,
    formula: "missing => maxPenalty",
  },
  {
    checkId: "overview.title_length_ok",
    module: "overview",
    weight: 5,
    maxPenalty: 5,
    formula: "present && (len < 10 || len > 60) => maxPenalty * 0.5",
  },
  {
    checkId: "overview.meta_description_present",
    module: "overview",
    weight: 8,
    maxPenalty: 8,
    formula: "missing => maxPenalty",
  },
  {
    checkId: "overview.meta_description_length_ok",
    module: "overview",
    weight: 4,
    maxPenalty: 4,
    formula: "present && (len < 50 || len > 160) => maxPenalty * 0.5",
  },
  {
    checkId: "overview.canonical_present",
    module: "overview",
    weight: 6,
    maxPenalty: 6,
    formula: "missing => maxPenalty",
  },
  {
    checkId: "overview.canonical_self_referencing",
    module: "overview",
    weight: 4,
    maxPenalty: 4,
    formula: "present && !selfReferencing => maxPenalty",
  },
  {
    checkId: "overview.robots_meta_valid",
    module: "overview",
    weight: 5,
    maxPenalty: 5,
    formula: "directive contains noindex/nofollow => maxPenalty * 0.5",
  },
  {
    checkId: "overview.html_lang_present",
    module: "overview",
    weight: 3,
    maxPenalty: 3,
    formula: "missing => maxPenalty",
  },
  {
    checkId: "overview.viewport_present",
    module: "overview",
    weight: 3,
    maxPenalty: 3,
    formula: "missing => maxPenalty",
  },
  {
    checkId: "overview.response_time_ok",
    module: "overview",
    weight: 4,
    maxPenalty: 4,
    formula: "responseTimeMs > 3000 => maxPenalty * 0.5; > 8000 => maxPenalty",
  },

  // --- Headings ---
  {
    checkId: "headings.h1_present",
    module: "headings",
    weight: 8,
    maxPenalty: 8,
    formula: "count === 0 => maxPenalty",
  },
  {
    checkId: "headings.h1_single",
    module: "headings",
    weight: 4,
    maxPenalty: 4,
    formula: "count > 1 => maxPenalty",
  },
  {
    checkId: "headings.no_skipped_levels",
    module: "headings",
    weight: 5,
    maxPenalty: 5,
    formula: "any skip (e.g. H1 -> H3) => maxPenalty",
  },
  {
    checkId: "headings.no_empty_headings",
    module: "headings",
    weight: 4,
    maxPenalty: 4,
    formula: "any empty H1-H6 => maxPenalty * 0.5",
  },
  {
    checkId: "headings.no_overlong_headings",
    module: "headings",
    weight: 3,
    maxPenalty: 3,
    formula: "any heading > 70 chars => maxPenalty * 0.5",
  },

  // --- Links ---
  {
    checkId: "links.no_empty_anchors",
    module: "links",
    weight: 5,
    maxPenalty: 5,
    formula: "any empty anchor text => maxPenalty * 0.5",
  },
  {
    checkId: "links.broken_link_check_run",
    module: "links",
    weight: 4,
    maxPenalty: 4,
    formula: "disabled or not run => maxPenalty * 0.25 (info only)",
  },

  // --- Images ---
  {
    checkId: "images.alt_present",
    module: "images",
    weight: 6,
    maxPenalty: 6,
    formula: "any missing/empty alt => maxPenalty * (missing / total), capped at maxPenalty",
  },
  {
    checkId: "images.alt_length_ok",
    module: "images",
    weight: 3,
    maxPenalty: 3,
    formula: "any alt > 120 chars => maxPenalty * 0.5",
  },
  {
    checkId: "images.dimensions_present",
    module: "images",
    weight: 3,
    maxPenalty: 3,
    formula: "any missing width/height => maxPenalty * 0.5",
  },

  // --- Schema ---
  {
    checkId: "schema.jsonld_valid",
    module: "schema",
    weight: 5,
    maxPenalty: 5,
    formula: "any invalid JSON-LD block => maxPenalty",
  },
  {
    checkId: "schema.required_fields_present",
    module: "schema",
    weight: 5,
    maxPenalty: 5,
    formula: "Article/Product/Organization/BreadcrumbList/FAQPage/LocalBusiness missing required field => maxPenalty * 0.5 per type",
  },
  {
    checkId: "schema.hreflang_entries_present",
    module: "schema",
    weight: 4,
    maxPenalty: 4,
    formula: "no hreflang alternates found => maxPenalty * 0.25 (info)",
  },

  // --- Social ---
  {
    checkId: "social.og_complete",
    module: "social",
    weight: 4,
    maxPenalty: 4,
    formula: "any of og:title/og:type/og:image/og:url missing => maxPenalty * 0.5 per missing",
  },
  {
    checkId: "social.twitter_card_present",
    module: "social",
    weight: 3,
    maxPenalty: 3,
    formula: "no twitter:card => maxPenalty * 0.5",
  },

  // --- Density ---
  {
    checkId: "density.no_over_optimization",
    module: "density",
    weight: 5,
    maxPenalty: 5,
    formula: "any 1-gram density > 3% => maxPenalty",
  },

  // --- Technologies ---
  {
    checkId: "technologies.detected",
    module: "technologies",
    weight: 2,
    maxPenalty: 2,
    formula: "informational only, never penalized",
  },

  // --- UA / Crawler ---
  {
    checkId: "schema.hreflang_reciprocal",
    module: "schema",
    weight: 2,
    maxPenalty: 2,
    formula: "each missing reciprocal link costs 1 point, capped at 2",
  },
  {
    checkId: "overview.robots_txt",
    module: "overview",
    weight: 3,
    maxPenalty: 1,
    formula: "unavailable robots.txt => small informational penalty",
  },
  {
    checkId: "ua.default_vs_crawler_diff",
    module: "ua",
    weight: 2,
    maxPenalty: 2,
    formula: "informational diff only, never penalized",
  },
];

/**
 * Build a lookup map for O(1) access by checkId.
 */
export function scoringMap(): Map<CheckId, ScoringEntry> {
  return new Map(SCORING_TABLE.map((e) => [e.checkId, e]));
}

/**
 * Assert that every check emitted by the engine exists in the table.
 * Call this in tests / build-time validation.
 */
export function assertChecksInTable(checkIds: ReadonlySet<CheckId>): void {
  const table = scoringMap();
  const missing: string[] = [];
  for (const id of checkIds) {
    if (!table.has(id)) missing.push(id);
  }
  if (missing.length > 0) {
    throw new Error(
      `[scoring-table] checks present in findings but absent from SCORING_TABLE: ${missing.join(", ")}`
    );
  }
}
