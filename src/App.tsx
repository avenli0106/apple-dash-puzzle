import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from './audio/sfx.ts';
import type { ClearResult, SaveData } from './engine/types.ts';
import { LEVELS } from './levels/levels.ts';
import { loadSave, persistSave, recordClearInSave } from './storage/save.ts';
import { LevelSelect } from './components/LevelSelect.tsx';
import { GameView } from './components/GameView.tsx';

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', save.theme);
    sfx.setMuted(save.muted);
  }, [save.theme, save.muted]);

  const toggleTheme = useCallback(() => {
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        theme: prev.theme === 'light' ? 'dark' : 'light',
      };
      persistSave(next);
      return next;
    });
  }, []);

  const toggleMuted = useCallback(() => {
    setSave((prev) => {
      const next: SaveData = { ...prev, muted: !prev.muted };
      persistSave(next);
      return next;
    });
  }, []);

  const handleLevelClear = useCallback((levelId: number, result: ClearResult) => {
    const res = recordClearInSave(
      saveRef.current,
      levelId,
      result,
      LEVELS.length
    );
    saveRef.current = res.save;
    setSave(res.save);
    return {
      isNewRecord: res.isNewRecord,
      previousBestScore: res.previousBestScore,
      newlyUnlocked: res.newlyUnlocked,
    };
  }, []);

  const activeLevel =
    activeLevelId !== null
      ? LEVELS.find((l) => l.id === activeLevelId) ?? null
      : null;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span>🍎 吃苹果大冒险</span>
          <span className="badge-stage">阶段 2 · 闯关成就版</span>
        </div>

        <div className="top-actions">
          {activeLevel !== null && (
            <button className="btn" onClick={() => setActiveLevelId(null)}>
              🗺️ 选关大厅
            </button>
          )}

          <button className="btn" onClick={toggleMuted}>
            {save.muted ? '🔇 已静音' : '🔊 8-bit 音效'}
          </button>

          <button className="btn" onClick={toggleTheme}>
            {save.theme === 'light' ? '🌙 地下暗色' : '☀️ 地上亮色'}
          </button>
        </div>
      </header>

      {activeLevel ? (
        <GameView
          key={activeLevel.id}
          level={activeLevel}
          record={save.records[activeLevel.id]}
          theme={save.theme}
          hasNextLevel={activeLevel.id < LEVELS.length}
          onBackToSelect={() => setActiveLevelId(null)}
          onNextLevel={() => {
            const nextId = activeLevel.id + 1;
            if (nextId <= LEVELS.length) setActiveLevelId(nextId);
          }}
          onLevelClear={handleLevelClear}
        />
      ) : (
        <LevelSelect save={save} onSelectLevel={(id) => setActiveLevelId(id)} />
      )}
    </div>
  );
}

export default App;
