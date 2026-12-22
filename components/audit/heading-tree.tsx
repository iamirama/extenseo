"use client";

export interface HeadingNode {
  tag: string;
  text: string;
  level: number;
  index: number;
}

export function HeadingTree({ tree }: { tree: HeadingNode[] }) {
  return (
    <ul className="pl-4 space-y-1 text-sm">
      {tree.map((h) => (
        <li key={`${h.tag}-${h.index}`} className="flex items-center gap-2">
          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${h.level === 1 ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}`}>
            {h.tag}
          </span>
          <span className="text-muted-foreground truncate">{h.text}</span>
        </li>
      ))}
    </ul>
  );
}
