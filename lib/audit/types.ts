/**
 * ScopeSEO — Pure audit engine types.
 * Zero framework imports. Safe for Vitest/Node.
 */

export type Severity = "critical" | "warning" | "ok" | "info";

export interface Evidence {
  snippet?: string | null;
  selectorOrPath?: string | null;
  matchedValue?: string | null;
  position?: number | null;
}

export interface Finding {
  id: string;
  module: string;
  severity: Severity;
  title: string;
  whatWeChecked: string;
  expected: string;
  actual: string;
  evidence: Evidence;
  whyItMatters: string;
  recommendation: string;
  weight: number;
  penalty: number;
  referenceUrl?: string;
}

export interface ScoreBreakdownEntry {
  module: string;
  checksRun: number;
  passed: number;
  warnings: number;
  criticals: number;
  weight: number;
  pointsLost: number;
}

export interface RawFactsMeta {
  version: string;
  scoringTableVersion: string;
  fetchedAt: string;
  userAgent: string;
  renderMode: string;
}

export interface RawFactsOverview {
  httpStatus: number | null;
  finalUrl: string | null;
  redirectChain: string[];
  responseTimeMs: number | null;
  htmlBytes: number | null;
  htmlHash: string | null;
  title: { value: string | null; length: number };
  metaDescription: { value: string | null; length: number };
  canonical: { href: string | null; isSelfReferencing: boolean | null };
  robotsMeta: { directives: string[]; xRobotsTag: string[] };
  htmlLang: string | null;
  viewport: string | null;
  wordCount: number;
  headingsDistribution: Record<string, number>;
  imageCount: number;
  linkCount: number;
}

export interface HeadingNode {
  tag: string;
  text: string;
  level: number;
  index: number;
}

export interface RawFactsHeadings {
  tree: HeadingNode[];
  skippedLevels: boolean;
  emptyHeadings: Array<{ tag: string; index: number }>;
  multipleH1: boolean;
  overlongHeadings: Array<{ tag: string; text: string; length: number }>;
}

export interface LinkRow {
  url: string;
  anchorText: string;
  rel: string;
  follow: boolean;
  sponsored: boolean;
  ugc: boolean;
  emptyAnchor: boolean;
}

export interface RawFactsLinks {
  total: number;
  unique: number;
  internal: number;
  external: number;
  table: LinkRow[];
}

export interface ImageRow {
  src: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

export interface RawFactsImages {
  total: number;
  missingAlt: number;
  emptyAlt: number;
  altOver120: number;
  missingDimensions: number;
  list: ImageRow[];
}

export interface JsonLdBlock {
  valid: boolean;
  parseError?: string | null;
  snippet?: string | null;
  type?: string | null;
}

export interface MicrodataItem {
  type: string;
  properties: Record<string, string>;
}

export interface HreflangEntry {
  hreflang: string;
  href: string;
}

export interface HreflangReciprocalResult {
  target: string;
  status: number | null;
  reciprocal: boolean | null;
  error?: string | null;
}

export interface HreflangReciprocal {
  status: "run" | "not_run" | "partial";
  checked: number;
  total: number;
  results: HreflangReciprocalResult[];
}

export interface SchemaRequiredMissing {
  type: string;
  missing: string[];
}

export interface RawFactsSchema {
  jsonLd: JsonLdBlock[];
  microdata: MicrodataItem[];
  hreflang: HreflangEntry[];
  hreflangLinkHeader: HreflangEntry[];
  hreflangReciprocal: HreflangReciprocal;
  requiredMissing: SchemaRequiredMissing[];
}

export interface RawFactsSocial {
  og: Record<string, string | null>;
  twitter: Record<string, string | null>;
}

export interface RawFactsDensity {
  mainContentSource: "main" | "article" | "body-minus-strip";
  wordCount: number;
  stopWordsFiltered: boolean;
  ngrams: Array<{ gram: string; count: number; density: number }>;
  overOptimized: boolean;
}

export interface TechDetection {
  name: string;
  category: string;
  confidence: number;
  evidence: string;
}

export interface RawFactsTechnologies {
  detections: TechDetection[];
}

export interface RawFactsRobots {
  available: boolean;
  status: number | null;
  disallowCount: number;
  sitemaps: string[];
  note: string | null;
}

export interface UaDiff {
  status: { default: number | null; crawler: number | null };
  htmlBytes: { default: number | null; crawler: number | null };
  robotsDirectives: { default: string[]; crawler: string[] };
  blocked: boolean | null;
}

export interface RawFactsUa {
  diff: UaDiff;
}

export interface RawFacts {
  overview: RawFactsOverview;
  headings: RawFactsHeadings;
  links: RawFactsLinks;
  images: RawFactsImages;
  schema: RawFactsSchema;
  social: RawFactsSocial;
  density: RawFactsDensity;
  technologies: RawFactsTechnologies;
  robots: RawFactsRobots;
  ua: RawFactsUa;
  meta: RawFactsMeta;
}

export interface EngineInput {
  url: string;
  userAgent: string;
  renderMode: "static" | "browser";
}

export interface EngineOutput {
  score: number;
  scoreBreakdown: ScoreBreakdownEntry[];
  rawFacts: RawFacts;
  findings: Finding[];
}

export interface AuditError {
  code: string;
  message: string;
  status: "failed";
}
