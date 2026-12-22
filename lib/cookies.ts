import { cookies } from "next/headers";

export const VISITOR_COOKIE = process.env.VISITOR_COOKIE_NAME ?? "ss_visitor";

export async function getVisitorId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(VISITOR_COOKIE)?.value;
  if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
  return crypto.randomUUID();
}
