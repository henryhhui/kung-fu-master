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
          <h2 className="type-heading text-muted-foreground/90">
            {title}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {badge}
            {action}
          </div>
        </header>
      )}
      <div className={`flex-1 min-h-0 ${noPadding ? "" : "pad-panel"} ${bodyClassName}`}>{children}</div>
    </section>
  );
}

