/**
 * Shows whether the app is syncing with Supabase Realtime.
 * Details appear on hover only — does not block the layout.
 */

import type { SyncStatus } from "@/features/match-session/useMatchSession";
import { Badge } from "@/components/ui/badge";
import { Cloud, CloudOff, Loader2 } from "lucide-react";

const STATUS_CONFIG: Record<
  SyncStatus,
  { label: string; className: string; icon: typeof Cloud }
> = {
  live: {
    label: "Cloud",
    className: "border-emerald-500/30 bg-emerald-500/5 text-emerald-700",
    icon: Cloud,
  },
  connecting: {
    label: "Connecting",
    className: "border-amber-500/30 bg-amber-500/5 text-amber-700",
    icon: Loader2,
  },
  offline: {
    label: "Offline",
    className: "border-border bg-muted/50 text-muted-foreground",
    icon: CloudOff,
  },
};

function buildHint(status: SyncStatus, hint?: string | null): string | undefined {
  if (hint) return hint;
  if (status === "offline") {
    return "Cloud not connected. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.";
  }
  return undefined;
}

export function CloudSyncBadge({
  status,
  hint,
}: {
  status: SyncStatus;
  hint?: string | null;
}) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  const title = buildHint(status, hint);

  return (
    <Badge
      variant="outline"
      title={title}
      className={`text-[9px] h-5 px-1.5 gap-1 font-mono shrink-0 cursor-help ${config.className}`}
    >
      <Icon className={`h-3 w-3 ${status === "connecting" ? "animate-spin" : ""}`} />
      {config.label}
    </Badge>
  );
}
