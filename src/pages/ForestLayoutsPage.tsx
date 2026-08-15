/**
 * Zone 2 layout catalog — browse all 57,960 rulebook-valid KFS placements by ID.
 */

import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ChevronLeft, ChevronRight, Grid3x3, Search, Shuffle } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel } from "@/components/layout/Panel";
import { ANALYTICS_PAGE_MAIN_CLASS } from "@/components/layout/pageLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { CourtSideToggle } from "@/components/layout/CourtSideToggle";
import { ForestMapGrid } from "@/features/forest/components/ForestMapGrid";
import { ForestMapFrame } from "@/features/forest/components/ForestMapFrame";
import { ForestMapWithR2Zones } from "@/features/forest/components/ForestMapWithR2Zones";
import {
  FOREST_LAYOUT_CATALOG_SIZE,
  formatForestLayoutCounts,
  formatForestLayoutId,
  formatForestLayoutLegend,
  getForestLayoutById,
  getForestLayoutCatalog,
  parseAnyForestLayoutId,
  randomForestLayoutCatalogId,
  typesToForestBlocks,
} from "@/features/game-rules/forestLayoutCatalog";
import type { CourtSide } from "@/features/match/types";
import { DEFAULT_COURT } from "@/features/game-rules/gameConstants";

const PAGE_SIZE = 48;

function useQueryParam(key: string): string {
  const [location] = useLocation();
  const search = typeof window !== "undefined" ? window.location.search : "";
  return useMemo(() => new URLSearchParams(search).get(key) ?? "", [location, search, key]);
}

export default function ForestLayoutsPage() {
  const [, setLocation] = useLocation();
  const queryId = useQueryParam("id");
  const queryPage = useQueryParam("page");

  const [searchInput, setSearchInput] = useState(queryId);
  const [selectedId, setSelectedId] = useState(queryId.toUpperCase());
  const [page, setPage] = useState(() => {
    const parsed = Number.parseInt(queryPage || "1", 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  });
  const [previewCourt, setPreviewCourt] = useState<CourtSide>(DEFAULT_COURT);

  const catalog = useMemo(() => getForestLayoutCatalog(), []);
  const totalPages = Math.ceil(FOREST_LAYOUT_CATALOG_SIZE / PAGE_SIZE);

  const selectedEntry = useMemo(
    () => (selectedId ? getForestLayoutById(selectedId) : null),
    [selectedId],
  );

  const pageEntries = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return catalog.entries.slice(start, start + PAGE_SIZE);
  }, [catalog.entries, page]);

  useEffect(() => {
    if (queryId) {
      setSearchInput(queryId);
      setSelectedId(queryId.toUpperCase());
    }
  }, [queryId]);

  const goToId = (id: string) => {
    const normalized = id.trim().toUpperCase();
    setSelectedId(normalized);
    setSearchInput(normalized);
    setLocation(`/forest-layouts?id=${normalized}`);
  };

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const id = parseAnyForestLayoutId(searchInput);
    if (!id) return;
    goToId(id);
  };

  const goToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setPage(clamped);
    setLocation(`/forest-layouts?page=${clamped}`);
  };

  const pickRandomLayout = () => {
    goToId(randomForestLayoutCatalogId());
  };

  const previewBlocks = selectedEntry ? typesToForestBlocks(selectedEntry.blocks) : null;

  return (
    <PageShell>
      <PageHeader
        title="Zone 2 — Meihua Forest Catalog"
        icon={<Grid3x3 className="h-5 w-5 text-emerald-600 shrink-0" />}
        backHref="/summary"
        backLabel="Summary"
      />

      <main className={ANALYTICS_PAGE_MAIN_CLASS}>
        <Panel title="Placement rules (ABU Robocon 2026)">
          <ul className="text-[10px] text-muted-foreground space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong className="text-foreground">3× R1 KFS</strong> on pathway blocks around the forest perimeter
              (not interior blocks 5 or 8).
            </li>
            <li>
              <strong className="text-foreground">4× R2 KFS</strong> on any remaining vacant forest blocks.
            </li>
            <li>
              <strong className="text-foreground">1× Fake KFS</strong> on any remaining block except entrance blocks
              1, 2, or 3.
            </li>
            <li>Blocks 10–12 are the R2 exit zone; blocks 1–3 are the R2 entrance zone.</li>
          </ul>
        </Panel>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
          <Panel title="Lookup by ID">
            <form onSubmit={submitSearch} className="space-y-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value.toUpperCase())}
                  placeholder="Z2-00001"
                  className="glass-input w-full h-7 pl-8 pr-3 font-mono"
                />
              </div>
              <button type="submit" className="btn-glass-primary w-full justify-center">
                Show layout
              </button>
              <button
                type="button"
                onClick={pickRandomLayout}
                className="btn-glass w-full justify-center gap-1.5"
              >
                <Shuffle className="h-3 w-3" />
                Random layout (Z2-00001–{formatForestLayoutId(FOREST_LAYOUT_CATALOG_SIZE)})
              </button>
            </form>

            {selectedEntry && previewBlocks && (
              <div className="mt-4 pt-4 border-t border-border/50 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-black font-mono text-primary">{selectedEntry.id}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      #{selectedEntry.index.toLocaleString()}
                      {selectedEntry.id.startsWith("Z2-C-") ? " · custom" : ` of ${FOREST_LAYOUT_CATALOG_SIZE.toLocaleString()}`}
                    </p>
                  </div>
                  <CourtSideToggle court={previewCourt} onChange={setPreviewCourt} />
                </div>
                <ForestMapFrame court={previewCourt} size="lg">
                  <ForestMapWithR2Zones className="items-center">
                    <ForestMapGrid
                      blocks={previewBlocks}
                      court={previewCourt}
                      size="lg"
                      showSideLabels
                    />
                  </ForestMapWithR2Zones>
                </ForestMapFrame>
                <p className="text-[10px] font-mono text-muted-foreground leading-relaxed">
                  {formatForestLayoutLegend(selectedEntry.blocks)}
                </p>
                <p className="text-[10px] text-muted-foreground">{formatForestLayoutCounts(selectedEntry.blocks)}</p>
              </div>
            )}

            {!selectedEntry && selectedId && (
              <p className="mt-4 text-[10px] text-destructive">Layout ID not found. Use format Z2-00001.</p>
            )}
          </Panel>

          <Panel
            title="Browse catalog"
            badge={
              <span className="text-[10px] font-mono text-muted-foreground">
                Page {page} / {totalPages.toLocaleString()}
              </span>
            }
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[10px]">
                <thead className="bg-white/30 backdrop-blur-sm text-muted-foreground uppercase text-[10px] tracking-wide">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">ID</th>
                    <th className="text-left px-3 py-2 font-semibold">Placement</th>
                    <th className="text-left px-3 py-2 font-semibold">Counts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {pageEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className={`hover:bg-muted/20 cursor-pointer ${
                        entry.id === selectedId ? "bg-primary/5" : ""
                      }`}
                      onClick={() => goToId(entry.id)}
                    >
                      <td className="px-3 py-2 font-mono font-semibold text-primary whitespace-nowrap">
                        {entry.id}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground max-w-[280px] truncate">
                        {formatForestLayoutLegend(entry.blocks)}
                      </td>
                      <td className="px-3 py-2 text-[10px] text-muted-foreground whitespace-nowrap">
                        {formatForestLayoutCounts(entry.blocks)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-white/40 bg-white/25">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="btn-glass disabled:opacity-40"
              >
                <ChevronLeft className="h-3 w-3" />
                Prev
              </button>
              <span className="text-[10px] font-mono text-muted-foreground">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, FOREST_LAYOUT_CATALOG_SIZE)}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="btn-glass disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </Panel>
        </div>
      </main>
    </PageShell>
  );
}
