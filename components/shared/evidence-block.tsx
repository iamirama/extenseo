"use client";

import { useState } from "react";
import { cn } from "@/components/lib/utils";
import { CopyBtn } from "@/components/shared/copy-btn";
import { MoreHorizontal, ChevronDown, ChevronUp } from "lucide-react";

export function EvidenceBlock({ snippet }: { snippet?: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const text = snippet ?? "—";

  return (
    <div className="bg-muted border border-border p-3 rounded-medium text-sm font-mono max-w-full overflow-x-auto relative">
      <div className={cn("text-left line-clamp-3", expanded ? "line-clamp-none" : "")}>
        {text}
      </div>
      <div className="absolute top-2 right-2 flex gap-1">
        <CopyBtn text={text} />
        <button
          onClick={() => setExpanded(!expanded)}
          className="p-1 hover:bg-accent rounded-small text-muted-foreground"
          aria-label={expanded ? "Collapse" : "Expand"}
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
    </div>
  );
}
