"use client";

export interface TechDetection {
  name: string;
  category: string;
  confidence: number;
  evidence: string;
}

export function TechList({ detections }: { detections: TechDetection[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {detections.map((d, i) => (
        <li key={i} className="flex items-center justify-between px-3 py-2 bg-card border rounded">
          <div>
            <div className="font-medium">{d.name}</div>
            <div className="text-xs text-muted-foreground">{d.category}</div>
          </div>
          <div className="text-xs text-right text-muted-foreground">
            {Math.round(d.confidence * 100)}% — {d.evidence.slice(0, 60)}
          </div>
        </li>
      ))}
    </ul>
  );
}
