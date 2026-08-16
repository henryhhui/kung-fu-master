/**
 * Zone 1 spearhead rack — vertical SP1–SP6 strip for match history.
 */

interface SpearheadRackStripProps {
  states?: boolean[];
  court: "red" | "blue";
  className?: string;
}

export function SpearheadRackStrip({ states = [], court, className = "" }: SpearheadRackStripProps) {
  const pickedClass =
    court === "red"
      ? "bg-red-500/15 border-red-500/35 text-red-700"
      : "bg-blue-500/15 border-blue-500/35 text-blue-700";

  return (
    <div className={`flex flex-col gap-0.5 w-fit ${className}`}>
      {Array.from({ length: 6 }, (_, index) => {
        const picked = states[index] ?? false;
        return (
          <div
            key={index}
            className={`h-6 w-9 rounded border flex items-center justify-center type-micro font-bold font-mono ${
              picked ? pickedClass : "bg-muted/30 border-border/50 text-muted-foreground/50"
            }`}
          >
            SP{index + 1}
          </div>
        );
      })}
    </div>
  );
}
