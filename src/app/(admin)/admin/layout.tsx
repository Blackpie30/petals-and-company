import type { Metadata } from "next";
import { Suspense } from "react";
import { cormorant, inter, jakarta } from "@/lib/fonts";
import { AdminShellNav } from "@/components/admin/AdminShellNav";
import "../../tokens.css";

export const metadata: Metadata = {
  title: "Petals & Company — Admin Portal",
  description:
    "Isolated Owner & Employee Merchandising, Staff RBAC, and Governance Console.",
};

export default function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const fontVariables = [
    cormorant.variable,
    jakarta.variable,
    inter.variable,
  ].join(" ");

  return (
    <html lang="en" className={fontVariables}>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-ink-body antialiased selection:bg-brand-cobalt selection:text-brand-anchor lg:flex-row">
        <Suspense
          fallback={<div className="h-14 w-full border-b border-border-hairline bg-surface-footer lg:h-screen lg:w-60 lg:border-r lg:border-b-0" />}
        >
          <AdminShellNav />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
