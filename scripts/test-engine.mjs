import assert from 'node:assert/strict';
import {
  applyMove,
  calculateClearResult,
  estimateCurrentScore,
  hasFloatingBricks,
  mergeLevelRecord,
  parseLevel,
  Tile,
} from '../src/engine/rules.ts';
import {
  settleFloatingBricks,
  solveLevel,
  validateLevelGrid,
} from '../src/engine/solver.ts';
import { LEVELS } from '../src/levels/levels.ts';

function playMoves(level, dirs) {
  let state = parseLevel(level);
  const map = {
    U: [-1, 0],
    D: [1, 0],
    L: [0, -1],
    R: [0, 1],
  };
  for (const ch of dirs) {
    const [dr, dc] = map[ch];
    const res = applyMove(state, dr, dc);
    assert.equal(
      res.moved,
      true,
      `Level ${level.id}: expected move '${ch}' to succeed at step ${state.steps + 1}`
    );
    state = res.state;
  }
  return state;
}

function makeTestLevel(map) {
  return {
    id: 99,
    chapter: 0,
    chapterName: 'Test',
    name: 'Test',
    subtitle: 'Test',
    rows: map.length,
    cols: map[0].length,
    parSteps: 10,
    maxCoins: 5,
    silverScore: 1000,
    goldScore: 1300,
    map,
  };
}

console.log('--- Running Stage 2 Engine & Chapter 1 Tests ---');

// 1. Validate all implemented Chapter 1 levels (1-1 through 1-5)
for (const lvl of LEVELS) {
  assert.equal(lvl.map.length, lvl.rows, `Level ${lvl.id} row count`);
  for (const row of lvl.map) {
    assert.equal(row.length, lvl.cols, `Level ${lvl.id} col count`);
  }
  const st = parseLevel(lvl);
  assert.equal(st.totalApples, 3, `Level ${lvl.id} should have 3 apples`);
  assert.equal(st.totalCoins, lvl.maxCoins, `Level ${lvl.id} maxCoins mismatch`);
  assert.equal(
    hasFloatingBricks(st.grid, st.player),
    false,
    `Level ${lvl.id} should have no floating bricks`
  );
}

const playthroughs = [
  { id: 1, moves: 'RRRDDDLLRRDDDRRRUUUURDDDR' },
  { id: 2, moves: 'RRRRRRDDDLLLLLLLDDDRRRRURRRRUUUUULLL' },
  { id: 3, moves: 'RRRLLDDDDDUUUUURRRRRLLLDDDDRDURRRD' },
  { id: 4, moves: 'RRDDDRRRUURDRDDDLLLLRDDDRR' },
  { id: 5, moves: 'RRDDDDRRRRDDDLLULDRRRRRRUUUUUULLLLLDDD' },
];

for (const { id, moves } of playthroughs) {
  const lvl = LEVELS.find((l) => l.id === id);
  const end = playMoves(lvl, moves);
  assert.equal(end.status, 'won', `Level ${id} should be won`);
  assert.equal(end.applesCollected, 3, `Level ${id} should collect 3 apples`);
  const clear = calculateClearResult(end, lvl);
  console.log(
    `✓ Level ${lvl.name}: won in ${end.steps} steps (par ${lvl.parSteps}), coins ${end.coinsCollected}/${lvl.maxCoins}, totalScore ${clear.totalScore} [${clear.medal}]`
  );
}

// 2. Revisiting empty floor tiles allowed
{
  const lvl = makeTestLevel(['P.CAF', '#####']);
  let st = parseLevel(lvl);
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, -1).state;
  assert.deepEqual(st.player, { r: 0, c: 0 });
  assert.equal(st.status, 'playing');
  console.log('✓ Empty tiles can be revisited');
}

// 3. Full-column continuous vertical drop & stopping on Coin without destroying it
{
  const dropTest = makeTestLevel([
    '.#.#.#.',
    'PC.C.A.',
    '...C.A.',
    '.C.A.F.',
    '#######',
  ]);
  let st = parseLevel(dropTest);
  assert.equal(hasFloatingBricks(st.grid, st.player), false);
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, 1).state;
  assert.equal(st.grid[0][1], Tile.EMPTY);
  assert.equal(st.grid[1][1], Tile.EMPTY);
  assert.equal(st.grid[2][1], Tile.BRICK);
  assert.equal(st.grid[3][1], Tile.COIN);
  console.log('✓ Full-column continuous drop stops on Coin without destroying it');
}

// 4. Horizontal walk under stationary brick = safe; moving down = CRUSHED
{
  const lvl = makeTestLevel(['.#..', 'PCAA', '.C..', 'AF##']);
  let st = parseLevel(lvl);
  st = applyMove(st, 0, 1).state;
  assert.equal(st.status, 'playing');
  st = applyMove(st, 1, 0).state;
  assert.equal(st.status, 'failed');
  assert.equal(st.failureReason, 'crushed');
  console.log('✓ Stationary brick overhead safe horizontally, crushes on downward move');
}

// 5. Single-brick horizontal push rules
{
  const lvl = makeTestLevel([
    '....#.',
    'P.#.#.',
    '###.#.',
    '..#AF.',
    '######',
  ]);
  let st = parseLevel(lvl);
  st = applyMove(st, 0, 1).state;
  const push1 = applyMove(st, 0, 1);
  assert.equal(push1.moved, true);
  st = push1.state;
  assert.equal(st.grid[2][3], Tile.BRICK);
  assert.equal(st.grid[3][3], Tile.APPLE);
  st = applyMove(st, 0, 1).state;
  const pushStacked = applyMove(st, 0, 1);
  assert.equal(pushStacked.moved, false);
  console.log('✓ Single-brick push & stacked-brick rejection work');
}

// 6. Flag passable before 3 apples, preserved intact, wins at 3 apples
{
  const lvl3 = makeTestLevel(['PFAAA', '#####']);
  let st = parseLevel(lvl3);
  st = applyMove(st, 0, 1).state;
  assert.equal(st.status, 'playing');
  assert.equal(st.lastFlagHint, true);
  st = applyMove(st, 0, 1).state;
  assert.equal(st.grid[0][1], Tile.FLAG);
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, -1).state;
  st = applyMove(st, 0, -1).state;
  st = applyMove(st, 0, -1).state;
  assert.equal(st.status, 'won');
  console.log('✓ Flag passable before 3 apples and wins at 3 apples');
}

// 7. Deadlock detection: unreachable apple & trapped
{
  const sealed = makeTestLevel([
    '..##.',
    '..##.',
    'P.#AF',
    '..#AA',
    '#####',
  ]);
  const res = applyMove(parseLevel(sealed), 0, 1);
  assert.equal(res.state.status, 'failed');
  assert.equal(res.state.failureReason, 'unreachable_apple');

  const pocketTrap = makeTestLevel([
    '.#...',
    '##...',
    '##AAF',
    'CP...',
    '#####',
  ]);
  const trapRes = applyMove(parseLevel(pocketTrap), 0, -1);
  assert.equal(trapRes.state.status, 'failed');
  assert.equal(trapRes.state.failureReason, 'trapped');
  console.log('✓ Unreachable & trapped deadlocks detected cleanly');
}

// 8. Scoring & High-Score preservation logic
{
  const lvl = LEVELS[0];
  const highResult = {
    coinScore: 1800,
    appleBonus: 450,
    stepBonus: 500,
    totalScore: 2750,
    medal: 'gold',
    steps: 25,
    coinsCollected: 18,
    totalCoins: 20,
  };
  const first = mergeLevelRecord(undefined, highResult);
  assert.equal(first.isNewRecord, true);
  assert.equal(first.record.bestScore, 2750);
  assert.equal(first.record.bestMedal, 'gold');

  // Lower score run MUST preserve previous bestScore (2750) and gold medal, even if steps were fewer!
  const lowerScoreResult = {
    coinScore: 1000,
    appleBonus: 450,
    stepBonus: 500,
    totalScore: 1950,
    medal: 'bronze',
    steps: 23,
    coinsCollected: 10,
    totalCoins: 20,
  };
  const second = mergeLevelRecord(first.record, lowerScoreResult);
  assert.equal(second.isNewRecord, false);
  assert.equal(second.previousBestScore, 2750);
  assert.equal(second.record.bestScore, 2750, 'Lower score must NOT overwrite high score');
  assert.equal(second.record.bestMedal, 'gold', 'Lower medal must NOT downgrade best medal');
  assert.equal(second.record.bestSteps, 23, 'Best steps tracks minimum clear steps');

  // Higher score run overwrites bestScore
  const higherScoreResult = {
    coinScore: 2000,
    appleBonus: 450,
    stepBonus: 500,
    totalScore: 2950,
    medal: 'gold',
    steps: 25,
    coinsCollected: 20,
    totalCoins: 20,
  };
  const third = mergeLevelRecord(second.record, higherScoreResult);
  assert.equal(third.isNewRecord, true);
  assert.equal(third.record.bestScore, 2950);
  console.log('✓ High-score preservation & overwrite logic verified');
}

// 9. Regression test: Level 4 must NOT settle before reaching Flag, and estimateCurrentScore === totalScore at win
{
  const lvl4 = LEVELS.find((l) => l.id === 4);
  const beforeFlag = playMoves(lvl4, 'RRDDDRRRUURDRDDDLLLLRDDDR');
  assert.equal(beforeFlag.applesCollected, 3, 'All 3 apples collected before flag');
  assert.equal(beforeFlag.status, 'playing', 'Must remain playing until stepping onto Flag');
  const winRes = applyMove(beforeFlag, 0, 1);
  assert.equal(winRes.state.status, 'won');
  assert.equal(
    estimateCurrentScore(winRes.state, lvl4),
    calculateClearResult(winRes.state, lvl4).totalScore
  );
  console.log('✓ Level 4 does not settle early and HUD estimated score matches final score');
}

// 10. A* Solver tests across ALL Chapter 1 levels + unsolvable + editor validation/settle
{
  for (const lvl of LEVELS) {
    const solved = solveLevel(lvl, { maxNodes: 100000 });
    assert.equal(solved.solvable, true, `Solver must solve Level ${lvl.name}`);
    assert.ok(solved.path && solved.path.length > 0);
    const replayed = playMoves(lvl, solved.path);
    assert.equal(replayed.status, 'won');
    console.log(
      `✓ Solver verified ${lvl.name}: ${solved.steps} steps (${solved.nodesExplored} nodes)`
    );
  }

  const unsolvable = makeTestLevel([
    '..##.',
    '..##.',
    'P.#AF',
    '..#AA',
    '#####',
  ]);
  const badRes = solveLevel(unsolvable, { maxNodes: 5000 });
  assert.equal(badRes.solvable, false, 'Unsolvable map must return solvable: false');

  const floatingMap = [
    '.#...',
    '.....',
    'PAAAF',
    '#####',
  ];
  const valBefore = validateLevelGrid(4, 5, floatingMap);
  assert.equal(valBefore.valid, false);
  assert.equal(valBefore.floatingBricks.length, 1);

  const settled = settleFloatingBricks(floatingMap);
  const valAfter = validateLevelGrid(4, 5, settled);
  assert.equal(valAfter.floatingBricks.length, 0);
  assert.equal(valAfter.valid, true);
  assert.equal(settled[1][1], '#', 'Floating brick dropped onto (1,1) above A');

  // Regression test: User's 12x12 zig-zag deep brick-sinking custom level
  const userZigZag = makeTestLevel([
    '##########.F',
    '#########A.#',
    'PCCCCCCCCCC#',
    'A########C##',
    'CCCCCCCCCCC#',
    'C########C##',
    'CCCCCCCCCCC#',
    'C########C##',
    'CCCCCCCCCCC#',
    'C########C##',
    'CCCCCCCCCCC#',
    'C########CA#',
  ]);
  const deepSolved = solveLevel(userZigZag, { maxNodes: 35000 });
  assert.equal(deepSolved.solvable, true, 'Two-pass solver must solve 12x12 zig-zag level');
  const replayedDeep = playMoves(userZigZag, deepSolved.path);
  assert.equal(replayedDeep.status, 'won');
  console.log(
    `✓ Deep Pass 2 solver verified user 12x12 zig-zag level: ${deepSolved.steps} steps (${deepSolved.nodesExplored} nodes)`
  );
  console.log('✓ Editor validator, settleFloatingBricks, and unsolvable check passed');
}

console.log('ALL STAGE 3 TESTS PASSED!');
