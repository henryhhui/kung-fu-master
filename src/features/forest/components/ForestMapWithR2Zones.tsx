/**
 * Wraps a Zone 2 forest grid with R2 exit (top) and entrance (bottom) zone labels.
 */

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const R2_EXIT_ZONE_LABEL = "▲ R2 EXIT ZONE ▲";
export const R2_ENTRANCE_ZONE_LABEL = "▲ R2 ENTRANCE ZONE ▲";

const ZONE_BANNER_CLASS =
  "shrink-0 text-center py-0.5 sm:py-1 bg-muted/40 border border-dashed border-border/30 rounded text-[7px] sm:text-[8px] font-bold tracking-wide font-mono text-muted-foreground/50 select-none";

function R2ZoneBanner({ label }: { label: string }) {
  return <div className={ZONE_BANNER_CLASS}>{label}</div>;
}

interface ForestMapWithR2ZonesProps {
  children: ReactNode;
  className?: string;
}

export function ForestMapWithR2Zones({ children, className }: ForestMapWithR2ZonesProps) {
  return (
    <div className={cn("flex flex-col gap-1.5 sm:gap-2 w-fit", className)}>
      <R2ZoneBanner label={R2_EXIT_ZONE_LABEL} />
      {children}
      <R2ZoneBanner label={R2_ENTRANCE_ZONE_LABEL} />
    </div>
  );
}
