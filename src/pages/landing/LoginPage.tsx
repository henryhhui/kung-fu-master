/**
 * First-time recorder setup — name + access code once per device.
 * Start a new match or join by ID.
 */

import { useState } from "react";
import {
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  LogIn,
  Plus,
  User,
} from "lucide-react";
import { CloudSyncBadge } from "@/components/CloudSyncBadge";
import type { SyncStatus } from "@/features/match-session/useMatchSession";
import type { CourtSide } from "@/features/match/types";
import { DEFAULT_MATCH_ID_HINT, normalizeMatchIdInput } from "@/features/match/ids";
import { getRecorderProfile, saveRecorderProfile } from "@/lib/recorderProfile";
import { cn } from "@/lib/utils";

const ACCESS_CODE = "m2m2m2m2";

type LoginIntent = "new" | "join";

export interface LoginPageProps {
  basePath: string;
  syncStatus: SyncStatus;
  syncHint: string | null;
  isCloudEnabled: boolean;
  onComplete: (options: {
    recorder: string;
    court: CourtSide;
    matchId?: string;
  }) => void | Promise<void>;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/90">
      {children}
    </label>
  );
}

function CourtToggle({ court, onChange }: { court: CourtSide; onChange: (court: CourtSide) => void }) {
  return (
    <div className="flex gap-1 p-0.5 rounded-lg bg-muted/40 border border-border/50">
      {(["red", "blue"] as const).map((side) => {
        const active = court === side;
        return (
          <button
            key={side}
            type="button"
            onClick={() => onChange(side)}
            className={cn(
              "flex-1 py-2 text-[10px] font-bold uppercase rounded-md transition-all",
              active
                ? side === "red"
                  ? "bg-red-600 text-white shadow-sm"
                  : "bg-blue-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {side}
          </button>
        );
      })}
    </div>
  );
}

export function LoginPage({
  basePath,
  syncStatus,
  syncHint,
  isCloudEnabled,
  onComplete,
}: LoginPageProps) {
  const [intent, setIntent] = useState<LoginIntent>("new");
  const [name, setName] = useState(getRecorderProfile()?.name ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [matchIdInput, setMatchIdInput] = useState("");
  const [court, setCourt] = useState<CourtSide>("red");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Enter your recorder name.");
      return;
    }
    if (password !== ACCESS_CODE) {
      setError("Incorrect access code.");
      return;
    }

    let matchId: string | undefined;
    if (intent === "join") {
      matchId = normalizeMatchIdInput(matchIdInput);
      if (!matchId) {
        setError("Enter a valid match ID.");
        return;
      }
    }

    const recorder = name.trim();
    saveRecorderProfile(recorder);
    setBusy(true);

    try {
      await onComplete({
        recorder,
        court,
        matchId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start session.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen glass-surface flex flex-col">
      <header className="shrink-0 px-4 py-3 flex items-center justify-between gap-3">
        <a href={basePath} className="flex items-center gap-2.5 min-w-0">
          <img
            src={`${basePath}hku-robocon-logo-01.png`}
            alt="HKU Robocon"
            className="h-9 w-auto shrink-0"
          />
          <span className="font-bold text-sm text-foreground truncate hidden sm:inline">
            HKU Robocon
          </span>
        </a>
        <CloudSyncBadge status={syncStatus} hint={syncHint} />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,22rem)] gap-6 lg:gap-10 items-center">
          {/* Hero */}
          <section className="text-center lg:text-left space-y-4 lg:pr-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-[10px] font-mono text-primary uppercase tracking-wider">
              ABU Robocon 2026
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-black text-primary uppercase tracking-tight leading-[1.05]">
              TrackMaster
            </h1>
            <p className="text-lg sm:text-xl font-semibold text-foreground/80">Kung Fu Quest</p>
          </section>

          {/* Form card */}
          <section className="glass-panel rounded-2xl overflow-hidden w-full max-w-sm mx-auto lg:max-w-none lg:mx-0">
            <div className="glass-panel-header">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/90">
                Recorder sign-in
              </h2>
            </div>

            <form onSubmit={(event) => void submit(event)} className="p-4 sm:p-5 space-y-4 bg-white/40">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted/35 border border-border/40">
                <button
                  type="button"
                  onClick={() => setIntent("new")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-md transition-colors",
                    intent === "new"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Plus className="h-3.5 w-3.5" />
                  New match
                </button>
                <button
                  type="button"
                  onClick={() => setIntent("join")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-md transition-colors",
                    intent === "join"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Hash className="h-3.5 w-3.5" />
                  Join by ID
                </button>
              </div>

              <div className="space-y-1.5">
                <FieldLabel>Recorder name</FieldLabel>
                <div className="relative">
                  <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50 pointer-events-none" />
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="glass-input w-full h-10 pl-8 pr-3 text-sm"
                    placeholder="Your name"
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <FieldLabel>Access code</FieldLabel>
                <div className="relative">
                  <KeyRound className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="glass-input w-full h-10 pl-8 pr-10 text-sm"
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

              <div className="space-y-1.5">
                <FieldLabel>Your court</FieldLabel>
                <CourtToggle court={court} onChange={setCourt} />
              </div>

              {intent === "join" && (
                <div className="space-y-1.5 pt-0.5 border-t border-border/40 animate-in fade-in duration-200">
                  <FieldLabel>Match ID</FieldLabel>
                  <div className="relative">
                    <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50 pointer-events-none" />
                    <input
                      value={matchIdInput}
                      onChange={(event) => setMatchIdInput(event.target.value.toUpperCase())}
                      className="glass-input w-full h-10 pl-8 pr-3 font-mono text-sm uppercase"
                      placeholder={DEFAULT_MATCH_ID_HINT}
                      autoComplete="off"
                    />
                  </div>
                </div>
              )}

              {error && (
                <p className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              {!isCloudEnabled && (
                <p className="text-[10px] text-amber-800 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 leading-relaxed">
                  Cloud database required — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
                </p>
              )}

              <button
                type="submit"
                disabled={busy || !isCloudEnabled}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary/90 disabled:opacity-50 shadow-md shadow-primary/15 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                {busy ? "Starting…" : intent === "join" ? "Join match" : "Start match"}
              </button>
            </form>
          </section>
        </div>
      </main>

      <footer className="shrink-0 py-3 text-center text-[10px] text-muted-foreground/60 font-mono">
        TrackMaster · HKU Robocon 2026
      </footer>
    </div>
  );
}
