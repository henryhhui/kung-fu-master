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
    <div className="text-center pad-section rounded-lg glass-card hover:shadow-md transition-shadow">
      <div className={`type-display ${ACCENT[accent]}`}>{value}</div>
      <div className="type-heading text-muted-foreground mt-1">
        {label}
      </div>
    </div>
  );
}
