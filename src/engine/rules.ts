import { Tile } from './types.ts';
import type {
  ClearResult,
  FailureReason,
  FallAnim,
  GameState,
  LevelDef,
  LevelRecord,
  Medal,
  Pos,
  PushAnim,
  TileValue,
} from './types.ts';

export { Tile };
export type {
  ClearResult,
  FailureReason,
  FallAnim,
  GameState,
  LevelDef,
  LevelRecord,
  Medal,
  Pos,
  PushAnim,
  TileValue,
};

function cloneGrid(grid: TileValue[][]): TileValue[][] {
  return grid.map((row) => [...row]);
}

function inBounds(r: number, c: number, rows: number, cols: number): boolean {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

export function parseLevel(level: LevelDef): GameState {
  const rows = level.rows;
  const cols = level.cols;
  if (level.map.length !== rows) {
    throw new Error(`Level ${level.id}: expected ${rows} rows, got ${level.map.length}`);
  }

  const grid: TileValue[][] = [];
  let player: Pos | null = null;
  let flag: Pos | null = null;
  let totalApples = 0;
  let totalCoins = 0;

  for (let r = 0; r < rows; r++) {
    const line = level.map[r];
    if (line.length !== cols) {
      throw new Error(`Level ${level.id} row ${r}: expected ${cols} cols, got ${line.length}`);
    }
    const row: TileValue[] = [];
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      switch (ch) {
        case '.':
          row.push(Tile.EMPTY);
          break;
        case '#':
          row.push(Tile.BRICK);
          break;
        case 'C':
          row.push(Tile.COIN);
          totalCoins++;
          break;
        case 'A':
          row.push(Tile.APPLE);
          totalApples++;
          break;
        case 'F':
          row.push(Tile.FLAG);
          if (flag) throw new Error(`Level ${level.id}: duplicate flag`);
          flag = { r, c };
          break;
        case 'P':
          row.push(Tile.EMPTY);
          if (player) throw new Error(`Level ${level.id}: duplicate player`);
          player = { r, c };
          break;
        default:
          throw new Error(`Level ${level.id}: unknown tile '${ch}' at (${r},${c})`);
      }
    }
    grid.push(row);
  }

  if (!player) throw new Error(`Level ${level.id}: missing player 'P'`);
  if (!flag) throw new Error(`Level ${level.id}: missing flag 'F'`);

  return {
    levelId: level.id,
    rows,
    cols,
    grid,
    player,
    flag,
    totalApples,
    applesCollected: 0,
    totalCoins,
    coinsCollected: 0,
    steps: 0,
    score: 0,
    status: 'playing',
    lastFalls: [],
  };
}

export function hasFloatingBricks(grid: TileValue[][], player?: Pos): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === Tile.BRICK && grid[r + 1][c] === Tile.EMPTY) {
        if (player && player.r === r + 1 && player.c === c) continue;
        return true;
      }
    }
  }
  return false;
}

export function canPushBrick(
  grid: TileValue[][],
  rows: number,
  cols: number,
  tr: number,
  tc: number,
  dr: number,
  dc: number
): boolean {
  if (dr !== 0 || (dc !== -1 && dc !== 1)) return false;
  if (!inBounds(tr, tc, rows, cols)) return false;
  if (grid[tr][tc] !== Tile.BRICK) return false;
  // Cannot push a brick that has another brick resting on top of it
  if (tr > 0 && grid[tr - 1][tc] === Tile.BRICK) return false;
  // Cell behind the brick must be in bounds and strictly EMPTY
  const bc = tc + dc;
  if (!inBounds(tr, bc, rows, cols)) return false;
  return grid[tr][bc] === Tile.EMPTY;
}

export function canMoveAny(state: GameState): boolean {
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    const tr = state.player.r + dr;
    const tc = state.player.c + dc;
    if (!inBounds(tr, tc, state.rows, state.cols)) continue;
    const cell = state.grid[tr][tc];
    if (cell !== Tile.BRICK) return true;
    if (canPushBrick(state.grid, state.rows, state.cols, tr, tc, dr, dc)) {
      return true;
    }
  }
  return false;
}

/**
 * Over-approximate fixed-point reachability check (zero false positives):
 * Determines if remaining apples and the goal flag could ever be reached
 * via normal traversal, brick dropping, or brick pushing.
 */
export function checkDeadlock(state: GameState): FailureReason | undefined {
  if (!canMoveAny(state)) {
    return 'trapped';
  }

  const { rows, cols, grid, player, flag } = state;
  const reachable: boolean[][] = Array.from({ length: rows }, () =>
    Array<boolean>(cols).fill(false)
  );
  reachable[player.r][player.c] = true;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let changed = true;
  while (changed) {
    changed = false;

    // 1. Flood-fill across non-brick tiles and already-cleared bricks
    const queue: Pos[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (reachable[r][c]) queue.push({ r, c });
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (!inBounds(nr, nc, rows, cols) || reachable[nr][nc]) continue;
        if (grid[nr][nc] !== Tile.BRICK) {
          reachable[nr][nc] = true;
          queue.push({ r: nr, c: nc });
          changed = true;
        }
      }
    }

    // 2. Mark bricks that could potentially be dropped or pushed out of the way
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== Tile.BRICK || reachable[r][c]) continue;

        let canClear = false;
        // Could drop if any cell directly below it in the same column becomes reachable
        for (let rr = r + 1; rr < rows; rr++) {
          if (reachable[rr][c]) {
            canClear = true;
            break;
          }
        }

        // Could be pushed right: left neighbor reachable & right neighbor empty or reachable
        if (
          !canClear &&
          c - 1 >= 0 &&
          reachable[r][c - 1] &&
          c + 1 < cols &&
          (grid[r][c + 1] === Tile.EMPTY || reachable[r][c + 1])
        ) {
          canClear = true;
        }

        // Could be pushed left: right neighbor reachable & left neighbor empty or reachable
        if (
          !canClear &&
          c + 1 < cols &&
          reachable[r][c + 1] &&
          c - 1 >= 0 &&
          (grid[r][c - 1] === Tile.EMPTY || reachable[r][c - 1])
        ) {
          canClear = true;
        }

        if (canClear) {
          reachable[r][c] = true;
          changed = true;
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === Tile.APPLE && !reachable[r][c]) {
        return 'unreachable_apple';
      }
    }
  }

  if (!reachable[flag.r][flag.c]) {
    return 'unreachable_flag';
  }

  return undefined;
}

export function applyMove(
  state: GameState,
  dr: number,
  dc: number
): { state: GameState; moved: boolean } {
  if (state.status !== 'playing') {
    return { state, moved: false };
  }

  const tr = state.player.r + dr;
  const tc = state.player.c + dc;
  if (!inBounds(tr, tc, state.rows, state.cols)) {
    return { state, moved: false };
  }

  const nextGrid = cloneGrid(state.grid);
  const targetTile = nextGrid[tr][tc];

  let pushedBrickDest: Pos | null = null;
  let lastPush: PushAnim | undefined;
  let lastAte: 'coin' | 'apple' | undefined;
  let lastFlagHint = false;
  let applesCollected = state.applesCollected;
  let coinsCollected = state.coinsCollected;
  let score = state.score;

  if (targetTile === Tile.BRICK) {
    if (!canPushBrick(nextGrid, state.rows, state.cols, tr, tc, dr, dc)) {
      return { state, moved: false };
    }
    const bc = tc + dc;
    nextGrid[tr][tc] = Tile.EMPTY;
    nextGrid[tr][bc] = Tile.BRICK;
    pushedBrickDest = { r: tr, c: bc };
    lastPush = { fromR: tr, fromC: tc, toR: tr, toC: bc, fallToR: tr };
  } else if (targetTile === Tile.COIN) {
    nextGrid[tr][tc] = Tile.EMPTY;
    coinsCollected++;
    score += 100;
    lastAte = 'coin';
  } else if (targetTile === Tile.APPLE) {
    nextGrid[tr][tc] = Tile.EMPTY;
    applesCollected++;
    score += 150;
    lastAte = 'apple';
  } else if (targetTile === Tile.FLAG) {
    if (applesCollected < state.totalApples) {
      lastFlagHint = true;
    }
  }

  const newPlayer: Pos = { r: tr, c: tc };
  const steps = state.steps + 1;

  // Gravity resolution: scan bottom-up per column so stacked bricks fall together
  const lastFalls: FallAnim[] = [];
  let crushed = false;

  for (let c = 0; c < state.cols; c++) {
    for (let r = state.rows - 2; r >= 0; r--) {
      if (nextGrid[r][c] !== Tile.BRICK) continue;

      // Stationary brick resting directly on top of player stays supported
      if (r + 1 === newPlayer.r && c === newPlayer.c) {
        continue;
      }

      if (nextGrid[r + 1][c] !== Tile.EMPTY) {
        continue;
      }

      let dest = r + 1;
      while (dest + 1 < state.rows) {
        if (dest + 1 === newPlayer.r && c === newPlayer.c) {
          dest++;
          crushed = true;
          break;
        }
        if (nextGrid[dest + 1][c] === Tile.EMPTY) {
          dest++;
        } else {
          break;
        }
      }

      nextGrid[r][c] = Tile.EMPTY;
      nextGrid[dest][c] = Tile.BRICK;
      lastFalls.push({ col: c, fromRow: r, toRow: dest });

      if (
        lastPush &&
        pushedBrickDest &&
        r === pushedBrickDest.r &&
        c === pushedBrickDest.c
      ) {
        lastPush.fallToR = dest;
      }
    }
  }

  let status: GameState['status'] = 'playing';
  let failureReason: FailureReason | undefined;
  let crushedPos: Pos | undefined;

  if (crushed) {
    status = 'failed';
    failureReason = 'crushed';
    crushedPos = { ...newPlayer };
  } else if (
    applesCollected >= state.totalApples &&
    newPlayer.r === state.flag.r &&
    newPlayer.c === state.flag.c
  ) {
    status = 'won';
  } else {
    const deadlock = checkDeadlock({
      ...state,
      grid: nextGrid,
      player: newPlayer,
      applesCollected,
      coinsCollected,
      steps,
      score,
      status: 'playing',
      lastFalls,
    });
    if (deadlock) {
      status = 'failed';
      failureReason = deadlock;
    }
  }

  return {
    moved: true,
    state: {
      ...state,
      grid: nextGrid,
      player: newPlayer,
      applesCollected,
      coinsCollected,
      steps,
      score,
      status,
      failureReason,
      crushedPos,
      lastFalls,
      lastPush,
      lastAte,
      lastFlagHint,
    },
  };
}

const MEDAL_RANK: Record<Medal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function estimateCurrentScore(
  state: GameState,
  level: LevelDef
): number {
  const coinScore = state.coinsCollected * 100;
  const appleScore = state.applesCollected * 150;
  const overPar = Math.max(0, state.steps - level.parSteps);
  const stepBonus = Math.max(0, Math.round(500 - overPar * 15));
  return coinScore + appleScore + stepBonus;
}

export function calculateClearResult(
  state: GameState,
  level: LevelDef
): ClearResult {
  const coinScore = state.coinsCollected * 100;
  const appleBonus = 450;
  const overPar = Math.max(0, state.steps - level.parSteps);
  const stepBonus = Math.max(0, Math.round(500 - overPar * 15));
  const totalScore = coinScore + appleBonus + stepBonus;

  let medal: Medal = 'bronze';
  if (totalScore >= level.goldScore) {
    medal = 'gold';
  } else if (totalScore >= level.silverScore) {
    medal = 'silver';
  }

  return {
    coinScore,
    appleBonus,
    stepBonus,
    totalScore,
    medal,
    steps: state.steps,
    coinsCollected: state.coinsCollected,
    totalCoins: state.totalCoins,
  };
}

export function mergeLevelRecord(
  existing: LevelRecord | undefined,
  result: ClearResult
): {
  record: LevelRecord;
  isNewRecord: boolean;
  previousBestScore: number;
} {
  const previousBestScore = existing?.bestScore ?? 0;
  const isNewRecord = !existing || result.totalScore > existing.bestScore;

  const bestMedal =
    existing && MEDAL_RANK[existing.bestMedal] > MEDAL_RANK[result.medal]
      ? existing.bestMedal
      : result.medal;

  const record: LevelRecord = {
    cleared: true,
    bestScore: isNewRecord ? result.totalScore : previousBestScore,
    bestSteps: existing
      ? Math.min(existing.bestSteps, result.steps)
      : result.steps,
    bestCoins: existing
      ? Math.max(existing.bestCoins, result.coinsCollected)
      : result.coinsCollected,
    bestMedal,
  };

  return {
    record,
    isNewRecord,
    previousBestScore,
  };
}
