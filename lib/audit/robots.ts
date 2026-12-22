import { fetchProtected } from "@/lib/audit/fetch";

/**
 * ScopeSEO — robots.txt parser & UA block evaluation.
 * Fetched once per audit, 5s timeout, 100KB cap, not persisted separately.
 */

export interface RobotsRule {
  directive: "allow" | "disallow";
  path: string;
  userAgents: string[];
}

export interface RobotsParseResult {
  available: boolean;
  status: number | null;
  rules: RobotsRule[];
  disallowCount: number;
  sitemaps: string[];
  note: string | null;
}

export function parseRobotsSitemaps(text: string): string[] {
  const sitemaps: string[] = [];
  const sitemapRegex = /^sitemap:\s*(\S+)/gim;
  let match: RegExpExecArray | null;
  while ((match = sitemapRegex.exec(text)) !== null) sitemaps.push(match[1]);
  return sitemaps;
}

export function parseRobotsTxt(text: string): RobotsRule[] {
  const rules: RobotsRule[] = [];
  let agents: string[] = [];
  let hasRules = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) continue;
    const colonIdx = line.indexOf(":");
    if (colonIdx < 0) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === "user-agent") {
      if (hasRules) { agents = []; hasRules = false; }
      agents.push(value.toLowerCase());
    } else if ((key === "allow" || key === "disallow") && value) {
      rules.push({ directive: key === "allow" ? "allow" : "disallow", path: value, userAgents: [...agents] });
      hasRules = true;
    }
  }
  return rules;
}

export function isBlockedByRobots(
  rules: RobotsRule[],
  sitemaps: string[],
  ua: string,
  path: string
): { blocked: boolean | null; reason: string } {
  const uaLower = ua.toLowerCase();
  const specificRules = rules.filter((rule) =>
    rule.userAgents.some((agent) => agent !== "*" && agent.length > 0 && uaLower.includes(agent))
  );
  const wildcardRules = rules.filter((rule) =>
    rule.userAgents.length === 0 || rule.userAgents.includes("*")
  );
  const matchingRules = specificRules.length ? specificRules : wildcardRules;

  // Longest matching path wins; Allow wins when path lengths are equal.
  let matched: RobotsRule | null = null;
  for (const rule of matchingRules) {
    if (
      path.startsWith(rule.path) &&
      (!matched || rule.path.length > matched.path.length ||
        (rule.path.length === matched.path.length && rule.directive === "allow" && matched.directive === "disallow"))
    ) {
      matched = rule;
    }
  }

  if (!matched) return { blocked: null, reason: "no matching rule" };
  return {
    blocked: matched.directive === "disallow",
    reason: `${matched.directive} ${matched.path}`,
  };
}

export interface RobotsFetchInput {
  origin: string; // scheme + host
  userAgent: string;
  path: string;
}

export async function fetchRobots(
  origin: string,
  userAgent: string
): Promise<RobotsParseResult> {
  const robotsUrl = new URL("/robots.txt", origin).href;

  try {
    const res = await fetchProtected(robotsUrl, userAgent, { timeoutMs: 5000, bodyCapBytes: 100 * 1024 });

    if (res.status === 404) {
      return {
        available: false,
        status: 404,
        rules: [],
        disallowCount: 0,
        sitemaps: [],
        note: "robots.txt not found (404) — allow all per robots exclusion standard",
      };
    }

    if (res.status < 200 || res.status >= 300) {
      return {
        available: false,
        status: res.status,
        rules: [],
        disallowCount: 0,
        sitemaps: [],
        note: `robots.txt returned ${res.status}`,
      };
    }

    const text = res.body;
    if (text.length > 100 * 1024) {
      return {
        available: false,
        status: res.status,
        rules: [],
        disallowCount: 0,
        sitemaps: [],
        note: "robots.txt > 100KB — unreadable",
      };
    }

    const rules = parseRobotsTxt(text);
    const sitemaps = parseRobotsSitemaps(text);

    return {
      available: true,
      status: res.status,
      rules,
      disallowCount: rules.filter((rule) => rule.directive === "disallow").length,
      sitemaps,
      note: null,
    };
  } catch (err) {
    return {
      available: false,
      status: null,
      rules: [],
      disallowCount: 0,
      sitemaps: [],
      note: err instanceof Error ? err.message : "robots.txt not available or unreadable",
    };
  }
}
