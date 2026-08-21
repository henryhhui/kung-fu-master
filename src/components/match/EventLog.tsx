/**
 * Match event log — newest first, zone chips, correct time labels.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList } from "lucide-react";
import { formatEventLogLabel } from "@/features/match/events/matchEvents";
import type { TimeEvent } from "@/features/match/types";
import {
  validateEventTimeEdit,
} from "@/features/match/validateEventTimeEdit";
import { formatEventMatchTime, getEventZone } from "@/lib/timeFormat";
import { formatMatchTime, parseMatchTimeInput } from "@/lib/timeFormat";
import { Badge } from "@/components/ui/badge";
import { UI } from "@/lib/uiCopy";

const ZONE_STYLES: Record<string, string> = {
  Z0: "bg-slate-500/10 text-slate-600 border-slate-500/25",
  Z1: "bg-amber-500/10 text-amber-700 border-amber-500/25",
  Z2: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
  Z3: "bg-sky-500/10 text-sky-700 border-sky-500/25",
};

interface EventLogProps {
  events: TimeEvent[];
  emptyMessage?: string;
  compact?: boolean;
  className?: string;
  autoScroll?: boolean;
  editable?: boolean;
  /** Return false to reject the edit (caller should also validate). */
  onEventTimeChange?: (eventId: string, matchTime: number) => boolean | void;
}

export function EventLog({
  events,
  emptyMessage = UI.noEvents,
  compact = false,
  className = "",
  autoScroll = true,
  editable = false,
  onEventTimeChange,
}: EventLogProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTime, setDraftTime] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const ordered = useMemo(
    () =>
      [...events].sort((a, b) => {
        if (a.matchTime !== b.matchTime) return b.matchTime - a.matchTime;
        const aLogged = a.loggedAt ?? 0;
        const bLogged = b.loggedAt ?? 0;
        if (aLogged !== bLogged) return bLogged - aLogged;
        return b.id.localeCompare(a.id);
      }),
    [events],
  );

  useEffect(() => {
    if (!autoScroll || ordered.length === 0) return;
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [ordered.length, ordered[0]?.id, autoScroll]);

  const cancelTimeEdit = () => {
    setEditingId(null);
    setDraftTime("");
    setEditError(null);
  };

  /** Save only when time parses and stays within match + adjacent-event bounds. */
  const commitTimeEdit = (eventId: string) => {
    const parsed = parseMatchTimeInput(draftTime);
    if (parsed === null) {
      setEditError("Rejected");
      return;
    }

    const validated = validateEventTimeEdit(events, eventId, parsed);
    if (!validated.ok) {
      setEditError("Rejected");
      return;
    }

    const original = events.find((event) => event.id === eventId)?.matchTime;
    if (onEventTimeChange && validated.matchTime !== original) {
      const accepted = onEventTimeChange(eventId, validated.matchTime);
      if (accepted === false) {
        setEditError("Rejected");
        return;
      }
    }
    cancelTimeEdit();
  };

  if (ordered.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center py-8 text-center text-muted-foreground/50 ${className}`}
      >
        <ClipboardList className="h-8 w-8 mb-2 opacity-40" strokeWidth={1.5} />
        <p className="type-body font-medium">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div ref={listRef} className={`overflow-y-auto divide-y divide-border/40 ${className}`}>
      {ordered.map((event, index) => {
        const zone = getEventZone(event.type, event.description);
        const zoneClass = zone ? ZONE_STYLES[zone] : "bg-muted/40 text-muted-foreground border-border/50";
        const isLatest = index === 0;

        return (
          <article
            key={event.id}
            className={`flex items-start gap-2 px-3 transition-colors hover:bg-muted/20 ${
              compact ? "py-1.5" : "py-2"
            } ${event.points < 0 ? "bg-red-500/[0.04]" : ""} ${isLatest ? "bg-primary/[0.03]" : ""}`}
          >
            <div className="shrink-0 w-14 text-right">
              {editable && editingId === event.id ? (
                <input
                  type="text"
                  value={draftTime}
                  onChange={(e) => {
                    setDraftTime(e.target.value);
                    setEditError(null);
                  }}
                  onBlur={() => commitTimeEdit(event.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitTimeEdit(event.id);
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      cancelTimeEdit();
                    }
                  }}
                  placeholder="MM:SS.CS"
                  aria-invalid={Boolean(editError)}
                  title={editError ?? "Match time"}
                  className={`w-full h-6 px-0.5 type-mono-micro text-right border rounded bg-background ${
                    editError ? "border-red-500 text-red-700" : "border-border"
                  }`}
                  autoFocus
                />
              ) : (
                <button
                  type="button"
                  disabled={!editable || !onEventTimeChange}
                  onClick={() => {
                    if (!editable || !onEventTimeChange) return;
                    setEditingId(event.id);
                    setDraftTime(formatMatchTime(event.matchTime));
                    setEditError(null);
                  }}
                  className={`type-mono-caption tabular-nums block leading-tight w-full text-right ${
                    editable ? "text-primary hover:underline cursor-pointer" : "text-muted-foreground cursor-default"
                  }`}
                  title={editable ? "Edit match time" : undefined}
                >
                  {formatEventMatchTime(event.matchTime, event.type)}
                </button>
              )}
              {zone && (
                <span
                  className={`inline-block mt-0.5 type-micro font-bold font-mono px-1 py-px rounded border ${zoneClass}`}
                >
                  {zone}
                </span>
              )}
            </div>

            <p
              className={`flex-1 min-w-0 leading-snug text-foreground/90 break-words ${
                compact ? "type-caption" : "type-body"
              }`}
            >
              {formatEventLogLabel(event.type, event.description)}
            </p>

            {event.points !== 0 && (
              <span
                className={`shrink-0 font-mono font-bold tabular-nums rounded px-1.5 py-0.5 type-caption ${
                  event.points < 0
                    ? "text-red-600 bg-red-500/10"
                    : "text-primary bg-primary/10"
                }`}
              >
                {event.points > 0 ? `+${event.points}` : event.points}
              </span>
            )}
          </article>
        );
      })}
    </div>
  );
}

interface EventLogPanelProps extends EventLogProps {
  title?: string;
  panelClassName?: string;
}

export function EventLogPanel({
  title = UI.eventLog,
  events,
  panelClassName = "",
  ...props
}: EventLogPanelProps) {
  return (
    <div
      className={`rounded-lg border border-border/70 bg-card shadow-sm flex flex-col overflow-hidden min-h-0 ${panelClassName}`}
    >
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 bg-muted/30">
        <h2 className="type-heading text-muted-foreground">
          {title}
        </h2>
        <Badge variant="secondary" className="type-caption h-5 px-1.5 font-mono tabular-nums">
          {events.length}
        </Badge>
      </header>
      <EventLog events={events} className="flex-1 min-h-0" {...props} />
    </div>
  );
}
