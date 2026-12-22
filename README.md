# ScopeSEO

ScopeSEO is a single-URL, evidence-backed technical SEO audit MVP built with Next.js 15, TypeScript, Cheerio, PostgreSQL/Neon, Drizzle ORM, Tailwind CSS, Vitest, and Playwright.

## What it currently checks

- HTTP status, redirects, title, meta description, canonical, robots meta, language and viewport
- Heading structure (H1-H6)
- Internal and external links and empty anchor text
- Image alt text and dimensions
- JSON-LD syntax, selected required properties, Microdata and hreflang
- Open Graph and Twitter metadata
- Main-content word count and keyword n-grams, including Persian/Arabic Unicode letters
- Basic technology fingerprints
- robots.txt availability and a bounded reciprocal hreflang check

The crawler currently audits **one URL and the server-returned HTML**. It does not crawl a whole domain, execute browser JavaScript, or measure real Core Web Vitals. The score is a heuristic diagnostic score, not a Google ranking score.

## Requirements

- Node.js 20.9 or newer (Node 22 recommended)
- PostgreSQL database (Neon is supported)
- npm

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your PostgreSQL/Neon connection string.
3. Set `NEXT_PUBLIC_APP_URL` to your local or deployed URL.
4. Install packages:

   ```bash
   npm install
   ```

5. Apply the checked-in SQL migrations:

   ```bash
   npm run db:migrate
   ```

6. Start the app:

   ```bash
   npm run dev
   ```

7. Open `http://localhost:3000`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL/Neon connection string |
| `NEXT_PUBLIC_APP_URL` | App base URL |
| `AUDIT_TIMEOUT_MS` | Per-fetch timeout, default 20 seconds |
| `AUDIT_BODY_CAP_MB` | Response body cap, default 5 MB |
| `AUDIT_MAX_REDIRECTS` | Maximum redirect hops, default 3 |
| `AUDIT_RATE_PER_HOUR` | Maximum audits per IP hash per hour, default 20 |
| `AUDIT_RATE_BURST` | Maximum audits per IP hash per minute, default 5 |
| `VISITOR_COOKIE_NAME` | Reserved visitor cookie setting; current API uses `ss_visitor` |

## Tests

```bash
npm test
npm run test:e2e
```

The Playwright flow requires a configured database and a running Next.js app. The unit tests do not require a database.

## Deploy

Deploy to a Node-compatible host such as Vercel. Add `DATABASE_URL` and `NEXT_PUBLIC_APP_URL` as environment variables, then run migrations against the production database before accepting audits.

## Security notes

The fetcher restricts schemes and ports, rejects local/private/reserved IP destinations after DNS lookup, pins the connection to the validated IP, validates every redirect, caps response size, and uses manual redirect handling. Add outbound egress firewall rules as defense-in-depth for a public multi-tenant production service.

Anonymous ownership is based on a random HTTP-only visitor cookie. This is suitable only for an MVP; it is not an account/authentication system. Do not treat the cookie as a substitute for user login in a public SaaS launch.


## Full-domain crawling and JavaScript rendering

The application supports a bounded same-origin crawl through `POST /api/crawl`. It discovers URLs from internal follow links and the first-level sitemap indexes declared by `robots.txt`, applies `robots.txt` disallow rules, and audits each eligible page. The current per-run ceiling is 50 URLs and the crawler also stops after a 240-second internal time budget; this is a bounded MVP crawler, not an unlimited enterprise crawl scheduler.

The home page provides two content modes:
- **Static HTML**: faster and lighter; analyzes the HTML returned by the server.
- **Browser rendering**: uses Playwright + Chromium to execute page JavaScript and analyze the resulting DOM.

Install Chromium on the machine that runs the app:

```bash
npm install
npm run browser:install
```

On Linux servers, install any operating-system libraries requested by `playwright install-deps chromium` (or use the official Playwright container image). The browser mode needs a Node.js runtime with Chromium available; do not deploy it to an edge runtime. On Android/Termux, keep using static HTML mode and run browser mode on a Linux VPS because Chromium support in Termux is not a supported deployment target. The crawl endpoint is configured for up to 300 seconds, but the hosting provider's own execution limit still applies. A local server or VPS is recommended for larger crawls and browser mode.

**Safety and scope:** browser requests are intercepted and checked against the URL/IP policy; nevertheless, use an outbound firewall as defense in depth. Crawling is limited to the exact input origin (scheme + host + port), skips common static-file extensions and `nofollow` links, and uses a short delay between pages. Sitemap entries and internal links are both used for discovery. A 50-page cap means large domains are only sampled in one run.
