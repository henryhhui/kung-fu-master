/**
 * Shared Zone 2 block labels — R1/R2/F center, index bottom-right, KFS color bar at bottom.
 */

import type { CourtSide, ScrollType } from "@/features/match/types";
import {
  getForestScrollLabel,
  getKfsIndicatorStyle,
} from "@/features/game-rules/meihuaForest";

export type ForestBlockLabelSize = "sm" | "md" | "lg" | "xl" | "dashboard" | "emphasis";

const LABEL_SIZE = {
  sm: {
    scroll: "type-micro",
    index: "type-micro",
    indexCorner: "bottom-0.5 right-0.5",
    bar: "h-0.5",
  },
  md: {
    scroll: "type-micro",
    index: "type-micro",
    indexCorner: "bottom-0.5 right-0.5",
    bar: "h-0.5 sm:h-1",
  },
  lg: {
    scroll: "type-caption",
    index: "type-micro",
    indexCorner: "bottom-0.5 right-0.5",
    bar: "h-0.5",
  },
  xl: {
    scroll: "type-body sm:type-ui",
    index: "type-micro",
    indexCorner: "bottom-1 right-1",
    bar: "h-1",
  },
  dashboard: {
    scroll: "type-ui font-bold",
    index: "type-micro font-semibold",
    indexCorner: "bottom-0.5 right-1",
    bar: "h-0.5",
  },
  emphasis: {
    scroll: "type-ui",
    index: "type-micro",
    indexCorner: "bottom-0.5 right-0.5",
    bar: "h-0.5",
  },
} as const;

const TEXT_SHADOW = "drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]";

interface ForestBlockLabelsProps {
  blockNumber: number;
  kfsType: ScrollType;
  court: CourtSide;
  size?: ForestBlockLabelSize;
  collected?: boolean;
}

export function ForestBlockLabels({
  blockNumber,
  kfsType,
  court,
  size = "md",
  collected = false,
}: ForestBlockLabelsProps) {
  const styles = LABEL_SIZE[size];
  const scrollLabel = getForestScrollLabel(kfsType);

  return (
    <>
      {scrollLabel && (
        <span
          className={`relative z-10 text-white leading-none select-none ${styles.scroll} ${
            size === "dashboard" ? "font-bold" : "font-black"
          }`}
        >
          {scrollLabel}
        </span>
      )}
      <span
        className={`absolute ${styles.indexCorner} z-10 font-mono text-white leading-none select-none ${TEXT_SHADOW} ${styles.index} ${
          size === "dashboard" ? "font-semibold opacity-90" : "font-black"
        }`}
      >
        {blockNumber}
      </span>
      {kfsType && size !== "dashboard" && (
        <span
          className={`absolute bottom-0 left-0 right-0 z-[1] ${styles.bar} rounded-b-[inherit]`}
          style={getKfsIndicatorStyle(kfsType, court)}
        />
      )}
      {collected && (
        <span className="absolute inset-0 z-20 bg-black/35 rounded-[inherit] flex items-center justify-center type-micro">
          ✓
        </span>
      )}
    </>
  );
}
