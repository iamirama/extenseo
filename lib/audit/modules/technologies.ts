// lib/audit/modules/technologies.ts
import type { CheerioAPI } from "cheerio";
import type { RawFactsTechnologies, TechDetection, Finding } from "@/lib/audit/types";
import { scoringMap } from "@/lib/audit/scoring-table";

export function auditTechnologies(
  $: CheerioAPI,
  serverHeader: string | null
): {
  facts: RawFactsTechnologies;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const detections: TechDetection[] = [];
  const table = scoringMap();

  const add = (name: string, category: string, confidence: number, evidence: string) => {
    detections.push({ name, category, confidence, evidence });
  };

  // Script src hints
  $("script[src]").each((_, el) => {
    const src = $(el).attr("src") ?? "";
    if (/react\./i.test(src)) add("React", "JS Framework", 0.9, src);
    if (/vue\./i.test(src)) add("Vue.js", "JS Framework", 0.9, src);
    if (/angular/i.test(src)) add("Angular", "JS Framework", 0.85, src);
    if (/gtm\.js|googletagmanager/i.test(src)) add("Google Tag Manager", "Analytics", 0.95, src);
    if (/analytics\.js|gtag/i.test(src)) add("Google Analytics", "Analytics", 0.9, src);
    if (/facebook\.net\/tr\.js/i.test(src)) add("Facebook Pixel", "Marketing", 0.95, src);
    if (/hotjar/i.test(src)) add("Hotjar", "Analytics", 0.9, src);
    if (/clarity\.ms/i.test(src)) add("Microsoft Clarity", "Analytics", 0.9, src);
    if (/tiktok/i.test(src)) add("TikTok Pixel", "Marketing", 0.9, src);
  });

  // Meta generator
  const generator = $('meta[name="generator"]').attr("content") ?? null;
  if (generator) add(generator, "CMS", 0.8, `meta[name=generator]: ${generator}`);

  // Web fonts
  $("link[rel='stylesheet']").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(href)) add("Google Fonts", "Web Fonts", 0.95, href);
    if (/typekit/i.test(href)) add("Adobe Fonts", "Web Fonts", 0.9, href);
  });

  // Server header
  if (serverHeader) add(serverHeader, "Server Header", 0.7, `Server: ${serverHeader}`);

  findings.push({
    id: "technologies.detected",
    module: "technologies",
    severity: "ok",
    title: "Technology detections",
    whatWeChecked: "Script sources, meta generator, stylesheet links, server headers",
    expected: "Informational detection",
    actual: `${detections.length} detected`,
    evidence: { snippet: detections.map((d) => `${d.name}: ${d.evidence}`).join("; ") || null, selectorOrPath: "script, link, meta[generator], headers", matchedValue: String(detections.length), position: null },
    whyItMatters: "Technology stack visibility helps debugging and competitive analysis",
    recommendation: "None",
    weight: table.get("technologies.detected")!.weight,
    penalty: 0,
    referenceUrl: "https://wappalyzer.com/",
  });

  const facts: RawFactsTechnologies = { detections };
  return { facts, findings };
}
