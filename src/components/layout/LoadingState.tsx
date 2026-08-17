/**
 * Shared full-page / inline loading copy — same type scale everywhere.
 */

import { cn } from "@/lib/utils";
import { UI } from "@/lib/uiCopy";

interface LoadingStateProps {
  message?: string;
  hint?: string | null;
  /** Show HKU logo beside the message (full-page waits). */
  showLogo?: boolean;
  basePath?: string;
  className?: string;
  /** Compact inline wait (lists / panels), not full viewport. */
  inline?: boolean;
}

export function LoadingState({
  message = UI.loading,
  hint,
  showLogo = false,
  basePath = "/",
  className,
  inline = false,
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2",
        inline ? "py-12 px-4" : "min-h-screen glass-surface p-6",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        {showLogo && (
          <img
            src={`${basePath}hku-robocon-logo-01.png`}
            alt=""
            className="h-9 w-auto opacity-85 shrink-0"
          />
        )}
        <p className="type-ui text-muted-foreground">{message}</p>
      </div>
      {hint ? (
        <p className="type-caption text-muted-foreground/80 max-w-sm text-center whitespace-pre-line">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
