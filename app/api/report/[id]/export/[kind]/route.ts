import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { reports } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const visitorId = req.headers.get("cookie")?.match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i)?.[1];
  if (!visitorId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const database = db();
  const [report] = await database.select().from(reports)
    .where(and(eq(reports.id, id), eq(reports.visitor_id, visitorId)));
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const snapshot: any = report.snapshot;

  if (kind === "json") {
    return NextResponse.json(snapshot, { status: 200 });
  }

  if (kind === "csv") {
    const tables: Record<string, any[][]> = {};
    // links
    tables["links"] = snapshot.rawFacts?.links?.table?.map((r: any) => [r.url, r.anchorText, r.rel, r.follow, r.sponsored, r.ugc, r.emptyAnchor]) ?? [];
    // images
    tables["images"] = snapshot.rawFacts?.images?.list?.map((r: any) => [r.src, r.alt, r.width, r.height]) ?? [];
    // headings
    tables["headings"] = snapshot.rawFacts?.headings?.tree?.map((h: any) => [h.tag, h.text, h.level]) ?? [];
    // ngrams
    tables["ngrams"] = snapshot.rawFacts?.density?.ngrams?.map((n: any) => [n.gram, n.count, n.density]) ?? [];

    const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = Object.entries(tables).map(([name, rows]) => {
      const header = name === "links" ? ["url","anchorText","rel","follow","sponsored","ugc","emptyAnchor"]
        : name === "images" ? ["src","alt","width","height"]
        : name === "headings" ? ["tag","text","level"]
        : ["gram","count","density"];
      const lines = [header, ...rows].map((row) => row.map(csvCell).join(","));
      return `# ${name}\r\n${lines.join("\r\n")}`;
    }).join("\r\n\r\n");

    return new NextResponse(csv, {
      status: 200,
      headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="export-${kind}.csv"` },
    });
  }

  return NextResponse.json({ error: "Unsupported export kind" }, { status: 400 });
}
