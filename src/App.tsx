import { useCallback, useEffect, useState } from 'react';
import { applyMove, parseLevel } from './engine/rules.ts';
import type { FailureReason, GameState, Pos, ThemeMode } from './engine/types.ts';
import { STAGE1_LEVELS } from './levels/levels.ts';
import { GameBoard } from './components/GameBoard.tsx';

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

export function App() {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [levelIdx, setLevelIdx] = useState(0);
  const currentLevel = STAGE1_LEVELS[levelIdx];

  const [game, setGame] = useState<GameState>(() => parseLevel(currentLevel));
  const [history, setHistory] = useState<GameState[]>([]);
  const [prevPlayer, setPrevPlayer] = useState<Pos>(game.player);
  const [moveSeq, setMoveSeq] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadLevel = useCallback((idx: number) => {
    const lvl = STAGE1_LEVELS[idx];
    const fresh = parseLevel(lvl);
    setLevelIdx(idx);
    setGame(fresh);
    setHistory([]);
    setPrevPlayer(fresh.player);
    setMoveSeq((n) => n + 1);
    setToast(null);
  }, []);

  const handleRestart = useCallback(() => {
    const fresh = parseLevel(currentLevel);
    setGame(fresh);
    setHistory([]);
    setPrevPlayer(fresh.player);
    setMoveSeq((n) => n + 1);
    setToast(null);
  }, [currentLevel]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPrevPlayer(game.player);
      setGame(last);
      setMoveSeq((n) => n + 1);
      setToast(null);
      return prev.slice(0, -1);
    });
  }, [game.player]);

  const handleMove = useCallback(
    (dr: number, dc: number) => {
      if (game.status !== 'playing') return;
      const res = applyMove(game, dr, dc);
      if (!res.moved) return;

      setHistory((prev) => [...prev, game]);
      setPrevPlayer(game.player);
      setGame(res.state);
      setMoveSeq((n) => n + 1);

      if (res.state.lastFlagHint) {
        const left = res.state.totalApples - res.state.applesCollected;
        setToast(`还差 ${left} 颗苹果才能过关，可继续穿行！`);
      } else if (
        res.state.lastAte === 'apple' &&
        res.state.applesCollected === res.state.totalApples
      ) {
        setToast('🎉 集齐 3 颗苹果！终点红旗已激活！');
      }
    },
    [game]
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
        handleUndo();
      } else if (k === 'r') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleUndo, handleRestart]);

  const failInfo = game.failureReason ? FAILURE_COPY[game.failureReason] : null;
  const flagActivated = game.applesCollected >= game.totalApples;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span>🍎 吃苹果大冒险</span>
          <span className="badge-stage">阶段 1 试玩版（1–3 关）</span>
        </div>

        <div className="top-actions">
          <div className="level-tabs" role="tablist" aria-label="试玩关卡">
            {STAGE1_LEVELS.map((lvl, idx) => (
              <button
                key={lvl.id}
                role="tab"
                aria-selected={idx === levelIdx}
                className={`tab-btn ${idx === levelIdx ? 'active' : ''}`}
                onClick={() => loadLevel(idx)}
              >
                {lvl.name.split(' ')[0]}
              </button>
            ))}
          </div>

          <button
            className="btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? '🌙 地下暗色' : '☀️ 地上亮色'}
          </button>
        </div>
      </header>

      <main className="main-layout">
        <section className="game-card">
          <div className="level-header">
            <div>
              <div className="level-title">{currentLevel.name}</div>
              <div className="level-sub">{currentLevel.subtitle}</div>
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
              <span>步数 {game.steps}</span>
              <span className="hud-score">得分 {game.score}</span>
            </div>
          </div>

          <div className="board-wrapper">
            {toast && <div className="toast-banner">{toast}</div>}
            <GameBoard
              game={game}
              prevPlayer={prevPlayer}
              theme={theme}
              moveSeq={moveSeq}
            />

            {game.status === 'failed' && failInfo && (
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
                  </div>
                </div>
              </div>
            )}

            {game.status === 'won' && (
              <div className="modal-backdrop">
                <div className="modal-box">
                  <h2 className="modal-title">🎉 关卡通过！</h2>
                  <p className="modal-desc">
                    已集齐全部 3 颗苹果并顺利抵达终点红旗！
                  </p>
                  <div className="modal-stats">
                    <div className="stat-cell">
                      <span>步数</span>
                      <strong>{game.steps}</strong>
                    </div>
                    <div className="stat-cell">
                      <span>金币</span>
                      <strong>
                        {game.coinsCollected}/{game.totalCoins}
                      </strong>
                    </div>
                    <div className="stat-cell">
                      <span>得分</span>
                      <strong>{game.score}</strong>
                    </div>
                  </div>
                  <div className="modal-actions">
                    {levelIdx < STAGE1_LEVELS.length - 1 ? (
                      <button
                        className="btn btn-primary"
                        onClick={() => loadLevel(levelIdx + 1)}
                      >
                        下一关 ➔
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary"
                        onClick={() => loadLevel(0)}
                      >
                        回到第 1 关
                      </button>
                    )}
                    <button className="btn" onClick={handleRestart}>
                      ↺ 重玩本关
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="board-controls">
            <span className="level-sub">
              操作：WASD / 方向键移动 · Z 撤回 · R 重开
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="btn"
                onClick={handleUndo}
                disabled={history.length === 0}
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
                <strong>过关条件</strong>：吃满 <strong>3 颗苹果</strong> 后走到红旗（未满时可先借道穿过）。
              </li>
              <li>
                <strong>砖块下落</strong>：砖块失去支撑会整列垂直下落，落到金币/苹果/旗帜上会停在其上方。
              </li>
              <li>
                <strong>头顶险情</strong>：头顶有静止砖块时横向行走安全，<strong>向下走会被砸晕</strong>！
              </li>
              <li>
                <strong>推单砖</strong>：顶部无压砖且背后是空地时，可横向推动单块砖。
              </li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;
