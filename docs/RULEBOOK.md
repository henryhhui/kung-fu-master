# ABU Robocon 2026 — Kung Fu Quest rule alignment

Kung Fu Master implements **ABU Robocon 2026 Rulebook V1.0** (Kung Fu Quest) for live recording and analytics. This document maps official rules to app behaviour.

## Game zones

| Rulebook | App label | Code |
|----------|-----------|------|
| Martial Club | Zone 1 | `staffStates`, `spearheadStates`, weapon events |
| Meihua Forest | Zone 2 | `forestBlocks`, R1 pathway + R2 grid |
| Arena (Tic-Tac-Toe) | Zone 3 | `tttGrid`, arena events |

## Match timing (§3, §5.2)

| Rule | Implementation |
|------|----------------|
| 3-minute match | `MATCH_DURATION_SECONDS = 180` |
| Prep / setup before match | `isPrepPhase` — team required before prep starts |
| Game ends at 3 min or KFM or DQ | `matchFinished`, `finishMatch()` |

## Scoring (§6)

| Rule | Points | Event type |
|------|--------|------------|
| §6.1 Weapon assembly | +10 each | `Z1_WEAPON_ASSEMBLE_S{n}_SP{n}` |
| §6.2 KFS carried into arena (ramp) | +10 each | `Z3_KFS_ARENA_ENTRY` |
| §6.2 Forest collection | 0 (timing only) | `Z2_R1_COLLECTED_B*`, `Z2_R2_COLLECTED_B*` |
| §6.2 Forest return to block | 0 (timing only) | `Z2_R1_RETURNED_B*`, `Z2_R2_RETURNED_B*` |
| §6.3.1 Bottom row (R1) | +30 per KFS | `Z3_{RED\|BLUE}_A1` … `C1` |
| §6.3.2 Middle row (R2) | +40 per KFS | `Z3_*_A2` … `C2` |
| §6.3.3 Top row (R2 placed) | +80 per KFS | `Z3_*_A3` … `C3` |
| §5.1 Kung Fu Master win | Absolute victory | `KFM_WIN_{RED\|BLUE}` — UI shows **KFM** badge + stored point total |

TTT placement points are logged live; rulebook §6.3.4 counts them after the game — the app total reflects logged events.

## Kung Fu Master (§5.1, §7.1)

Valid winning lines: **vertical columns A, B, C** and **both diagonals** only (not horizontal rows).

```text
A3 B3 C3
A2 B2 C2
A1 B1 C1
```

Implemented in `KUNG_FU_MASTER_LINES` (`gameConstants.ts`) and `detectKungFuMasterWin()`.

## Zone 2 forest layout (§3.3 / §4.1 setup)

Per rulebook quotas enforced in `forestLayoutCatalog.ts`:

- 3× R1 KFS on pathway blocks only (not interior 5 or 8)
- 4× R2 KFS on vacant forest blocks
- 1× Fake KFS (not on entrance blocks 1–3)

Catalog: 57,960 valid layouts (`Z2-00001` … `Z2-57960`).

### Collect and return (recorder convenience)

| Action | Rule alignment |
|--------|----------------|
| Collect KFS from forest block | Timing event only (0 pts until arena ramp entry) |
| Return collected KFS to forest block | Allowed when inventory rules pass (`canReturnForestBlock` in `zone2Forest.ts`) |
| Return blocked | KFS still placed in Zone 3, or `Z3_KFS_ARENA_ENTRY` count would exceed collected inventory |

## Zone 1 gear (§4.3)

| Rule | App behaviour |
|------|----------------|
| Staff rack S1–S4 | `staffStates[4]` — render order mirrors court |
| Shared spearhead rack SP1–SP6 | `spearheadStates[6]` — opponent picks shown grayed on paired matches |
| Max weapons / spearheads | `MAX_SPEARHEADS_PER_TEAM = 4` |
| Assembled weapon locks gear | `zone1Gear.ts` — staff/spearhead cannot return after assemble |

## Violations (§8)

Logged as `VIOLATION` or specific tokens (e.g. `Z2_FAKE_TOUCH_B*` for §8.9). **No score penalty** in §6 — violations trigger forced retry in competition; the app records them at **0 points** during the live match window.

## Winner order (§7)

1. Kung Fu Master (absolute)
2. Higher total score
3. Tie-breakers: TTT → arena KFS → martial club → judges

App displays KFM badge and point totals; tie-break ordering is for reference only.

## Intentional recorder conveniences

These simplify field use and are **not** automatic referee enforcement:

- Manual arena cell placement and poke (weapon disposal rules are operator responsibility)
- Opponent poke consumes an unlocked held staff only (assembly-locked staff stay committed)
- Manual forest collect / return — return gated by `zone2Forest.ts` inventory checks
- Arena ramp entry (`Z3_KFS_ARENA_ENTRY`) is a separate +10 log from placement (operator must tap entry)
- Optional 5s GO countdown before the 3-minute clock
- Solo recorder can prep both courts; paired timer sync when **both teams** are selected
- TBD opponent court stays local until team picked (`shouldPersistSessionToCloud`)
- Opposite court **join** blocked after match phase begins; **view** toggle still works (`getLateJoinBlockReason`)
- No silent session resume — recorder must Start or Join explicitly; match IDs allocated from cloud

## Reference

Official source: **ABU Robocon 2026 Rulebook V1.0** (Kung Fu Quest).
