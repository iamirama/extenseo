import { chromium, type Browser, type Route } from "playwright";
import { assertPublicUrl } from "@/lib/audit/fetch";

let browserPromise: Promise<Browser> | null = null;
async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) }).catch((error: unknown) => {
      browserPromise = null;
      throw error;
    });
  }
  return browserPromise;
}

export interface BrowserRenderResult { html: string; finalUrl: string; title: string; renderTimeMs: number; }

/** Render a page while validating every browser request against the SSRF policy. */
export async function renderPage(url: string, userAgent: string): Promise<BrowserRenderResult> {
  const started = Date.now();
  const browser = await getBrowser();
  const context = await browser.newContext({ userAgent, javaScriptEnabled: true, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(20_000);
  try {
    let requestCount = 0;
    await page.route("**/*", async (route: Route) => {
      requestCount += 1;
      if (requestCount > 150) return route.abort("blockedbyclient");
      try {
        const parsed = new URL(route.request().url());
        if (!["http:", "https:"].includes(parsed.protocol)) return await route.abort("blockedbyclient");
        await assertPublicUrl(parsed.href);
        await route.continue();
      } catch { await route.abort("blockedbyclient"); }
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForTimeout(900);
    const html = await page.content();
    if (Buffer.byteLength(html, "utf8") > 5 * 1024 * 1024) throw new Error("Rendered HTML exceeds 5 MB limit");
    return { html, finalUrl: page.url(), title: await page.title(), renderTimeMs: Date.now() - started };
  } finally { await context.close(); }
}
