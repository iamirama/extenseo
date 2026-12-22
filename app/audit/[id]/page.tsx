import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { audits } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { ScoreDonut } from "@/components/audit/score-donut";
import { FindingsTable } from "@/components/audit/findings-table";
import { HeadingTree } from "@/components/audit/heading-tree";
import { LinksTable } from "@/components/audit/links-table";
import { ImagesTable } from "@/components/audit/images-table";
import { SchemaBox } from "@/components/audit/schema-box";
import { OGPreview } from "@/components/audit/og-preview";
import { DensityTable } from "@/components/audit/density-table";
import { TechList } from "@/components/audit/tech-list";
import { UADiff } from "@/components/audit/ua-diff";
import { SeverityBadge } from "@/components/shared/severity-badge";
import { EvidenceBlock } from "@/components/shared/evidence-block";

interface AuditPageProps {
  params: Promise<{ id: string }>;
}

export default async function AuditPage({ params }: AuditPageProps) {
  const { id } = await params;

  const cookieStore = await cookies();
  const visitorId = cookieStore.get("ss_visitor")?.value;
  if (!visitorId) return notFound();
  const database = db();
  const [audit] = await database.select().from(audits)
    .where(and(eq(audits.id, id), eq(audits.visitor_id, visitorId)));
  if (!audit) return notFound();
  const findings = (audit.findings as any[]) || [];
  const rawFacts: any = audit.raw_facts || {};

  const module = (name: string) => findings.filter((f) => f.module === name);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold">{audit.url}</h1>
          <p className="text-muted-foreground text-sm">
            Final URL: {audit.final_url} • Status: {audit.http_status} • Score: <span className="font-bold">{audit.score}</span>
          </p>
        </div>
        <div className="flex items-end gap-4">
          <ScoreDonut score={audit.score} />
        </div>
      </div>

      {rawFacts.crawl && (
        <section className="rounded-xl border p-5 space-y-4">
          <div><h2 className="text-xl font-semibold">گزارش خزیدن دامنه</h2><p className="text-sm text-muted-foreground">روش: {rawFacts.crawl.renderMode === "browser" ? "مرورگر واقعی با JavaScript" : "HTML معمولی"} • زمان اجرا: {Math.round((rawFacts.crawl.durationMs || 0) / 1000)} ثانیه</p></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg bg-muted p-3"><div className="text-xs text-muted-foreground">صفحات بررسی‌شده</div><div className="text-2xl font-semibold">{rawFacts.crawl.pages?.length ?? 0}</div></div>
            <div className="rounded-lg bg-muted p-3"><div className="text-xs text-muted-foreground">صفحات کشف‌شده</div><div className="text-2xl font-semibold">{rawFacts.crawl.discovered ?? 0}</div></div>
            <div className="rounded-lg bg-muted p-3"><div className="text-xs text-muted-foreground">مسدود توسط robots.txt</div><div className="text-2xl font-semibold">{rawFacts.crawl.skippedRobots ?? 0}</div></div>
            <div className="rounded-lg bg-muted p-3"><div className="text-xs text-muted-foreground">میانگین امتیاز صفحات</div><div className="text-2xl font-semibold">{rawFacts.crawl.averageScore ?? "—"}</div></div>
          </div>
          {rawFacts.crawl.timeBudgetReached ? <p className="text-sm text-amber-600">زمان اجرای مجاز این نوبت تمام شد؛ برای بررسی صفحات باقی‌مانده، خزش را دوباره اجرا کنید.</p> : null}
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">آدرس صفحه</th><th className="p-2">وضعیت</th><th className="p-2">امتیاز</th></tr></thead><tbody>
            {(rawFacts.crawl.pages ?? []).map((page: any, index: number) => <tr key={`${page.url}-${index}`} className="border-b"><td className="p-2 break-all">{page.auditId ? <a className="underline" href={`/audit/${page.auditId}`}>{page.url}</a> : page.url}</td><td className="p-2">{page.status === "completed" ? "موفق" : page.status === "blocked" ? "مسدود" : "ناموفق"}{page.error ? <div className="text-xs text-muted-foreground">{page.error}</div> : null}</td><td className="p-2">{page.score ?? "—"}</td></tr>)}
          </tbody></table></div>
        </section>
      )}

      {/* Overview tab content rendered as default child via layout tabs is handled by client-side switching;
          Here we render all sections and let Tabs handle visibility via CSS in production.
          For MVP simplicity: render all sections stacked. */}
      <section id="overview">
        <h2 className="text-xl font-semibold mb-4">Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="p-4 bg-card border rounded-large">
            <div className="text-xs text-muted-foreground">Title</div>
            <div className="font-medium">{rawFacts.overview?.title?.value ?? "—"}</div>
            <div className="text-xs text-muted-foreground mt-1">{rawFacts.overview?.title?.length ?? 0} chars</div>
          </div>
          <div className="p-4 bg-card border rounded-large">
            <div className="text-xs text-muted-foreground">Meta Description</div>
            <div className="font-medium">{rawFacts.overview?.metaDescription?.value ?? "—"}</div>
            <div className="text-xs text-muted-foreground mt-1">{rawFacts.overview?.metaDescription?.length ?? 0} chars</div>
          </div>
          <div className="p-4 bg-card border rounded-large">
            <div className="text-xs text-muted-foreground">Word Count</div>
            <div className="font-medium text-xl">{rawFacts.overview?.wordCount ?? rawFacts.density?.wordCount ?? "—"}</div>
          </div>
        </div>
        <FindingsTable findings={module("overview")} />
      </section>

      <section id="headings" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Headings</h2>
        <HeadingTree tree={rawFacts.headings?.tree ?? []} />
        <FindingsTable findings={module("headings")} />
      </section>

      <section id="links" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Links</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Total</div><div className="font-medium">{rawFacts.links?.total}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Unique</div><div className="font-medium">{rawFacts.links?.unique}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Internal</div><div className="font-medium">{rawFacts.links?.internal}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">External</div><div className="font-medium">{rawFacts.links?.external}</div></div>
        </div>
        <LinksTable links={rawFacts.links?.table ?? []} />
        <FindingsTable findings={module("links")} />
      </section>

      <section id="images" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Images</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Total</div><div className="font-medium">{rawFacts.images?.total}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Missing alt</div><div className="font-medium">{rawFacts.images?.missingAlt}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Empty alt</div><div className="font-medium">{rawFacts.images?.emptyAlt}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">Alt &gt;120</div><div className="font-medium">{rawFacts.images?.altOver120}</div></div>
          <div className="p-4 bg-card border rounded-large"><div className="text-xs text-muted-foreground">No dims</div><div className="font-medium">{rawFacts.images?.missingDimensions}</div></div>
        </div>
        <ImagesTable images={rawFacts.images?.list ?? []} />
        <FindingsTable findings={module("images")} />
      </section>

      <section id="schema" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Schema</h2>
        <SchemaBox blocks={rawFacts.schema?.jsonLd ?? []} />
        <div className="mt-4 text-sm text-muted-foreground">
          Hreflang entries: {rawFacts.schema?.hreflang?.length ?? 0} • Link header: {rawFacts.schema?.hreflangLinkHeader?.length ?? 0}
        </div>
        <FindingsTable findings={module("schema")} />
      </section>

      <section id="social" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Social</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <OGPreview og={rawFacts.social?.og ?? {}} />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Twitter Card</h3>
            <pre className="text-xs font-mono bg-muted p-2 rounded">{JSON.stringify(rawFacts.social?.twitter ?? {}, null, 2)}</pre>
          </div>
        </div>
        <FindingsTable findings={module("social")} />
      </section>

      <section id="density" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Density</h2>
        <div className="mb-4">
          <div className="text-xs text-muted-foreground">Main content source</div>
          <div className="font-medium">{rawFacts.density?.mainContentSource ?? "—"}</div>
          <div className="text-xs text-muted-foreground mt-1">Word count: {rawFacts.density?.wordCount ?? "—"}</div>
        </div>
        <DensityTable ngrams={rawFacts.density?.ngrams ?? []} />
        <FindingsTable findings={module("density")} />
      </section>

      <section id="technologies" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Technologies</h2>
        <TechList detections={rawFacts.technologies?.detections ?? []} />
        <FindingsTable findings={module("technologies")} />
      </section>

      <section id="ua" className="mt-8">
        <h2 className="text-xl font-semibold mb-4">User-Agent / Crawler</h2>
        <p className="text-muted-foreground text-sm mb-4">
          Re-run the audit with a different crawler UA to see a diff. Default desktop run is stored as the parent row.
        </p>
        <UADiff diff={rawFacts.ua?.diff ?? {}} />
        <FindingsTable findings={module("ua")} />
      </section>
    </div>
  );
}
