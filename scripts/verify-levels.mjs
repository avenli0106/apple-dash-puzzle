import assert from 'node:assert/strict';
import { applyMove, parseLevel } from '../src/engine/rules.ts';
import { solveLevel, validateLevelGrid } from '../src/engine/solver.ts';
import { LEVELS } from '../src/levels/levels.ts';

console.log('=== Verifying All 25 Levels ===');
assert.equal(LEVELS.length, 25, `Expected 25 levels, got ${LEVELS.length}`);

for (let i = 0; i < 25; i++) {
  const lvl = LEVELS[i];
  assert.equal(lvl.id, i + 1, `Expected level id ${i + 1}, got ${lvl.id}`);

  const val = validateLevelGrid(lvl.rows, lvl.cols, lvl.map);
  assert.equal(
    val.valid,
    true,
    `Level ${lvl.id} (${lvl.name}) invalid: ${val.errors.join('; ')}`
  );
  assert.equal(
    lvl.maxCoins,
    val.coinCount,
    `Level ${lvl.id} (${lvl.name}) maxCoins=${lvl.maxCoins} != actual=${val.coinCount}`
  );

  const solved = solveLevel(lvl, { maxNodes: 100000 });
  assert.equal(
    solved.solvable,
    true,
    `Level ${lvl.id} (${lvl.name}) NOT solved (timedOut=${solved.timedOut}, nodes=${solved.nodesExplored})`
  );
  assert.ok(solved.path && solved.path.length > 0, `Level ${lvl.id} empty path`);

  // Replay solver path step-by-step through applyMove
  let st = parseLevel(lvl);
  const dirMap = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  for (const ch of solved.path) {
    const [dr, dc] = dirMap[ch];
    const res = applyMove(st, dr, dc);
    assert.equal(res.moved, true, `Level ${lvl.id} replay blocked on '${ch}'`);
    st = res.state;
  }
  assert.equal(st.status, 'won', `Level ${lvl.id} replay did not win`);
  assert.equal(st.applesCollected, 3, `Level ${lvl.id} replay apples !== 3`);

  const maxTheoretical = lvl.maxCoins * 100 + 450 + 500;
  assert.ok(
    lvl.silverScore < lvl.goldScore,
    `Level ${lvl.id}: silverScore (${lvl.silverScore}) must be < goldScore (${lvl.goldScore})`
  );
  assert.ok(
    lvl.goldScore <= maxTheoretical,
    `Level ${lvl.id}: goldScore (${lvl.goldScore}) exceeds theoretical max (${maxTheoretical})`
  );

  console.log(
    `✓ Lv.${String(lvl.id).padStart(2, '0')} ${lvl.name.padEnd(10, ' ')} | ${lvl.rows}x${lvl.cols} | coins=${String(lvl.maxCoins).padStart(2, ' ')} | solved=${String(solved.steps).padStart(2, ' ')} (par=${lvl.parSteps}) | nodes=${solved.nodesExplored}`
  );
}

console.log('ALL 25/25 LEVELS VALIDATED AND SOLVED!');
