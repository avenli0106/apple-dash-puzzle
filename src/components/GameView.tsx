import { useCallback, useEffect, useState } from 'react';
import { sfx } from '../audio/sfx.ts';
import {
  applyMove,
  calculateClearResult,
  estimateCurrentScore,
  parseLevel,
} from '../engine/rules.ts';
import type {
  ClearResult,
  FailureReason,
  GameState,
  LevelDef,
  LevelRecord,
  Medal,
  Pos,
  ThemeMode,
} from '../engine/types.ts';
import { GameBoard } from './GameBoard.tsx';

interface GameViewProps {
  level: LevelDef;
  record?: LevelRecord;
  theme: ThemeMode;
  hasNextLevel: boolean;
  backLabel?: string;
  onBackToSelect: () => void;
  onNextLevel: () => void;
  onLevelClear: (
    levelId: number,
    result: ClearResult
  ) => {
    isNewRecord: boolean;
    previousBestScore: number;
    newlyUnlocked: boolean;
  };
}

function AppleSlotIcon({ filled }: { filled: boolean }) {
  if (filled) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 5 C12 2.5 13.5 2 14.5 2"
          stroke="#78350f"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M12.5 4.5 C15 2 18.5 3 18 5.5 C16.5 6.8 14 6.2 12.5 4.5 Z"
          fill="#22c55e"
          stroke="#15803d"
          strokeWidth="0.8"
        />
        <path
          d="M12 6.5 C9 5 4.5 7 4.5 12.5 C4.5 18 8.5 21.5 11.2 21.5 C11.8 21.5 12.2 21 12 21 C12.2 21 12.6 21.5 13.2 21.5 C16 21.5 19.5 18 19.5 12.5 C19.5 7 15 5 12 6.5 Z"
          fill="#ef233c"
          stroke="#7f1d1d"
          strokeWidth="1.3"
        />
        <path
          d="M7.8 9.5 C7 11 7 13 7.8 14.5"
          stroke="#fecdd3"
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 6.5 C9 5 4.5 7 4.5 12.5 C4.5 18 8.5 21.5 11.2 21.5 C11.8 21.5 12.2 21 12 21 C12.2 21 12.6 21.5 13.2 21.5 C16 21.5 19.5 18 19.5 12.5 C19.5 7 15 5 12 6.5 Z"
        fill="rgba(148,163,184,0.18)"
        stroke="#94a3b8"
        strokeWidth="1.5"
        strokeDasharray="2.5 2"
      />
    </svg>
  );
}

const FAILURE_COPY: Record<FailureReason, { title: string; desc: string }> = {
  crushed: {
    title: '💥 被下落砖块砸中！',
    desc: '头顶的砖块垂直落下把小人砸晕了（头顶有砖时切忌向下移动）。',
  },
  trapped: {
    title: '🧱 四周封死，无路可走！',
    desc: '小人四周已被砖块或地图边界完全堵死，无法继续移动或推砖。',
  },
  unreachable_apple: {
    title: '🍎 苹果被彻底封死！',
    desc: '剩余的苹果已被落下的砖块隔绝，再也无法吃满 3 颗苹果。',
  },
  unreachable_flag: {
    title: '🚩 终点旗帜无法抵达！',
    desc: '通往终点红旗的道路已被砖块完全堵死，无法到达终点。',
  },
};

const MEDAL_TITLE: Record<Medal, { icon: string; title: string; cls: string }> = {
  none: { icon: '', title: '通关', cls: '' },
  bronze: { icon: '🥉', title: '铜牌通关！', cls: 'medal-bronze' },
  silver: { icon: '🥈', title: '银牌通关！', cls: 'medal-silver' },
  gold: { icon: '🥇', title: '金牌大师通关！', cls: 'medal-gold' },
};

export function GameView({
  level,
  record,
  theme,
  hasNextLevel,
  backLabel = '← 选关',
  onBackToSelect,
  onNextLevel,
  onLevelClear,
}: GameViewProps) {
  const [game, setGame] = useState<GameState>(() => parseLevel(level));
  const [history, setHistory] = useState<GameState[]>([]);
  const [prevPlayer, setPrevPlayer] = useState<Pos>(() => game.player);
  const [moveSeq, setMoveSeq] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [winInfo, setWinInfo] = useState<{
    result: ClearResult;
    isNewRecord: boolean;
    previousBestScore: number;
    newlyUnlocked: boolean;
  } | null>(null);

  useEffect(() => {
    const fresh = parseLevel(level);
    setGame(fresh);
    setHistory([]);
    setPrevPlayer(fresh.player);
    setMoveSeq((n) => n + 1);
    setToast(null);
    setModalVisible(false);
    setWinInfo(null);
  }, [level]);

  useEffect(() => {
    if (game.status === 'playing') {
      setModalVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setModalVisible(true), 260);
    return () => window.clearTimeout(timer);
  }, [game.status]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1850);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleRestart = useCallback(() => {
    const fresh = parseLevel(level);
    setGame(fresh);
    setHistory([]);
    setPrevPlayer(fresh.player);
    setMoveSeq((n) => n + 1);
    setToast(null);
    setModalVisible(false);
    setWinInfo(null);
    sfx.playUndo();
  }, [level]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPrevPlayer(game.player);
      setGame(last);
      setMoveSeq((n) => n + 1);
      setToast(null);
      setModalVisible(false);
      setWinInfo(null);
      sfx.playUndo();
      return prev.slice(0, -1);
    });
  }, [game.player]);

  const handleMove = useCallback(
    (dr: number, dc: number) => {
      if (game.status !== 'playing') return;
      const res = applyMove(game, dr, dc);
      if (!res.moved) {
        sfx.playBump();
        return;
      }

      const next = res.state;
      setHistory((prev) => [...prev, game]);
      setPrevPlayer(game.player);
      setGame(next);
      setMoveSeq((n) => n + 1);

      // Sound effects
      if (next.status === 'won') {
        sfx.playWin();
        const clearRes = calculateClearResult(next, level);
        const saved = onLevelClear(level.id, clearRes);
        setWinInfo({ result: clearRes, ...saved });
      } else if (next.status === 'failed') {
        sfx.playFail();
      } else {
        if (next.lastAte === 'coin') {
          sfx.playCoin();
        } else if (next.lastAte === 'apple') {
          if (next.applesCollected >= next.totalApples) {
            sfx.playFlagActivate();
          } else {
            sfx.playApple();
          }
        } else if (next.lastPush) {
          sfx.playPush();
        } else {
          sfx.playStep();
        }
        if (next.lastFalls.length > 0) {
          sfx.playBrickFall();
        }
      }

      if (next.lastFlagHint) {
        const left = next.totalApples - next.applesCollected;
        setToast(`还差 ${left} 颗苹果才能过关，可继续穿行！`);
      } else if (
        next.status === 'playing' &&
        next.lastAte === 'apple' &&
        next.applesCollected === next.totalApples
      ) {
        setToast('🎉 集齐 3 颗苹果！终点红旗已激活！');
      }
    },
    [game, level, onLevelClear]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleMove(-1, 0);
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleMove(1, 0);
      } else if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleMove(0, -1);
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleMove(0, 1);
      } else if (k === 'z') {
        e.preventDefault();
        if (game.status !== 'won') {
          handleUndo();
        }
      } else if (k === 'r') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleUndo, handleRestart, game.status]);

  const failInfo = game.failureReason ? FAILURE_COPY[game.failureReason] : null;
  const flagActivated = game.applesCollected >= game.totalApples;
  const winMedal = winInfo ? MEDAL_TITLE[winInfo.result.medal] : null;

  return (
    <main className="main-layout">
      <section className="game-card">
        <div className="level-header">
          <div>
            <div className="level-title-row">
              <button className="btn btn-sm" onClick={onBackToSelect}>
                {backLabel}
              </button>
              <span className="level-title">{level.name}</span>
              {record?.cleared && (
                <span className="record-badge">
                  历史最高 {record.bestScore} · 最佳 {record.bestSteps} 步
                </span>
              )}
            </div>
            <div className="level-sub" style={{ marginTop: 4 }}>
              {level.subtitle}
            </div>
          </div>
        </div>

        <div className="hud-bar">
          <div className="apple-slots" title="苹果收集进度">
            {Array.from({ length: game.totalApples }).map((_, i) => (
              <AppleSlotIcon key={i} filled={i < game.applesCollected} />
            ))}
            <span>
              {game.applesCollected}/{game.totalApples}
            </span>
            {flagActivated && (
              <span className="flag-ready-pill">🚩 旗帜已激活</span>
            )}
          </div>

          <div className="hud-stats">
            <span>
              步数 {game.steps}
              <small className="par-hint"> / 目标≤{level.parSteps}</small>
            </span>
            <span>
              金币 {game.coinsCollected}/{game.totalCoins}
            </span>
            <span
              className="hud-score"
              title="预估总分 = 金币分 + 苹果分 + 当前步数效率奖"
            >
              预估总分 {estimateCurrentScore(game, level)}
            </span>
          </div>
        </div>

        <div className="board-wrapper">
          {toast && <div className="toast-banner">{toast}</div>}
          <GameBoard
            game={game}
            prevPlayer={prevPlayer}
            theme={theme}
            moveSeq={moveSeq}
            onMove={handleMove}
          />

          {modalVisible && game.status === 'failed' && failInfo && (
            <div className="modal-backdrop">
              <div className="modal-box">
                <h2 className="modal-title">{failInfo.title}</h2>
                <p className="modal-desc">{failInfo.desc}</p>
                <div className="modal-actions">
                  <button
                    className="btn btn-primary"
                    onClick={handleUndo}
                    disabled={history.length === 0}
                  >
                    ↩ 撤回一步 (Z)
                  </button>
                  <button className="btn" onClick={handleRestart}>
                    ↺ 重新开始 (R)
                  </button>
                  <button className="btn" onClick={onBackToSelect}>
                    {backLabel === '← 选关' ? '🗺️ 返回选关' : backLabel}
                  </button>
                </div>
              </div>
            </div>
          )}

          {modalVisible && game.status === 'won' && winInfo && winMedal && (
            <div className="modal-backdrop">
              <div className="modal-box modal-box-wide">
                <div className={`win-medal-banner ${winMedal.cls}`}>
                  {winMedal.icon} {winMedal.title}
                </div>
                {!level.isCustom && level.id === 25 && (
                  <p className="modal-desc" style={{ fontWeight: 800 }}>
                    🏆 恭喜全通关！你已征服全部 25 关吃苹果大冒险！
                  </p>
                )}
                <p className="modal-desc">
                  {winInfo.isNewRecord ? (
                    <strong className="new-record-text">
                      🎉 刷新本关历史最高分纪录！
                    </strong>
                  ) : (
                    <span>
                      📌 本次得分未超过原纪录，已保留历史最高分{' '}
                      <strong>{winInfo.previousBestScore}</strong>
                    </span>
                  )}
                </p>

                <div className="score-breakdown">
                  <div className="breakdown-row">
                    <span>
                      金币收集 ({winInfo.result.coinsCollected}/
                      {winInfo.result.totalCoins})
                    </span>
                    <strong>+{winInfo.result.coinScore}</strong>
                  </div>
                  <div className="breakdown-row">
                    <span>集齐 3 颗苹果通关奖</span>
                    <strong>+{winInfo.result.appleBonus}</strong>
                  </div>
                  <div className="breakdown-row">
                    <span>
                      步数效率奖 ({winInfo.result.steps} 步 / 目标≤
                      {level.parSteps})
                    </span>
                    <strong>+{winInfo.result.stepBonus}</strong>
                  </div>
                  <div className="breakdown-total">
                    <span>本次总分</span>
                    <strong className="gold-text">
                      {winInfo.result.totalScore}
                    </strong>
                  </div>
                </div>

                {winInfo.result.medal !== 'gold' && (
                  <div className="medal-tip">
                    💡 多吃金币并减少步数，总分达到{' '}
                    {winInfo.result.medal === 'bronze'
                      ? `${level.silverScore} 可获银牌 / ${level.goldScore} 可获金牌`
                      : `${level.goldScore} 可获金牌`}
                  </div>
                )}

                <div className="modal-actions">
                  {hasNextLevel && (
                    <button className="btn btn-primary" onClick={onNextLevel}>
                      下一关 ➔
                    </button>
                  )}
                  <button className="btn" onClick={handleRestart}>
                    🔄 重新挑战
                  </button>
                  <button className="btn" onClick={onBackToSelect}>
                    {backLabel === '← 选关' ? '🗺️ 返回选关' : backLabel}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="board-controls">
          <span className="level-sub">
            操作：键盘方向键/WASD · 触屏滑动或点击棋盘 · Z 撤回 · R 重开
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn"
              onClick={handleUndo}
              disabled={history.length === 0 || game.status === 'won'}
            >
              ↩ 撤回 ({history.length})
            </button>
            <button className="btn" onClick={handleRestart}>
              ↺ 重开本关
            </button>
          </div>
        </div>
      </section>

      <aside className="side-panel">
        <div className="info-box">
          <h3>成就评级标准</h3>
          <div className="medal-targets">
            <div className="target-row">
              <span>🥇 金牌</span>
              <strong>≥ {level.goldScore} 分</strong>
            </div>
            <div className="target-row">
              <span>🥈 银牌</span>
              <strong>≥ {level.silverScore} 分</strong>
            </div>
            <div className="target-row">
              <span>🥉 铜牌</span>
              <strong>通关即可</strong>
            </div>
          </div>
        </div>

        <div className="info-box dpad-box">
          <h3>虚拟方向键</h3>
          <div className="dpad">
            <div />
            <button
              className="dpad-btn"
              aria-label="向上"
              onClick={() => handleMove(-1, 0)}
            >
              ↑
            </button>
            <div />
            <button
              className="dpad-btn"
              aria-label="向左"
              onClick={() => handleMove(0, -1)}
            >
              ←
            </button>
            <button
              className="dpad-btn"
              aria-label="向下"
              onClick={() => handleMove(1, 0)}
            >
              ↓
            </button>
            <button
              className="dpad-btn"
              aria-label="向右"
              onClick={() => handleMove(0, 1)}
            >
              →
            </button>
          </div>
        </div>

        <div className="info-box">
          <h3>核心玩法速览</h3>
          <ul className="rule-list">
            <li>
              <strong>过关</strong>：吃满 <strong>3 颗苹果</strong> 后走到红旗（未满时可先借道）。
            </li>
            <li>
              <strong>下落</strong>：砖块失去支撑整列垂直下落，落到物品上会停在上方。
            </li>
            <li>
              <strong>砸死</strong>：头顶有静止砖块时横穿安全，<strong>向下走会砸晕</strong>！
            </li>
            <li>
              <strong>推砖</strong>：仅可横向推顶部无压砖且背后为空地的单砖。
            </li>
          </ul>
        </div>
      </aside>
    </main>
  );
}
