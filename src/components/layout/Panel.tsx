/**
 * Standard panel shell — shared across dashboard and summary.
 */

import type { ReactNode } from "react";

interface PanelProps {
  title?: string;
  badge?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}

export function Panel({
  title,
  badge,
  action,
  children,
  className = "",
  bodyClassName = "",
  noPadding = false,
}: PanelProps) {
  return (
    <section className={`glass-panel flex flex-col ${className}`}>
      {title && (
        <header className="glass-panel-header">
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/90">
            {title}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {badge}
            {action}
          </div>
        </header>
      )}
      <div className={`flex-1 min-h-0 ${noPadding ? "" : "p-3"} ${bodyClassName}`}>{children}</div>
    </section>
  );
}

interface PageShellProps {
  children: ReactNode;
  className?: string;
}

export function PageShell({ children, className = "" }: PageShellProps) {
  return (
    <div className={`min-h-screen glass-surface text-foreground flex flex-col ${className}`}>
      {children}
    </div>
  );
}
