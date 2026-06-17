/**
 * Shared notes field — Field Notes / Team Notes styling app-wide.
 */

import type { TextareaHTMLAttributes } from "react";
import { Panel } from "@/components/layout/Panel";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** Mono note typography — use on every notepad surface. */
export const NOTES_FONT_CLASS = "font-mono text-xs leading-relaxed";

export const NOTES_TEXTAREA_CLASS = cn(
  NOTES_FONT_CLASS,
  "w-full resize-none border-0 p-3 focus-visible:ring-0 rounded-none bg-transparent shadow-none",
  "placeholder:text-muted-foreground/45 text-foreground",
);

interface NotesPanelProps {
  title: string;
  value: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  readOnly?: boolean;
  compact?: boolean;
  /** Flat chrome when nested inside another panel (e.g. team row on Layout Planner). */
  embedded?: boolean;
  className?: string;
  textareaClassName?: string;
  textareaProps?: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "onBlur" | "readOnly" | "placeholder" | "className">;
}

function NotesBody({
  readOnly,
  compact,
  value,
  onChange,
  onBlur,
  placeholder,
  minHeight,
  textareaClassName,
  textareaProps,
}: {
  readOnly: boolean;
  compact: boolean;
  value: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder: string;
  minHeight: string;
  textareaClassName?: string;
  textareaProps?: NotesPanelProps["textareaProps"];
}) {
  if (readOnly) {
    return (
      <div
        className={cn(
          NOTES_TEXTAREA_CLASS,
          compact ? "min-h-[56px]" : "min-h-[56px] sm:min-h-[72px]",
          !value.trim() && "text-muted-foreground/50 italic",
        )}
      >
        {value.trim() ? (
          <p className="whitespace-pre-wrap">{value}</p>
        ) : (
          "No notes recorded."
        )}
      </div>
    );
  }

  return (
    <Textarea
      value={value}
      onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      onBlur={onBlur}
      placeholder={placeholder}
      className={cn(NOTES_TEXTAREA_CLASS, minHeight, textareaClassName)}
      {...textareaProps}
    />
  );
}

export function NotesPanel({
  title,
  value,
  onChange,
  onBlur,
  placeholder = "Add notes…",
  readOnly = false,
  compact = false,
  embedded = false,
  className,
  textareaClassName,
  textareaProps,
}: NotesPanelProps) {
  const minHeight = compact ? "min-h-[72px]" : "min-h-[72px] lg:min-h-[88px]";
  const body = (
    <NotesBody
      readOnly={readOnly}
      compact={compact}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      minHeight={minHeight}
      textareaClassName={textareaClassName}
      textareaProps={textareaProps}
    />
  );

  if (embedded) {
    return (
      <section className={cn("flex flex-col min-h-0 h-full", className)}>
        <header className="shrink-0 px-0.5 pb-1.5">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/90">
            {title}
          </h3>
        </header>
        <div className="flex-1 min-h-0 rounded-lg border border-border/70 bg-white overflow-hidden shadow-sm">
          {body}
        </div>
      </section>
    );
  }

  return (
    <Panel title={title} noPadding bodyClassName="p-0" className={className}>
      <div className="border-t border-white/40 bg-white">{body}</div>
    </Panel>
  );
}
