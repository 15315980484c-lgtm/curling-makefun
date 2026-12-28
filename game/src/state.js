// Match flow: ends, hammer, throw order, end scoring and the Yellow AI skip.
import { SHEET, STONES_PER_END, ENDS } from './config.js';
import { makeStone, scoreEnd, previewPath } from './physics.js';

export function newMatch() {
  return {
    stones: [],            // stones in play this end
    end: 1,                // 1-based
    hammer: 0,             // team throwing last this end (Red starts with it)
    thrown: [0, 0],        // stones thrown this end, per team
    score: [0, 0],
    endScores: [],         // [{red, yellow}] per finished end
    phase: 'aim',          // aim | sliding | endDone | matchDone
    message: 'End 1 — Red has hammer. Yellow throws first.',
    lastEnd: null,         // {team, points} of the end just scored
    winner: -1,
  };
}

// Who throws next: teams alternate, hammer team throws the last stone of the end.
export function nextThrower(m) {
  const total = m.thrown[0] + m.thrown[1];
  if (total >= STONES_PER_END * 2) return -1;
  const first = 1 - m.hammer;
  return total % 2 === 0 ? first : m.hammer;
}

export function stonesLeft(m, team) { return STONES_PER_END - m.thrown[team]; }

export function deliver(m, team) {
  const s = makeStone(team, SHEET.hackX, 0);
  m.stones.push(s);
  m.thrown[team]++;
  m.phase = 'sliding';
  return s;
}

// After everything stops: hog-line rule, then either next throw or score the end.
export function settle(m, delivered) {
  // A delivered stone that stops short of the far hog line without touching another
  // stone is removed (hog-line violation).
  if (delivered && delivered.live && !delivered.touched && delivered.x < SHEET.farHogX) {
    delivered.live = false;
    m.message = 'Hog-line violation — stone removed.';
  }
  const next = nextThrower(m);
  if (next !== -1) {
    m.phase = 'aim';
    return { endOver: false, next };
  }
  const result = scoreEnd(m.stones);
  m.lastEnd = result;
  const row = { red: 0, yellow: 0 };
  if (result.team === 0) { m.score[0] += result.points; row.red = result.points; }
  if (result.team === 1) { m.score[1] += result.points; row.yellow = result.points; }
  m.endScores.push(row);
  // Hammer passes to the team that did not score; a blank end keeps the hammer.
  if (result.team !== -1) m.hammer = 1 - result.team;
  const done = m.end >= ENDS && m.score[0] !== m.score[1];
  m.phase = done ? 'matchDone' : 'endDone';
  if (done) m.winner = m.score[0] > m.score[1] ? 0 : 1;
  return { endOver: true, result, matchOver: done };
}

export function startNextEnd(m) {
  m.end++;
  m.stones = [];
  m.thrown = [0, 0];
  m.lastEnd = null;
  m.phase = 'aim';
}

// --- Yellow AI -------------------------------------------------------------
// The skip reads the house: take out Red's shot rock when it counts, otherwise draw
// behind cover toward the button. Aim is solved by trying candidate lines against the
// same preview simulation the player sees, then adding human error.
export function aiPlan(m, rng = Math.random) {
  const live = m.stones.filter((s) => s.live);
  const standing = scoreEnd(live);
  const redShot = standing.shot && standing.shot.team === 0 ? standing.shot : null;
  const err = () => (rng() - 0.5) * 2;
  if (redShot && rng() < 0.82) {
    // Takeout: aim at the shot rock, account for curl break with an offset line.
    const curl = redShot.y > 0.4 ? -0.8 : 0.8;
    const aimY = redShot.y - curl * 1.15;
    const angle = Math.atan2(aimY, redShot.x - SHEET.hackX) + err() * 0.006;
    return { angle, power: 0.84 + rng() * 0.08, curl, call: 'Takeout on the shot rock!' };
  }
  // Draw: search a small grid for the line whose preview stops nearest the target spot
  // (button, or tucked behind a guard when one exists).
  const guard = live.find((s) => s.team === 1 && s.x > SHEET.farHogX && s.x < SHEET.houseX - 6 && Math.abs(s.y) < 3);
  const target = guard ? { x: guard.x + 7.5, y: guard.y * 0.7 } : { x: SHEET.houseX + err() * 1.2, y: err() * 1.4 };
  let best = null;
  for (const curl of [-0.85, 0.85]) {
    for (let power = 0.54; power <= 0.8; power += 0.02) {
      for (let da = -0.045; da <= 0.045; da += 0.009) {
        const angle = Math.atan2(target.y, target.x - SHEET.hackX) + da;
        const { stop, live: ok } = previewPath(angle, power, curl);
        if (!ok) continue;
        const d = Math.hypot(stop.x - target.x, stop.y - target.y);
        if (!best || d < best.d) best = { d, angle, power, curl };
      }
    }
  }
  const plan = best ?? { angle: 0, power: 0.55, curl: 0.8 };
  return {
    angle: plan.angle + err() * 0.005,
    power: Math.min(0.95, Math.max(0.3, plan.power + err() * 0.016)),
    curl: plan.curl,
    call: guard ? 'Draw behind the guard.' : 'Draw to the button.',
  };
}
