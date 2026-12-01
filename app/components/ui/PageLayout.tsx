import * as React from "react";

export interface PageLayoutProps {
  title: string;
  children?: React.ReactNode;
  /** Optional; default is loading message */
  loading?: boolean;
}

export function PageLayout({
  title,
  children,
  loading = false,
}: PageLayoutProps) {
  return (
    <div className="planner-content">
      <header className="planner-page-heading"><h1>{title}</h1></header>
      {loading ? <p role="status" className="text-muted">Loading…</p> : <div className="space-y-6">{children}</div>}
    </div>
  );
}
