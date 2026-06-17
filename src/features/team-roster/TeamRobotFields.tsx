/**
 * Inline editor for team-specific robot names (R1/R2).
 * Used by Team Layout Planner and preview panels.
 */
import { useEffect, useState } from "react";
import { findTeam } from "@/features/game-rules/teamRoster";
import { useTeamRobotNames } from "@/features/team-roster/TeamRobotNamesProvider";

interface TeamRobotFieldsProps {
  teamValue: string;
  compact?: boolean;
  centered?: boolean;
}

export function TeamRobotFields({ teamValue, compact = false, centered = false }: TeamRobotFieldsProps) {
  const { saveRobotNames, revision } = useTeamRobotNames();
  const [robot1, setRobot1] = useState("R1");
  const [robot2, setRobot2] = useState("R2");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    ? "h-7 w-[5.5rem] px-2 text-[11px] border border-border/70 rounded-md bg-background"
    : "h-8 w-28 px-2.5 text-xs border border-border/70 rounded-md bg-background";

  return (
    <div className={`space-y-1 ${centered ? "text-center" : ""}`}>
      <div
        className={`flex flex-wrap items-center gap-2 ${compact ? "" : "mt-2"} ${
          centered ? "justify-center" : ""
        }`}
      >
        <label className="flex items-center gap-1.5 text-[10px]">
          <span className="text-sky-700 font-bold w-5 shrink-0">R1</span>
          <input
            value={robot1}
            onChange={(event) => setRobot1(event.target.value)}
            onBlur={() => void commit()}
            onKeyDown={(event) => event.key === "Enter" && void commit()}
            className={inputClass}
            placeholder="R1 name"
          />
        </label>
        <label className="flex items-center gap-1.5 text-[10px]">
          <span className="text-amber-800 font-bold w-5 shrink-0">R2</span>
          <input
            value={robot2}
            onChange={(event) => setRobot2(event.target.value)}
            onBlur={() => void commit()}
            onKeyDown={(event) => event.key === "Enter" && void commit()}
            className={inputClass}
            placeholder="R2 name"
          />
        </label>
        {saving && <span className="text-[9px] text-muted-foreground">Saving...</span>}
      </div>
      {error && <p className="text-[9px] text-destructive">{error}</p>}
    </div>
  );
}
