import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { reports } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

export default async function ReportPage({ params }: ReportPageProps) {
  const { id } = await params;

  const visitorId = (await cookies()).get("ss_visitor")?.value;
  if (!visitorId) return notFound();
  const database = db();
  const [report] = await database.select().from(reports)
    .where(and(eq(reports.id, id), eq(reports.visitor_id, visitorId)));
  if (!report) return notFound();

  const snapshot: any = report.snapshot;

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <div className="mb-8 border-b pb-4 flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">{report.title}</h1>
          <p className="text-muted-foreground text-sm">
            Snapshot from <strong>{new Date(report.created_at).toLocaleString()}</strong> — this is a static report, not live data.
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/report/${id}/export/json`} className="text-sm underline underline-offset-4 hover:text-primary">
            JSON
          </a>
          <a href={`/api/report/${id}/export/csv`} className="text-sm underline underline-offset-4 hover:text-primary">
            CSV
          </a>
          <a href={`/api/report/${id}/pdf`} className="text-sm underline underline-offset-4 hover:text-primary">
            PDF
          </a>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Cover</h2>
        <p>URL audited: {snapshot.url}</p>
        <p>Final URL: {snapshot.rawFacts?.overview?.finalUrl}</p>
        <p>Score: {snapshot.score}</p>
        <p>Engine version: {snapshot.rawFacts?.meta?.version}</p>
        <p>Data captured at: {snapshot.rawFacts?.meta?.fetchedAt}</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Executive Summary</h2>
        <p className="mb-3">The audit recorded {snapshot.findings?.length ?? 0} checks. The score is {snapshot.score}/100.</p>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="rounded border p-3"><strong>{snapshot.findings?.filter((f: any) => f.severity === "critical").length ?? 0}</strong><div className="text-muted-foreground">Critical</div></div>
          <div className="rounded border p-3"><strong>{snapshot.findings?.filter((f: any) => f.severity === "warning").length ?? 0}</strong><div className="text-muted-foreground">Warnings</div></div>
          <div className="rounded border p-3"><strong>{snapshot.findings?.filter((f: any) => f.severity === "ok").length ?? 0}</strong><div className="text-muted-foreground">Passed</div></div>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Method & Scope</h2>
        <p>Render mode: {snapshot.rawFacts?.meta?.renderMode}</p>
        <p>Limitation: Audited the server-returned HTML; client-side rendered content is not included.</p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Score Breakdown</h2>
        <pre className="bg-muted p-4 rounded text-sm">{JSON.stringify(snapshot.scoreBreakdown, null, 2)}</pre>
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-2">Findings Detail</h2>
        {snapshot.findings?.map((f: any, i: number) => (
          <div key={i} className="mb-4 border rounded p-3 bg-muted/50">
            <div className="flex justify-between mb-1">
              <span className="font-medium">{f.title}</span>
              <span className="text-xs uppercase tracking-wider">{f.severity}</span>
            </div>
            <p className="text-sm mb-2">{f.actual}</p>
            <pre className="text-xs font-mono text-muted-foreground">{f.evidence?.snippet ?? ""}</pre>
          </div>
        ))}
      </section>
    </div>
  );
}
