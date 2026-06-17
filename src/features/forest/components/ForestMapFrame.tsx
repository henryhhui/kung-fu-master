/**
 * Forest map backdrop — solid white mat around the grid (preview / cards).
 */

import type { ReactNode } from "react";
import type { CourtSide } from "@/features/match/types";
import { cn } from "@/lib/utils";

interface ForestMapFrameProps {
  children: ReactNode;
  court?: CourtSide;
  size?: "sm" | "lg";
  className?: string;
}

const SIZE_CLASS = {
  sm: "rounded-lg p-3 border",
  lg: "rounded-xl p-6 sm:p-8 border-2",
};

const COURT_BORDER_CLASS = {
  red: "border-red-300",
  blue: "border-blue-300",
};

export function ForestMapFrame({ children, court, size = "sm", className }: ForestMapFrameProps) {
  return (
    <div
      className={cn(
        "flex justify-center bg-white shadow-sm",
        SIZE_CLASS[size],
        court ? COURT_BORDER_CLASS[court] : "border-border/80",
        className,
      )}
    >
      {children}
    </div>
  );
}
