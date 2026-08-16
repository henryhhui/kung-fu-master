/**
 * Link to a catalogued Zone 2 forest layout by ID.
 */

import { Link } from "wouter";
import { resolveForestLayoutId } from "@/features/game-rules/forestLayoutCatalog";
import type { ForestBlock } from "@/features/match/types";

interface ForestLayoutIdLinkProps {
  blocks: ForestBlock[];
  className?: string;
}

export function ForestLayoutIdLink({ blocks, className = "" }: ForestLayoutIdLinkProps) {
  const layoutId = resolveForestLayoutId(blocks);

  if (!layoutId) {
    return <span className={`text-muted-foreground/50 font-mono type-caption ${className}`}>—</span>;
  }

  return (
    <Link
      href={`/forest-layouts?id=${layoutId}`}
      className={`font-mono font-semibold type-caption text-primary hover:underline whitespace-nowrap ${className}`}
      title="View layout in Zone 2 catalog"
    >
      {layoutId}
    </Link>
  );
}
