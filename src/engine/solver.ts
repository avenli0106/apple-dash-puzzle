import { applyMove, parseLevel } from './rules.ts';
import { Tile } from './types.ts';
import type { GameState, LevelDef, Pos } from './types.ts';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  playerCount: number;
  flagCount: number;
  appleCount: number;
  coinCount: number;
  floatingBricks: Pos[];
}

export interface SolveResult {
  solvable: boolean;
  steps?: number;
  path?: string;
  coinsCollected?: number;
  nodesExplored: number;
  timedOut: boolean;
}

export function validateLevelGrid(
  rows: number,
  cols: number,
  map: string[]
): ValidationResult {
  const errors: string[] = [];
  let playerCount = 0;
  let flagCount = 0;
  let appleCount = 0;
  let coinCount = 0;
  const floatingBricks: Pos[] = [];

  if (map.length !== rows) {
    errors.push(`地图行数应为 ${rows}，当前为 ${map.length}`);
  }

  for (let r = 0; r < map.length; r++) {
    const line = map[r];
    if (line.length !== cols) {
      errors.push(`第 ${r + 1} 行列数应为 ${cols}，当前为 ${line.length}`);
    }
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === 'P') playerCount++;
      else if (ch === 'F') flagCount++;
      else if (ch === 'A') appleCount++;
      else if (ch === 'C') coinCount++;
      else if (ch === '#') {
        if (r + 1 < map.length && map[r + 1][c] === '.') {
          floatingBricks.push({ r, c });
        }
      }
    }
  }

  if (playerCount !== 1) {
    errors.push(`小人数量必须为 1（当前 ${playerCount}）`);
  }
  if (flagCount !== 1) {
    errors.push(`旗帜数量必须为 1（当前 ${flagCount}）`);
  }
  if (appleCount !== 3) {
    errors.push(`苹果数量必须为 3（当前 ${appleCount}）`);
  }
  if (floatingBricks.length > 0) {
    errors.push(`存在 ${floatingBricks.length} 块悬空砖块（请放置支撑或点击一键落稳）`);
  }

  return {
    valid: errors.length === 0,
    errors,
    playerCount,
    flagCount,
    appleCount,
    coinCount,
    floatingBricks,
  };
}

/**
 * Drops any floating '#' bricks straight down onto the nearest solid support
 * ('#', 'C', 'A', 'F', 'P', or bottom row) without overwriting items or player.
 */
export function settleFloatingBricks(map: string[]): string[] {
  const rows = map.length;
  const cols = map[0]?.length ?? 0;
  const grid = map.map((row) => row.split(''));

  for (let c = 0; c < cols; c++) {
    for (let r = rows - 2; r >= 0; r--) {
      if (grid[r][c] !== '#') continue;
      let dest = r;
      while (dest + 1 < rows && grid[dest + 1][c] === '.') {
        dest++;
      }
      if (dest !== r) {
        grid[r][c] = '.';
        grid[dest][c] = '#';
      }
    }
  }

  return grid.map((row) => row.join(''));
}

interface HeapItem {
  f: number;
  g: number;
  state: GameState;
  path: string;
}

class MinHeap {
  private data: HeapItem[] = [];

  get size() {
    return this.data.length;
  }

  push(item: HeapItem) {
    this.data.push(item);
    let i = this.data.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.data[p].f <= this.data[i].f) break;
      [this.data[p], this.data[i]] = [this.data[i], this.data[p]];
      i = p;
    }
  }

  pop(): HeapItem | undefined {
    const n = this.data.length;
    if (n === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (n > 1) {
      this.data[0] = last;
      let i = 0;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < this.data.length && this.data[l].f < this.data[smallest].f) {
          smallest = l;
        }
        if (r < this.data.length && this.data[r].f < this.data[smallest].f) {
          smallest = r;
        }
        if (smallest === i) break;
        [this.data[i], this.data[smallest]] = [this.data[smallest], this.data[i]];
        i = smallest;
      }
    }
    return top;
  }
}

function buildStateKey(state: GameState, includeRelevantCoins: boolean): string {
  const { rows, cols, grid, player } = state;
  const apples: number[] = [];
  const bricks: number[] = [];
  const relevantCoins: number[] = [];

  const rowHasBrick = includeRelevantCoins
    ? new Array<boolean>(rows).fill(false)
    : null;
  const colBrickAbove = includeRelevantCoins
    ? new Array<boolean>(cols).fill(false)
    : null;

  if (rowHasBrick) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === Tile.BRICK) {
          rowHasBrick[r] = true;
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = grid[r][c];
      const idx = r * cols + c;
      if (v === Tile.BRICK) {
        bricks.push(idx);
        if (colBrickAbove) colBrickAbove[c] = true;
      } else if (v === Tile.APPLE) {
        apples.push(idx);
      } else if (
        includeRelevantCoins &&
        v === Tile.COIN &&
        (colBrickAbove![c] || rowHasBrick![r])
      ) {
        relevantCoins.push(idx);
      }
    }
  }

  return includeRelevantCoins
    ? `${player.r},${player.c}|A:${apples.join(',')}|B:${bricks.join(',')}|C:${relevantCoins.join(',')}`
    : `${player.r},${player.c}|A:${apples.join(',')}|B:${bricks.join(',')}`;
}

function heuristic(state: GameState): number {
  const { rows, cols, grid, player, flag } = state;
  const apples: Pos[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === Tile.APPLE) {
        apples.push({ r, c });
      }
    }
  }

  if (apples.length === 0) {
    return Math.abs(player.r - flag.r) + Math.abs(player.c - flag.c);
  }

  let minPlayerToApple = Infinity;
  let maxAppleToFlag = 0;
  for (const a of apples) {
    const dp = Math.abs(player.r - a.r) + Math.abs(player.c - a.c);
    if (dp < minPlayerToApple) minPlayerToApple = dp;
    const df = Math.abs(a.r - flag.r) + Math.abs(a.c - flag.c);
    if (df > maxAppleToFlag) maxAppleToFlag = df;
  }

  return minPlayerToApple + maxAppleToFlag;
}

function brickRowSum(state: GameState): number {
  let sum = 0;
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (state.grid[r][c] === Tile.BRICK) sum += r;
    }
  }
  return sum;
}

const DIRS: Array<{ ch: string; dr: number; dc: number }> = [
  { ch: 'U', dr: -1, dc: 0 },
  { ch: 'D', dr: 1, dc: 0 },
  { ch: 'L', dr: 0, dc: -1 },
  { ch: 'R', dr: 0, dc: 1 },
];

function runPass1AStar(
  initial: GameState,
  maxNodes: number,
  weight: number
): SolveResult {
  const heap = new MinHeap();
  const bestG = new Map<string, number>();

  bestG.set(buildStateKey(initial, true), 0);
  heap.push({
    f: weight * heuristic(initial),
    g: 0,
    state: initial,
    path: '',
  });

  let nodesExplored = 0;

  while (heap.size > 0) {
    const cur = heap.pop()!;
    nodesExplored++;

    if (nodesExplored > maxNodes) {
      return { solvable: false, nodesExplored, timedOut: true };
    }

    const curKey = buildStateKey(cur.state, true);
    const recordedG = bestG.get(curKey);
    if (recordedG !== undefined && cur.g > recordedG) {
      continue;
    }

    for (const dir of DIRS) {
      const res = applyMove(cur.state, dir.dr, dir.dc);
      if (!res.moved) continue;
      const next = res.state;
      const nextPath = cur.path + dir.ch;

      if (next.status === 'won') {
        return {
          solvable: true,
          steps: next.steps,
          path: nextPath,
          coinsCollected: next.coinsCollected,
          nodesExplored,
          timedOut: false,
        };
      }

      if (next.status === 'failed') continue;

      const nextKey = buildStateKey(next, true);
      const prevBest = bestG.get(nextKey);
      if (prevBest === undefined || next.steps < prevBest) {
        bestG.set(nextKey, next.steps);
        heap.push({
          f: next.steps + weight * heuristic(next),
          g: next.steps,
          state: next,
          path: nextPath,
        });
      }
    }
  }

  return { solvable: false, nodesExplored, timedOut: false };
}

function distToNextTarget(st: GameState): number {
  const remApples = st.totalApples - st.applesCollected;
  if (remApples === 0) {
    return Math.abs(st.player.r - st.flag.r) + Math.abs(st.player.c - st.flag.c);
  }
  let best = 9999;
  for (let r = 0; r < st.rows; r++) {
    for (let c = 0; c < st.cols; c++) {
      if (st.grid[r][c] === Tile.APPLE) {
        const d = Math.abs(st.player.r - r) + Math.abs(st.player.c - c);
        if (d < best) best = d;
      }
    }
  }
  return best;
}

function runBestFirstPass(
  initial: GameState,
  maxNodes: number,
  scoreState: (st: GameState) => number
): SolveResult {
  const heap = new MinHeap();
  const seen = new Set<string>([buildStateKey(initial, false)]);
  heap.push({ f: scoreState(initial), g: 0, state: initial, path: '' });

  let nodesExplored = 0;

  while (heap.size > 0) {
    const cur = heap.pop()!;
    nodesExplored++;
    if (nodesExplored > maxNodes) {
      return { solvable: false, nodesExplored, timedOut: true };
    }

    for (const dir of DIRS) {
      const res = applyMove(cur.state, dir.dr, dir.dc);
      if (!res.moved) continue;
      const next = res.state;
      const nextPath = cur.path + dir.ch;

      if (next.status === 'won') {
        return {
          solvable: true,
          steps: next.steps,
          path: nextPath,
          coinsCollected: next.coinsCollected,
          nodesExplored,
          timedOut: false,
        };
      }

      if (next.status === 'failed') continue;

      const nextKey = buildStateKey(next, false);
      if (seen.has(nextKey)) continue;
      seen.add(nextKey);

      heap.push({
        f: scoreState(next),
        g: next.steps,
        state: next,
        path: nextPath,
      });
    }
  }

  return { solvable: false, nodesExplored, timedOut: false };
}

/**
 * Pass 2: Fast goal-seeking greedy search for large open/tower puzzles.
 * Heads directly toward remaining apples and then the flag without coin/brick distractions.
 */
function runPass2GoalGreedy(initial: GameState, maxNodes: number): SolveResult {
  return runBestFirstPass(initial, maxNodes, (st) => {
    const remApples = st.totalApples - st.applesCollected;
    return st.steps * 0.25 + distToNextTarget(st) * 2.5 + remApples * 80;
  });
}

/**
 * Pass 3: Progress-guided deep best-first search for long multi-layer brick/zig-zag puzzles.
 * Rewards collecting apples, dropping bricks deeper, and picking up coins while staying fast.
 */
function runPass2Deep(initial: GameState, maxNodes: number): SolveResult {
  const initBrickSum = brickRowSum(initial);
  return runBestFirstPass(initial, maxNodes, (st) => {
    const remApples = st.totalApples - st.applesCollected;
    const dropped = brickRowSum(st) - initBrickSum;
    return (
      st.steps * 0.6 +
      distToNextTarget(st) * 1.5 +
      remApples * 40 -
      dropped * 1.4 -
      st.coinsCollected * 0.5
    );
  });
}

export function solveLevel(
  level: LevelDef,
  options?: { maxNodes?: number; weight?: number }
): SolveResult {
  const totalBudget = options?.maxNodes ?? 45000;
  const cells = level.rows * level.cols;
  const weight =
    options?.weight ?? (cells > 300 ? 2.8 : cells > 196 ? 2.2 : 1.15);

  let initial: GameState;
  try {
    initial = parseLevel(level);
  } catch {
    return { solvable: false, nodesExplored: 0, timedOut: false };
  }

  if (
    initial.totalApples === 0 &&
    initial.player.r === initial.flag.r &&
    initial.player.c === initial.flag.c
  ) {
    return {
      solvable: true,
      steps: 0,
      path: '',
      coinsCollected: 0,
      nodesExplored: 1,
      timedOut: false,
    };
  }

  const pass1Budget = Math.min(totalBudget, 15000);
  const p1 = runPass1AStar(initial, pass1Budget, weight);
  if (p1.solvable || !p1.timedOut) {
    return p1;
  }

  // Pass 1 timed out -> try fast goal-seeking greedy search first
  const pass2Budget = Math.min(
    Math.max(10000, Math.floor((totalBudget - pass1Budget) * 0.4)),
    25000
  );
  const p2 = runPass2GoalGreedy(initial, pass2Budget);
  if (p2.solvable) {
    return {
      ...p2,
      nodesExplored: p1.nodesExplored + p2.nodesExplored,
    };
  }

  // Pass 3 deep progress-guided search for serpentine/multi-layer brick puzzles
  const pass3Budget = Math.max(
    20000,
    totalBudget - pass1Budget - p2.nodesExplored
  );
  const p3 = runPass2Deep(initial, pass3Budget);
  return {
    ...p3,
    nodesExplored: p1.nodesExplored + p2.nodesExplored + p3.nodesExplored,
  };
}

export function calibrateLevelScores(
  maxCoins: number,
  parSteps: number
): { parSteps: number; maxCoins: number; silverScore: number; goldScore: number } {
  const safePar = Math.max(1, parSteps);
  const maxPossible = maxCoins * 100 + 450 + 500;
  const silverCoins = Math.floor(maxCoins * 0.55);
  const goldCoins = Math.max(silverCoins, Math.floor(maxCoins * 0.85));
  const silverScore = Math.min(maxPossible, silverCoins * 100 + 450 + 380);
  const goldScore = Math.min(maxPossible, goldCoins * 100 + 450 + 470);
  return {
    parSteps: safePar,
    maxCoins,
    silverScore,
    goldScore: Math.max(silverScore + 100, goldScore),
  };
}
