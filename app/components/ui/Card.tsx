import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Optional header slot (title + actions) */
  header?: React.ReactNode;
}

export function Card({ header, className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-card border border-border bg-surface-card p-4 shadow-soft sm:p-6 ${className}`}
      {...props}
    >
      {header != null && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {header}
        </div>
      )}
      {children}
    </div>
  );
}
