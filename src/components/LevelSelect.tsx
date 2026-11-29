import type { LevelDef, Medal, SaveData } from '../engine/types.ts';
import { CHAPTERS, LEVELS } from '../levels/levels.ts';

interface LevelSelectProps {
  save: SaveData;
  onSelectLevel: (levelId: number) => void;
  onOpenEditor: () => void;
  onPlayCustom: (level: LevelDef) => void;
  onEditCustom: (level: LevelDef) => void;
  onDeleteCustom: (customId: string) => void;
}

const MEDAL_BADGE: Record<Medal, { icon: string; label: string; cls: string }> = {
  none: { icon: '', label: '', cls: '' },
  bronze: { icon: '🥉', label: '铜牌', cls: 'medal-bronze' },
  silver: { icon: '🥈', label: '银牌', cls: 'medal-silver' },
  gold: { icon: '🥇', label: '金牌', cls: 'medal-gold' },
};

export function LevelSelect({
  save,
  onSelectLevel,
  onOpenEditor,
  onPlayCustom,
  onEditCustom,
  onDeleteCustom,
}: LevelSelectProps) {
  const clearedRecords = Object.values(save.records).filter((r) => r.cleared);
  const clearedCount = clearedRecords.length;
  const totalBestScore = clearedRecords.reduce((sum, r) => sum + r.bestScore, 0);
  const goldCount = clearedRecords.filter((r) => r.bestMedal === 'gold').length;
  const silverCount = clearedRecords.filter((r) => r.bestMedal === 'silver').length;
  const bronzeCount = clearedRecords.filter((r) => r.bestMedal === 'bronze').length;

  return (
    <div className="select-container">
      <section className="summary-banner">
        <div className="summary-left">
          <h2>冒险关卡大厅</h2>
          <p>逐关解锁挑战 · 仅保留每关历史最高分 · 金币越多、步数越少成就越高</p>
        </div>
        <div className="summary-stats">
          <div className="summary-pill">
            <span>通关进度</span>
            <strong>{clearedCount} / 25</strong>
          </div>
          <div className="summary-pill">
            <span>累计最高总分</span>
            <strong className="gold-text">{totalBestScore}</strong>
          </div>
          <div className="summary-pill">
            <span>奖牌成就</span>
            <strong>
              🥇{goldCount} 🥈{silverCount} 🥉{bronzeCount}
            </strong>
          </div>
        </div>
      </section>

      {CHAPTERS.map((chap) => {
        const chapLevels = LEVELS.filter((l) => l.chapter === chap.chapter);
        const isComingSoon = chapLevels.length === 0;

        return (
          <section key={chap.chapter} className="chapter-section">
            <div className="chapter-header">
              <div>
                <h3>{chap.name}</h3>
                <p>{chap.desc}</p>
              </div>
              <span className="chapter-range">
                第 {chap.levelRange[0]}–{chap.levelRange[1]} 关
              </span>
            </div>

            {isComingSoon ? (
              <div className="upcoming-box">
                🚧 本章节关卡将于 <strong>阶段 4</strong> 陆续上线（每关均经求解器验证 100% 有解）
              </div>
            ) : (
              <div className="level-grid">
                {chapLevels.map((lvl) => {
                  const rec = save.records[lvl.id];
                  const isUnlocked = lvl.id <= save.unlockedUpTo || Boolean(rec?.cleared);
                  const medalInfo = rec ? MEDAL_BADGE[rec.bestMedal] : null;

                  return (
                    <div
                      key={lvl.id}
                      className={`level-card ${
                        !isUnlocked
                          ? 'locked'
                          : rec?.cleared
                            ? 'cleared'
                            : 'current'
                      }`}
                    >
                      <div className="level-card-top">
                        <span className="level-card-name">{lvl.name}</span>
                        {rec?.cleared && medalInfo && medalInfo.icon ? (
                          <span className={`medal-pill ${medalInfo.cls}`}>
                            {medalInfo.icon} {medalInfo.label}
                          </span>
                        ) : !isUnlocked ? (
                          <span className="lock-pill">🔒 未解锁</span>
                        ) : (
                          <span className="new-pill">✨ 可挑战</span>
                        )}
                      </div>

                      <div className="level-card-meta">
                        <span>
                          {lvl.rows}×{lvl.cols} · 目标 ≤{lvl.parSteps}步
                        </span>
                        <span>金币 {lvl.maxCoins}枚</span>
                      </div>

                      {rec?.cleared ? (
                        <div className="level-card-record">
                          <div>
                            <span>历史最高</span>
                            <strong className="gold-text">{rec.bestScore}</strong>
                          </div>
                          <div>
                            <span>最佳步数</span>
                            <strong>{rec.bestSteps} 步</strong>
                          </div>
                          <div>
                            <span>最多金币</span>
                            <strong>
                              {rec.bestCoins}/{lvl.maxCoins}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <p className="level-card-desc">
                          {isUnlocked ? lvl.subtitle : `通关第 ${lvl.id - 1} 关后解锁`}
                        </p>
                      )}

                      <button
                        className={`btn ${
                          rec?.cleared
                            ? ''
                            : isUnlocked
                              ? 'btn-primary'
                              : ''
                        } level-card-btn`}
                        disabled={!isUnlocked}
                        onClick={() => onSelectLevel(lvl.id)}
                      >
                        {!isUnlocked
                          ? '🔒 通关上一关解锁'
                          : rec?.cleared
                            ? '🔄 重新挑战'
                            : '▶ 开始挑战'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      <section className="chapter-section">
        <div className="chapter-header">
          <div>
            <h3>🛠️ 我的自制关卡</h3>
            <p>使用内置关卡编辑器绘制的关卡（支持重玩、编辑与独立最高分纪录）</p>
          </div>
          <button className="btn btn-primary btn-sm" onClick={onOpenEditor}>
            ＋ 创作新关卡
          </button>
        </div>

        {save.customLevels.length === 0 ? (
          <div className="upcoming-box">
            还没有自制关卡，点击右上角 <strong>「＋ 创作新关卡」</strong> 或顶部{' '}
            <strong>「🛠️ 关卡编辑器」</strong> 试试看！
          </div>
        ) : (
          <div className="level-grid">
            {save.customLevels.map((lvl) => {
              const cid = lvl.customId ?? '';
              const rec = save.customRecords[cid];
              const medalInfo = rec ? MEDAL_BADGE[rec.bestMedal] : null;
              return (
                <div
                  key={cid}
                  className={`level-card ${rec?.cleared ? 'cleared' : 'current'}`}
                >
                  <div className="level-card-top">
                    <span className="level-card-name">{lvl.name}</span>
                    {rec?.cleared && medalInfo?.icon ? (
                      <span className={`medal-pill ${medalInfo.cls}`}>
                        {medalInfo.icon} {medalInfo.label}
                      </span>
                    ) : (
                      <span className="new-pill">自制</span>
                    )}
                  </div>
                  <div className="level-card-meta">
                    <span>
                      {lvl.rows}×{lvl.cols} · 目标 ≤{lvl.parSteps}步
                    </span>
                    <span>金币 {lvl.maxCoins}枚</span>
                  </div>
                  {rec?.cleared ? (
                    <div className="level-card-record">
                      <div>
                        <span>历史最高</span>
                        <strong className="gold-text">{rec.bestScore}</strong>
                      </div>
                      <div>
                        <span>最佳步数</span>
                        <strong>{rec.bestSteps} 步</strong>
                      </div>
                      <div>
                        <span>最多金币</span>
                        <strong>
                          {rec.bestCoins}/{lvl.maxCoins}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="level-card-desc">{lvl.subtitle}</p>
                  )}
                  <div className="custom-card-actions">
                    <button
                      className={`btn ${rec?.cleared ? '' : 'btn-primary'}`}
                      style={{ flex: 1 }}
                      onClick={() => onPlayCustom(lvl)}
                    >
                      {rec?.cleared ? '🔄 重玩' : '▶ 游玩'}
                    </button>
                    <button
                      className="btn"
                      onClick={() => onEditCustom(lvl)}
                      title="在编辑器中修改"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn"
                      onClick={() => onDeleteCustom(cid)}
                      title="删除自制关卡"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
