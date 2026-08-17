/**
 * Shared page chrome — liquid glass header with standardized nav buttons.
 */

import type { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { UI } from "@/lib/uiCopy";

interface PageHeaderProps {
  title: string;
  icon?: ReactNode;
  backHref?: string;
  backLabel?: string;
  onBack?: () => void;
  trailing?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  icon,
  backHref,
  backLabel = UI.back,
  onBack,
  trailing,
  toolbar,
  className = "",
}: PageHeaderProps) {
  const backControl =
    backHref != null ? (
      <Link href={backHref} className="btn-glass">
        <ArrowLeft className="h-3 w-3" />
        <span>{backLabel}</span>
      </Link>
    ) : onBack != null ? (
      <button type="button" onClick={onBack} className="btn-glass">
        <ArrowLeft className="h-3 w-3" />
        <span>{backLabel}</span>
      </button>
    ) : null;

  return (
    <header className={cn("glass-header", className)}>
      <div className="max-w-6xl mx-auto px-3 py-2 stack-tight">
        <div className="flex items-center gap-2 min-w-0">
          {backControl}
          {backControl && <div className="h-5 w-px bg-border/50 hidden sm:block shrink-0" />}
          {icon}
          <div className="min-w-0 flex-1">
            <h1 className="type-ui font-semibold tracking-tight truncate">{title}</h1>
          </div>
          {trailing}
        </div>
        {toolbar}
      </div>
    </header>
  );
}
