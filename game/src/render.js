// Canvas rendering: top-down sheet, house, stones, aim preview, broom + sweep trail,
// scoreboard. Draws only from the state object it is handed (no game logic here).
import { SHEET, TEAMS, STONES_PER_END, ENDS } from './config.js';
import { scoreEnd, shotLabel } from './physics.js';

export const MAP = { x0: 64, sx: 11.45, cy: 400, sy: 18.5, stoneR: 15 };
export const px = (x) => MAP.x0 + x * MAP.sx;
export const py = (y) => MAP.cy + y * MAP.sy;

// Deterministic pebble speckle on the ice.
const PEBBLES = [];
{ let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 900; i++) PEBBLES.push({ x: rnd() * 100, y: (rnd() - 0.5) * 16.4, r: 0.7 + rnd() * 1.5, a: 0.05 + rnd() * 0.12 }); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

function drawSheet(ctx) {
  const grad = ctx.createLinearGradient(0, 120, 0, 700);
  grad.addColorStop(0, '#dceef7'); grad.addColorStop(0.5, '#eef7fc'); grad.addColorStop(1, '#d4e8f2');
  ctx.fillStyle = '#10222e'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = grad;
  roundRect(ctx, 28, 186, 1224, 428, 18); ctx.fill();
  ctx.save(); roundRect(ctx, 28, 186, 1224, 428, 18); ctx.clip();
  for (const p of PEBBLES) { ctx.fillStyle = `rgba(90,140,170,${p.a})`; ellipse(ctx, px(p.x), py(p.y), p.r, p.r); ctx.fill(); }
  // House rings: 12ft blue, 8ft white, 4ft red, button white.
  const ringCols = ['#2e6fb7', '#f4f9fc', '#d7263d', '#f4f9fc'];
  SHEET.rings.forEach((r, i) => {
    ctx.fillStyle = ringCols[i];
    ellipse(ctx, px(SHEET.houseX), py(0), r * MAP.sx, r * MAP.sy); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  // Lines
  const line = (x, col, w, dash = []) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(px(x), py(-SHEET.halfWidth)); ctx.lineTo(px(x), py(SHEET.halfWidth)); ctx.stroke(); ctx.setLineDash([]);
  };
  ctx.strokeStyle = 'rgba(30,70,110,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(px(0), py(0)); ctx.lineTo(px(100), py(0)); ctx.stroke(); ctx.setLineDash([]);
  line(SHEET.nearHogX, 'rgba(215,38,61,0.55)', 5);
  line(SHEET.farHogX, '#d7263d', 7);
  line(SHEET.houseX, 'rgba(30,70,110,0.5)', 2.5);
  line(SHEET.backX, 'rgba(30,70,110,0.65)', 3.5);
  for (const sgn of [-1, 1]) {
    ctx.strokeStyle = '#2e6fb7'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(px(-2), py(sgn * SHEET.halfWidth)); ctx.lineTo(px(102), py(sgn * SHEET.halfWidth)); ctx.stroke();
  }
  // Hack
  ctx.fillStyle = '#33424f';
  roundRect(ctx, px(SHEET.hackX) - 22, py(0) - 26, 10, 18, 3); ctx.fill();
  roundRect(ctx, px(SHEET.hackX) - 22, py(0) + 8, 10, 18, 3); ctx.fill();
  text(ctx, 'HOG LINE', px(SHEET.farHogX), py(-SHEET.halfWidth) - 16, 13, '#b01e30', 'center', '800');
  text(ctx, 'BACK LINE', px(SHEET.backX), py(SHEET.halfWidth) + 17, 12, '#40607c', 'center', '800');
  text(ctx, 'THE HOUSE', px(SHEET.houseX), py(-SHEET.halfWidth) - 16, 13, '#24507e', 'center', '800');
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,190,225,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, 28, 186, 1224, 428, 18); ctx.stroke();
}

function drawStone(ctx, s, opts = {}) {
  const x = px(s.x), y = py(s.y), r = MAP.stoneR, team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(20,45,70,0.28)'; ellipse(ctx, x + 3, y + 5, r, r * 0.92); ctx.fill();
  if (opts.counting) { ctx.strokeStyle = 'rgba(255,210,60,0.95)'; ctx.lineWidth = 3.5; ellipse(ctx, x, y, r + 5, r + 5); ctx.stroke(); }
  const g = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, r);
  g.addColorStop(0, '#f2f5f7'); g.addColorStop(0.55, '#aeb9c2'); g.addColorStop(1, '#5d6a75');
  ctx.fillStyle = g; ellipse(ctx, x, y, r, r); ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#39434c'; ellipse(ctx, x, y, r * 0.72, r * 0.72); ctx.fill(); // running band shadow
  ctx.fillStyle = '#c7d0d8'; ellipse(ctx, x, y, r * 0.62, r * 0.62); ctx.fill();
  // Handle, rotated by the stone's spin angle so curl is visible.
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.angle ?? 0);
  ctx.fillStyle = team.dark; roundRect(ctx, -r * 0.62, -3.4, r * 1.24, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = team.handle; roundRect(ctx, -r * 0.62, -3.4, r * 1.24, 4.6, 2.3); ctx.fill();
  ctx.fillStyle = team.light; ellipse(ctx, r * 0.45, 0, 3.4, 3.4); ctx.fill();
  ctx.restore();
  if (opts.shot) text(ctx, '★', x, y - r - 12, 17, '#e8a400', 'center', '900');
}

function drawTrail(ctx, trail, color) {
  if (!trail || trail.length < 2) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length;
    ctx.strokeStyle = color.replace('A', String(0.10 + 0.5 * t));
    ctx.lineWidth = 2 + 5 * t;
    ctx.beginPath();
    ctx.moveTo(px(trail[i - 1].x), py(trail[i - 1].y));
    ctx.lineTo(px(trail[i].x), py(trail[i].y));
    ctx.stroke();
  }
}

function drawBrush(ctx, brush) {
  if (!brush || !brush.visible) return;
  const x = px(brush.x), y = py(brush.y);
  // Polished sweep streaks behind the broom head.
  for (const p of brush.streaks ?? []) {
    ctx.fillStyle = `rgba(255,255,255,${p.a * 0.55})`;
    ellipse(ctx, px(p.x), py(p.y), 11, 4.5); ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(brush.tilt ?? 0);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(58, -64); ctx.stroke();
  ctx.fillStyle = brush.active ? '#ff8c1a' : '#c96a12';
  roundRect(ctx, -17, -8, 34, 16, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = -13; i <= 13; i += 5) ctx.fillRect(i, 3, 2.6, 7);
  ctx.restore();
  if (brush.active) text(ctx, 'SWEEP!', x, y - 34, 16, '#e86a00', 'center', '900');
}

function drawAim(ctx, aim) {
  if (!aim || !aim.preview) return;
  const pts = aim.preview.pts;
  for (let i = 1; i < pts.length; i++) {
    const t = i / pts.length;
    ctx.fillStyle = `rgba(16,90,160,${0.25 + 0.65 * t})`;
    ellipse(ctx, px(pts[i].x), py(pts[i].y), 3.6, 3.6); ctx.fill();
  }
  const stop = aim.preview.stop;
  ctx.strokeStyle = '#0f5aa0'; ctx.lineWidth = 3;
  const sx = px(stop.x), sy = py(stop.y);
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy - 9); ctx.lineTo(sx + 9, sy + 9);
  ctx.moveTo(sx + 9, sy - 9); ctx.lineTo(sx - 9, sy + 9); ctx.stroke();
  // Broom target where the skip wants the line.
  const bx = px(SHEET.houseX), by = py(Math.tan(aim.angle) * (SHEET.houseX - SHEET.hackX));
  ctx.strokeStyle = 'rgba(232,106,0,0.9)'; ctx.lineWidth = 3;
  ellipse(ctx, bx, by, 13, 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx, by - 20); ctx.lineTo(bx, by + 20); ctx.stroke();
}

function drawScoreboard(ctx, m, turn) {
  ctx.fillStyle = '#0b1a26'; ctx.fillRect(0, 0, 1280, 116);
  text(ctx, 'BUTTON & BROOM', 34, 34, 27, '#ffffff', 'left', '900');
  text(ctx, 'CURLING', 36, 66, 14, '#7fc4ea', 'left', '800');
  const endLabel = m.end > ENDS ? `EXTRA END ${m.end - ENDS}` : `END ${m.end} / ${ENDS}`;
  text(ctx, endLabel, 330, 36, 24, '#ffd94d', 'left', '900');
  text(ctx, `HAMMER: ${TEAMS[m.hammer].name} 🔨`, 330, 70, 16, '#cfe6f4', 'left', '800');
  // Team score blocks
  TEAMS.forEach((team, i) => {
    const x = 600 + i * 250;
    ctx.fillStyle = turn === i ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x, 14, 232, 88, 12); ctx.fill();
    ctx.strokeStyle = team.handle; ctx.lineWidth = turn === i ? 3.5 : 1.5; ctx.stroke();
    ctx.fillStyle = team.handle; ellipse(ctx, x + 26, 40, 13, 13); ctx.fill();
    text(ctx, team.name + (i === 0 ? ' (YOU)' : ' (AI)'), x + 48, 40, 19, '#ffffff', 'left', '900');
    text(ctx, String(m.score[i]), x + 204, 44, 44, '#ffffff', 'center', '900');
    // Stones remaining as pips
    const left = STONES_PER_END - m.thrown[i];
    for (let k = 0; k < STONES_PER_END; k++) {
      ctx.fillStyle = k < left ? team.handle : 'rgba(255,255,255,0.18)';
      ellipse(ctx, x + 24 + k * 22, 80, 8, 8); ctx.fill();
    }
    if (m.hammer === i) text(ctx, '🔨', x + 168, 80, 18, '#ffd94d', 'center');
  });
  // Per-end mini table
  let tx = 34;
  text(ctx, 'ENDS:', tx, 94, 13, '#7fc4ea', 'left', '800'); tx += 52;
  m.endScores.forEach((row, i) => {
    text(ctx, `${i + 1}:${row.red}-${row.yellow}`, tx, 94, 13, '#cfe6f4', 'left', '700');
    tx += 62;
  });
}

function drawBottomBar(ctx, view) {
  const m = view.match;
  ctx.fillStyle = '#0b1a26'; ctx.fillRect(0, 628, 1280, 92);
  if (view.aim && m.phase === 'aim' && view.turn === 0) {
    const { power, curl } = view.aim;
    text(ctx, `SHOT: ${shotLabel(power)}`, 36, 656, 20, '#ffd94d', 'left', '900');
    // Power bar
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(ctx, 36, 678, 420, 18, 9); ctx.fill();
    const pg = ctx.createLinearGradient(36, 0, 456, 0);
    pg.addColorStop(0, '#3fa7d6'); pg.addColorStop(0.6, '#ffd94d'); pg.addColorStop(1, '#d7263d');
    ctx.fillStyle = pg; roundRect(ctx, 36, 678, Math.max(18, 420 * power), 18, 9); ctx.fill();
    text(ctx, 'POWER', 470, 687, 14, '#cfe6f4', 'left', '800');
    // Curl dial
    const cx = 640;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 90, 687); ctx.lineTo(cx + 90, 687); ctx.stroke();
    ctx.fillStyle = '#ff8c1a'; ellipse(ctx, cx + curl * 90, 687, 11, 11); ctx.fill();
    text(ctx, '◀ CURL ▶', cx, 656, 15, '#cfe6f4', 'center', '800');
    text(ctx, 'Mouse / ←→ aim · W/S power · Q/E curl · SPACE or CLICK throw', 1244, 656, 15, '#9fc6dd', 'right', '700');
    text(ctx, 'Then sweep: hold mouse / SPACE and scrub!', 1244, 686, 15, '#ffb35c', 'right', '800');
  } else if (m.phase === 'sliding') {
    const pct = Math.round((view.sweeping ?? 0) * 100);
    text(ctx, view.turn === 0 ? 'YOUR STONE IS AWAY — SWEEP! Hold mouse / SPACE, scrub side to side' : 'YELLOW IS THROWING… watch the line', 36, 656, 19, '#ffd94d', 'left', '900');
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(ctx, 36, 678, 420, 18, 9); ctx.fill();
    ctx.fillStyle = '#ff8c1a'; roundRect(ctx, 36, 678, Math.max(4, 420 * (view.sweeping ?? 0)), 18, 9); ctx.fill();
    text(ctx, `SWEEP ${pct}%`, 470, 687, 14, '#ffb35c', 'left', '800');
    text(ctx, 'Sweeping = farther + straighter. No sweep = more curl.', 1244, 686, 15, '#9fc6dd', 'right', '700');
  } else {
    text(ctx, view.hint ?? '', 36, 672, 19, '#cfe6f4', 'left', '800');
  }
}

export function drawScene(ctx, view) {
  const m = view.match;
  drawSheet(ctx);
  // Delivered stone's bending trail under everything else.
  if (view.delivered?.trail) drawTrail(ctx, view.delivered.trail, 'rgba(232,106,0,A)');
  if (view.aim && m.phase === 'aim' && view.turn === 0) drawAim(ctx, view.aim);
  const standing = scoreEnd(m.stones);
  const counting = new Set(standing.counting.map((s) => s.id));
  for (const s of m.stones) {
    if (!s.live) continue;
    drawStone(ctx, s, { counting: counting.has(s.id), shot: standing.shot?.id === s.id });
  }
  // Aiming stone waiting in the hack.
  if (m.phase === 'aim') {
    drawStone(ctx, { x: SHEET.hackX, y: 0, team: view.turn, angle: view.aim ? view.aim.curl * 0.7 : 0 });
  }
  for (const p of view.particles ?? []) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ellipse(ctx, px(p.x), py(p.y), p.r, p.r); ctx.fill();
  }
  drawBrush(ctx, view.brush);
  drawScoreboard(ctx, m, view.turn);
  drawBottomBar(ctx, view);
  if (view.banner) {
    ctx.fillStyle = 'rgba(8,24,38,0.82)';
    roundRect(ctx, 290, 300, 700, 118, 16); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, view.banner.title, 640, 340, 34, '#ffffff', 'center', '900');
    text(ctx, view.banner.sub, 640, 382, 18, '#cfe6f4', 'center', '700');
  } else if (m.message) {
    ctx.fillStyle = 'rgba(8,24,38,0.72)';
    roundRect(ctx, 340, 132, 600, 36, 18); ctx.fill();
    text(ctx, m.message, 640, 150, 16, '#eaf5fc', 'center', '700');
  }
}
