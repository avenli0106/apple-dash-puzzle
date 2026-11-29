import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LevelDef, ThemeMode } from '../engine/types.ts';
import {
  calibrateLevelScores,
  settleFloatingBricks,
  solveLevel,
  validateLevelGrid,
} from '../engine/solver.ts';
import type { SolveResult } from '../engine/solver.ts';
import {
  drawApple,
  drawBrick,
  drawCoin,
  drawFlag,
  drawFloorTile,
  drawPlayer,
} from '../renderer/sprites.ts';

export interface EditorDraft {
  customId?: string;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  map: string[];
  parSteps: number;
  verifiedByPlaytestSteps?: number;
}

export function createDefaultDraft(): EditorDraft {
  return {
    name: '我的自制关卡',
    subtitle: '手绘关卡，点击方块自由设计陷阱与金币路线！',
    rows: 10,
    cols: 10,
    parSteps: 19,
    map: [
      '..........',
      '....#.....',
      '.P..#.A.C.',
      '.#C.#.#.C.',
      '.#C.C.C.C.',
      '.#A.#CC#A.',
      '.##.#CC#..',
      '.##.#..#..',
      '.##.#..CF.',
      '##########',
    ],
  };
}

interface LevelEditorProps {
  draft: EditorDraft;
  theme: ThemeMode;
  onChangeDraft: (next: EditorDraft) => void;
  onPlaytest: (level: LevelDef) => void;
  onSaveCustom: (level: LevelDef) => LevelDef;
}

type BrushChar = '.' | '#' | 'C' | 'A' | 'F' | 'P';

const BRUSHES: Array<{ ch: BrushChar; label: string; icon: string; desc: string }> = [
  { ch: '#', label: '砖块', icon: '🧱', desc: '挡路/重力下落' },
  { ch: 'C', label: '金币', icon: '🪙', desc: '可选高分道具' },
  { ch: 'A', label: '苹果', icon: '🍎', desc: '必吃(需3个)' },
  { ch: 'P', label: '小人', icon: '🧑', desc: '唯一出生点' },
  { ch: 'F', label: '旗帜', icon: '🚩', desc: '唯一终点' },
  { ch: '.', label: '地板', icon: '⬜', desc: '清空为空地' },
];

export function LevelEditor({
  draft,
  theme,
  onChangeDraft,
  onPlaytest,
  onSaveCustom,
}: LevelEditorProps) {
  const [brush, setBrush] = useState<BrushChar>('#');
  const [rowsInput, setRowsInput] = useState(String(draft.rows));
  const [colsInput, setColsInput] = useState(String(draft.cols));
  const [solveResult, setSolveResult] = useState<SolveResult | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const paintingModeRef = useRef<BrushChar | null>(null);

  useEffect(() => {
    setRowsInput(String(draft.rows));
  }, [draft.rows]);

  useEffect(() => {
    setColsInput(String(draft.cols));
  }, [draft.cols]);

  const validation = useMemo(
    () => validateLevelGrid(draft.rows, draft.cols, draft.map),
    [draft.rows, draft.cols, draft.map]
  );

  const maxBoardPx = 520;
  const tileSize = Math.max(
    22,
    Math.min(46, Math.floor(maxBoardPx / Math.max(draft.rows, draft.cols)))
  );
  const logicalW = draft.cols * tileSize;
  const logicalH = draft.rows * tileSize;

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  // Clear stale solver output whenever map or dimensions change
  useEffect(() => {
    setSolveResult(null);
  }, [draft.rows, draft.cols, draft.map]);

  // Render Editor Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(2, window.devicePixelRatio || 2);
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    canvas.style.width = `${logicalW}px`;
    canvas.style.maxWidth = '100%';
    canvas.style.aspectRatio = `${draft.cols} / ${draft.rows}`;
    canvas.style.height = 'auto';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logicalW, logicalH);

    const floatingSet = new Set(
      validation.floatingBricks.map((p) => `${p.r},${p.c}`)
    );

    for (let r = 0; r < draft.rows; r++) {
      const rowStr = draft.map[r] ?? '';
      for (let c = 0; c < draft.cols; c++) {
        const x = c * tileSize;
        const y = r * tileSize;
        drawFloorTile(ctx, x, y, tileSize, theme);

        const ch = rowStr[c] ?? '.';
        if (ch === '#') {
          drawBrick(ctx, x, y, tileSize, theme);
          if (floatingSet.has(`${r},${c}`)) {
            ctx.save();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
            ctx.setLineDash([]);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(x + tileSize - 7, y + 7, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 8px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', x + tileSize - 7, y + 7.5);
            ctx.restore();
          }
        } else if (ch === 'C') {
          drawCoin(ctx, x, y, tileSize, theme);
        } else if (ch === 'A') {
          drawApple(ctx, x, y, tileSize, theme);
        } else if (ch === 'F') {
          drawFlag(ctx, x, y, tileSize, theme, false, 0);
        } else if (ch === 'P') {
          drawPlayer(ctx, x, y, tileSize, theme, 0, false);
        }
      }
    }
  }, [draft.rows, draft.cols, draft.map, theme, tileSize, logicalW, logicalH, validation.floatingBricks]);

  const paintCell = useCallback(
    (r: number, c: number, ch: BrushChar) => {
      if (r < 0 || r >= draft.rows || c < 0 || c >= draft.cols) return;
      const current = draft.map[r]?.[c];
      if (current === ch) return;

      const nextGrid = draft.map.map((row) => row.split(''));

      // Enforce single Player / single Flag automatically
      if (ch === 'P' || ch === 'F') {
        for (let rr = 0; rr < draft.rows; rr++) {
          for (let cc = 0; cc < draft.cols; cc++) {
            if (nextGrid[rr][cc] === ch) {
              nextGrid[rr][cc] = '.';
            }
          }
        }
      }

      nextGrid[r][c] = ch;
      onChangeDraft({
        ...draft,
        map: nextGrid.map((row) => row.join('')),
        verifiedByPlaytestSteps: undefined,
      });
    },
    [draft, onChangeDraft]
  );

  const cellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * draft.cols);
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * draft.rows);
    return { r, c };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    const mode: BrushChar = e.button === 2 ? '.' : brush;
    paintingModeRef.current = mode;
    const cell = cellFromEvent(e);
    if (cell) paintCell(cell.r, cell.c, mode);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!paintingModeRef.current) return;
    const cell = cellFromEvent(e);
    if (cell) paintCell(cell.r, cell.c, paintingModeRef.current);
  };

  useEffect(() => {
    const stopPaint = () => {
      paintingModeRef.current = null;
    };
    window.addEventListener('pointerup', stopPaint);
    window.addEventListener('pointercancel', stopPaint);
    return () => {
      window.removeEventListener('pointerup', stopPaint);
      window.removeEventListener('pointercancel', stopPaint);
    };
  }, []);

  const resizeBoard = (nextRows: number, nextCols: number) => {
    const clampedR = Math.max(8, Math.min(24, nextRows));
    const clampedC = Math.max(8, Math.min(24, nextCols));
    const nextMap: string[] = [];
    for (let r = 0; r < clampedR; r++) {
      let line = '';
      for (let c = 0; c < clampedC; c++) {
        if (r < draft.rows && c < draft.cols) {
          line += draft.map[r]?.[c] ?? '.';
        } else if (r === clampedR - 1) {
          line += '#';
        } else {
          line += '.';
        }
      }
      nextMap.push(line);
    }
    onChangeDraft({
      ...draft,
      rows: clampedR,
      cols: clampedC,
      map: nextMap,
      verifiedByPlaytestSteps: undefined,
    });
  };

  const commitSizeInput = (axis: 'rows' | 'cols', raw: string) => {
    const fallback = axis === 'rows' ? draft.rows : draft.cols;
    const parsed = parseInt(raw.trim(), 10);
    const nextVal = Number.isNaN(parsed)
      ? fallback
      : Math.max(8, Math.min(24, parsed));
    if (axis === 'rows') {
      setRowsInput(String(nextVal));
      if (nextVal !== draft.rows) resizeBoard(nextVal, draft.cols);
    } else {
      setColsInput(String(nextVal));
      if (nextVal !== draft.cols) resizeBoard(draft.rows, nextVal);
    }
  };

  const handleSettle = () => {
    onChangeDraft({
      ...draft,
      map: settleFloatingBricks(draft.map),
    });
    setStatusToast('🧱 已将所有悬空砖块自动落稳！');
  };

  const handleFloorRow = () => {
    const nextMap = [...draft.map];
    nextMap[draft.rows - 1] = '#'.repeat(draft.cols);
    onChangeDraft({ ...draft, map: nextMap });
    setStatusToast('已铺满最底一行砖块');
  };

  const handleClear = () => {
    const nextMap = Array.from({ length: draft.rows }, (_, r) =>
      r === draft.rows - 1 ? '#'.repeat(draft.cols) : '.'.repeat(draft.cols)
    );
    onChangeDraft({ ...draft, map: nextMap });
  };

  const buildLevelDef = (overridePar?: number): LevelDef => {
    const par = overridePar ?? (solveResult?.solvable && solveResult.steps ? solveResult.steps : draft.parSteps);
    const calibrated = calibrateLevelScores(validation.coinCount, par);
    return {
      id: 0,
      chapter: 0,
      chapterName: '自制关卡',
      name: draft.name.trim() || '未命名自制关卡',
      subtitle: draft.subtitle.trim() || '玩家自制解谜关卡',
      rows: draft.rows,
      cols: draft.cols,
      map: draft.map,
      ...calibrated,
      isCustom: true,
      customId: draft.customId,
    };
  };

  const handleSolve = () => {
    if (!validation.valid) {
      setStatusToast('请先修正左侧校验提示后再验证可解性');
      return;
    }
    const candidate = buildLevelDef();
    const res = solveLevel(candidate, { maxNodes: 35000 });
    setSolveResult(res);
    if (res.solvable && res.steps !== undefined) {
      onChangeDraft({ ...draft, parSteps: res.steps });
    }
  };

  const handleSave = () => {
    if (!validation.valid) {
      setStatusToast('关卡尚未满足保存条件（需 1 小人、1 旗帜、3 苹果且无浮空砖）');
      return;
    }
    const saved = onSaveCustom(buildLevelDef());
    onChangeDraft({ ...draft, customId: saved.customId });
    setStatusToast('💾 已保存到「我的自制关卡」！');
  };

  const openJsonModal = () => {
    const data = {
      name: draft.name,
      subtitle: draft.subtitle,
      rows: draft.rows,
      cols: draft.cols,
      parSteps: draft.parSteps,
      map: draft.map,
    };
    setJsonInput(JSON.stringify(data, null, 2));
    setJsonError(null);
    setJsonModalOpen(true);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonInput);
      setStatusToast('📋 已复制关卡 JSON 到剪贴板');
    } catch {
      setJsonError('剪贴板复制失败，请手动全选复制');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([jsonInput], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (draft.name.trim() || 'custom-level').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusToast('⬇️ 已导出为 .json 文件');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonInput(reader.result);
        applyJsonText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyJsonText = (rawText: string) => {
    try {
      const parsed = JSON.parse(rawText) as Partial<EditorDraft>;
      if (
        !Array.isArray(parsed.map) ||
        parsed.map.length < 8 ||
        parsed.map.length > 24
      ) {
        setJsonError('JSON 格式错误：map 必须是 8–24 行的字符串数组');
        return;
      }
      const r = parsed.map.length;
      const c = parsed.map[0]?.length ?? 0;
      if (
        c < 8 ||
        c > 24 ||
        parsed.map.some((line) => typeof line !== 'string' || line.length !== c)
      ) {
        setJsonError('JSON 格式错误：每一行长度必须一致且在 8–24 列之间');
        return;
      }
      onChangeDraft({
        customId: draft.customId,
        name: typeof parsed.name === 'string' ? parsed.name : '导入的自制关卡',
        subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : '通过 JSON 导入',
        rows: r,
        cols: c,
        map: parsed.map,
        parSteps: typeof parsed.parSteps === 'number' ? parsed.parSteps : 20,
        verifiedByPlaytestSteps: undefined,
      });
      setJsonModalOpen(false);
      setStatusToast('📥 关卡导入成功！');
    } catch {
      setJsonError('JSON 解析失败，请检查语法');
    }
  };

  const handleImportJson = () => applyJsonText(jsonInput);

  return (
    <main className="editor-layout">
      <section className="game-card">
        <div className="editor-top-fields">
          <div className="field-group" style={{ flex: '1 1 200px' }}>
            <label htmlFor="ed-name">关卡名称</label>
            <input
              id="ed-name"
              className="text-input"
              value={draft.name}
              maxLength={28}
              onChange={(e) => onChangeDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div className="field-group" style={{ flex: '2 1 260px' }}>
            <label htmlFor="ed-sub">关卡提示说明</label>
            <input
              id="ed-sub"
              className="text-input"
              value={draft.subtitle}
              maxLength={80}
              onChange={(e) =>
                onChangeDraft({ ...draft, subtitle: e.target.value })
              }
            />
          </div>
        </div>

        <div className="brush-bar" role="group" aria-label="画笔工具">
          {BRUSHES.map((b) => (
            <button
              key={b.ch}
              className={`brush-btn ${brush === b.ch ? 'active' : ''}`}
              onClick={() => setBrush(b.ch)}
              title={b.desc}
            >
              <span>{b.icon}</span>
              <span>{b.label}</span>
            </button>
          ))}
        </div>

        <div className="board-wrapper">
          {statusToast && <div className="toast-banner">{statusToast}</div>}
          <div className="board-frame">
            <canvas
              ref={canvasRef}
              className="board-canvas editor-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onContextMenu={(e) => e.preventDefault()}
            />
          </div>
        </div>

        <div className="board-controls">
          <span className="level-sub">
            左键点击/拖动绘制 · 右键点击/拖动擦除为空地
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="btn" onClick={handleFloorRow}>
              铺底边砖
            </button>
            <button
              className="btn"
              onClick={handleSettle}
              disabled={validation.floatingBricks.length === 0}
            >
              🧱 一键落稳浮空砖
            </button>
            <button
              className="btn"
              onClick={() => onChangeDraft(createDefaultDraft())}
            >
              示例模板
            </button>
            <button className="btn" onClick={handleClear}>
              清空
            </button>
          </div>
        </div>
      </section>

      <aside className="side-panel">
        <div className="info-box">
          <h3>棋盘尺寸（8–24）</h3>
          <div className="size-inputs">
            <div className="size-stepper">
              <span>行</span>
              <button
                className="btn btn-sm"
                type="button"
                aria-label="减少行数"
                onClick={() => resizeBoard(draft.rows - 1, draft.cols)}
                disabled={draft.rows <= 8}
              >
                −
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label="行数"
                value={rowsInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^\d]/g, '');
                  setRowsInput(val);
                  const n = parseInt(val, 10);
                  if (!Number.isNaN(n) && n >= 8 && n <= 24) {
                    resizeBoard(n, draft.cols);
                  }
                }}
                onBlur={() => commitSizeInput('rows', rowsInput)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitSizeInput('rows', rowsInput);
                    e.currentTarget.blur();
                  }
                }}
              />
              <button
                className="btn btn-sm"
                type="button"
                aria-label="增加行数"
                onClick={() => resizeBoard(draft.rows + 1, draft.cols)}
                disabled={draft.rows >= 24}
              >
                +
              </button>
            </div>
            <div className="size-stepper">
              <span>列</span>
              <button
                className="btn btn-sm"
                type="button"
                aria-label="减少列数"
                onClick={() => resizeBoard(draft.rows, draft.cols - 1)}
                disabled={draft.cols <= 8}
              >
                −
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label="列数"
                value={colsInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^\d]/g, '');
                  setColsInput(val);
                  const n = parseInt(val, 10);
                  if (!Number.isNaN(n) && n >= 8 && n <= 24) {
                    resizeBoard(draft.rows, n);
                  }
                }}
                onBlur={() => commitSizeInput('cols', colsInput)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitSizeInput('cols', colsInput);
                    e.currentTarget.blur();
                  }
                }}
              />
              <button
                className="btn btn-sm"
                type="button"
                aria-label="增加列数"
                onClick={() => resizeBoard(draft.rows, draft.cols + 1)}
                disabled={draft.cols >= 24}
              >
                +
              </button>
            </div>
          </div>
          <div className="preset-row">
            {[10, 12, 16, 20, 24].map((n) => (
              <button
                key={n}
                className="btn btn-sm"
                onClick={() => resizeBoard(n, n)}
              >
                {n}×{n}
              </button>
            ))}
          </div>
        </div>

        <div className="info-box">
          <h3>关卡校验</h3>
          <div className="check-list">
            <div className={`check-row ${validation.playerCount === 1 ? 'ok' : 'err'}`}>
              <span>小人 (P)</span>
              <strong>{validation.playerCount} / 1</strong>
            </div>
            <div className={`check-row ${validation.flagCount === 1 ? 'ok' : 'err'}`}>
              <span>旗帜 (F)</span>
              <strong>{validation.flagCount} / 1</strong>
            </div>
            <div className={`check-row ${validation.appleCount === 3 ? 'ok' : 'err'}`}>
              <span>苹果 (A)</span>
              <strong>{validation.appleCount} / 3</strong>
            </div>
            <div
              className={`check-row ${
                validation.floatingBricks.length === 0 ? 'ok' : 'err'
              }`}
            >
              <span>浮空砖块</span>
              <strong>{validation.floatingBricks.length}</strong>
            </div>
            <div className="check-row">
              <span>金币数</span>
              <strong>{validation.coinCount}</strong>
            </div>
          </div>
        </div>

        <div className="info-box">
          <h3>求解器与发布</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              className="btn"
              onClick={handleSolve}
              disabled={!validation.valid}
            >
              🔍 验证可解性
            </button>

            {solveResult && (
              <div
                className={`solver-box ${
                  solveResult.solvable
                    ? 'ok'
                    : solveResult.timedOut
                      ? 'warn'
                      : 'err'
                }`}
              >
                {solveResult.solvable ? (
                  <>
                    <strong>✅ 验证通过！关卡有解</strong>
                    <span>
                      参考步数约 {solveResult.steps} 步（搜索{' '}
                      {solveResult.nodesExplored} 个状态）
                    </span>
                  </>
                ) : solveResult.timedOut ? (
                  <>
                    <strong>⚠️ 关卡较复杂，自动求解超时</strong>
                    <span>
                      这不代表无解！你可直接点击下方「▶ 立即试玩」手动通关验证（已搜索{' '}
                      {solveResult.nodesExplored} 个状态）
                    </span>
                  </>
                ) : (
                  <>
                    <strong>❌ 确认为无解关卡</strong>
                    <span>
                      已穷举所有可达状态（共 {solveResult.nodesExplored}{' '}
                      个），请检查通道或落砖阻挡
                    </span>
                  </>
                )}
              </div>
            )}

            {draft.verifiedByPlaytestSteps !== undefined && (
              <div className="solver-box ok">
                <strong>✅ 已通过手动试玩通关验证</strong>
                <span>你的实测步数：{draft.verifiedByPlaytestSteps} 步</span>
              </div>
            )}

            <button
              className="btn btn-primary"
              disabled={!validation.valid}
              onClick={() => onPlaytest(buildLevelDef())}
            >
              ▶ 立即试玩
            </button>

            <button
              className="btn"
              disabled={!validation.valid}
              onClick={handleSave}
            >
              💾 保存到我的关卡
            </button>

            <button className="btn" onClick={openJsonModal}>
              📤 导出 / 📥 导入 JSON
            </button>
          </div>
        </div>
      </aside>

      {jsonModalOpen && (
        <div className="modal-backdrop" style={{ position: 'fixed' }}>
          <div className="modal-box modal-box-wide" style={{ textAlign: 'left' }}>
            <h2 className="modal-title" style={{ textAlign: 'center' }}>
              关卡 JSON 导入 / 导出
            </h2>
            <p className="modal-desc" style={{ textAlign: 'left' }}>
              <strong>导出</strong>：把当前画好的关卡变成文本代码或{' '}
              <code>.json</code> 文件保存备份、发给朋友玩；
              <br />
              <strong>导入</strong>：把别人分享的代码粘贴进下方输入框（或选择本地{' '}
              <code>.json</code> 文件），即可一秒还原地图继续改或直接开玩。
            </p>
            <textarea
              className="json-textarea"
              rows={9}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
            {jsonError && <div className="json-error">{jsonError}</div>}
            <div className="modal-actions">
              <button className="btn" onClick={handleCopyJson}>
                📋 复制代码
              </button>
              <button className="btn" onClick={handleDownloadJson}>
                ⬇️ 下载 .json 文件
              </button>
              <button
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                📂 读取本地文件
              </button>
              <button className="btn btn-primary" onClick={handleImportJson}>
                📥 粘贴导入到画板
              </button>
              <button className="btn" onClick={() => setJsonModalOpen(false)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
