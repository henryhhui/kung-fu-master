/**
 * Stat card for summary overview grids.
 */

interface StatCardProps {
  label: string;
  value: string;
  accent?: "primary" | "amber" | "blue" | "green" | "neutral";
}

const ACCENT: Record<NonNullable<StatCardProps["accent"]>, string> = {
  primary: "text-primary",
  amber: "text-amber-600",
  blue: "text-blue-600",
  green: "text-emerald-600",
  neutral: "text-foreground",
};

export function StatCard({ label, value, accent = "neutral" }: StatCardProps) {
  return (
    <div className="text-center p-3 rounded-xl glass-card hover:shadow-md transition-shadow">
      <div className={`text-xl sm:text-2xl font-black font-mono tabular-nums ${ACCENT[accent]}`}>{value}</div>
      <div className="text-[10px] text-muted-foreground uppercase tracking-[0.08em] mt-1 font-medium">
        {label}
      </div>
    </div>
  );
}
