import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { reports } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { ReportPDF } from "@/lib/pdf/report";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = req.headers.get("cookie")?.match(/(?:^|;\s*)ss_visitor=([a-f0-9-]{36})(?:;|$)/i)?.[1];
  if (!visitorId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const database = db();
  const [report] = await database.select().from(reports)
    .where(and(eq(reports.id, id), eq(reports.visitor_id, visitorId)));
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const pdfStream = await ReportPDF({ snapshot: { ...(report.snapshot as any), title: report.title } });
  const chunks: Uint8Array[] = [];
  // @react-pdf/renderer returns a stream; collect into buffer
  for await (const chunk of pdfStream as any) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="report-${report.id}.pdf"`,
    },
  });
}
