export const Tile = {
  EMPTY: 0,
  BRICK: 1,
  COIN: 2,
  APPLE: 3,
  FLAG: 4,
} as const;

export type TileValue = (typeof Tile)[keyof typeof Tile];

export interface Pos {
  r: number;
  c: number;
}

export type FailureReason =
  | 'crushed'
  | 'trapped'
  | 'unreachable_apple'
  | 'unreachable_flag';

export type ThemeMode = 'light' | 'dark';

export type Medal = 'none' | 'bronze' | 'silver' | 'gold';

export interface FallAnim {
  col: number;
  fromRow: number;
  toRow: number;
}

export interface PushAnim {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  fallToR: number;
}

export interface GameState {
  levelId: number;
  rows: number;
  cols: number;
  grid: TileValue[][];
  player: Pos;
  flag: Pos;
  totalApples: number;
  applesCollected: number;
  totalCoins: number;
  coinsCollected: number;
  steps: number;
  score: number;
  status: 'playing' | 'won' | 'failed';
  failureReason?: FailureReason;
  crushedPos?: Pos;
  lastFalls: FallAnim[];
  lastPush?: PushAnim;
  lastAte?: 'coin' | 'apple';
  lastFlagHint?: boolean;
}

export interface LevelDef {
  id: number;
  chapter: number;
  chapterName: string;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  map: string[];
  parSteps: number;
  maxCoins: number;
  silverScore: number;
  goldScore: number;
  isCustom?: boolean;
  customId?: string;
}

export interface ClearResult {
  coinScore: number;
  appleBonus: number;
  stepBonus: number;
  totalScore: number;
  medal: Medal;
  steps: number;
  coinsCollected: number;
  totalCoins: number;
}

export interface LevelRecord {
  cleared: boolean;
  bestScore: number;
  bestSteps: number;
  bestCoins: number;
  bestMedal: Medal;
}

export interface SaveData {
  unlockedUpTo: number;
  records: Record<number, LevelRecord>;
  customLevels: LevelDef[];
  customRecords: Record<string, LevelRecord>;
  theme: ThemeMode;
  muted: boolean;
}
