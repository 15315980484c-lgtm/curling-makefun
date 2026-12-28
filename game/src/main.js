// Button & Broom — game loop, keyboard + mouse controls, AI turns, sweeping.
import { SHEET, TEAMS } from './config.js';
import { launch, stepPhysics, anyMoving, previewPath, scoreEnd } from './physics.js';
import { newMatch, nextThrower, deliver, settle, startNextEnd, aiPlan } from './state.js';
import { drawScene, MAP } from './render.js';
import { ensureAudio, setSweep, clack, chime } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let match = newMatch();
let aim = { angle: 0.012, power: 0.67, curl: 0.8, preview: null };
let delivered = null;
let turn = nextThrower(match);
let sweeping = 0;
let brush = { x: 20, y: 0, visible: false, active: false, tilt: 0, streaks: [] };
let particles = [];
let banner = null;
let aiTimer = 0;
let mouse = { x: 900, y: 402, down: false, lastX: 900, scrub: 0 };
let keys = new Set();
let chargeDir = 1, charging = false;
let settleWait = 0;

function refreshPreview() { aim.preview = previewPath(aim.angle, aim.power, aim.curl); }
refreshPreview();

function say(msg) { match.message = msg; status.textContent = msg; }

function throwStone(team, plan) {
  delivered = deliver(match, team);
  delivered.touched = false;
  launch(delivered, plan.angle, plan.power, plan.curl);
  sweeping = 0;
  brush.streaks = [];
  say(`${TEAMS[team].name} throws…`);
}

function playerThrow() {
  if (match.phase !== 'aim' || turn !== 0) return;
  ensureAudio();
  throwStone(0, aim);
}

function afterSettle() {
  const wasDelivered = delivered;
  const res = settle(match, wasDelivered);
  delivered = null; sweeping = 0; setSweep(0); brush.visible = false;
  if (!res.endOver) {
    turn = res.next;
    const standing = scoreEnd(match.stones);
    say(standing.shot
      ? `${TEAMS[turn].name} to throw — ${TEAMS[standing.shot.team].name} holds shot rock.`
      : `${TEAMS[turn].name} to throw — house is empty.`);
    if (turn === 0) refreshPreview(); else aiTimer = 1.1;
    return;
  }
  const r = res.result;
  const title = r.team === -1 ? `END ${match.end} — BLANK` : `END ${match.end} — ${TEAMS[r.team].name} +${r.points}`;
  if (res.matchOver) {
    banner = { title: `${TEAMS[match.winner].name} WINS ${match.score[0]}–${match.score[1]}!`, sub: 'Press R or click for a new match.' };
    chime(match.winner === 0);
  } else {
    banner = { title, sub: `Score ${match.score[0]}–${match.score[1]} · Hammer: ${TEAMS[match.hammer].name} · Press SPACE / click for end ${match.end + 1}` };
    chime(r.team === 0);
  }
  say(title);
}

function advance() {
  if (match.phase === 'endDone') {
    startNextEnd(match);
    banner = null;
    turn = nextThrower(match);
    say(`End ${match.end} — ${TEAMS[match.hammer].name} has hammer. ${TEAMS[turn].name} throws first.`);
    if (turn === 0) refreshPreview(); else aiTimer = 1.2;
  } else if (match.phase === 'matchDone') {
    match = newMatch(); banner = null; turn = nextThrower(match);
    say(match.message); refreshPreview();
    if (turn === 1) aiTimer = 1.2;
  }
}

// --- input -----------------------------------------------------------------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (1280 / r.width), y: (e.clientY - r.top) * (720 / r.height) };
}
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  mouse.scrub += Math.abs(p.x - mouse.lastX);
  mouse.lastX = p.x; mouse.x = p.x; mouse.y = p.y;
  if (match.phase === 'aim' && turn === 0 && p.x > 200) {
    const wx = (p.x - MAP.x0) / MAP.sx, wy = (p.y - MAP.cy) / MAP.sy;
    aim.angle = Math.max(-0.16, Math.min(0.16, Math.atan2(wy, Math.max(10, wx - SHEET.hackX))));
    refreshPreview();
  }
});
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio(); mouse.down = true;
  if (match.phase === 'endDone' || match.phase === 'matchDone') { advance(); return; }
  if (match.phase === 'aim' && turn === 0) playerThrow();
});
window.addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (match.phase === 'aim' && turn === 0) {
    aim.power = Math.max(0.05, Math.min(1, aim.power - Math.sign(e.deltaY) * 0.02));
    refreshPreview();
  }
}, { passive: false });
window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (k === 'r' && match.phase === 'matchDone') advance();
  if ((k === ' ' || k === 'enter') && (match.phase === 'endDone' || match.phase === 'matchDone')) advance();
  else if (k === ' ' && match.phase === 'aim' && turn === 0 && !e.repeat) { charging = true; chargeDir = 1; }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ' && charging) { charging = false; playerThrow(); }
});

function keyboardAim(dt) {
  if (match.phase !== 'aim' || turn !== 0) return;
  let changed = false;
  if (keys.has('arrowleft') || keys.has('a')) { aim.angle -= 0.14 * dt; changed = true; }
  if (keys.has('arrowright') || keys.has('d')) { aim.angle += 0.14 * dt; changed = true; }
  if (keys.has('arrowup') || keys.has('w')) { aim.power += 0.45 * dt; changed = true; }
  if (keys.has('arrowdown') || keys.has('s')) { aim.power -= 0.45 * dt; changed = true; }
  if (keys.has('q')) { aim.curl -= 1.8 * dt; changed = true; }
  if (keys.has('e')) { aim.curl += 1.8 * dt; changed = true; }
  if (charging) {
    aim.power += chargeDir * 0.55 * dt;
    if (aim.power >= 1) { aim.power = 1; chargeDir = -1; }
    if (aim.power <= 0.05) { aim.power = 0.05; chargeDir = 1; }
    changed = true;
  }
  aim.angle = Math.max(-0.16, Math.min(0.16, aim.angle));
  aim.power = Math.max(0.05, Math.min(1, aim.power));
  aim.curl = Math.max(-1, Math.min(1, aim.curl));
  if (changed) refreshPreview();
}

// --- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  keyboardAim(dt);

  if (match.phase === 'aim' && turn === 1) {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const plan = aiPlan(match);
      say(`Yellow skip: “${plan.call}”`);
      throwStone(1, plan);
    }
  }

  if (match.phase === 'sliding') {
    // Sweeping: hold mouse/space; scrubbing the mouse side to side sweeps harder.
    const wantSweep = turn === 0 && (mouse.down || keys.has(' '));
    const scrubBoost = Math.min(0.6, mouse.scrub / 260);
    const target = wantSweep ? Math.min(1, 0.55 + scrubBoost) : (turn === 1 && delivered && delivered.x > 62 ? 0.22 : 0);
    sweeping += (target - sweeping) * Math.min(1, dt * 7);
    mouse.scrub *= Math.pow(0.02, dt);
    setSweep(sweeping);
    if (delivered) {
      brush.visible = delivered.live;
      brush.x = Math.min(99, delivered.x + 2.6);
      brush.y = delivered.y + Math.sin(now / 55) * (0.35 + sweeping * 0.8);
      brush.active = sweeping > 0.25;
      brush.tilt = Math.sin(now / 55) * 0.22;
      if (brush.active) {
        brush.streaks.push({ x: brush.x - 1, y: brush.y, a: 0.5 });
        for (let i = 0; i < 3; i++) particles.push({ x: brush.x + (Math.random() - 0.5) * 2, y: brush.y + (Math.random() - 0.5) * 1.4, r: 1.5 + Math.random() * 2.5, a: 0.8 });
      }
    }
    brush.streaks = brush.streaks.map((s) => ({ ...s, a: s.a - dt * 0.25 })).filter((s) => s.a > 0.03).slice(-60);
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const events = stepPhysics(match.stones, dt / steps, { delivered, sweeping });
      for (const ev of events) {
        if (ev.type === 'hit') {
          clack(ev.force);
          if (delivered && (ev.a === delivered.id || ev.b === delivered.id)) delivered.touched = true;
          for (let k = 0; k < 8; k++) particles.push({ x: ev.x + (Math.random() - 0.5), y: ev.y + (Math.random() - 0.5), r: 1 + Math.random() * 2, a: 0.9 });
        }
      }
    }
    if (!anyMoving(match.stones)) {
      settleWait += dt;
      if (settleWait > 0.55) { settleWait = 0; afterSettle(); }
    } else settleWait = 0;
  }
  particles = particles.map((p) => ({ ...p, a: p.a - dt * 1.6 })).filter((p) => p.a > 0.03).slice(-160);

  drawScene(ctx, {
    match, turn, aim, delivered, sweeping, brush, particles, banner,
    hint: match.phase === 'matchDone' ? 'Match over — press R or click to play again.' : 'Press SPACE or click to start the next end.',
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
