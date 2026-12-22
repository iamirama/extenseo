/**
 * ScopeSEO — User-Agent diff computation.
 * Compares default audit row vs crawler audit row rawFacts at read time.
 */

import type { RawFactsOverview } from "@/lib/audit/types";

export interface UaDiffResult {
  status: { default: number | null; crawler: number | null };
  htmlBytes: { default: number | null; crawler: number | null };
  robotsDirectives: { default: string[]; crawler: string[] };
  blocked: boolean | null;
}

export function computeUaDiff(
  defaultFacts: RawFactsOverview,
  crawlerFacts: RawFactsOverview
): UaDiffResult {
  const defaultBlocked =
    defaultFacts.httpStatus === 403 ||
    defaultFacts.httpStatus === 429 ||
    (defaultFacts.htmlBytes === 0 && defaultFacts.httpStatus !== 200);
  const crawlerBlocked =
    crawlerFacts.httpStatus === 403 ||
    crawlerFacts.httpStatus === 429 ||
    (crawlerFacts.htmlBytes === 0 && crawlerFacts.httpStatus !== 200);

  return {
    status: {
      default: defaultFacts.httpStatus ?? null,
      crawler: crawlerFacts.httpStatus ?? null,
    },
    htmlBytes: {
      default: defaultFacts.htmlBytes ?? null,
      crawler: crawlerFacts.htmlBytes ?? null,
    },
    robotsDirectives: {
      default: defaultFacts.robotsMeta.directives,
      crawler: crawlerFacts.robotsMeta.directives,
    },
    blocked: defaultBlocked || crawlerBlocked,
  };
}
