// lib/audit/modules/density.ts
import type { CheerioAPI, Cheerio } from "cheerio";
import type { Element } from "domhandler";
import type { RawFactsDensity, Finding } from "@/lib/audit/types";
import { scoringMap } from "@/lib/audit/scoring-table";

const STRIP_SELECTORS = [
  "nav", "header", "footer", "aside", "script", "style", "noscript",
  "template", "svg", "iframe", "form", "button", '[aria-hidden="true"]',
].join(",");

// Unicode-aware tokenization: includes Persian/Arabic letters and combining marks.
const WORD_REGEX = /[\p{L}\p{M}\p{N}\u200c]+/gu;

function extractText($: CheerioAPI, useMain: boolean): { text: string; source: RawFactsDensity["mainContentSource"] } {
  let source: RawFactsDensity["mainContentSource"] = "body-minus-strip";
  let root: Cheerio<Element>;

  if (useMain) {
    const main = $("main");
    if (main.length) { root = main; source = "main"; }
    else {
      const article = $("article");
      if (article.length) { root = article; source = "article"; }
      else { root = $("body"); source = "body-minus-strip"; }
    }
  } else {
    root = $("body");
    source = "body-minus-strip";
  }

  const clone = root.clone();
  clone.find(STRIP_SELECTORS).remove();
  const text = clone.text();
  return { text, source };
}

function tokenize(text: string): string[] {
  const normalized = text.normalize("NFKC").toLocaleLowerCase();
  return normalized.match(WORD_REGEX) ?? [];
}

function ngrams(tokens: string[], maxN: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (let n = 1; n <= maxN; n++) {
    for (let i = 0; i <= tokens.length - n; i++) {
      const gram = tokens.slice(i, i + n).join(" ");
      counts.set(gram, (counts.get(gram) ?? 0) + 1);
    }
  }
  return counts;
}

export function auditDensity(
  $: CheerioAPI,
  useMainContent: boolean = true,
  stopWords: Set<string> = new Set()
): {
  facts: RawFactsDensity;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const table = scoringMap();
  const { text, source } = extractText($, useMainContent);

  let allTokens = tokenize(text);
  if (stopWords.size > 0) {
    allTokens = allTokens.filter((t) => !stopWords.has(t.toLowerCase()));
  }

  const totalWords = allTokens.length;
  const counts = ngrams(allTokens, 6);
  const top = Array.from(counts.entries())
    .map(([gram, count]) => ({ gram, count, density: totalWords ? (count / totalWords) * 100 : 0 }))
    .sort((a, b) => b.count - a.count || b.density - a.density)
    .slice(0, 50);

  const oneGrams = top.filter((t) => t.gram.split(" ").length === 1);
  const overOptimized = oneGrams.some((t) => t.density > 3);

  findings.push({
    id: "density.no_over_optimization",
    module: "density",
    severity: overOptimized ? "warning" : "ok",
    title: "Keyword over-optimization",
    whatWeChecked: "1-gram density above 3%",
    expected: "No single word > 3% density",
    actual: overOptimized ? "over-optimized" : "within limits",
    evidence: {
      snippet: oneGrams.filter((t) => t.density > 3).map((t) => `${t.gram} (${t.density.toFixed(1)}%)`).join("; ") || null,
      selectorOrPath: "main/article/body",
      matchedValue: overOptimized ? "yes" : "no",
      position: null,
    },
    whyItMatters: "Excessive keyword density can appear spammy",
    recommendation: "Reduce repetition of dominant terms",
    weight: table.get("density.no_over_optimization")!.weight,
    penalty: overOptimized ? table.get("density.no_over_optimization")!.maxPenalty : 0,
    referenceUrl: "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
  });

  const facts: RawFactsDensity = {
    mainContentSource: source,
    wordCount: totalWords,
    stopWordsFiltered: stopWords.size > 0,
    ngrams: top,
    overOptimized,
  };

  return { facts, findings };
}
