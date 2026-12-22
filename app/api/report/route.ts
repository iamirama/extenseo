import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audits, reports } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import crypto from "crypto";

const bodySchema = z.object({
  auditId: z.string().uuid(),
  title: z.string().trim().min(1).max(200).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { auditId, title } = parsed.data;
  const visitorId = req.headers.get("cookie")?.match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i)?.[1];
  if (!visitorId) return NextResponse.json({ error: "Audit not found" }, { status: 404 });
  const database = db();
  const [audit] = await database.select().from(audits)
    .where(and(eq(audits.id, auditId), eq(audits.visitor_id, visitorId)));
  if (!audit) return NextResponse.json({ error: "Audit not found" }, { status: 404 });

  const shareToken = crypto.randomBytes(24).toString("hex");
  const [report] = await database.insert(reports).values({
    audit_id: auditId,
    visitor_id: visitorId,
    title: title ?? `Report ${auditId}`,
    snapshot: {
      auditId,
      url: audit.url,
      score: audit.score,
      rawFacts: audit.raw_facts,
      findings: audit.findings,
      scoreBreakdown: audit.score_breakdown,
      generatedAt: new Date().toISOString(),
    },
    share_token: shareToken,
    view_count: 0,
  }).returning();

  return NextResponse.json({ reportId: report.id, shareToken, url: `/share/${shareToken}` }, { status: 201 });
}
