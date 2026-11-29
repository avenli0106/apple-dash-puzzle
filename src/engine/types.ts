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
}
