import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audits } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const database = db();
  const cookie = req.headers.get("cookie") ?? "";
  const visitorId = cookie.match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i)?.[1];
  if (!visitorId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [audit] = await database.select().from(audits)
    .where(and(eq(audits.id, id), eq(audits.visitor_id, visitorId)));
  if (!audit) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ audit }, { status: 200 });
}
