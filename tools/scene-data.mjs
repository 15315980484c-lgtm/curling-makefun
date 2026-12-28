// Builds screenshot scenes by actually playing throws through the game physics,
// then prints the resulting state as JSON for tools/render_screenshots.py.
import { makeStone, launch, stepPhysics, anyMoving, previewPath } from '../game/src/physics.js';
import { newMatch } from '../game/src/state.js';

function playThrow(match, team, angle, power, curl, sweep = 0, stopAtX = null) {
  const s = makeStone(team, 8, 0);
  match.stones.push(s);
  match.thrown[team]++;
  launch(s, angle, power, curl);
  let t = 0;
  while (anyMoving(match.stones) && t < 40) {
    stepPhysics(match.stones, 1 / 60, { delivered: s, sweeping: sweep });
    t += 1 / 60;
    if (stopAtX !== null && s.x >= stopAtX) break; // freeze mid-slide for the action shot
  }
  return s;
}
const snap = (m) => m.stones.filter((s) => s.live).map((s) => ({ team: s.team, x: s.x, y: s.y, angle: s.angle }));

// Scene 1 — aiming a draw in end 2, Red to throw, Yellow holding shot.
const m1 = newMatch();
m1.end = 2; m1.hammer = 1; m1.score = [2, 1]; m1.endScores = [{ red: 2, yellow: 0 }];
playThrow(m1, 1, 0.004, 0.66, 0.8);          // yellow draw into house
playThrow(m1, 0, -0.028, 0.52, -0.8);        // red guard
playThrow(m1, 1, 0.02, 0.64, -0.8);          // yellow second stone
const aim1 = { angle: -0.012, power: 0.67, curl: 0.85 };
const scene1 = {
  match: { end: m1.end, hammer: m1.hammer, score: m1.score, thrown: m1.thrown, endScores: m1.endScores, phase: 'aim', message: 'RED to throw — YELLOW holds shot rock.' },
  stones: snap(m1), turn: 0,
  aim: { ...aim1, preview: previewPath(aim1.angle, aim1.power, aim1.curl) },
};

// Scene 2 — mid-slide with hard sweeping: bending trail, broom down, streaks.
const m2 = newMatch();
m2.end = 3; m2.hammer = 0; m2.score = [3, 3]; m2.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 3 }];
playThrow(m2, 1, 0.006, 0.67, 0.8);
playThrow(m2, 0, -0.02, 0.66, -0.8);
playThrow(m2, 1, 0.03, 0.5, 0.8);
const slider = playThrow(m2, 0, -0.016, 0.68, 0.9, 0.85, 72);
const streaks = [];
for (let i = 0; i < 16; i++) {
  const p = slider.trail[Math.max(0, slider.trail.length - 1 - i)];
  if (p) streaks.push({ x: p.x + 1.6, y: p.y + Math.sin(i * 1.7) * 0.55, a: Math.max(0.06, 0.55 - i * 0.02) });
}
const scene2 = {
  match: { end: m2.end, hammer: m2.hammer, score: m2.score, thrown: m2.thrown, endScores: m2.endScores, phase: 'sliding', message: '' },
  stones: snap(m2), turn: 0, sweeping: 0.85,
  trail: slider.trail,
  brush: { x: slider.x + 2.6, y: slider.y + 0.5, visible: true, active: true, tilt: 0.18, streaks },
};

// Scene 3 — end 4 scored: counting stones ringed, banner up.
const m3 = newMatch();
m3.end = 4; m3.hammer = 0; m3.score = [5, 3];
m3.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 3 }, { red: 1, yellow: 0 }];
m3.thrown = [6, 6];
playThrow(m3, 1, 0.01, 0.65, 0.8);
playThrow(m3, 0, -0.008, 0.67, -0.8);
playThrow(m3, 1, 0.035, 0.63, -0.8);
playThrow(m3, 0, 0.004, 0.66, 0.85);
playThrow(m3, 1, -0.03, 0.52, 0.8);
const last = playThrow(m3, 0, -0.002, 0.675, 0.7);
const scene3 = {
  match: { end: m3.end, hammer: 1, score: m3.score, thrown: m3.thrown, endScores: m3.endScores, phase: 'endDone', message: '' },
  stones: snap(m3), turn: 0, trail: last.trail,
  banner: { title: 'END 4 — RED SCORES', sub: 'Counting stones are ringed in gold · Hammer passes to YELLOW' },
};

// Scene 4 — takeout moment: shooter frozen just after contact, target flying.
const m4 = newMatch();
m4.end = 2; m4.hammer = 0; m4.score = [1, 2]; m4.endScores = [{ red: 0, yellow: 2 }];
playThrow(m4, 1, 0.002, 0.67, 0.8);
playThrow(m4, 0, -0.04, 0.5, -0.8);
const shooter = playThrow(m4, 0, -0.006, 0.92, 0.6, 0, 86.5);
const scene4 = {
  match: { end: m4.end, hammer: m4.hammer, score: m4.score, thrown: m4.thrown, endScores: m4.endScores, phase: 'sliding', message: '' },
  stones: snap(m4), turn: 0, sweeping: 0.3, trail: shooter.trail,
  brush: { x: shooter.x + 2.6, y: shooter.y - 0.4, visible: true, active: false, tilt: -0.15, streaks: [] },
};

console.log(JSON.stringify([scene1, scene2, scene3, scene4]));
