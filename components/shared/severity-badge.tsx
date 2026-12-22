"use client";

import { Badge, type BadgeProps } from "@/components/ui/badge";

export function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, NonNullable<BadgeProps["variant"]>> = {
    critical: "critical",
    warning: "warning",
    ok: "ok",
    info: "info",
  };
  return <Badge variant={map[severity] ?? "default"}>{severity}</Badge>;
}
