"use client";

export interface ImageRow {
  src: string;
  alt: string | null;
  width: number | null;
  height: number | null;
}

export function ImagesTable({ images }: { images: ImageRow[] }) {
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left text-muted-foreground border-b">
          <th className="pb-2">Src</th>
          <th className="pb-2">Alt</th>
          <th className="pb-2 text-center">Width</th>
          <th className="pb-2 text-center">Height</th>
        </tr>
      </thead>
      <tbody>
        {images.map((i, idx) => (
          <tr key={idx} className="border-b hover:bg-muted/50">
            <td className="py-2 text-xs truncate max-w-xs">{i.src}</td>
            <td className="py-2 text-xs">{i.alt ?? "missing"}</td>
            <td className="py-2 text-center text-xs">{i.width ?? "—"}</td>
            <td className="py-2 text-center text-xs">{i.height ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
