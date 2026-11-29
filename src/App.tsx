import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from './audio/sfx.ts';
import type { ClearResult, LevelDef, SaveData } from './engine/types.ts';
import { LEVELS } from './levels/levels.ts';
import {
  deleteCustomLevel,
  loadSave,
  persistSave,
  recordClearInSave,
  recordCustomClearInSave,
  upsertCustomLevel,
} from './storage/save.ts';
import { LevelSelect } from './components/LevelSelect.tsx';
import { GameView } from './components/GameView.tsx';
import {
  createDefaultDraft,
  LevelEditor,
  type EditorDraft,
} from './components/LevelEditor.tsx';

type ViewMode =
  | { kind: 'select' }
  | { kind: 'play'; level: LevelDef; fromEditor: boolean }
  | { kind: 'editor' };

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [view, setView] = useState<ViewMode>({ kind: 'select' });
  const [draft, setDraft] = useState<EditorDraft>(() => createDefaultDraft());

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

  const handleLevelClear = useCallback(
    (levelId: number, result: ClearResult) => {
      if (view.kind === 'play' && view.level.isCustom) {
        if (view.fromEditor) {
          setDraft((prev) => ({
            ...prev,
            parSteps:
              prev.verifiedByPlaytestSteps !== undefined
                ? Math.min(prev.verifiedByPlaytestSteps, result.steps)
                : result.steps,
            verifiedByPlaytestSteps:
              prev.verifiedByPlaytestSteps !== undefined
                ? Math.min(prev.verifiedByPlaytestSteps, result.steps)
                : result.steps,
          }));
        }
        if (!view.level.customId) {
          // Unsaved editor playtest — report score without saving to campaign
          return {
            isNewRecord: true,
            previousBestScore: 0,
            newlyUnlocked: false,
          };
        }
        const res = recordCustomClearInSave(
          saveRef.current,
          view.level.customId,
          result
        );
        saveRef.current = res.save;
        setSave(res.save);
        return {
          isNewRecord: res.isNewRecord,
          previousBestScore: res.previousBestScore,
          newlyUnlocked: false,
        };
      }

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
    },
    [view]
  );

  const handleSaveCustom = useCallback((level: LevelDef) => {
    const updated = upsertCustomLevel(saveRef.current, level);
    saveRef.current = updated;
    setSave(updated);
    const saved =
      updated.customLevels[updated.customLevels.length - 1] ?? level;
    return level.customId
      ? updated.customLevels.find((l) => l.customId === level.customId) ?? saved
      : saved;
  }, []);

  const handleDeleteCustom = useCallback((customId: string) => {
    const updated = deleteCustomLevel(saveRef.current, customId);
    saveRef.current = updated;
    setSave(updated);
  }, []);

  const handleEditCustom = useCallback((lvl: LevelDef) => {
    setDraft({
      customId: lvl.customId,
      name: lvl.name,
      subtitle: lvl.subtitle,
      rows: lvl.rows,
      cols: lvl.cols,
      map: lvl.map,
      parSteps: lvl.parSteps,
    });
    setView({ kind: 'editor' });
  }, []);

  const activeRecord =
    view.kind === 'play'
      ? view.level.isCustom
        ? view.level.customId
          ? save.customRecords[view.level.customId]
          : undefined
        : save.records[view.level.id]
      : undefined;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span>🍎 吃苹果大冒险</span>
          <span className="badge-stage">阶段 3 · 编辑器与求解器</span>
        </div>

        <div className="top-actions">
          <div className="level-tabs" role="tablist" aria-label="主导航">
            <button
              className={`tab-btn ${view.kind === 'select' ? 'active' : ''}`}
              onClick={() => setView({ kind: 'select' })}
            >
              🗺️ 选关大厅
            </button>
            <button
              className={`tab-btn ${view.kind === 'editor' ? 'active' : ''}`}
              onClick={() => setView({ kind: 'editor' })}
            >
              🛠️ 关卡编辑器
            </button>
          </div>

          <button className="btn" onClick={toggleMuted}>
            {save.muted ? '🔇 已静音' : '🔊 8-bit 音效'}
          </button>

          <button className="btn" onClick={toggleTheme}>
            {save.theme === 'light' ? '🌙 地下暗色' : '☀️ 地上亮色'}
          </button>
        </div>
      </header>

      {view.kind === 'play' && (
        <GameView
          key={
            view.level.isCustom
              ? `custom-${view.level.customId ?? 'playtest'}-${view.fromEditor}`
              : `lvl-${view.level.id}`
          }
          level={view.level}
          record={activeRecord}
          theme={save.theme}
          hasNextLevel={
            !view.level.isCustom && view.level.id < LEVELS.length
          }
          backLabel={view.fromEditor ? '← 返回编辑器' : '← 选关'}
          onBackToSelect={() =>
            setView(view.fromEditor ? { kind: 'editor' } : { kind: 'select' })
          }
          onNextLevel={() => {
            const nextLvl = LEVELS.find((l) => l.id === view.level.id + 1);
            if (nextLvl) {
              setView({ kind: 'play', level: nextLvl, fromEditor: false });
            }
          }}
          onLevelClear={handleLevelClear}
        />
      )}

      {view.kind === 'editor' && (
        <LevelEditor
          draft={draft}
          theme={save.theme}
          onChangeDraft={setDraft}
          onPlaytest={(lvl) =>
            setView({ kind: 'play', level: lvl, fromEditor: true })
          }
          onSaveCustom={handleSaveCustom}
        />
      )}

      {view.kind === 'select' && (
        <LevelSelect
          save={save}
          onSelectLevel={(id) => {
            const lvl = LEVELS.find((l) => l.id === id);
            if (lvl) setView({ kind: 'play', level: lvl, fromEditor: false });
          }}
          onOpenEditor={() => {
            setDraft(createDefaultDraft());
            setView({ kind: 'editor' });
          }}
          onPlayCustom={(lvl) =>
            setView({ kind: 'play', level: lvl, fromEditor: false })
          }
          onEditCustom={handleEditCustom}
          onDeleteCustom={handleDeleteCustom}
        />
      )}
    </div>
  );
}

export default App;
