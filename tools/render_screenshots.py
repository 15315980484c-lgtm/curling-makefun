#!/usr/bin/env python3
"""Render screenshots from real simulated game states (tools/scene-data.mjs).

No headless browser is available in this environment, so this mirrors
game/src/render.js (same layout constants, colours and scoreboard) with PIL,
drawing the exact stone positions / trails / scores the physics produced.
"""
import json, math, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = __file__.rsplit('/tools/', 1)[0]
X0, SX, CY, SY, SR = 64, 11.45, 400, 18.5, 15
px = lambda x: X0 + x * SX
py = lambda y: CY + y * SY
TEAMS = [('#d7263d', '#8f1626', '#ff6b7a', 'RED'), ('#f2b705', '#a87c00', '#ffd94d', 'YELLOW')]
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font = lambda size, bold=True: ImageFont.truetype(BOLD if bold else REG, size)

def text(d, s, x, y, size, color, align='left', bold=True):
    f = font(size, bold)
    w = d.textlength(s, font=f)
    if align == 'center': x -= w / 2
    elif align == 'right': x -= w
    d.text((x, y - size / 2 - 2), s, font=f, fill=color)

def ellipse(d, x, y, rx, ry, **kw):
    d.ellipse([x - rx, y - ry, x + rx, y + ry], **kw)

def rrect(d, box, r, **kw):
    d.rounded_rectangle(box, radius=r, **kw)

def sheet(d):
    d.rectangle([0, 0, 1280, 720], fill='#10222e')
    rrect(d, [28, 186, 1252, 614], 18, fill='#e8f3fa')
    seed = 1234567
    for _ in range(900):
        seed = (seed * 1103515245 + 12345) % 2147483648; rx = seed / 2147483648
        seed = (seed * 1103515245 + 12345) % 2147483648; ry = seed / 2147483648
        seed = (seed * 1103515245 + 12345) % 2147483648; rr = 0.7 + seed / 2147483648 * 1.5
        ellipse(d, px(rx * 100), py((ry - 0.5) * 16.4), rr, rr, fill='#c3d9e8')
    for r, col in zip([6, 4, 2, 0.75], ['#2e6fb7', '#f4f9fc', '#d7263d', '#f4f9fc']):
        ellipse(d, px(84), py(0), r * SX, r * SY, fill=col, outline='#9db8cc', width=2)
    for x in range(0, 100, 2):  # centre dashed line
        d.line([px(x), py(0), px(x + 1), py(0)], fill='#8fb0c8', width=2)
    for x, col, w in [(24, '#e88a97', 5), (68, '#d7263d', 7), (84, '#7d9db5', 3), (92, '#5b7d99', 4)]:
        d.line([px(x), py(-8), px(x), py(8)], fill=col, width=w)
    for sgn in (-1, 1):
        d.line([px(-2), py(sgn * 8), px(102), py(sgn * 8)], fill='#2e6fb7', width=4)
    rrect(d, [px(8) - 22, py(0) - 26, px(8) - 12, py(0) - 8], 3, fill='#33424f')
    rrect(d, [px(8) - 22, py(0) + 8, px(8) - 12, py(0) + 26], 3, fill='#33424f')
    text(d, 'HOG LINE', px(68), py(-8) - 16, 13, '#b01e30', 'center')
    text(d, 'BACK LINE', px(92), py(8) + 17, 12, '#40607c', 'center')
    text(d, 'THE HOUSE', px(84), py(-8) - 16, 13, '#24507e', 'center')

def stone(d, s, counting=False, shot=False):
    x, y = px(s['x']), py(s['y'])
    handle, dark, light, _ = TEAMS[s['team']]
    ellipse(d, x + 3, y + 5, SR, SR * 0.92, fill='#b9cfdf')
    if counting: ellipse(d, x, y, SR + 5, SR + 5, outline='#ffd23c', width=4)
    ellipse(d, x, y, SR, SR, fill='#aeb9c2', outline='#46525e', width=2)
    ellipse(d, x, y, SR * 0.72, SR * 0.72, fill='#39434c')
    ellipse(d, x, y, SR * 0.62, SR * 0.62, fill='#c7d0d8')
    a = s.get('angle', 0)
    dx, dy = math.cos(a) * SR * 0.62, math.sin(a) * SR * 0.62
    d.line([x - dx, y - dy, x + dx, y + dy], fill=dark, width=8)
    d.line([x - dx, y - dy - 1, x + dx, y + dy - 1], fill=handle, width=5)
    ellipse(d, x + dx * 0.72, y + dy * 0.72, 3.4, 3.4, fill=light)
    if shot: text(d, '*', x, y - SR - 10, 22, '#e8a400', 'center')

def trail(d, pts):
    if not pts or len(pts) < 2: return
    for i in range(1, len(pts)):
        t = i / len(pts)
        col = (244, 150, 70)
        w = int(2 + 5 * t)
        d.line([px(pts[i-1]['x']), py(pts[i-1]['y']), px(pts[i]['x']), py(pts[i]['y'])],
               fill=col, width=w)

def brush(d, b):
    if not b or not b.get('visible'): return
    for p in b.get('streaks', []):
        ellipse(d, px(p['x']), py(p['y']), 11, 4.5, fill='#ffffff')
    x, y = px(b['x']), py(b['y'])
    d.line([x + 6, y - 4, x + 58, y - 64], fill='#7a4a21', width=6)
    rrect(d, [x - 17, y - 8, x + 17, y + 8], 5, fill='#ff8c1a' if b.get('active') else '#c96a12')
    for i in range(-13, 14, 5):
        d.rectangle([x + i, y + 3, x + i + 2.6, y + 10], fill='#ffe2c4')
    if b.get('active'): text(d, 'SWEEP!', x, y - 34, 16, '#e86a00', 'center')

def scoreboard(d, m, turn):
    d.rectangle([0, 0, 1280, 116], fill='#0b1a26')
    text(d, 'BUTTON & BROOM', 34, 34, 27, '#ffffff')
    text(d, 'CURLING', 36, 66, 14, '#7fc4ea')
    text(d, f"END {m['end']} / 4", 330, 36, 24, '#ffd94d')
    text(d, f"HAMMER: {TEAMS[m['hammer']][3]}", 330, 70, 16, '#cfe6f4')
    for i, (handle, dark, light, name) in enumerate(TEAMS):
        x = 600 + i * 250
        rrect(d, [x, 14, x + 232, 102], 12, fill='#1d2f3d' if turn == i else '#12242f',
              outline=handle, width=4 if turn == i else 2)
        ellipse(d, x + 26, 40, 13, 13, fill=handle)
        text(d, name + (' (YOU)' if i == 0 else ' (AI)'), x + 48, 40, 19, '#ffffff')
        text(d, str(m['score'][i]), x + 204, 44, 44, '#ffffff', 'center')
        left = 6 - m['thrown'][i]
        for k in range(6):
            ellipse(d, x + 24 + k * 22, 80, 8, 8, fill=handle if k < left else '#33505f')
        if m['hammer'] == i: text(d, 'HAMMER', x + 196, 80, 11, '#ffd94d', 'center')
    tx = 34
    text(d, 'ENDS:', tx, 94, 13, '#7fc4ea'); tx += 52
    for i, row in enumerate(m['endScores']):
        text(d, f"{i+1}:{row['red']}-{row['yellow']}", tx, 94, 13, '#cfe6f4'); tx += 62

def bottom(d, sc):
    m = sc['match']
    d.rectangle([0, 628, 1280, 720], fill='#0b1a26')
    if sc.get('aim') and m['phase'] == 'aim':
        power, curl = sc['aim']['power'], sc['aim']['curl']
        label = 'GUARD' if power < 0.5 else 'DRAW' if power < 0.74 else 'HIT & ROLL' if power < 0.85 else 'TAKEOUT'
        text(d, f'SHOT: {label}', 36, 656, 20, '#ffd94d')
        rrect(d, [36, 678, 456, 696], 9, fill='#27465c')
        rrect(d, [36, 678, 36 + max(18, 420 * power), 696], 9, fill='#ffd94d')
        text(d, 'POWER', 470, 687, 14, '#cfe6f4')
        cx = 640
        d.line([cx - 90, 687, cx + 90, 687], fill='#5b7d99', width=3)
        ellipse(d, cx + curl * 90, 687, 11, 11, fill='#ff8c1a')
        text(d, '< CURL >', cx, 656, 15, '#cfe6f4', 'center')
        text(d, 'Mouse / arrows aim - W/S power - Q/E curl - SPACE or CLICK throw', 1244, 656, 15, '#9fc6dd', 'right')
        text(d, 'Then sweep: hold mouse / SPACE and scrub!', 1244, 686, 15, '#ffb35c', 'right')
    elif m['phase'] == 'sliding':
        pct = round(sc.get('sweeping', 0) * 100)
        text(d, 'YOUR STONE IS AWAY - SWEEP! Hold mouse / SPACE, scrub side to side', 36, 656, 19, '#ffd94d')
        rrect(d, [36, 678, 456, 696], 9, fill='#27465c')
        rrect(d, [36, 678, 36 + max(4, 420 * sc.get('sweeping', 0)), 696], 9, fill='#ff8c1a')
        text(d, f'SWEEP {pct}%', 470, 687, 14, '#ffb35c')
        text(d, 'Sweeping = farther + straighter. No sweep = more curl.', 1244, 686, 15, '#9fc6dd', 'right')
    else:
        text(d, 'Press SPACE or click to start the next end.', 36, 672, 19, '#cfe6f4')

def render(sc):
    img = Image.new('RGB', (1280, 720), '#10222e')
    d = ImageDraw.Draw(img)
    sheet(d)
    trail(d, sc.get('trail'))
    if sc.get('aim'):
        pts = sc['aim']['preview']['pts']
        for i, p in enumerate(pts[1:], 1):
            ellipse(d, px(p['x']), py(p['y']), 3.6, 3.6, fill='#0f5aa0')
        stop = sc['aim']['preview']['stop']
        sx, sy = px(stop['x']), py(stop['y'])
        d.line([sx - 9, sy - 9, sx + 9, sy + 9], fill='#0f5aa0', width=3)
        d.line([sx + 9, sy - 9, sx - 9, sy + 9], fill='#0f5aa0', width=3)
        bx = px(84); by = py(math.tan(sc['aim']['angle']) * 76)
        ellipse(d, bx, by, 13, 13, outline='#e86a00', width=3)
        d.line([bx, by - 20, bx, by + 20], fill='#e86a00', width=3)
    # counting stones
    inhouse = sorted([s for s in sc['stones'] if math.hypot(s['x'] - 84, s['y']) <= 6.58],
                     key=lambda s: math.hypot(s['x'] - 84, s['y']))
    counting = set()
    if inhouse:
        team = inhouse[0]['team']
        opp = next((s for s in inhouse if s['team'] != team), None)
        limit = math.hypot(opp['x'] - 84, opp['y']) if opp else 1e9
        counting = {id(s) for s in inhouse if s['team'] == team and math.hypot(s['x'] - 84, s['y']) < limit}
    for s in sc['stones']:
        stone(d, s, counting=id(s) in counting, shot=bool(inhouse) and s is inhouse[0])
    if sc['match']['phase'] == 'aim':
        stone(d, {'x': 8, 'y': 0, 'team': sc['turn'], 'angle': sc['aim']['curl'] * 0.7 if sc.get('aim') else 0})
    brush(d, sc.get('brush'))
    scoreboard(d, sc['match'], sc['turn'])
    bottom(d, sc)
    if sc.get('banner'):
        rrect(d, [290, 300, 990, 418], 16, fill='#081826', outline='#ffd94d', width=3)
        text(d, sc['banner']['title'], 640, 340, 34, '#ffffff', 'center')
        text(d, sc['banner']['sub'], 640, 382, 18, '#cfe6f4', 'center')
    elif sc['match'].get('message'):
        rrect(d, [340, 132, 940, 168], 18, fill='#16303f')
        text(d, sc['match']['message'], 640, 150, 16, '#eaf5fc', 'center')
    return img

scenes = json.loads(subprocess.check_output(['node', f'{ROOT}/tools/scene-data.mjs']))
names = ['1-aim-draw.png', '2-sweeping.png', '3-end-scored.png', '4-takeout.png']
for sc, name in zip(scenes, names):
    img = render(sc)
    img.save(f'{ROOT}/screenshots/{name}', optimize=True)
    print(name, img.size)
