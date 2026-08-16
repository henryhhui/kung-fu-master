/**
 * Wraps a Zone 2 forest grid with R2 exit (top) and entrance (bottom) zone labels.
 */

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const R2_EXIT_ZONE_LABEL = "▲ R2 EXIT ZONE ▲";
export const R2_ENTRANCE_ZONE_LABEL = "▲ R2 ENTRANCE ZONE ▲";

const R2_ZONE_LABEL_CLASS =
  "shrink-0 text-center py-0.5 type-micro font-bold tracking-widest font-mono text-muted-foreground/40 uppercase select-none";

function R2ZoneBanner({ label }: { label: string }) {
  return <div className={R2_ZONE_LABEL_CLASS}>{label}</div>;
}

interface ForestMapWithR2ZonesProps {
  children: ReactNode;
  className?: string;
}

export function ForestMapWithR2Zones({ children, className }: ForestMapWithR2ZonesProps) {
  return (
    <div className={cn("flex flex-1 flex-col gap-0.5 w-full min-h-0", className)}>
      <R2ZoneBanner label={R2_EXIT_ZONE_LABEL} />
      <div className="flex-1 min-h-0 flex flex-col">{children}</div>
      <R2ZoneBanner label={R2_ENTRANCE_ZONE_LABEL} />
    </div>
  );
}
