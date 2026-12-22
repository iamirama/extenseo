"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Header } from "@/components/layout/header";
import { LastScans } from "@/components/layout/last-scans";

const EXAMPLES = [
  "https://example.com",
  "https://www.wikipedia.org",
  "https://developer.mozilla.org",
];

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [crawlPages, setCrawlPages] = useState("20");
  const [renderMode, setRenderMode] = useState<"static" | "browser">("static");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [scans, setScans] = useState<Array<{ id: string; url: string; score: number; created_at: string; status: string }>>([]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!url) return;

    try {
      setBusy(true); setMessage("");
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, userAgent: "ScopeSEOBot/1.0", renderMode }),
      });
      const data = await res.json();
      if (data.auditId) window.location.href = `/audit/${data.auditId}`;
      else setMessage(data.error || "ممیزی انجام نشد");
    } catch (err) { setMessage("ارتباط با سرور برقرار نشد"); } finally { setBusy(false); }
  }

  async function handleCrawl() {
    if (!url) { setMessage("ابتدا آدرس سایت را وارد کنید"); return; }
    setBusy(true); setMessage("خزش و ممیزی صفحات در حال انجام است؛ بسته به تعداد صفحات ممکن است چند دقیقه طول بکشد.");
    try {
      const res = await fetch("/api/crawl", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, userAgent: "ScopeSEOBot/1.0", renderMode, maxPages: Number(crawlPages) }) });
      const data = await res.json();
      if (data.auditId) window.location.href = `/audit/${data.auditId}`;
      else setMessage(data.error || "خزش سایت انجام نشد");
    } catch { setMessage("ارتباط با سرور برقرار نشد"); } finally { setBusy(false); }
  }

  // Load the visitor's recent scans from the API.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/audit", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load scans")))
      .then((data) => {
        if (!cancelled) setScans(Array.isArray(data.audits) ? data.audits : []);
      })
      .catch(() => {
        try {
          const raw = localStorage.getItem("ss_scans");
          if (!cancelled && raw) setScans(JSON.parse(raw));
        } catch {
          // Ignore unavailable local history.
        }
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-4xl mx-auto px-6 py-12">
        <div className="mb-12">
          <h1 className="text-4xl font-bold tracking-tight mb-2">Paste a URL</h1>
          <p className="text-muted-foreground">Get a deterministic SEO audit in seconds. No sign-up required.</p>
        </div>

        <form onSubmit={handleSubmit} className="mb-12 flex flex-col sm:flex-row gap-4">
          <Input
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={busy}>{busy ? "در حال اجرا…" : "ممیزی همین صفحه"}</Button>
        </form>
        <section className="mb-10 rounded-xl border p-5 space-y-4">
          <div><h2 className="text-lg font-semibold">ممیزی کل دامنه</h2><p className="text-sm text-muted-foreground">صفحات داخلی را از لینک‌ها و Sitemap پیدا می‌کند و هر صفحه را جداگانه بررسی می‌کند.</p></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-sm space-y-1">حداکثر تعداد صفحات
              <select value={crawlPages} onChange={(e) => setCrawlPages(e.target.value)} className="w-full h-10 rounded-md border bg-background px-3">
                <option value="10">۱۰ صفحه</option><option value="20">۲۰ صفحه</option><option value="30">۳۰ صفحه</option><option value="50">۵۰ صفحه</option>
              </select>
            </label>
            <label className="text-sm space-y-1">روش دریافت محتوا
              <select value={renderMode} onChange={(e) => setRenderMode(e.target.value as "static" | "browser")} className="w-full h-10 rounded-md border bg-background px-3">
                <option value="static">HTML معمولی (سریع‌تر)</option><option value="browser">مرورگر واقعی + اجرای JavaScript</option>
              </select>
            </label>
          </div>
          <Button type="button" size="lg" disabled={busy} onClick={handleCrawl}>{busy ? "در حال خزیدن…" : "شروع ممیزی کل دامنه"}</Button>
          {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
          <p className="text-xs text-muted-foreground">برای اجرای حالت مرورگر، Chromium باید روی سرور نصب شده باشد. سقف فعلی هر اجرا ۵۰ صفحه است.</p>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12">
          {EXAMPLES.map((u) => (
            <Button
              key={u}
              variant="outline"
              size="sm"
              onClick={() => {
                setUrl(u);
                document.getElementsByTagName("form")[0]?.requestSubmit?.();
              }}
            >
              {u}
            </Button>
          ))}
        </div>

        <section>
          <h2 className="text-xl font-semibold mb-4">Last 20 scans</h2>
          <LastScans scans={scans} />
        </section>
      </main>
    </div>
  );
}
