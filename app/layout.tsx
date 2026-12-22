import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "ScopeSEO — Static SEO Audit",
  description: "Evidence-backed technical SEO audits.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body className="font-sans antialiased bg-background text-foreground">{children}</body>
    </html>
  );
}
