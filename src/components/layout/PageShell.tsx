/**
 * Shell for analytics and planner routes (Summary, Forest, Team).
 * No horizontal page scroll — content wraps / stacks within the viewport width.
 */

import type { ReactNode } from "react";

interface PageShellProps {
  children: ReactNode;
  className?: string;
}

export function PageShell({ children, className = "" }: PageShellProps) {
  return (
    <div className={`app-frame-analytics glass-surface ${className}`.trim()}>
      {children}
    </div>
  );
}
