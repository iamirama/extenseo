import type { ReactNode } from "react";

const sections = [
  ["overview", "Overview"], ["headings", "Headings"], ["links", "Links"],
  ["images", "Images"], ["schema", "Schema"], ["social", "Social"],
  ["density", "Density"], ["technologies", "Technologies"], ["ua", "User-Agent"],
];

export default function AuditLayout({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <nav aria-label="Audit sections" className="mb-6 flex gap-2 overflow-x-auto border-b pb-3">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-md border px-3 py-2 text-sm hover:bg-muted">
            {label}
          </a>
        ))}
      </nav>
      <div className="space-y-8">{children}</div>
    </div>
  );
}
