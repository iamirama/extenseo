"use client";

export function SchemaBox({ blocks }: { blocks: Array<{ valid: boolean; snippet?: string | null; type?: string | null; parseError?: string | null }> }) {
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <div key={i} className="border rounded p-3 bg-muted/50">
          <div className="flex items-center gap-2 text-xs font-bold mb-1">
            {b.valid ? <span className="text-emerald-600">Valid JSON-LD</span> : <span className="text-red-600">Invalid JSON-LD</span>}
            {b.type && <span className="text-muted-foreground">{b.type}</span>}
          </div>
          <pre className="text-xs font-mono overflow-x-auto">{b.snippet ?? ""}</pre>
          {!b.valid && b.parseError && <p className="text-xs text-red-600 mt-1">{b.parseError}</p>}
        </div>
      ))}
    </div>
  );
}
