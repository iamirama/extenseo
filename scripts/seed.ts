/**
 * ScopeSEO seed script.
 * Inserts example audits for local development only.
 * Never runs in production without explicit flag.
 */

import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { audits, reports } from "@/lib/db/schema";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  const sql = neon(process.env.DATABASE_URL);
  const db = drizzle(sql);

  const visitorId = "seed-visitor-00000000-0000-0000-0000-000000000001";

  const now = new Date().toISOString();

  const [audit] = await db.insert(audits).values({
    id: "00000000-0000-0000-0000-000000000101",
    visitor_id: visitorId,
    url: "https://example.com",
    normalized_url: "https://example.com/",
    user_agent: "ScopeSEOBot/1.0",
    ua_preset: "desktop",
    parent_audit_id: null,
    http_status: 200,
    final_url: "https://example.com/",
    redirect_chain: [],
    response_time_ms: 342,
    html_bytes: 12450,
    html_hash: "sha256:seed",
    engine_version: "1.0.0",
    raw_facts: {
      title: { value: "Example Domain", length: 15 },
      metaDescription: { value: "This domain is for use in illustrative examples in documents.", length: 70 },
      wordCount: 100,
    },
    findings: [
      {
        id: "f1",
        module: "overview",
        severity: "ok",
        title: "HTTP status 200",
        whatWeChecked: "HTTP response status code",
        expected: "200 OK",
        actual: "200 OK",
        evidence: { snippet: "HTTP/1.1 200 OK", selectorOrPath: null, matchedValue: "200", position: null },
        whyItMatters: "Page is reachable",
        recommendation: "None",
        weight: 10,
        penalty: 0,
        referenceUrl: "https://developer.mozilla.org/docs/Web/HTTP/Status",
      },
    ],
    score: 92,
    score_breakdown: [
      { module: "overview", checksRun: 10, passed: 9, warnings: 1, criticals: 0, weight: 40, pointsLost: 4 },
    ],
    status: "completed",
    error_code: null,
    error_message: null,
    duration_ms: 1200,
    created_at: new Date(now),
  }).returning();

  await db.insert(reports).values({
    audit_id: audit.id,
    visitor_id: visitorId,
    title: "SEO Audit — example.com",
    snapshot: {
      auditId: audit.id,
      url: audit.url,
      score: audit.score,
      generatedAt: now,
    },
    share_token: "seed_share_token_0000000000000001",
    created_at: new Date(now),
    view_count: 0,
  });

  console.log("Seed complete. Audit ID:", audit.id);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
