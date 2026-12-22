import { NextResponse } from "next/server";
import { z } from "zod";
import { runEngine } from "@/lib/audit/engine";
import { db } from "@/lib/db";
import { audits, rateLimitHits } from "@/lib/db/schema";
import { and, count, desc, eq, gte, isNull, lt } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";

type AuditRow = typeof audits.$inferSelect;

const bodySchema = z.object({
  url: z.string().url().max(2048),
  userAgent: z.string().max(512).optional(),
  renderMode: z.enum(["static", "browser"]).optional(),
});

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX = Number(process.env.AUDIT_RATE_PER_HOUR ?? 20);
const RATE_LIMIT_BURST = Number(process.env.AUDIT_RATE_BURST ?? 5);

function ipHash(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

async function rateLimitAllowed(key: string): Promise<boolean> {
  const database = db();
  const now = new Date();
  const hourStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
  const minuteStart = new Date(now.getTime() - 60_000);
  await database.delete(rateLimitHits).where(lt(rateLimitHits.created_at, hourStart));
  const [hourCount] = await database.select({ value: count() }).from(rateLimitHits)
    .where(and(eq(rateLimitHits.key, key), gte(rateLimitHits.created_at, hourStart)));
  const [minuteCount] = await database.select({ value: count() }).from(rateLimitHits)
    .where(and(eq(rateLimitHits.key, key), gte(rateLimitHits.created_at, minuteStart)));
  if ((hourCount?.value ?? 0) >= RATE_LIMIT_MAX || (minuteCount?.value ?? 0) >= RATE_LIMIT_BURST) return false;
  await database.insert(rateLimitHits).values({ key });
  return true;
}

function visitorIdFromRequest(req: Request): string {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i);
  return match?.[1] ?? randomUUID();
}

export async function POST(req: Request) {
  const requestStartMs = Date.now();
  const visitorId = visitorIdFromRequest(req);
  const json = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { url, userAgent = "ScopeSEOBot/1.0", renderMode = "static" } = parsed.data;

  // Enforce per-IP hourly and burst limits
  const allowed = await rateLimitAllowed(ipHash(req));
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded: 20 audits/hour" }, { status: 429 });
  }

  let engineOutput;
  try {
    engineOutput = await runEngine({ url, userAgent, renderMode });
  } catch (err) {
    const code = err instanceof Object && "code" in err ? String((err as any).code) : "ENGINE_ERROR";
    const message = err instanceof Object && "message" in err ? String((err as any).message) : String(err);
    const [audit] = (await db().insert(audits).values({
      visitor_id: visitorId,
      url,
      normalized_url: url,
      user_agent: userAgent,
      ua_preset: "desktop",
      parent_audit_id: null,
      status: "failed",
      error_code: code,
      error_message: message,
      score: 0,
      score_breakdown: [],
      raw_facts: {},
      findings: [],
      duration_ms: Date.now() - requestStartMs,
      engine_version: "1.0.0",
    }).returning()) as AuditRow[];
    const response = NextResponse.json({ auditId: audit.id, status: "failed", error_code: code, error_message: message }, { status: 200 });
    response.cookies.set("ss_visitor", visitorId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return response;
  }

  const duration = Date.now() - requestStartMs;

  const [audit] = (await db().insert(audits).values({
    visitor_id: visitorId,
    url,
    normalized_url: engineOutput.rawFacts.overview.finalUrl ?? url,
    user_agent: userAgent,
    ua_preset: "desktop",
    parent_audit_id: null,
    http_status: engineOutput.rawFacts.overview.httpStatus,
    final_url: engineOutput.rawFacts.overview.finalUrl,
    redirect_chain: engineOutput.rawFacts.overview.redirectChain,
    response_time_ms: Math.round(engineOutput.rawFacts.overview.responseTimeMs ?? 0),
    html_bytes: engineOutput.rawFacts.overview.htmlBytes,
    html_hash: engineOutput.rawFacts.overview.htmlHash,
    engine_version: "1.0.0",
    raw_facts: engineOutput.rawFacts,
    findings: engineOutput.findings,
    score: Math.round(engineOutput.score),
    score_breakdown: engineOutput.scoreBreakdown,
    status: "completed",
    error_code: null,
    error_message: null,
    duration_ms: duration,
  }).returning()) as AuditRow[];

  const response = NextResponse.json({
    auditId: audit.id,
    status: "completed",
    score: engineOutput.score,
    rawFacts: engineOutput.rawFacts,
    findings: engineOutput.findings,
    scoreBreakdown: engineOutput.scoreBreakdown,
  }, { status: 200 });
  response.cookies.set("ss_visitor", visitorId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return response;
}

export async function GET(req: Request) {
  const visitorId = visitorIdFromRequest(req);
  const database = db();
  const list = await database
    .select()
    .from(audits)
    .where(and(eq(audits.visitor_id, visitorId), isNull(audits.parent_audit_id)))
    .orderBy(desc(audits.created_at))
    .limit(20);

  return NextResponse.json({ audits: list }, { status: 200 });
}
