// Logic tests for Button & Broom: physics, scoring, hammer flow and the AI skip.
// Run with: node --test main.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error plain JS game modules
import { makeStone, launch, stepPhysics, previewPath, scoreEnd, anyMoving } from './game/src/physics.js';
// @ts-expect-error plain JS game modules
import { newMatch, nextThrower, deliver, settle, aiPlan } from './game/src/state.js';
// @ts-expect-error plain JS game modules
import { SHEET } from './game/src/config.js';

function simulate(stones: any[], delivered: any, sweeping = 0) {
  let t = 0;
  while (anyMoving(stones) && t < 40) { stepPhysics(stones, 1 / 60, { delivered, sweeping }); t += 1 / 60; }
  return t;
}

test('draw weight reaches the house and stops in play', () => {
  const { stop, live } = previewPath(0.01, 0.67, 0.8);
  assert.equal(live, true);
  assert.ok(stop.x > SHEET.farHogX && stop.x < SHEET.backX, `stop x=${stop.x}`);
});

test('curl bends the stone sideways, sign follows handle', () => {
  const right = previewPath(0, 0.67, 1).stop;
  const left = previewPath(0, 0.67, -1).stop;
  assert.ok(Math.abs(right.y) > 0.8, `curl amount ${right.y}`);
  assert.ok(Math.sign(right.y) === -Math.sign(left.y));
});

test('sweeping carries the stone farther and straighter', () => {
  const plain = previewPath(0, 0.67, 1, 0).stop;
  const swept = previewPath(0, 0.67, 1, 1).stop;
  assert.ok(swept.x > plain.x + 1, `swept ${swept.x} vs plain ${plain.x}`);
  assert.ok(Math.abs(swept.y) < Math.abs(plain.y));
});

test('takeout removes the target stone from the house', () => {
  const target = makeStone(0, SHEET.houseX, 0);
  const shooter = makeStone(1, SHEET.hackX, 0);
  launch(shooter, 0, 0.9, 0);
  let hit = false;
  let t = 0;
  while (anyMoving([target, shooter]) && t < 40) {
    const evs = stepPhysics([target, shooter], 1 / 60, { delivered: shooter });
    if (evs.some((e: any) => e.type === 'hit')) hit = true;
    t += 1 / 60;
  }
  assert.equal(hit, true);
  assert.ok(!target.live || Math.hypot(target.x - SHEET.houseX, target.y) > 3, 'target driven away');
});

test('scoring counts only stones beating the opponent best', () => {
  const stones = [
    makeStone(0, SHEET.houseX + 0.5, 0),   // red shot
    makeStone(0, SHEET.houseX - 1.5, 0.5), // red second
    makeStone(1, SHEET.houseX + 2.5, 0),   // yellow best, farther
    makeStone(0, SHEET.houseX - 4, 0),     // red but behind yellow best: no count
    makeStone(1, SHEET.farHogX + 2, 0),    // guard outside house: never counts
  ];
  const r = scoreEnd(stones);
  assert.equal(r.team, 0);
  assert.equal(r.points, 2);
});

test('blank end when the house is empty', () => {
  const r = scoreEnd([makeStone(0, 70, 0), makeStone(1, 72, 2)]);
  assert.equal(r.team, -1);
  assert.equal(r.points, 0);
});

test('hammer team throws last; hammer passes to non-scorer', () => {
  const m = newMatch();
  assert.equal(m.hammer, 0);
  assert.equal(nextThrower(m), 1, 'non-hammer throws first');
  // Play a whole end of weak guards short of the hog line (all removed).
  let lastThrower = -1;
  while (nextThrower(m) !== -1) {
    lastThrower = nextThrower(m);
    const s = deliver(m, lastThrower);
    launch(s, 0, 0.1, 0);
    simulate(m.stones, s);
    settle(m, s);
  }
  assert.equal(lastThrower, 0, 'hammer throws the last stone');
  assert.equal(m.phase, 'endDone');
  assert.equal(m.hammer, 0, 'blank end keeps hammer');
});

test('AI plans a legal throw', () => {
  const m = newMatch();
  const red = makeStone(0, SHEET.houseX, 0.4);
  m.stones.push(red);
  const plan = aiPlan(m, () => 0.5);
  assert.ok(plan.power >= 0.3 && plan.power <= 1);
  assert.ok(Math.abs(plan.angle) < 0.2);
  assert.ok(Math.abs(plan.curl) <= 1);
});
