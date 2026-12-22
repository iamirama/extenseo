/**
 * ScopeSEO — Protected fetcher.
 * SSRF allowlist: http/https only, ports 80/443/8443,
 * reject loopback / private / link-local / unique-local / multicast / cloud-metadata.
 * 20s total timeout, 5MB body cap, max 3 redirects, gzip/brotli via undici.
 */

import { createHash } from "crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

const ALLOWED_PORTS = new Set([80, 443, 8443]);
function positiveEnvNumber(name: string, fallback: number, minimum = 1): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= minimum ? value : fallback;
}
const BODY_CAP = positiveEnvNumber("AUDIT_BODY_CAP_MB", 5) * 1024 * 1024;
const TOTAL_TIMEOUT_MS = positiveEnvNumber("AUDIT_TIMEOUT_MS", 20_000, 1000);
const MAX_REDIRECTS = Math.floor(positiveEnvNumber("AUDIT_MAX_REDIRECTS", 3, 0));

export interface FetchOptions {
  timeoutMs?: number;
  bodyCapBytes?: number;
  maxRedirects?: number;
}

export interface FetchResult {
  url: string;
  finalUrl: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  redirectChain: string[];
  responseTimeMs: number;
  contentType: string | null;
  htmlBytes: number;
  htmlHash: string;
}

function isBlockedIp(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113);
  }
  if (version === 6) {
    const ip = address.toLowerCase().split("%")[0];
    if (ip === "::" || ip === "::1" || ip.startsWith("::ffff:")) return true;
    const parts = ip.split(":");
    const first = parseInt(parts[0] || "0", 16);
    const second = parseInt(parts[1] || "0", 16);
    return first < 0x2000 || first > 0x3fff ||
      (first & 0xfe00) === 0xfc00 ||
      first === 0x2002 || // 6to4 can tunnel to private IPv4 destinations
      (first === 0x2001 && second <= 0x01ff) || // IETF protocol assignments / ORCHID
      ip.startsWith("2001:db8:");
  }
  return true;
}

interface PinnedAddress {
  address: string;
  family: number;
}

async function resolvePublicDestination(hostname: string): Promise<PinnedAddress> {
  const host = hostname.replace(/^\\[|\\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error(JSON.stringify({ code: "SSRF_BLOCKED", message: "Local hostnames are not allowed" }));
  }
  if (isIP(host)) {
    if (isBlockedIp(host)) throw new Error(JSON.stringify({ code: "SSRF_BLOCKED", message: "Private or reserved IP addresses are not allowed" }));
    return { address: host, family: isIP(host) };
  }
  const addresses = await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some((entry) => isBlockedIp(entry.address))) {
    throw new Error(JSON.stringify({ code: "SSRF_BLOCKED", message: "Domain resolves to a private or reserved IP address" }));
  }
  // Pin the socket to the address we validated to prevent DNS rebinding between
  // validation and connection. All returned records are checked before selecting one.
  return { address: addresses[0].address, family: addresses[0].family };
}

function createPinnedDispatcher(pinned: PinnedAddress): Agent {
  const pinnedLookup = (_hostname: string, options: any, callback?: any) => {
    const cb = typeof options === "function" ? options : callback;
    const lookupOptions = typeof options === "object" && options !== null ? options : {};
    if (lookupOptions.all) cb(null, [{ address: pinned.address, family: pinned.family }]);
    else cb(null, pinned.address, pinned.family);
  };
  return new Agent({ connect: { lookup: pinnedLookup as any } });
}

function validateUrl(inputUrl: string): { ok: true; url: URL } | { ok: false; code: string; message: string } {
  if (inputUrl.length > 2048) {
    return { ok: false, code: "URL_TOO_LONG", message: "URL exceeds the 2048 character limit" };
  }
  let parsed: URL;
  try {
    parsed = new URL(inputUrl);
  } catch {
    return { ok: false, code: "INVALID_URL", message: "URL نامعتبر است" };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, code: "URL_CREDENTIALS_NOT_ALLOWED", message: "URL credentials are not allowed" };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, code: "UNSUPPORTED_PROTOCOL", message: "فقط http و https مجاز هستند" };
  }

  if (!ALLOWED_PORTS.has(parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80)) {
    return { ok: false, code: "PORT_NOT_ALLOWED", message: "فقط پورت‌های ۸۰، ۴۴۳ و ۸۴۴۳ مجاز هستند" };
  }

  return { ok: true, url: parsed };
}


/** Validate a browser navigation/subresource destination against the same SSRF policy. */
export async function assertPublicUrl(inputUrl: string): Promise<void> {
  const validation = validateUrl(inputUrl);
  if (!validation.ok) throw new Error(JSON.stringify({ code: validation.code, message: validation.message }));
  await resolvePublicDestination(validation.url.hostname);
}

function hashBody(body: string): string {
  return createHash("sha256").update(body).digest("hex");
}

export async function fetchProtected(
  inputUrl: string,
  userAgent: string,
  options: FetchOptions = {}
): Promise<FetchResult> {
  const timeoutMs = options.timeoutMs ?? TOTAL_TIMEOUT_MS;
  const bodyCapBytes = options.bodyCapBytes ?? BODY_CAP;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
  const validation = validateUrl(inputUrl);
  if (!validation.ok) {
    throw new Error(JSON.stringify({ code: validation.code, message: validation.message }));
  }

  const url = validation.url;
  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let redirectChain: string[] = [url.href];
  let redirects = 0;
  let currentUrl = url.href;
  let activeDispatcher: Agent | null = null;

  try {
    while (true) {
      // Re-validate after each redirect
      const check = validateUrl(currentUrl);
      if (!check.ok) {
        throw new Error(JSON.stringify({ code: check.code, message: check.message }));
      }
      const pinned = await resolvePublicDestination(check.url.hostname);
      activeDispatcher = createPinnedDispatcher(pinned);

      const res = await undiciFetch(currentUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent": userAgent,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
        },
        redirect: "manual",
        dispatcher: activeDispatcher,
      });

      if (res.status >= 300 && res.status < 400 && res.headers.has("location")) {
        redirects += 1;
        if (redirects > maxRedirects) {
          throw new Error(JSON.stringify({ code: "TOO_MANY_REDIRECTS", message: "تعداد ریدایرکت‌ها از حد مجاز بیشتر است" }));
        }
        const location = res.headers.get("location")!;
        const resolved = new URL(location, currentUrl).href;
        await res.body?.cancel();
        await activeDispatcher.close();
        activeDispatcher = null;
        redirectChain.push(resolved);
        currentUrl = resolved;
        continue;
      }

      // Read body with cap
      const chunks: Uint8Array[] = [];
      let total = 0;
      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error(JSON.stringify({ code: "NO_BODY", message: "بدن پاسخ موجود نیست" }));
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          total += value.byteLength;
          if (total > bodyCapBytes) {
            throw new Error(JSON.stringify({ code: "BODY_TOO_LARGE", message: "حجم بدنه از حد مجاز بیشتر است" }));
          }
        }
      }

      const bodyBytes = Buffer.concat(chunks);
      const body = bodyBytes.toString("utf8");
      const contentType = res.headers.get("content-type") ?? null;

      await activeDispatcher.close();
      activeDispatcher = null;
      clearTimeout(timeoutId);

      return {
        url: url.href,
        finalUrl: currentUrl,
        status: res.status,
        statusText: res.statusText,
        headers: Object.fromEntries(res.headers.entries()),
        body,
        redirectChain,
        responseTimeMs: Date.now() - start,
        contentType,
        htmlBytes: bodyBytes.length,
        htmlHash: hashBody(body),
      };
    }
  } catch (err) {
    clearTimeout(timeoutId);
    if (activeDispatcher) {
      await activeDispatcher.close().catch(() => undefined);
      activeDispatcher = null;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(JSON.stringify({ code: "TIMEOUT", message: "زمان انتظار بیش از ۲۰ ثانية" }));
    }
    throw err;
  }
}
