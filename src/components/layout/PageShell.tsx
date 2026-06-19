/**
 * Full-viewport shell for analytics and planner routes (Summary, Forest, Team).
 */

import type { ReactNode } from "react";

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
