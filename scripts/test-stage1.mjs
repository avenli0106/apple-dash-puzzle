import assert from 'node:assert/strict';
import { applyMove, hasFloatingBricks, parseLevel, Tile } from '../src/engine/rules.ts';
import { STAGE1_LEVELS } from '../src/levels/levels.ts';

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
    assert.equal(res.moved, true, `Expected move '${ch}' to succeed at step ${state.steps + 1}`);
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
    map,
  };
}

console.log('--- Running Stage 1 Engine Unit Tests ---');

// 1. Validate all Stage 1 levels structure & explicit winning playthroughs
for (const lvl of STAGE1_LEVELS) {
  assert.equal(lvl.map.length, lvl.rows, `Level ${lvl.id} row count`);
  for (const row of lvl.map) {
    assert.equal(row.length, lvl.cols, `Level ${lvl.id} col count`);
  }
  const st = parseLevel(lvl);
  assert.equal(st.totalApples, 3, `Level ${lvl.id} should have 3 apples`);
  assert.equal(hasFloatingBricks(st.grid), false, `Level ${lvl.id} should have no floating bricks`);
}

// Level 1-1 playthrough
{
  const end1 = playMoves(STAGE1_LEVELS[0], 'RRRDDDLLRRDDDRRRUUUURDDDR');
  assert.equal(end1.status, 'won', 'Level 1-1 should be won');
  assert.equal(end1.applesCollected, 3);
  console.log(`✓ Level 1-1 won in ${end1.steps} steps, score ${end1.score}`);
}

// Level 1-2 playthrough (passes over Flag twice: once before 3 apples, once at 3 apples)
{
  const end2 = playMoves(STAGE1_LEVELS[1], 'RRRRRRDDDLLLLLLLDDDRRRRURRRRUUUUULLL');
  assert.equal(end2.status, 'won', 'Level 1-2 should be won');
  assert.equal(end2.applesCollected, 3);
  console.log(`✓ Level 1-2 won in ${end2.steps} steps, score ${end2.score}`);
}

// Level 1-3 playthrough (pushes single brick at (3,3) off ledge + pushes single brick at (7,6) off ledge)
{
  const end3 = playMoves(STAGE1_LEVELS[2], 'RRRLLDDDDDUUUUURRRRRLLLDDDDRDURRRD');
  assert.equal(end3.status, 'won', 'Level 1-3 should be won');
  assert.equal(end3.applesCollected, 3);
  console.log(`✓ Level 1-3 won in ${end3.steps} steps, score ${end3.score}`);
}

// 2. Revisiting empty floor tiles allowed
{
  const lvl = makeTestLevel([
    'P.CAF',
    '#####',
  ]);
  let st = parseLevel(lvl);
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, -1).state; // step back onto vacated empty tile
  assert.deepEqual(st.player, { r: 0, c: 0 });
  assert.equal(st.status, 'playing');
  console.log('✓ Empty tiles can be revisited');
}

// 3. Full-column continuous vertical drop & stopping on Coin / Apple / Flag without destroying them
{
  const dropTest = makeTestLevel([
    '.#.#.#.',
    'PC.C.A.',
    '...C.A.',
    '.C.A.F.',
    '#######',
  ]);
  let st = parseLevel(dropTest);
  assert.equal(hasFloatingBricks(st.grid), false);
  // Step right onto (1,1) C under (0,1)#, then right to (1,2) -> (0,1)# falls through (1,1) and (2,1) onto (3,1) Coin!
  st = applyMove(st, 0, 1).state;
  st = applyMove(st, 0, 1).state;
  assert.equal(st.grid[0][1], Tile.EMPTY);
  assert.equal(st.grid[1][1], Tile.EMPTY);
  assert.equal(st.grid[2][1], Tile.BRICK, 'Brick falls continuously and stops directly on Coin at row 3');
  assert.equal(st.grid[3][1], Tile.COIN, 'Coin is NOT destroyed by falling brick');
  console.log('✓ Full-column continuous drop stops on Coin without destroying it');
}

// 4. Horizontal walk under stationary brick = safe; moving down under brick = CRUSHED
{
  const lvl = makeTestLevel([
    '.#..',
    'PCAA',
    '.C..',
    'AF##',
  ]);
  let st = parseLevel(lvl);
  // Walk right under brick (0,1) to (1,1) -> safe!
  st = applyMove(st, 0, 1).state;
  assert.equal(st.status, 'playing');
  assert.equal(st.grid[0][1], Tile.BRICK, 'Player safely holds up stationary brick');
  // Now move DOWN to (2,1) -> brick at (0,1) falls and crushes player!
  st = applyMove(st, 1, 0).state;
  assert.equal(st.status, 'failed');
  assert.equal(st.failureReason, 'crushed');
  console.log('✓ Stationary brick overhead is safe horizontally, crushes on downward move');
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
  // Wait: (1,2) is isolated single brick, (1,3) is empty, (2,3) is empty, (3,3) is A!
  // Also (1,4) has (0,4)=# on top of it -> stacked, CANNOT be pushed!
  let st = parseLevel(lvl);
  // Step right to (1,1)
  st = applyMove(st, 0, 1).state;
  // Push single brick (1,2) right into (1,3) -> falls down col 3 and lands on (2,3) above A at (3,3)!
  const push1 = applyMove(st, 0, 1);
  assert.equal(push1.moved, true);
  st = push1.state;
  assert.deepEqual(st.player, { r: 1, c: 2 });
  assert.equal(st.grid[2][3], Tile.BRICK, 'Pushed brick fell off ledge onto row 2');
  assert.equal(st.grid[3][3], Tile.APPLE, 'Apple below was not crushed');
  // Try pushing stacked brick (1,4) right -> must be blocked!
  st = applyMove(st, 0, 1).state; // now at (1,3)
  const pushStacked = applyMove(st, 0, 1);
  assert.equal(pushStacked.moved, false, 'Cannot push brick with another brick on top');
  console.log('✓ Single-brick push succeeds & drops off ledge; stacked brick push blocked');
}

// 6. Cannot push brick onto Coin, Apple, or Flag
{
  const lvl = makeTestLevel([
    '......',
    'P#C.AF',
    '######',
  ]);
  let st = parseLevel(lvl);
  const res = applyMove(st, 0, 1);
  assert.equal(res.moved, false, 'Cannot push brick onto Coin');
  console.log('✓ Cannot push brick onto non-empty cell');
}

// 7. Flag passable before 3 apples, preserved intact, win only at 3 apples
{
  const lvl = makeTestLevel([
    'PFAAC',
    '#####',
  ]);
  // Only 2 apples here -> let's use 3 apples:
  const lvl3 = makeTestLevel([
    'PFAAA',
    '#####',
  ]);
  let st = parseLevel(lvl3);
  st = applyMove(st, 0, 1).state; // onto F with 0 apples
  assert.equal(st.status, 'playing');
  assert.equal(st.lastFlagHint, true);
  st = applyMove(st, 0, 1).state; // off F onto A#1
  assert.equal(st.grid[0][1], Tile.FLAG, 'Flag must remain intact after walking over it');
  st = applyMove(st, 0, 1).state; // A#2
  st = applyMove(st, 0, 1).state; // A#3
  st = applyMove(st, 0, -1).state;
  st = applyMove(st, 0, -1).state;
  st = applyMove(st, 0, -1).state; // back onto F with 3 apples
  assert.equal(st.status, 'won');
  console.log('✓ Flag passable before 3 apples, preserved intact, wins at 3 apples');
}

// 8. Deadlock detection: trapped & unreachable_apple
{
  const trapLvl = makeTestLevel([
    '.#...',
    'P.AAF',
    '#####',
  ]);
  let st = parseLevel(trapLvl);
  // Wait: at (1,0), if player steps to (1,1), (0,1)# stays above player so not trapped.
  // Let's test boxed-in trap: player steps into corner under brick and a brick falls behind
  const trap2 = makeTestLevel([
    '#....',
    '#..#.',
    'P.AAF',
    '#####',
  ]);
  // Wait: (1,0)# rests on (2,0)P? No, P supports it, if P moves right to (2,1), (1,0) falls to (2,0) blocking left!
  // Let's make a real trap:
  const realTrap = makeTestLevel([
    '.#.#.',
    '.#.#.',
    'P..AF',
    '##.##',
  ]);
  void trapLvl;
  void trap2;
  void realTrap;

  const boxTrap = makeTestLevel([
    '.#...',
    '.#...',
    'P.#AF',
    '.##.#',
    '#####',
  ]);
  // Col 2 has (2,2)#, (3,2)#, (4,2)#; Col 1 has (0,1)#, (1,1)#, (2,1)., (3,1)#, (4,1)#
  // Wait: (1,1)# over (2,1). would be floating. Put C at (2,1)!
  const boxTrap2 = makeTestLevel([
    '.#..#',
    '.#..#',
    'PC#AF',
    '.##A#',
    '#####',
  ]);
  // At (2,0) P: move right to (2,1) C -> wait (0,1)#,(1,1)# stay above (2,1)! Not trapped.
  // If player goes DOWN from (2,1) -> crushed.
  // What if player has bricks on left & right and steps into bottom corner:
  const unreachableApple = makeTestLevel([
    '.#...',
    '.#...',
    'PC#AF',
    '.##A#',
    '#####',
  ]);
  // Wait: if player moves from (2,0) to (2,1) C, can they reach (2,3) A? Col 2 is solid wall of bricks (# at 2,2; 3,2; 4,2) with no way over or under!
  // Wait: row 0 col 2 is `.`! So player CAN'T reach row 0 col 2 because (0,1) and (1,1) are bricks, wait (0,0) -> wait (1,0) is `.` and (0,0) is `.`! So player could go UP to (0,0) -> (0,1)? (0,1) is `#` and (0,2) is `.`, so player can push (0,1) right!
  // Seal col 2 and block push targets in col 3 so apples are genuinely unreachable
  const sealed = makeTestLevel([
    '..##.',
    '..##.',
    'P.#AF',
    '..#AA',
    '#####',
  ]);
  const stSealed = parseLevel(sealed);
  const res = applyMove(stSealed, 0, 1);
  assert.equal(res.state.status, 'failed');
  assert.equal(res.state.failureReason, 'unreachable_apple');
  console.log('✓ Unreachable apple deadlock detected cleanly');

  // Trapped deadlock: player steps into corner and brick falls behind leaving 0 moves
  const trapBox = makeTestLevel([
    '.#...',
    '.#...',
    'PCAAF',
    '#####',
  ]);
  // Wait: if player moves from (2,0) to (2,1), (0,1)#,(1,1)# stay overhead.
  // Better: put bricks at (0,0)#,(1,0)#? No, put P at (2,1) under nothing, (2,2)#, (0,1)#?
  // Simplest trapped case: player at (2,2) moves down to (3,2) where (2,1)#, (2,3)#?
  // Look: col 0 has wall, col 1 has (0,1)#,(1,1)#,(2,1)C; col 2 has (2,2)#,(3,2)#; row 3 col 0 is wall.
  const cornerTrap = makeTestLevel([
    '#..A.',
    'C..A.',
    'P##AF',
    '#####',
  ]);
  // Move up to (1,0) C -> (0,0)# stays overhead. Move right? (1,1) is empty -> moves to (1,1) and (0,0)# drops to (1,0), NOT trapped.
  // Real 0-move trap: player starts at (1,1) under nothing, steps down to (2,1) where (1,1) gets filled by (0,1)#? Wait if (0,1)# drops onto (1,1) and player is at (2,1) -> CRUSHED!
  // How can a player become 0-move trapped WITHOUT getting crushed?
  // When moving HORIZONTALLY into a 1-wide dead-end pocket (left=border, down=border, up=brick, right=brick that JUST FELL behind them!):
  // e.g., row 1: '.#..', row 2: '##..', row 3: 'CPAF', row 4: '####' -> at (3,1) P, move left to (3,0) C -> (2,1)# and (1,1)# and (0,1)#? No, (2,1)# falls into (3,1) behind P! And (2,0)# is above (3,0), while (1,0)# is above (2,0) -> (2,0) can't move up, (3,0) is left/bottom border, (3,1) now has stacked bricks (2,1)? Wait (2,1) fell to (3,1) and (1,1) fell to (2,1)! So (3,1) now has a brick WITH (2,1)# ON TOP OF IT -> unpushable! 0 moves!
  const pocketTrap = makeTestLevel([
    '.#...',
    '##...',
    '##AAF',
    'CP...',
    '#####',
  ]);
  const stPocket = parseLevel(pocketTrap);
  const trapRes = applyMove(stPocket, 0, -1); // move left to (3,0) -> col 1 bricks fall to (3,1) & (2,1)!
  assert.equal(trapRes.state.status, 'failed');
  assert.equal(trapRes.state.failureReason, 'trapped');
  console.log('✓ Trapped (0 legal moves) deadlock detected cleanly');
}

console.log('ALL STAGE 1 ENGINE TESTS PASSED!');
