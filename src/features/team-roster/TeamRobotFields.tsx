/**
 * Inline editor for team-specific robot names (R1/R2).
 * Used by Forest Planner and preview panels.
 * R1/R2 label colors follow the selected court (same as map / scoreboard).
 */
import { useEffect, useState } from "react";
import { findTeam } from "@/features/game-rules/teamRoster";
import { DEFAULT_COURT } from "@/features/game-rules/gameConstants";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";
import type { CourtSide } from "@/features/match/types";
import { cn } from "@/lib/utils";

interface TeamRobotFieldsProps {
  teamValue: string;
  /** Court used for R1/R2 accent colors (defaults to blue). */
  court?: CourtSide;
  compact?: boolean;
  centered?: boolean;
}

export function TeamRobotFields({
  teamValue,
  court = DEFAULT_COURT,
  compact = false,
  centered = false,
}: TeamRobotFieldsProps) {
  const { saveRobotNames, revision } = useTeamRobotNames();
  const [robot1, setRobot1] = useState("R1");
  const [robot2, setRobot2] = useState("R2");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isRed = court === "red";

  useEffect(() => {
    const team = findTeam(teamValue);
    setRobot1(team?.robot1 ?? "R1");
    setRobot2(team?.robot2 ?? "R2");
  }, [teamValue, revision]);

  const commit = async () => {
    const team = findTeam(teamValue);
    const nextR1 = robot1.trim() || "R1";
    const nextR2 = robot2.trim() || "R2";
    if (nextR1 === team?.robot1 && nextR2 === team?.robot2) return;

    setSaving(true);
    setError("");
    try {
      await saveRobotNames(teamValue, nextR1, nextR2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save robot names.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = compact
    ? "h-7 w-[5.5rem] px-2 type-label border border-border/70 rounded-md bg-background"
    : "h-8 w-28 px-2.5 type-body border border-border/70 rounded-md bg-background";

  return (
    <div className={`space-y-1 ${centered ? "text-center" : ""}`}>
      <div
        className={`flex flex-wrap items-center gap-2 ${compact ? "" : "mt-2"} ${
          centered ? "justify-center" : ""
        }`}
      >
        <label className="flex items-center gap-1.5 type-caption">
          <span
            className={cn(
              "font-bold w-5 shrink-0",
              isRed ? "text-red-600" : "text-cyan-600",
            )}
          >
            R1
          </span>
          <input
            value={robot1}
            onChange={(event) => setRobot1(event.target.value)}
            onBlur={() => void commit()}
            onKeyDown={(event) => event.key === "Enter" && void commit()}
            className={inputClass}
            placeholder="R1 name"
          />
        </label>
        <label className="flex items-center gap-1.5 type-caption">
          <span
            className={cn(
              "font-bold w-5 shrink-0",
              isRed ? "text-amber-600" : "text-indigo-600",
            )}
          >
            R2
          </span>
          <input
            value={robot2}
            onChange={(event) => setRobot2(event.target.value)}
            onBlur={() => void commit()}
            onKeyDown={(event) => event.key === "Enter" && void commit()}
            className={inputClass}
            placeholder="R2 name"
          />
        </label>
        {saving && <span className="type-micro text-muted-foreground">Saving...</span>}
      </div>
      {error && <p className="type-micro text-destructive">{error}</p>}
    </div>
  );
}
