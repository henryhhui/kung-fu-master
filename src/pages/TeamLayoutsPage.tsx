/**
 * Team competition Zone 2 layout planner — all teams listed with horizontal layout strips.
 */

import { useMemo, useState, useEffect } from "react";
import { Link } from "wouter";
import {
  ArrowLeftRight,
  Maximize2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PageShell } from "@/components/layout/Panel";
import { PageHeader } from "@/components/layout/PageHeader";
import { findTeam, teamsForDropdown } from "@/features/game-rules/teamRoster";
import { DEFAULT_COURT } from "@/features/game-rules/gameConstants";
import {
  createEmptyForestBlocks,
  ForestMapEditor,
} from "@/features/forest/components/ForestMapEditor";
import { CourtSideToggle } from "@/components/layout/CourtSideToggle";
import { ForestMapGrid } from "@/features/summary/components/ForestMapGrid";
import { ForestMapFrame } from "@/features/forest/components/ForestMapFrame";
import { ForestMapWithR2Zones } from "@/features/forest/components/ForestMapWithR2Zones";
import { KfsLegend } from "@/features/forest/components/KfsLegend";
import { resolveForestLayoutId } from "@/features/game-rules/forestLayoutCatalog";
import type { CourtSide, ForestBlock } from "@/features/match/types";
import { useTeamLayouts } from "@/features/team-layouts/useTeamLayouts";
import { TeamRobotFields } from "@/features/team-roster/TeamRobotFields";
import type { TeamForestLayout } from "@/features/team-layouts/types";
import { Badge } from "@/components/ui/badge";
import { NotesPanel } from "@/components/layout/NotesPanel";

function courtBadgeClass(court: CourtSide) {
  return court === "red"
    ? "border-red-300/80 bg-red-500/10 text-red-700"
    : "border-blue-300/80 bg-blue-500/10 text-blue-700";
}

interface LayoutCardProps {
  layout: TeamForestLayout;
  onPreview: () => void;
  onEdit: () => void;
  onSwapCourt: () => void;
  onDelete: () => void;
}

function LayoutCard({ layout, onPreview, onEdit, onSwapCourt, onDelete }: LayoutCardProps) {
  return (
    <article className="glass-card shrink-0 w-[156px] sm:w-[176px] hover:shadow-md transition-shadow flex flex-col">
      <div className="px-2.5 pt-2.5 pb-2 flex items-start justify-between gap-1 border-b border-white/40 bg-white/25">
        <div className="min-w-0 flex-1">
          <h3 className="text-[10px] font-semibold truncate leading-tight">{layout.label}</h3>
          <Badge variant="outline" className={`text-[8px] uppercase mt-1 h-4 px-1 ${courtBadgeClass(layout.court)}`}>
            {layout.court}
          </Badge>
        </div>
        <button
          type="button"
          title="Preview full size"
          onClick={onPreview}
          className="btn-glass-icon"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>

      <div className="bg-white border-y border-border/50">
        <ForestMapFrame court={layout.court} size="sm" className="border-0 shadow-none rounded-none">
          <ForestMapGrid blocks={layout.forestBlocks} court={layout.court} size="md" />
        </ForestMapFrame>
      </div>

      <div className="px-2.5 pb-2.5 mt-auto space-y-2">
        {layout.catalogLayoutId ? (
          <Link
            href={`/forest-layouts?id=${layout.catalogLayoutId}`}
            className="block text-[9px] font-mono text-primary hover:underline truncate text-center"
          >
            {layout.catalogLayoutId}
          </Link>
        ) : (
          <p className="text-[9px] text-muted-foreground text-center">Catalog ID pending</p>
        )}

        <div className="flex gap-1">
          <button type="button" onClick={onEdit} className="btn-glass flex-1 justify-center">
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button type="button" title="Swap court" onClick={onSwapCourt} className="btn-glass-icon">
            <ArrowLeftRight className="h-3 w-3" />
          </button>
          <button type="button" title="Delete" onClick={onDelete} className="btn-glass-danger">
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function TeamLayoutsPage() {
  const {
    layouts,
    teamNotes,
    loading,
    error,
    createLayout,
    updateLayout,
    deleteLayout,
    swapCourt,
    saveTeamNote,
    isCloudEnabled,
  } =
    useTeamLayouts();

  const teams = useMemo(() => teamsForDropdown(), []);

  const layoutsByTeam = useMemo(() => {
    const map = new Map<string, TeamForestLayout[]>();
    for (const team of teams) {
      const entries = layouts
        .filter((layout) => layout.teamValue === team.value)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
      map.set(team.value, entries);
    }
    return map;
  }, [layouts, teams]);

  const [selectedTeam, setSelectedTeam] = useState(teams[0]?.value ?? "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewCourt, setPreviewCourt] = useState<CourtSide>(DEFAULT_COURT);
  const [draftBlocks, setDraftBlocks] = useState<ForestBlock[]>(createEmptyForestBlocks());
  const [draftCourt, setDraftCourt] = useState<CourtSide>(DEFAULT_COURT);
  const [draftLabel, setDraftLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const previewLayout = previewId ? layouts.find((layout) => layout.id === previewId) : null;
  const previewRoster = previewLayout ? findTeam(previewLayout.teamValue) : null;

  useEffect(() => {
    if (!previewId) return;
    const layout = layouts.find((entry) => entry.id === previewId);
    if (layout) setPreviewCourt(layout.court);
  }, [previewId, layouts]);

  useEffect(() => {
    setDraftNotes(teamNotes);
  }, [teamNotes]);

  const draftCatalogId = resolveForestLayoutId(draftBlocks);
  const setupComplete =
    draftBlocks.filter((b) => b.kfsType === "r1").length === 3 &&
    draftBlocks.filter((b) => b.kfsType === "r2").length === 4 &&
    draftBlocks.filter((b) => b.kfsType === "fake").length === 1;

  const startNewLayout = (teamValue: string) => {
    const count = layoutsByTeam.get(teamValue)?.length ?? 0;
    setSelectedTeam(teamValue);
    setEditingId(null);
    setDraftBlocks(createEmptyForestBlocks());
    setDraftCourt(DEFAULT_COURT);
    setDraftLabel(`Layout ${count + 1}`);
    setEditOpen(true);
  };

  const editLayout = (layout: TeamForestLayout) => {
    setSelectedTeam(layout.teamValue);
    setEditingId(layout.id);
    setDraftBlocks(layout.forestBlocks.map((b) => ({ ...b, collected: false })));
    setDraftCourt(layout.court);
    setDraftLabel(layout.label);
    setEditOpen(true);
  };

  const closeEdit = () => {
    setEditOpen(false);
    setEditingId(null);
  };

  const handleSave = async () => {
    if (!setupComplete) return;
    setBusy(true);
    try {
      if (editingId) {
        await updateLayout(editingId, {
          label: draftLabel,
          court: draftCourt,
          forestBlocks: draftBlocks,
        });
      } else {
        await createLayout(selectedTeam, draftCourt, draftLabel, draftBlocks);
      }
      closeEdit();
    } finally {
      setBusy(false);
    }
  };

  const handleBlockChange = (index: number, kfsType: ForestBlock["kfsType"]) => {
    setDraftBlocks((prev) =>
      prev.map((block, i) => (i === index ? { ...block, kfsType, collected: false } : block)),
    );
  };

  const selectedRoster = findTeam(selectedTeam);

  return (
    <PageShell>
      <PageHeader
        title="Team Layout Planner"
        icon={<Users className="h-5 w-5 text-primary shrink-0" />}
        backHref="/summary"
        backLabel="Summary"
        trailing={
          !isCloudEnabled ? (
            <Badge variant="outline" className="text-[9px] shrink-0">
              Cloud offline
            </Badge>
          ) : undefined
        }
      />

      <main className="flex-1 p-3 sm:p-5 max-w-6xl mx-auto w-full space-y-4">
        {error && (
          <div className="text-[10px] text-destructive border border-destructive/30 rounded-lg p-3 bg-destructive/5 backdrop-blur-sm">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-[10px] text-muted-foreground text-center py-16">Loading team layouts…</p>
        ) : (
          <div className="space-y-3">
            {teams.map((team) => {
              const teamLayouts = layoutsByTeam.get(team.value) ?? [];

              return (
                <section key={team.value} className="glass-panel overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_17rem] gap-3 px-3 sm:px-4 py-3 border-b border-white/40 bg-white/25">
                    <div className="min-w-0 space-y-2">
                      <h2 className="text-[11px] font-semibold leading-tight truncate">{team.label}</h2>
                      <TeamRobotFields teamValue={team.value} compact />
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px] font-mono tabular-nums shrink-0">
                          {teamLayouts.length} layout{teamLayouts.length !== 1 ? "s" : ""}
                        </Badge>
                        <button type="button" onClick={() => startNewLayout(team.value)} className="btn-glass-primary">
                          <Plus className="h-3 w-3" />
                          Add
                        </button>
                      </div>
                    </div>
                    <div className="md:border-l md:border-white/40 md:pl-3">
                      <NotesPanel
                        title="Team Notes"
                        embedded
                        compact
                        value={draftNotes[team.value] ?? ""}
                        onChange={(value) =>
                          setDraftNotes((prev) => ({ ...prev, [team.value]: value }))
                        }
                        onBlur={() => void saveTeamNote(team.value, draftNotes[team.value] ?? "")}
                        placeholder="Strategy, strengths, reminders"
                        className="h-full"
                      />
                    </div>
                  </div>

                  {teamLayouts.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <p className="text-[10px] text-muted-foreground">No layouts saved yet.</p>
                      <button
                        type="button"
                        onClick={() => startNewLayout(team.value)}
                        className="mt-2 text-[10px] text-primary hover:underline"
                      >
                        Create first layout
                      </button>
                    </div>
                  ) : (
                    <div className="px-3 sm:px-4 py-3 overflow-x-auto scrollbar-thin">
                      <div className="flex gap-3 w-max min-w-full pb-1 snap-x snap-mandatory">
                        {teamLayouts.map((layout) => (
                          <div key={layout.id} className="snap-start">
                            <LayoutCard
                              layout={layout}
                              onPreview={() => setPreviewId(layout.id)}
                              onEdit={() => editLayout(layout)}
                              onSwapCourt={() => void swapCourt(layout.id)}
                              onDelete={() => void deleteLayout(layout.id)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Preview only — no edit controls */}
      {previewLayout && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPreviewId(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl w-full max-w-md sm:max-w-xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-white">
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate">{previewLayout.label}</h3>
                <p className="text-[10px] text-muted-foreground truncate">
                  {previewRoster?.label ?? previewLayout.teamValue}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                className="h-7 w-7 rounded border border-border/60 bg-white hover:bg-muted/30 flex items-center justify-center text-muted-foreground shrink-0"
                aria-label="Close preview"
              >
                <X className="h-3 w-3" />
              </button>
            </div>

            <div className="px-4 py-3 flex flex-col items-center gap-3 bg-white">
              <CourtSideToggle court={previewCourt} onChange={setPreviewCourt} />
              <TeamRobotFields teamValue={previewLayout.teamValue} centered />
              <ForestMapFrame court={previewCourt} size="lg">
                <ForestMapWithR2Zones>
                  <ForestMapGrid
                    blocks={previewLayout.forestBlocks}
                    court={previewCourt}
                    size="xl"
                    showSideLabels
                  />
                </ForestMapWithR2Zones>
              </ForestMapFrame>
              <KfsLegend court={previewCourt} blocks={previewLayout.forestBlocks} />
              {previewLayout.catalogLayoutId && (
                <Link
                  href={`/forest-layouts?id=${previewLayout.catalogLayoutId}`}
                  className="text-[9px] font-mono text-primary hover:underline"
                >
                  {previewLayout.catalogLayoutId}
                </Link>
              )}
            </div>

            <div className="px-4 pb-3 pt-1 flex gap-2 bg-white">
              <button
                type="button"
                onClick={() => {
                  setPreviewId(null);
                  editLayout(previewLayout);
                }}
                className="flex-1 h-7 text-[10px] rounded border border-border/60 bg-white hover:bg-muted/30 flex items-center justify-center gap-1"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setPreviewId(null)}
                className="h-7 px-3 text-[10px] rounded border border-border/60 bg-white hover:bg-muted/30"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {editOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto border border-border/40">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-border/40 bg-white">
              <div className="min-w-0">
                <h3 className="font-bold text-[11px] truncate">{editingId ? "Edit layout" : "New layout"}</h3>
                <p className="text-[10px] text-muted-foreground truncate">{selectedRoster?.label ?? selectedTeam}</p>
              </div>
              <button type="button" onClick={closeEdit} className="btn-glass-icon" aria-label="Close editor">
                <X className="h-3 w-3" />
              </button>
            </div>

            <div className="p-4 space-y-4 bg-white">
              <input
                type="text"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                placeholder="Layout name"
                className="glass-input w-full h-8 px-3 text-[11px]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-muted-foreground">Preview court</span>
                <CourtSideToggle court={draftCourt} onChange={setDraftCourt} />
              </div>

              <div className="flex justify-center">
                <ForestMapFrame court={draftCourt} size="lg">
                  <ForestMapEditor
                    blocks={draftBlocks}
                    court={draftCourt}
                    onBlockChange={handleBlockChange}
                    size="lg"
                  />
                </ForestMapFrame>
              </div>
              <KfsLegend court={draftCourt} blocks={draftBlocks} className="justify-center" />

              {draftCatalogId ? (
                <p className="text-center text-[10px] font-mono text-primary">Catalog ID: {draftCatalogId}</p>
              ) : (
                <p className="text-center text-[10px] text-amber-700">
                  Complete setup (3 R1, 4 R2, 1 Fake) to get catalog ID
                </p>
              )}

              <button
                type="button"
                disabled={!setupComplete || busy}
                onClick={() => void handleSave()}
                className="btn-glass-primary w-full justify-center h-8 disabled:opacity-40"
              >
                <Save className="h-3 w-3" />
                Save layout
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
