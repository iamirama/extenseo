"use client";

export function UADiff({ diff }: { diff: any }) {
  return (
    <table className="w-full text-sm border-collapse">
      <tbody>
        <tr className="border-b">
          <td className="py-2">Status (default / crawler)</td>
          <td className="py-2 text-right">{diff.status.default} / {diff.status.crawler ?? "—"}</td>
        </tr>
        <tr className="border-b">
          <td className="py-2">HTML bytes (default / crawler)</td>
          <td className="py-2 text-right">{diff.htmlBytes.default ?? 0} / {diff.htmlBytes.crawler ?? 0}</td>
        </tr>
        <tr className="border-b">
          <td className="py-2">Blocked</td>
          <td className="py-2 text-right">{diff.blocked ? "Yes" : "No"}</td>
        </tr>
      </tbody>
    </table>
  );
}
