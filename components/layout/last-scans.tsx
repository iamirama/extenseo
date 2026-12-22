"use client";

export interface ScanRow {
  id: string;
  url: string;
  score: number;
  created_at: string;
  status: string;
}

export function LastScans({ scans }: { scans: ScanRow[] }) {
  if (scans.length === 0) {
    return <div className="text-center py-10 text-muted-foreground">No scans yet</div>;
  }

  return (
    <div className="space-y-2">
      {scans.map((s) => (
        <div key={s.id} className="flex items-center justify-between px-4 py-2 bg-card border rounded-medium text-sm">
          <div>
            <div className="font-medium">{s.url}</div>
            <div className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${s.score >= 80 ? "text-emerald-600" : s.score >= 50 ? "text-amber-600" : "text-red-600"}`}>
              {s.score}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
