/**
 * Red / blue court selector — shared across login, planners, and catalog previews.
 */

import type { CourtSide } from "@/features/match/types";
import { cn } from "@/lib/utils";

export type CourtSideToggleVariant = "default" | "pill";

interface CourtSideToggleProps {
  court: CourtSide;
  onChange: (court: CourtSide) => void;
  className?: string;
  variant?: CourtSideToggleVariant;
  disabled?: boolean;
}

export function CourtSideToggle({
  court,
  onChange,
  className,
  variant = "default",
  disabled = false,
}: CourtSideToggleProps) {
  const isPill = variant === "pill";

  return (
    <div
      className={cn(
        "inline-flex overflow-hidden",
        isPill ? "w-full gap-1 rounded-lg border border-border/50 bg-muted/40 p-0.5" : "rounded-lg border border-border/70",
        className,
      )}
      role="group"
      aria-label="Court side"
    >
      {(["blue", "red"] as const).map((side) => {
        const active = court === side;
        return (
          <button
            key={side}
            type="button"
            disabled={disabled}
            onClick={() => onChange(side)}
            className={cn(
              "font-bold uppercase transition-colors disabled:opacity-50",
              isPill
                ? cn(
                    "flex-1 rounded-md py-2 type-caption",
                    active
                      ? side === "red"
                        ? "bg-red-600 text-white shadow-sm"
                        : "bg-blue-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )
                : cn(
                    "px-3 py-1.5 type-caption",
                    active
                      ? side === "red"
                        ? "bg-red-500 text-white"
                        : "bg-blue-600 text-white"
                      : "bg-background text-muted-foreground hover:bg-muted/40",
                  ),
            )}
          >
            {side}
          </button>
        );
      })}
    </div>
  );
}
