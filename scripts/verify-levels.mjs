import assert from 'node:assert/strict';
import { applyMove, parseLevel } from '../src/engine/rules.ts';
import { solveLevel, validateLevelGrid } from '../src/engine/solver.ts';
import { LEVELS } from '../src/levels/levels.ts';

function findUnreachableCoins(rows, cols, map) {
  const grid = map.map((row) => row.split(''));
  const reach = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 'P') reach[r][c] = true;
    }
  }
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  let changed = true;
  while (changed) {
    changed = false;
    const queue = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (reach[r][c]) queue.push([r, c]);
      }
    }
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || reach[nr][nc]) continue;
        if (grid[nr][nc] !== '#') {
          reach[nr][nc] = true;
          queue.push([nr, nc]);
          changed = true;
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== '#' || reach[r][c]) continue;
        let canClear = false;
        for (let rr = r + 1; rr < rows; rr++) {
          if (reach[rr][c]) {
            canClear = true;
            break;
          }
        }
        if (
          !canClear &&
          c - 1 >= 0 &&
          reach[r][c - 1] &&
          c + 1 < cols &&
          (grid[r][c + 1] === '.' || reach[r][c + 1])
        ) {
          canClear = true;
        }
        if (
          !canClear &&
          c + 1 < cols &&
          reach[r][c + 1] &&
          c - 1 >= 0 &&
          (grid[r][c - 1] === '.' || reach[r][c - 1])
        ) {
          canClear = true;
        }
        if (canClear) {
          reach[r][c] = true;
          changed = true;
        }
      }
    }
  }
  const sealed = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 'C' && !reach[r][c]) {
        sealed.push(`(${r},${c})`);
      }
    }
  }
  return sealed;
}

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

  const sealedCoins = findUnreachableCoins(lvl.rows, lvl.cols, lvl.map);
  assert.equal(
    sealedCoins.length,
    0,
    `Level ${lvl.id} (${lvl.name}) has unreachable coins: ${sealedCoins.join(', ')}`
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
