import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash, randomUUID } from "node:crypto";
import { and, count, desc, eq, gte, isNull, lt } from "drizzle-orm";
import { crawlSite } from "@/lib/audit/crawler";
import { db } from "@/lib/db";
import { audits, rateLimitHits } from "@/lib/db/schema";

export const runtime = "nodejs";
export const maxDuration = 300;
const schema = z.object({ url: z.string().url().max(2048), userAgent: z.string().max(512).default("ScopeSEOBot/1.0"), renderMode: z.enum(["static", "browser"]).default("static"), maxPages: z.number().int().min(1).max(50).default(20) });
function visitorId(req: Request) { const m = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i); return m?.[1] ?? randomUUID(); }
function ipHash(req: Request) { const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown"; return createHash("sha256").update(ip).digest("hex").slice(0, 32); }
async function allowed(key: string) {
  const database = db(); const now = new Date(); const hourStart = new Date(now.getTime() - 3_600_000); const minuteStart = new Date(now.getTime() - 60_000);
  await database.delete(rateLimitHits).where(lt(rateLimitHits.created_at, hourStart));
  const [hour] = await database.select({ value: count() }).from(rateLimitHits).where(and(eq(rateLimitHits.key, key), gte(rateLimitHits.created_at, hourStart)));
  const [minute] = await database.select({ value: count() }).from(rateLimitHits).where(and(eq(rateLimitHits.key, key), gte(rateLimitHits.created_at, minuteStart)));
  if ((hour?.value ?? 0) >= Number(process.env.AUDIT_RATE_PER_HOUR ?? 20) || (minute?.value ?? 0) >= Number(process.env.AUDIT_RATE_BURST ?? 5)) return false;
  await database.insert(rateLimitHits).values({ key }); return true;
}
export async function POST(req: Request) {
  const visitor = visitorId(req); const body = await req.json().catch(() => null); const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "ورودی نامعتبر است", details: parsed.error.flatten() }, { status: 400 });
  if (!await allowed(ipHash(req))) return NextResponse.json({ error: "محدودیت درخواست؛ کمی بعد دوباره تلاش کنید." }, { status: 429 });
  const { url, userAgent, renderMode, maxPages } = parsed.data;
  let result;
  try { result = await crawlSite({ url, userAgent, renderMode, maxPages }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Crawl failed" }, { status: 400 }); }
  const successful = result.pages.filter((p) => p.status === "completed" && p.output);
  const root = successful[0];
  if (!root?.output) return NextResponse.json({ error: "هیچ صفحه‌ای با موفقیت ممیزی نشد", crawl: result }, { status: 422 });
  const first = root.output;
  const cleanPages = result.pages.map(({ url: pageUrl, status, score, error }) => ({ url: pageUrl, status, score, error }));
  const [parent] = await db().insert(audits).values({
    visitor_id: visitor, url, normalized_url: first.rawFacts.overview.finalUrl || url, user_agent: userAgent,
    ua_preset: "desktop", parent_audit_id: null, http_status: first.rawFacts.overview.httpStatus,
    final_url: first.rawFacts.overview.finalUrl, redirect_chain: first.rawFacts.overview.redirectChain,
    response_time_ms: first.rawFacts.overview.responseTimeMs, html_bytes: first.rawFacts.overview.htmlBytes,
    html_hash: first.rawFacts.overview.htmlHash, engine_version: "1.1.0-crawl",
    raw_facts: { ...first.rawFacts, crawl: { ...result, pages: cleanPages } }, findings: first.findings,
    score: first.score, score_breakdown: first.scoreBreakdown, status: "completed", error_code: null,
    error_message: null, duration_ms: result.durationMs,
  }).returning();
  const pageAuditIds: Record<string, string> = { [root.url]: parent.id };
  for (const page of successful.slice(1)) {
    const output = page.output!;
    const [child] = await db().insert(audits).values({
      visitor_id: visitor, url: page.url, normalized_url: output.rawFacts.overview.finalUrl || page.url,
      user_agent: userAgent, ua_preset: "desktop", parent_audit_id: parent.id,
      http_status: output.rawFacts.overview.httpStatus, final_url: output.rawFacts.overview.finalUrl,
      redirect_chain: output.rawFacts.overview.redirectChain, response_time_ms: output.rawFacts.overview.responseTimeMs,
      html_bytes: output.rawFacts.overview.htmlBytes, html_hash: output.rawFacts.overview.htmlHash,
      engine_version: "1.1.0-crawl", raw_facts: output.rawFacts, findings: output.findings,
      score: output.score, score_breakdown: output.scoreBreakdown, status: "completed", error_code: null,
      error_message: null, duration_ms: output.rawFacts.overview.responseTimeMs ?? 0,
    }).returning({ id: audits.id });
    pageAuditIds[page.url] = child.id;
  }
  await db().update(audits).set({ raw_facts: { ...first.rawFacts, crawl: { ...result, pages: result.pages.map(({ url: pageUrl, status, score, error }) => ({ url: pageUrl, status, score, error, auditId: pageAuditIds[pageUrl] ?? null })) } } }).where(eq(audits.id, parent.id));
  const response = NextResponse.json({ auditId: parent.id, status: "completed", crawl: { ...result, pages: cleanPages } });
  response.cookies.set("ss_visitor", visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return response;
}
export async function GET(req: Request) {
  const visitor = visitorId(req);
  const list = await db().select().from(audits).where(and(eq(audits.visitor_id, visitor), isNull(audits.parent_audit_id))).orderBy(desc(audits.created_at)).limit(20);
  return NextResponse.json({ crawls: list });
}
