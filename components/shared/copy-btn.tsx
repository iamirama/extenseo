"use client";

import { useState } from "react";
import { Clipboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Button size="sm" onClick={handleCopy} aria-label={copied ? "Copy" : "Copied"}>
      {copied ? "✓" : <Clipboard size={14} />}
    </Button>
  );
}
