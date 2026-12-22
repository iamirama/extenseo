import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { reports } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

interface SharePageProps {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: SharePageProps) {
  const { token } = await params;
  // fetch report for title if needed; fallback
  return { title: "Shared SEO Report", robots: { index: false, follow: false } };
}

export default async function SharePage({ params }: SharePageProps) {
  const { token } = await params;

  const database = db();
  const [report] = await database.select().from(reports).where(eq(reports.share_token, token));
  if (!report) return notFound();

  const snapshot: any = report.snapshot;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-3xl mx-auto">
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded text-amber-800 text-sm">
            This is a public snapshot from{" "}
            <strong>{new Date(report.created_at).toLocaleString()}</strong>. It is not live data.
          </div>
          <h1 className="text-2xl font-bold mb-4">{report.title}</h1>
          <p className="text-muted-foreground mb-6">URL audited: {snapshot.url}</p>
          <p className="text-2xl font-bold mb-8">SEO Score: {snapshot.score}</p>

          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-2">Findings</h2>
            {snapshot.findings?.map((f: any, i: number) => (
              <div key={i} className="mb-3 border-l-2 pl-3">
                <div className="text-sm font-medium">{f.title}</div>
                <div className="text-xs text-muted-foreground">{f.actual}</div>
                <pre className="text-xs font-mono mt-1 bg-muted p-1 rounded">{f.evidence?.snippet ?? ""}</pre>
              </div>
            ))}
          </section>
      </div>
    </div>
  );
}
