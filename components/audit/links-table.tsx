"use client";

export interface LinkRow {
  url: string;
  anchorText: string;
  rel: string;
  follow: boolean;
  sponsored: boolean;
  ugc: boolean;
  emptyAnchor: boolean;
}

export function LinksTable({ links }: { links: LinkRow[] }) {
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left text-muted-foreground border-b">
          <th className="pb-2">URL</th>
          <th className="pb-2">Anchor</th>
          <th className="pb-2">Rel</th>
          <th className="pb-2 text-center">Follow</th>
          <th className="pb-2 text-center">Sponsored</th>
          <th className="pb-2 text-center">UGC</th>
          <th className="pb-2 text-center">Empty Anchor</th>
        </tr>
      </thead>
      <tbody>
        {links.map((l, i) => (
          <tr key={i} className="border-b hover:bg-muted/50">
            <td className="py-2 text-xs truncate max-w-xs">{l.url}</td>
            <td className="py-2 text-xs">{l.anchorText || "—"}</td>
            <td className="py-2 text-xs">{l.rel || "—"}</td>
            <td className="py-2 text-center text-xs">{l.follow ? "✓" : "✗"}</td>
            <td className="py-2 text-center text-xs">{l.sponsored ? "✓" : "—"}</td>
            <td className="py-2 text-center text-xs">{l.ugc ? "✓" : "—"}</td>
            <td className="py-2 text-center text-xs">{l.emptyAnchor ? "⚠" : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
