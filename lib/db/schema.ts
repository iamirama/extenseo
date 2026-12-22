/**
 * ScopeSEO database schema (Drizzle ORM).
 * PostgreSQL / Neon compatible.
 */

import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const audits = pgTable(
  "audits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    visitor_id: text("visitor_id").notNull(),
    url: text("url").notNull(),
    normalized_url: text("normalized_url").notNull(),
    user_agent: text("user_agent").notNull(),
    ua_preset: text("ua_preset").notNull().default("desktop"),
    parent_audit_id: uuid("parent_audit_id").references((): AnyPgColumn => audits.id),
    http_status: integer("http_status"),
    final_url: text("final_url"),
    redirect_chain: jsonb("redirect_chain").$type<string[]>().default([]),
    response_time_ms: integer("response_time_ms"),
    html_bytes: integer("html_bytes"),
    html_hash: text("html_hash"),
    engine_version: text("engine_version").notNull().default("1.0.0"),
    raw_facts: jsonb("raw_facts").notNull(),
    findings: jsonb("findings").notNull(),
    score: integer("score").notNull(),
    score_breakdown: jsonb("score_breakdown").notNull(),
    status: text("status").notNull(),
    error_code: text("error_code"),
    error_message: text("error_message"),
    duration_ms: integer("duration_ms").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    parentIdx: index("audits_parent_audit_id_idx").on(table.parent_audit_id),
    visitorIdx: index("audits_visitor_id_idx").on(table.visitor_id),
  })
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    audit_id: uuid("audit_id")
      .notNull()
      .references(() => audits.id),
    visitor_id: text("visitor_id").notNull(),
    title: text("title").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    share_token: text("share_token").notNull().unique(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    view_count: integer("view_count").notNull().default(0),
  },
  (table) => ({
    auditIdx: index("reports_audit_id_idx").on(table.audit_id),
    visitorIdx: index("reports_visitor_id_idx").on(table.visitor_id),
  })
);

export const reportViews = pgTable(
  "report_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    report_id: uuid("report_id")
      .notNull()
      .references(() => reports.id),
    viewed_at: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
    ip_hash: text("ip_hash").notNull(),
  },
  (table) => ({
    reportIdx: index("report_views_report_id_idx").on(table.report_id),
  })
);

export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    keyTimeIdx: index("rate_limit_hits_key_created_idx").on(
      table.key,
      table.created_at
    ),
  })
);
