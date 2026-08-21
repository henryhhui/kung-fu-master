/**
 * Login gate — brand + form; start or join a match (embedded by DashboardPage).
 */

import { useState } from "react";
import { Eye, EyeOff, Hash, KeyRound, LogIn, Plus, User } from "lucide-react";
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

const ACCESS_CODE = "m2m2m2m2";

type LoginIntent = "new" | "join";

export interface LoginPageProps {
  basePath: string;
  syncStatus: SyncStatus;
  syncHint: string | null;
  isCloudEnabled: boolean;
  /** Returning recorder — skip access code, only pick new/join. */
  skipAccessCode?: boolean;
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

export function LoginPage({
  basePath,
  syncStatus,
  syncHint,
  isCloudEnabled,
  skipAccessCode = false,
  onComplete,
}: LoginPageProps) {
  const savedProfile = getRecorderProfile();
  const [intent, setIntent] = useState<LoginIntent>("new");
  const [name, setName] = useState(savedProfile?.name ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [matchIdInput, setMatchIdInput] = useState("");
  const [court, setCourt] = useState<CourtSide>(DEFAULT_COURT);
  const [loggingMode, setLoggingMode] = useState<LoggingMode>(() => getLoggingModePreference());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const knownRecorder = Boolean(skipAccessCode && savedProfile?.name);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    const recorder = (knownRecorder ? savedProfile!.name : name).trim();
    if (!recorder) {
      setError(UI.enterName);
      return;
    }
    if (!skipAccessCode && password !== ACCESS_CODE) {
      setError(UI.badAccessCode);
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
    <div className="login-frame glass-surface">
      <header className="login-frame-header">
        <a href={basePath} className="flex items-center gap-2 min-w-0" aria-label="HKU Robocon">
          <img
            src={`${basePath}hku-robocon-logo-01.png`}
            alt=""
            className="login-header-logo"
          />
          <span className="font-bold type-ui text-foreground truncate hidden sm:inline">
            HKU Robocon
          </span>
        </a>
        <CloudSyncBadge status={syncStatus} hint={syncHint} />
      </header>

      <main className="login-frame-main">
        <div className="login-frame-grid">
          <section className="login-brand">
            <img
              src={`${basePath}kung-fu-master.png`}
              alt=""
              className="login-brand-art"
            />
            <div className="login-brand-copy">
              <h1 className="type-hero text-primary login-brand-title">Kung Fu Master</h1>
              <p className="type-hero-sub text-muted-foreground login-brand-sub">
                @HKU Robocon Team 2026
              </p>
            </div>
          </section>

          <section className="login-form-shell glass-panel rounded-2xl">
            <div className="glass-panel-header">
              <h2 className="type-caption font-semibold text-muted-foreground">
                {knownRecorder ? UI.startOrJoin : UI.signIn}
              </h2>
            </div>

            <form
              onSubmit={(event) => void submit(event)}
              className="login-form bg-white/40"
            >
              <div
                className="login-intent"
                role="tablist"
                aria-label={UI.startOrJoin}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={intent === "new"}
                  onClick={() => setIntent("new")}
                  className={cn(
                    "login-intent-btn",
                    intent === "new" && "login-intent-btn-active",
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
                    "login-intent-btn",
                    intent === "join" && "login-intent-btn-active",
                  )}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0" />
                  {UI.joinById}
                </button>
              </div>

              {!knownRecorder && (
                <div className="login-field">
                  <FieldLabel htmlFor="login-name">{UI.recorderName}</FieldLabel>
                  <div className="relative">
                    <User className="login-field-icon" aria-hidden />
                    <input
                      id="login-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className="glass-input login-input pl-8 pr-3 type-body"
                      placeholder={UI.yourName}
                      autoComplete="name"
                    />
                  </div>
                </div>
              )}

              {!skipAccessCode && (
                <div className="login-field">
                  <FieldLabel htmlFor="login-code">Access code</FieldLabel>
                  <div className="relative">
                    <KeyRound className="login-field-icon" aria-hidden />
                    <input
                      id="login-code"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="glass-input login-input pl-8 pr-10 type-body"
                      placeholder="Team code"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 rounded"
                      aria-label={showPassword ? "Hide access code" : "Show access code"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="login-field">
                <FieldLabel>Your court</FieldLabel>
                <CourtSideToggle court={court} onChange={setCourt} variant="pill" className="w-full" />
              </div>

              {intent === "new" && (
                <div className="login-field">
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
                <div className="login-field">
                  <FieldLabel htmlFor="login-match-id">Match ID</FieldLabel>
                  <div className="relative">
                    <Hash className="login-field-icon" aria-hidden />
                    <input
                      id="login-match-id"
                      value={matchIdInput}
                      onChange={(event) => setMatchIdInput(event.target.value.toUpperCase())}
                      className="glass-input login-input pl-8 pr-3 font-mono type-body uppercase"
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
                className="login-submit"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                {busy ? "Starting…" : intent === "join" ? "Join match" : "Start match"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
