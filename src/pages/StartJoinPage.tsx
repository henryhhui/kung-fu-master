/**
 * Start/join screen — brand + form (embedded by DashboardPage).
 */

import { useState } from "react";
import { Hash, Play, Plus, User } from "lucide-react";
import { CloudSyncBadge } from "@/components/layout/CloudSyncBadge";
import { CourtSideToggle } from "@/components/layout/CourtSideToggle";
import { LoggingModeToggle } from "@/components/layout/LoggingModeToggle";
import type { SyncStatus } from "@/features/match-session/useMatchSession";
import { DEFAULT_COURT } from "@/features/game-rules/gameConstants";
import type { CourtSide, LoggingMode } from "@/features/match/types";
import { DEFAULT_MATCH_ID_HINT, normalizeMatchIdInput } from "@/features/match/ids";
import { getRecorderProfile, saveRecorderProfile } from "@/lib/recorderProfile";
import { getLoggingModePreference, saveLoggingModePreference } from "@/lib/loggingModePreference";
import { cn } from "@/lib/utils";
import { UI } from "@/lib/uiCopy";

type StartJoinIntent = "new" | "join";

export interface StartJoinPageProps {
  basePath: string;
  syncStatus: SyncStatus;
  syncHint: string | null;
  isCloudEnabled: boolean;
  onComplete: (options: {
    recorder: string;
    court: CourtSide;
    matchId?: string;
    mode?: LoggingMode;
  }) => void | Promise<void>;
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="type-caption font-semibold text-muted-foreground">
      {children}
    </label>
  );
}

export function StartJoinPage({
  basePath,
  syncStatus,
  syncHint,
  isCloudEnabled,
  onComplete,
}: StartJoinPageProps) {
  const [intent, setIntent] = useState<StartJoinIntent>("new");
  const [name, setName] = useState(getRecorderProfile()?.name ?? "");
  const [matchIdInput, setMatchIdInput] = useState("");
  const [court, setCourt] = useState<CourtSide>(DEFAULT_COURT);
  const [loggingMode, setLoggingMode] = useState<LoggingMode>(() => getLoggingModePreference());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError(UI.enterName);
      return;
    }

    let matchId: string | undefined;
    if (intent === "join") {
      matchId = normalizeMatchIdInput(matchIdInput);
      if (!matchId) {
        setError(UI.enterMatchId);
        return;
      }
    }

    const recorder = name.trim();
    saveRecorderProfile(recorder);
    if (intent === "new") {
      saveLoggingModePreference(loggingMode);
    }
    setBusy(true);

    try {
      await onComplete({
        recorder,
        court,
        matchId,
        mode: intent === "new" ? loggingMode : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : UI.couldNotStart);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="session-entry-frame glass-surface">
      <header className="session-entry-frame-header">
        <a href={basePath} className="flex items-center gap-2 min-w-0" aria-label="HKU Robocon">
          <img
            src={`${basePath}hku-robocon-logo-01.png`}
            alt=""
            className="session-entry-header-logo"
          />
          <span className="font-bold type-ui text-foreground truncate hidden sm:inline">
            HKU Robocon
          </span>
        </a>
        <CloudSyncBadge status={syncStatus} hint={syncHint} />
      </header>

      <main className="session-entry-frame-main">
        <div className="session-entry-frame-grid">
          <section className="session-entry-brand">
            <img
              src={`${basePath}kung-fu-master.png`}
              alt=""
              className="session-entry-brand-art"
            />
            <div className="session-entry-brand-copy">
              <h1 className="type-hero text-primary session-entry-brand-title">Kung Fu Master</h1>
              <p className="type-hero-sub text-muted-foreground session-entry-brand-sub">
                @HKU Robocon Team 2026
              </p>
            </div>
          </section>

          <section className="session-entry-form-shell glass-panel rounded-2xl">
            <div className="glass-panel-header">
              <h2 className="type-caption font-semibold text-muted-foreground">
                {UI.startOrJoin}
              </h2>
            </div>

            <form
              onSubmit={(event) => void submit(event)}
              className="session-entry-form bg-white/40"
            >
              <div
                className="session-entry-intent"
                role="tablist"
                aria-label={UI.startOrJoin}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={intent === "new"}
                  onClick={() => setIntent("new")}
                  className={cn(
                    "session-entry-intent-btn",
                    intent === "new" && "session-entry-intent-btn-active",
                  )}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  {UI.newMatch}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={intent === "join"}
                  onClick={() => setIntent("join")}
                  className={cn(
                    "session-entry-intent-btn",
                    intent === "join" && "session-entry-intent-btn-active",
                  )}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0" />
                  {UI.joinById}
                </button>
              </div>

              <div className="session-entry-field">
                <FieldLabel htmlFor="session-entry-name">{UI.recorderName}</FieldLabel>
                <div className="relative">
                  <User className="session-entry-field-icon" aria-hidden />
                  <input
                    id="session-entry-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="glass-input session-entry-input pl-8 pr-3 type-body"
                    placeholder={UI.yourName}
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="session-entry-field">
                <FieldLabel>{UI.yourCourt}</FieldLabel>
                <CourtSideToggle court={court} onChange={setCourt} variant="pill" className="w-full" />
              </div>

              {intent === "new" && (
                <div className="session-entry-field">
                  <FieldLabel>{UI.loggingMode}</FieldLabel>
                  <LoggingModeToggle
                    value={loggingMode}
                    onChange={setLoggingMode}
                    className="w-full [&>button]:flex-1"
                    aria-label={UI.loggingMode}
                  />
                </div>
              )}

              {intent === "join" && (
                <div className="session-entry-field">
                  <FieldLabel htmlFor="session-entry-match-id">{UI.matchId}</FieldLabel>
                  <div className="relative">
                    <Hash className="session-entry-field-icon" aria-hidden />
                    <input
                      id="session-entry-match-id"
                      value={matchIdInput}
                      onChange={(event) => setMatchIdInput(event.target.value.toUpperCase())}
                      className="glass-input session-entry-input pl-8 pr-3 font-mono type-body uppercase"
                      placeholder={DEFAULT_MATCH_ID_HINT}
                      autoComplete="off"
                    />
                  </div>
                </div>
              )}

              {error && <p className="alert-banner">{error}</p>}

              {!isCloudEnabled && (
                <p className="alert-banner-warn">{UI.cloudRequired}</p>
              )}

              <button
                type="submit"
                disabled={busy || !isCloudEnabled}
                className="session-entry-submit"
              >
                <Play className="h-4 w-4 shrink-0" />
                {busy ? UI.starting : intent === "join" ? UI.joinMatch : UI.startMatch}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
