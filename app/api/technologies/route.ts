import { NextResponse } from "next/server";
import { auditTechnologies } from "@/lib/audit/modules/technologies";
import { load } from "cheerio";

export async function POST(req: Request) {
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > 1_000_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  const { html, serverHeader } = await req.json().catch(() => ({}));
  if (typeof html !== "string" || !html.trim()) return NextResponse.json({ error: "html required" }, { status: 400 });
  if (Buffer.byteLength(html, "utf8") > 1_000_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  if (serverHeader !== undefined && typeof serverHeader !== "string") return NextResponse.json({ error: "Invalid serverHeader" }, { status: 400 });
  const $ = load(html);
  const { facts } = auditTechnologies($, serverHeader ?? null);
  return NextResponse.json({ detections: facts.detections }, { status: 200 });
}
