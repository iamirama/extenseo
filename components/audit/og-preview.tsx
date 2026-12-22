"use client";

export function OGPreview({ og }: { og: Record<string, string | null> }) {
  return (
    <div className="border rounded p-4 bg-background w-full max-w-md">
      <div className="flex flex-col gap-2">
        <div className="h-24 bg-slate-200 rounded overflow-hidden">
          {og["og:image"] ? (
            <img src={og["og:image"]} alt="OG preview" className="w-full h-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No image</div>
          )}
        </div>
        <h3 className="font-bold text-lg">{og["og:title"] ?? "No title"}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2">{og["og:description"] ?? "No description"}</p>
      </div>
    </div>
  );
}
