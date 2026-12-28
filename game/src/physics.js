// Pure stone physics: sliding friction, curl from handle rotation, elastic collisions.
// No DOM here, so the same code runs in the browser, in tests and in the screenshot tool.
import { SHEET, STONE_R, THROW } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28, live: true, moving: false, trail: [] };
}

export function launch(stone, angle, power, curl) {
  const speed = THROW.minSpeed + (THROW.maxSpeed - THROW.minSpeed) * power;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl; // -1 (in-turn bends one way) .. +1
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
  return speed;
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every live stone by dt seconds. opts.sweeping (0..1) is how hard the ice in
// front of the delivered stone is being brushed: it lowers friction and straightens curl,
// which is exactly how a swept stone carries farther and holds its line.
export function stepPhysics(stones, dt, opts = {}) {
  const events = [];
  const delivered = opts.delivered ?? null;
  const sweep = opts.sweeping ?? 0;
  for (const s of stones) {
    if (!s.live) continue;
    const sp = speedOf(s);
    if (sp <= 0.001) { s.moving = false; continue; }
    s.moving = true;
    const isDelivered = delivered && s.id === delivered.id;
    const friction = THROW.friction * (isDelivered ? 1 - 0.34 * sweep : 1);
    // Curl grows as the stone slows: late break is the whole game.
    const curlAccel = THROW.curl * s.spin * (isDelivered ? 1 - 0.55 * sweep : 1)
      * Math.min(1, 7 / (sp + 2.2));
    const px = -s.vy / sp, py = s.vx / sp; // left-hand perpendicular
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    const ns = Math.max(0, sp - friction * dt);
    if (ns === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
    else { const k = ns / sp; s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (isDelivered && s.trail) {
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 0.55) s.trail.push({ x: s.x, y: s.y });
    }
  }
  // Stone-stone collisions: equal mass, near-elastic, with a little energy loss (the clack).
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing < 0) {
        const rest = 0.94;
        const imp = -(1 + rest) * closing / 2;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        a.spin *= 0.4; b.spin = a.spin * 0.5;
        a.moving = b.moving = true;
        events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: -closing, a: a.id, b: b.id });
      }
    }
  }
  // Out of play: side lines and the back line remove a stone once it is fully across.
  for (const s of stones) {
    if (!s.live) continue;
    if (Math.abs(s.y) > SHEET.halfWidth + STONE_R || s.x > SHEET.backX + STONE_R || s.x < -STONE_R) {
      s.live = false; s.vx = 0; s.vy = 0; s.moving = false;
      events.push({ type: 'out', id: s.id, team: s.team });
    }
  }
  return events;
}

export function anyMoving(stones) { return stones.some((s) => s.live && speedOf(s) > 0.02); }

// Simulate a throw on an empty sheet for the aim preview. Returns sampled points + stop spot.
export function previewPath(angle, power, curl, sweeping = 0) {
  const ghost = makeStone(0, SHEET.hackX, 0);
  launch(ghost, angle, power, curl);
  const pts = [{ x: ghost.x, y: ghost.y }];
  let t = 0;
  while (speedOf(ghost) > 0.02 && t < 30) {
    stepPhysics([ghost], 1 / 60, { delivered: ghost, sweeping });
    t += 1 / 60;
    if (pts.length === 0 || Math.hypot(ghost.x - pts[pts.length - 1].x, ghost.y - pts[pts.length - 1].y) > 1.6) {
      pts.push({ x: ghost.x, y: ghost.y });
    }
    if (!ghost.live) break;
  }
  return { pts, stop: { x: ghost.x, y: ghost.y }, live: ghost.live };
}

// Curling scoring: only stones in the house count; the team holding shot rock scores one
// per stone closer than the opponent's best. Returns { team, points, shot } team=-1 blank.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => s.live)
    .map((s) => ({ s, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .filter((e) => e.d <= SHEET.rings[0] + STONE_R)
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { team: -1, points: 0, shot: null, counting: [] };
  const team = inHouse[0].s.team;
  const oppBest = inHouse.find((e) => e.s.team !== team);
  const limit = oppBest ? oppBest.d : Infinity;
  const counting = inHouse.filter((e) => e.s.team === team && e.d < limit);
  return { team, points: counting.length, shot: inHouse[0].s, counting: counting.map((e) => e.s) };
}

export function shotLabel(power) {
  if (power < 0.5) return 'GUARD';
  if (power < 0.74) return 'DRAW';
  if (power < 0.85) return 'HIT & ROLL';
  return 'TAKEOUT';
}
