"use client";

export interface NgramRow {
  gram: string;
  count: number;
  density: number;
}

export function DensityTable({ ngrams }: { ngrams: NgramRow[] }) {
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left text-muted-foreground border-b">
          <th className="pb-2">N-gram</th>
          <th className="pb-2 text-right">Count</th>
          <th className="pb-2 text-right">Density %</th>
        </tr>
      </thead>
      <tbody>
        {ngrams.map((n, i) => (
          <tr key={i} className="border-b hover:bg-muted/50">
            <td className="py-2 text-xs font-mono">{n.gram}</td>
            <td className="py-2 text-right text-xs">{n.count}</td>
            <td className="py-2 text-right text-xs">{n.density.toFixed(2)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
