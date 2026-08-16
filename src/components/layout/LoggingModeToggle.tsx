/**
 * Segmented control for match logging mode (local / practice / international).
 */

import {
  LOGGING_MODES,
  LOGGING_MODE_LABELS,
  LOGGING_MODE_SHORT_LABELS,
  type LoggingMode,
} from "@/features/match/loggingMode";
import { cn } from "@/lib/utils";

interface LoggingModeToggleProps {
  value: LoggingMode;
  onChange: (mode: LoggingMode) => void;
  className?: string;
  /** Use short labels (Intl) for dense headers. */
  compact?: boolean;
  disabled?: boolean;
  /** Accessible name for the control group. */
  "aria-label"?: string;
}

export function LoggingModeToggle({
  value,
  onChange,
  className,
  compact = false,
  disabled = false,
  "aria-label": ariaLabel = "Logging mode",
}: LoggingModeToggleProps) {
  return (
    <div
      className={cn(
        "inline-flex rounded border border-border/60 overflow-hidden shrink-0",
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      {LOGGING_MODES.map((mode, index) => {
        const active = value === mode;
        const label = compact ? LOGGING_MODE_SHORT_LABELS[mode] : LOGGING_MODE_LABELS[mode];
        return (
          <button
            key={mode}
            type="button"
            disabled={disabled}
            title={LOGGING_MODE_LABELS[mode]}
            onClick={() => onChange(mode)}
            className={cn(
              "type-micro font-bold px-1.5 sm:px-2 py-1 transition-colors disabled:opacity-50",
              index > 0 && "border-l border-border/60",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-muted/40",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
