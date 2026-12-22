"use client";

export interface FindingRow {
  id: string;
  module: string;
  severity: string;
  title: string;
  actual: string;
  penalty: number;
}

export function FindingsTable({ findings }: { findings: FindingRow[] }) {
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left text-muted-foreground border-b">
          <th className="pb-2">Module</th>
          <th className="pb-2">Severity</th>
          <th className="pb-2">Check</th>
          <th className="pb-2">Actual</th>
          <th className="pb-2 text-right">Penalty</th>
        </tr>
      </thead>
      <tbody>
        {findings.map((f) => (
          <tr key={f.id} className="border-b hover:bg-muted/50">
            <td className="py-2 text-xs">{f.module}</td>
            <td className="py-2">{f.severity}</td>
            <td className="py-2 font-medium">{f.title}</td>
            <td className="py-2 text-xs">{f.actual}</td>
            <td className="py-2 text-right text-xs">{f.penalty}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
