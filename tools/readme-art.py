#!/usr/bin/env python3
"""Generate SOVRN README art: "Aurora over the loch". Text is converted to outlines.

Usage: python3 tools/readme-art.py BricolageGrotesque[opsz,wdth,wght].ttf assets
Font: Bricolage Grotesque (SIL Open Font License), from github.com/google/fonts.
"""
import math, random, sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

NIGHT, LOCH, GREEN, CYAN, HEATHER, FROST = '#0B1E33', '#071526', '#5CF2B4', '#7FD8F2', '#C98BD8', '#EAF3F8'
RIDGE = '#06111F'

_cache = {}
def face(wght, wdth, opsz):
    k = (wght, wdth, opsz)
    if k not in _cache:
        f = TTFont(FONT)
        _cache[k] = instancer.instantiateVariableFont(f, {'wght': wght, 'wdth': wdth, 'opsz': opsz})
    return _cache[k]

def kern_table(f):
    # simple pair kerning from GPOS is complex; rely on advances (fine for display)
    return None

def text(s, x, y, size, wght=500, wdth=100, opsz=14, fill=FROST, anchor='start', track=0, extra=''):
    f = face(wght, wdth, opsz)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm; hmtx = f['hmtx']
    sc = size / upm
    names = [cmap.get(ord(c), cmap.get(ord('?'))) for c in s]
    width = sum(hmtx[n][0] * sc + track for n in names) - track
    if anchor == 'middle': x -= width / 2
    elif anchor == 'end': x -= width
    pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
    cx = x
    for n in names:
        tp = TransformPen(pen, (sc, 0, 0, -sc, cx, y))
        gs[n].draw(tp)
        cx += hmtx[n][0] * sc + track
    d = pen.getCommands()
    return f'<path d="{d}" fill="{fill}" {extra}/>', width

def r(v): return f'{v:.1f}'.rstrip('0').rstrip('.')

def svg(w, h, body, style=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img">'
            f'<style>*{{transform-box:fill-box}}@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}{style}</style>{body}</svg>')

def save(name, s):
    open(os.path.join(OUT, name), 'w').write(s)
    print(name, len(s))

random.seed(7)

def ridge_path(w, base, amp, seed, top_y=None):
    rnd = random.Random(seed)
    pts = []
    n = 60
    h = [0.0] * (n + 1)
    # layered noise for a Highland ridge
    for oct_, a in ((3, 1.0), (7, .45), (17, .18), (41, .07)):
        ph = rnd.random() * 6.28
        for i in range(n + 1):
            h[i] += a * math.sin(i / n * oct_ * math.pi + ph)
    mn, mx = min(h), max(h)
    for i in range(n + 1):
        pts.append((i / n * w, base - (h[i] - mn) / (mx - mn) * amp))
    d = f'M0 {r(base+40)} ' + ' '.join(f'L{r(x)} {r(y)}' for x, y in pts) + f' L{w} {r(base+40)} Z'
    return d, pts

SHIELD = 'M100 8 184 38V108C184 160 150 196 100 214C50 196 16 160 16 108V38Z'
def shield(x, y, s, bars_anim=True, fill=FROST, barfill=NIGHT, cls='sb'):
    out = [f'<g transform="translate({r(x)} {r(y)}) scale({s})"><path d="{SHIELD}" fill="{fill}"/>']
    for i, (bx, by, bh) in enumerate(((40, 80, 48), (66, 62, 88), (92, 46, 124), (118, 62, 88), (144, 80, 48))):
        out.append(f'<rect class="{cls}" style="animation-delay:{-i*0.23:.2f}s" x="{bx}" y="{by}" width="16" height="{bh}" rx="8" fill="{barfill}"/>')
    out.append('</g>')
    return ''.join(out)

def aurora_defs(pfx):
    return (f'<linearGradient id="{pfx}cur" x1="0" y1="1" x2="0" y2="0">'
            f'<stop offset="0" stop-color="{GREEN}" stop-opacity=".95"/><stop offset=".35" stop-color="{GREEN}" stop-opacity=".45"/>'
            f'<stop offset=".7" stop-color="{CYAN}" stop-opacity=".18"/><stop offset="1" stop-color="{HEATHER}" stop-opacity="0"/></linearGradient>'
            f'<linearGradient id="{pfx}cur2" x1="0" y1="1" x2="0" y2="0">'
            f'<stop offset="0" stop-color="{HEATHER}" stop-opacity=".7"/><stop offset=".5" stop-color="{HEATHER}" stop-opacity=".25"/>'
            f'<stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></linearGradient>'
            f'<filter id="{pfx}blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>'
            f'<filter id="{pfx}soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>')

def curtain(w, base, amp, height, seed, grad, cls, extra=''):
    """A ribbon: wavy lower edge, upper edge 'height' above, drawn twice as wide for seamless drift."""
    rnd = random.Random(seed)
    ph1, ph2 = rnd.random() * 6, rnd.random() * 6
    W = w * 2
    lo, hi = [], []
    steps = 80
    for i in range(steps + 1):
        x = i / steps * W
        t = x / w * 2 * math.pi
        y = base + amp * math.sin(t + ph1) + amp * .4 * math.sin(2 * t + ph2)
        lo.append((x, y))
        hi.append((x, y - height * (0.75 + .25 * math.sin(3 * t + ph1))))
    d = f'M{r(lo[0][0])} {r(lo[0][1])} ' + ' '.join(f'L{r(x)} {r(y)}' for x, y in lo[1:])
    d += ' ' + ' '.join(f'L{r(x)} {r(y)}' for x, y in reversed(hi)) + ' Z'
    return f'<path class="{cls}" d="{d}" fill="url(#{grad})" {extra}/>', lo

def rays(lo, n, height, seed, cls, color=GREEN):
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        x, y = lo[int(i / n * (len(lo) - 1))]
        h = height * (.4 + rnd.random() * .7)
        out.append(f'<rect class="{cls}" style="animation-delay:{-rnd.random()*4:.2f}s;animation-duration:{2.5+rnd.random()*3:.2f}s" '
                   f'x="{r(x)}" y="{r(y-h)}" width="{r(1.2+rnd.random()*2.2)}" height="{r(h)}" fill="url(#ray)" opacity=".0"/>')
    return ''.join(out)

def stars(w, h, n, seed, maxy):
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        x, y = rnd.random() * w, rnd.random() * maxy
        rad = .5 + rnd.random() * 1.1
        tw = ' class="tw" style="animation-delay:-%.1fs"' % (rnd.random() * 5) if rnd.random() < .35 else ''
        out.append(f'<circle{tw} cx="{r(x)}" cy="{r(y)}" r="{r(rad)}" fill="{FROST}" opacity="{.25+rnd.random()*.55:.2f}"/>')
    return ''.join(out)

# ---------------------------------------------------------------- banner
def banner():
    W, H = 1200, 400
    HOR = 300
    defs = ('<defs>' + aurora_defs('a') +
            f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset=".75" stop-color="{NIGHT}"/><stop offset="1" stop-color="#123150"/></linearGradient>'
            f'<linearGradient id="loch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D2742"/><stop offset="1" stop-color="#030A14"/></linearGradient>'
            f'<linearGradient id="ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{GREEN}" stop-opacity=".9"/><stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></linearGradient>'
            f'<linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{GREEN}"/><stop offset="1" stop-color="{CYAN}" stop-opacity=".1"/></linearGradient>'
            f'<linearGradient id="fadeL" x1="0" x2="1"><stop offset="0" stop-color="#050D1A" stop-opacity=".85"/><stop offset=".55" stop-color="#050D1A" stop-opacity="0"/></linearGradient>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath>'
            '</defs>')
    c1, lo1 = curtain(W, 150, 26, 150, 3, 'acur', 'drift1', 'filter="url(#ablur)"')
    c2, lo2 = curtain(W, 120, 30, 110, 9, 'acur2', 'drift2', 'filter="url(#asoft)"')
    c3, lo3 = curtain(W, 175, 18, 90, 5, 'acur', 'drift3', 'filter="url(#asoft)" opacity=".7"')
    sky = (f'<g class="sway">'
           f'<g class="dw2">{c2}</g><g class="dw1">{c1}{rays(lo1, 140, 120, 2, "ray")}</g><g class="dw3">{c3}</g></g>')
    ridge_far, _ = ridge_path(W, HOR - 6, 105, 11)
    ridge_near, _ = ridge_path(W, HOR, 62, 4)
    # waveform in the loch: mirrored bars
    wf = []
    rnd = random.Random(21)
    n = 96
    for i in range(n):
        x = 30 + i * (W - 60) / (n - 1)
        env = .35 + .65 * math.exp(-((i / n - .62) ** 2) / .05)
        h = 8 + 52 * env * (.5 + rnd.random() * .5)
        wf.append(f'<rect class="wb" style="animation-delay:{-(i*0.071)%1.6:.2f}s;animation-duration:{1.2+rnd.random()*0.9:.2f}s" x="{r(x-1.6)}" y="{HOR+8}" width="3.2" height="{r(h)}" rx="1.6" fill="url(#wf)"/>')
    title, tw = text('SOVRN', 0, 0, 150, wght=800, wdth=75, opsz=96, fill=FROST, track=4)
    tag, _ = text('Your music. Your device. Your choice.', 0, 0, 23, wght=500, wdth=100, opsz=24, fill=FROST, extra='opacity=".82"')
    body = (f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#sky)"/>'
            + stars(W, H, 120, 1, HOR - 40) + sky +
            # reflection of the aurora in the loch
            f'<rect y="{HOR}" width="{W}" height="{H-HOR}" fill="url(#loch)"/>'
            f'<g opacity=".28" transform="translate(0 {2*HOR}) scale(1 -1)"><g class="sway">{c1.replace("drift1","drift1")}</g></g>'
            f'<path d="{ridge_far}" fill="#10294A"/>'
            f'<path d="{ridge_near}" fill="{RIDGE}"/>'
            f'<g opacity=".9">{"".join(wf)}</g>'
            f'<rect y="{HOR}" width="{W}" height="1" fill="{CYAN}" opacity=".35"/>'
            f'<rect width="{W}" height="{H}" fill="url(#fadeL)"/>'
            + shield(70, 64, .62, fill=FROST, barfill='#0B1E33') +
            f'<g transform="translate(212 186)">{title}</g>'
            f'<g transform="translate(216 232)">{tag}</g>'
            '</g>')
    style = ('.drift1{animation:dr 60s linear infinite}.drift2{animation:dr 90s linear infinite reverse}.drift3{animation:dr 45s linear infinite}'
             '@keyframes dr{from{transform:translateX(0)}to{transform:translateX(-50%)}}'
             '.sway{animation:sw 14s ease-in-out infinite alternate;transform-origin:50% 100%}@keyframes sw{from{transform:skewX(-4deg) scaleY(.96)}to{transform:skewX(4deg) scaleY(1.06)}}'
             '.ray{animation:rf 3s ease-in-out infinite}@keyframes rf{0%,100%{opacity:0}50%{opacity:.55}}'
             '.tw{animation:tw 4s ease-in-out infinite}@keyframes tw{50%{opacity:.1}}'
             '.wb{transform-origin:50% 0;animation:wb 1.6s ease-in-out infinite}@keyframes wb{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}'
             '.sb{transform-origin:50% 50%;animation:sbk 1.4s ease-in-out infinite}@keyframes sbk{0%,100%{transform:scaleY(.6)}50%{transform:scaleY(1)}}')
    save('banner.svg', svg(W, H, defs + body, style))

# ---------------------------------------------------------------- divider
def divider():
    W, H = 1200, 28
    body = (f'<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="{CYAN}" stop-opacity="0"/><stop offset=".5" stop-color="{GREEN}"/><stop offset="1" stop-color="{HEATHER}" stop-opacity="0"/></linearGradient>'
            f'<linearGradient id="base" x1="0" x2="1"><stop offset="0" stop-color="{CYAN}" stop-opacity="0"/><stop offset=".5" stop-color="{CYAN}" stop-opacity=".35"/><stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></linearGradient>'
            '<filter id="b" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="3"/></filter></defs>'
            f'<rect x="0" y="13.5" width="{W}" height="1" fill="url(#base)"/>'
            f'<g class="run"><rect x="0" y="12" width="260" height="4" rx="2" fill="url(#g)" filter="url(#b)"/><rect x="40" y="13.5" width="180" height="1" fill="url(#g)"/></g>')
    style = '.run{animation:run 7s cubic-bezier(.45,0,.55,1) infinite}@keyframes run{from{transform:translateX(-260px)}to{transform:translateX(1200px)}}'
    save('divider.svg', svg(W, H, body, style))

# ---------------------------------------------------------------- visualizers
def visualizers():
    W, H = 1200, 300
    n = 7; cw = W / n; cy = 128
    names = ['Wave', 'Black hole', 'Rings', 'Bars', 'Pulse', 'Tunnel', 'Helix']
    defs = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="{NIGHT}"/></linearGradient>'
            f'<linearGradient id="vb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{CYAN}"/><stop offset="1" stop-color="{GREEN}"/></linearGradient>'
            f'<radialGradient id="bh"><stop offset=".55" stop-color="#000"/><stop offset=".75" stop-color="{HEATHER}" stop-opacity=".5"/><stop offset="1" stop-color="{HEATHER}" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="ring" x1="0" x2="1"><stop offset="0" stop-color="{GREEN}"/><stop offset=".5" stop-color="{FROST}"/><stop offset="1" stop-color="{HEATHER}"/></linearGradient>'
            '<filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath></defs>')
    g = [f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#bg)"/>', stars(W, H, 50, 8, 230)]
    g.append(f'<rect y="232" width="{W}" height="{H-232}" fill="{LOCH}"/><rect y="232" width="{W}" height="1" fill="{CYAN}" opacity=".3"/>')
    for i in range(1, n):
        g.append(f'<rect x="{r(i*cw)}" y="40" width="1" height="170" fill="{FROST}" opacity=".06"/>')
    for i, nm in enumerate(names):
        x0 = i * cw + cw / 2
        p = [f'<g transform="translate({r(x0)} {cy})" filter="url(#gl)">']
        if nm == 'Wave':
            for k in range(13):
                x = -66 + k * 11
                p.append(f'<circle class="wv" style="animation-delay:{-k*0.12:.2f}s" cx="{x}" cy="0" r="3.2" fill="{GREEN if k%2 else CYAN}"/>')
        elif nm == 'Black hole':
            p.append(f'<circle r="62" fill="url(#bh)" class="bhp"/>')
            p.append(f'<g class="spin"><ellipse rx="70" ry="13" fill="none" stroke="url(#ring)" stroke-width="3.5" stroke-dasharray="70 30" opacity=".9"/></g>')
            p.append('<circle r="34" fill="#000"/>')
            p.append(f'<g class="spin2"><ellipse rx="70" ry="13" fill="none" stroke="url(#ring)" stroke-width="3.5" stroke-dasharray="70 30" opacity=".9" clip-path="none" transform="translate(0 0)"/></g>' if False else '')
        elif nm == 'Rings':
            for k in range(4):
                p.append(f'<circle class="rp" style="animation-delay:{-k*0.75:.2f}s" r="60" fill="none" stroke="url(#ring)" stroke-width="2.4"/>')
        elif nm == 'Bars':
            rnd = random.Random(5)
            for k in range(9):
                p.append(f'<rect class="bar" style="animation-delay:{-rnd.random()*1.2:.2f}s;animation-duration:{.7+rnd.random()*.6:.2f}s" x="{-58+k*13}" y="-55" width="8" height="110" rx="4" fill="url(#vb)"/>')
        elif nm == 'Pulse':
            p.append(f'<circle class="pl1" r="46" fill="none" stroke="{CYAN}" stroke-width="2" opacity=".5"/>')
            p.append(f'<circle class="pl2" r="14" fill="{GREEN}"/>')
            p.append(f'<circle r="28" fill="none" stroke="{FROST}" stroke-width="1.5" opacity=".4"/>')
        elif nm == 'Tunnel':
            for k in range(5):
                p.append(f'<rect class="tn" style="animation-delay:{-k*0.8:.2f}s" x="-50" y="-50" width="100" height="100" rx="6" fill="none" stroke="{[GREEN,CYAN,HEATHER,FROST,GREEN][k]}" stroke-width="1.8"/>')
        elif nm == 'Helix':
            for k in range(12):
                x = -66 + k * 12
                p.append(f'<circle class="hx" style="animation-delay:{-k*0.15:.2f}s" cx="{x}" cy="0" r="3.4" fill="{GREEN}"/>')
                p.append(f'<circle class="hx2" style="animation-delay:{-k*0.15:.2f}s" cx="{x}" cy="0" r="3.4" fill="{HEATHER}"/>')
        p.append('</g>')
        lab, _ = text(nm, x0, 270, 17, wght=600, opsz=18, fill=FROST, anchor='middle')
        g.append(''.join(p) + lab)
    g.append('</g>')
    style = ('.wv{animation:wv 2.4s ease-in-out infinite}@keyframes wv{0%,100%{transform:translateY(-26px)}50%{transform:translateY(26px)}}'
             '.spin{animation:sp 6s linear infinite;transform-origin:center}@keyframes sp{to{transform:rotate(360deg)}}'
             '.bhp{transform-origin:center;animation:bp 2s ease-in-out infinite}@keyframes bp{50%{transform:scale(1.12)}}'
             '.rp{transform-origin:center;animation:rp 3s linear infinite}@keyframes rp{from{transform:scale(.1);opacity:1}to{transform:scale(1.1);opacity:0}}'
             '.bar{transform-origin:50% 100%;animation:br 1s ease-in-out infinite}@keyframes br{0%,100%{transform:scaleY(.2)}50%{transform:scaleY(1)}}'
             '.pl1{transform-origin:center;animation:p1 1.2s ease-out infinite}@keyframes p1{from{transform:scale(.5);opacity:.9}to{transform:scale(1.4);opacity:0}}'
             '.pl2{transform-origin:center;animation:p2 1.2s ease-in-out infinite}@keyframes p2{0%,100%{transform:scale(1)}15%{transform:scale(1.7)}}'
             '.tn{transform-origin:center;animation:tn 4s linear infinite}@keyframes tn{from{transform:rotate(0) scale(.05);opacity:0}20%{opacity:1}to{transform:rotate(120deg) scale(1.2);opacity:0}}'
             '.hx{animation:hx 2.4s ease-in-out infinite}.hx2{animation:hx 2.4s ease-in-out infinite reverse}'
             '@keyframes hx{0%,100%{transform:translateY(-28px)}50%{transform:translateY(28px)}}')
    save('visualizers.svg', svg(W, H, defs + ''.join(g), style))

# ---------------------------------------------------------------- sources
def sources():
    W, H = 1200, 360
    srcs = ['YouTube Music', 'YouTube', 'SoundCloud', 'Deezer', 'Apple Music', 'Audius']
    defs = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="{NIGHT}"/></linearGradient>'
            f'<linearGradient id="ln" x1="0" x2="1"><stop offset="0" stop-color="{CYAN}" stop-opacity=".15"/><stop offset="1" stop-color="{GREEN}" stop-opacity=".6"/></linearGradient>'
            '<filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath></defs>')
    g = [f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#bg)"/>', stars(W, H, 40, 3, H)]
    # search pill
    px, py = 70, 150
    g.append(f'<rect x="{px}" y="{py}" width="330" height="60" rx="30" fill="{FROST}" opacity=".07" stroke="{FROST}" stroke-opacity=".25"/>')
    g.append(f'<circle cx="{px+34}" cy="{py+28}" r="9" fill="none" stroke="{FROST}" stroke-width="2.4" opacity=".8"/><line x1="{px+41}" y1="{py+35}" x2="{px+48}" y2="{py+42}" stroke="{FROST}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>')
    q, qw = text('songs that sound like rain', px + 62, py + 37, 19, wght=500, opsz=18, fill=FROST)
    g.append(q)
    g.append(f'<rect class="caret" x="{r(px+66+qw)}" y="{py+18}" width="2" height="24" fill="{GREEN}"/>')
    lab, _ = text('One search.', px, 112, 34, wght=800, wdth=75, opsz=48, fill=FROST)
    lab2, _ = text('Six sources answer at once.', px, 256, 19, wght=500, opsz=18, fill=FROST, extra='opacity=".7"')
    g += [lab, lab2]
    ox, oy = px + 330, py + 30
    for i, s in enumerate(srcs):
        ty = 50 + i * 52
        tx = 760
        d = f'M{ox} {oy} C{ox+170} {oy} {tx-200} {ty} {tx-24} {ty}'
        g.append(f'<path d="{d}" fill="none" stroke="url(#ln)" stroke-width="1.6"/>')
        g.append(f'<path class="pk" style="animation-delay:{i*0.45:.2f}s" d="{d}" fill="none" stroke="{GREEN}" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="6 100" filter="url(#gl)"/>')
        g.append(f'<circle class="dot" style="animation-delay:{i*0.45:.2f}s" cx="{tx-12}" cy="{ty}" r="5" fill="{GREEN}" filter="url(#gl)"/>')
        t, _ = text(s, tx + 6, ty + 7, 21, wght=600, opsz=24, fill=FROST, extra=f'class="sn" style="animation-delay:{i*0.45:.2f}s"')
        g.append(t)
    g.append('</g>')
    style = ('.pk{animation:pk 3.6s ease-in infinite;stroke-dashoffset:6}@keyframes pk{0%{stroke-dashoffset:6;opacity:1}35%{stroke-dashoffset:-100;opacity:1}36%,100%{opacity:0;stroke-dashoffset:-100}}'
             '.dot{transform-origin:center;animation:dt 3.6s ease-out infinite;opacity:.25}@keyframes dt{0%,33%{opacity:.25;transform:scale(1)}38%{opacity:1;transform:scale(1.6)}60%,100%{opacity:.25;transform:scale(1)}}'
             '.sn{animation:sn 3.6s ease-out infinite;opacity:.55}@keyframes sn{0%,33%{opacity:.55}38%,55%{opacity:1}75%,100%{opacity:.55}}'
             '.caret{animation:cr 1s steps(1) infinite}@keyframes cr{50%{opacity:0}}')
    save('sources.svg', svg(W, H, defs + ''.join(g), style))

# ---------------------------------------------------------------- lyrics
def lyrics():
    W, H = 1200, 400
    lines = ['the loch is still at half past two', 'a radio hums a song we knew',
             'no one is counting what we play', "it's ours to keep, it's ours to stay", 'so turn it up and let it ring']
    T = 12.0  # full loop seconds
    per = T / len(lines)
    defs = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="{NIGHT}"/></linearGradient>'
            f'<radialGradient id="aur" cx=".85" cy=".1" r=".8"><stop offset="0" stop-color="{GREEN}" stop-opacity=".25"/><stop offset=".5" stop-color="{HEATHER}" stop-opacity=".08"/><stop offset="1" stop-color="{NIGHT}" stop-opacity="0"/></radialGradient>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath>'
            f'<linearGradient id="fadeT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<mask id="m"><rect x="0" y="40" width="{W}" height="300" fill="url(#fadeT)"/></mask></defs>')
    g = [f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#aur)"/>']
    # cover + meta on left
    g.append(f'<rect x="70" y="120" width="160" height="160" rx="18" fill="{NIGHT}" stroke="{FROST}" stroke-opacity=".15"/>')
    rd, _ = ridge_path(160, 240, 50, 12)
    g.insert(0, f'<defs><clipPath id="cov"><rect x="0" y="120" width="160" height="160" rx="18"/></clipPath></defs>')
    g.append(f'<g transform="translate(70 0)" clip-path="url(#cov)"><rect y="120" width="160" height="160" fill="url(#aur)"/><path d="{rd}" fill="{RIDGE}"/></g>')
    t1, _ = text('Half Past Two', 70, 312, 18, wght=700, opsz=18)
    t2, _ = text('The Loch Radio', 70, 336, 15, wght=500, opsz=14, extra='opacity=".6"')
    g += [t1, t2]
    g.append(f'<rect x="70" y="352" width="160" height="3" rx="1.5" fill="{FROST}" opacity=".15"/><rect class="prog" x="70" y="352" width="160" height="3" rx="1.5" fill="{GREEN}"/>')
    # lyric lines scroll: group moves up one line per step
    lh = 62
    inner = []
    for i, ln in enumerate(lines + lines[:2]):
        k = i % len(lines)
        p, _ = text(ln, 300, 200 + i * lh, 38, wght=700, wdth=88, opsz=48, fill=FROST, extra=f'class="ln" style="animation-delay:{k*per - T:.2f}s"')
        inner.append(p)
    kf = []
    for i in range(len(lines) + 1):
        pct = i / len(lines) * 100
        kf.append(f'{max(0,pct-0.01) if i else 0:.2f}%{{transform:translateY({-i*lh}px)}}')
    # build stepwise keyframes with easing between
    steps = []
    for i in range(len(lines)):
        a = i / len(lines) * 100
        b = a + 100 / len(lines) * .82
        steps.append(f'{a:.2f}%,{b:.2f}%{{transform:translateY({-i*lh}px)}}')
    steps.append(f'100%{{transform:translateY({-len(lines)*lh}px)}}')
    g.append(f'<g mask="url(#m)"><g class="scr">{"".join(inner)}</g></g>')
    g.append('</g>')
    on = 100 / len(lines)
    style = (f'.scr{{animation:scr {T}s cubic-bezier(.6,0,.3,1) infinite}}@keyframes scr{{{"".join(steps)}}}'
             f'.ln{{opacity:.28;animation:ln {T}s infinite}}@keyframes ln{{0%{{opacity:1}}{on*.82:.2f}%{{opacity:1}}{on:.2f}%,100%{{opacity:.28}}}}'
             f'.prog{{transform-origin:0 50%;animation:pg {T}s linear infinite}}@keyframes pg{{from{{transform:scaleX(0)}}to{{transform:scaleX(1)}}}}')
    save('lyrics.svg', svg(W, H, defs + ''.join(g), style))

# ---------------------------------------------------------------- eq
def eq():
    W, H = 1200, 380
    bands = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k']
    presets = [('Flat', [0]*10), ('Bass boost', [9, 8, 6, 3, 0, -1, -1, 0, 0, 0]), ('Vocal', [-3, -2, -1, 2, 5, 6, 5, 2, 0, -1]),
               ('Treble', [0, 0, -1, -1, 0, 2, 4, 6, 8, 9]), ('Custom', [5, 3, -2, 1, 4, -1, 2, 5, 3, 6])]
    x0, x1, yc, sc = 140, 1060, 175, 9.5
    xs = [x0 + i * (x1 - x0) / 9 for i in range(10)]
    def curve(v):
        pts = [(xs[i], yc - v[i] * sc) for i in range(10)]
        d = f'M{r(x0-60)} {r(pts[0][1])} L{r(pts[0][0])} {r(pts[0][1])}'
        for i in range(9):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            mx = (ax + bx) / 2
            d += f' C{r(mx)} {r(ay)} {r(mx)} {r(by)} {r(bx)} {r(by)}'
        d += f' L{r(x1+60)} {r(pts[-1][1])}'
        return d
    T = 15.0
    n = len(presets)
    seq = presets + [presets[0]]
    kt = []
    for i in range(n):
        kt += [i / n, i / n + .7 / n]
    kt = kt + [1.0]
    def vals(fn):
        v = []
        for i in range(n):
            v += [fn(presets[i][1])] * 2
        v.append(fn(presets[0][1]))
        return ';'.join(v)
    ktimes = ';'.join(f'{t:.3f}' for t in kt)
    spl = ';'.join(['.5 0 .3 1'] * (len(kt) - 1))
    defs = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="{NIGHT}"/></linearGradient>'
            f'<linearGradient id="cv" x1="0" x2="1"><stop offset="0" stop-color="{CYAN}"/><stop offset=".55" stop-color="{GREEN}"/><stop offset="1" stop-color="{HEATHER}"/></linearGradient>'
            f'<linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{GREEN}" stop-opacity=".28"/><stop offset="1" stop-color="{GREEN}" stop-opacity="0"/></linearGradient>'
            '<filter id="gl" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath></defs>')
    g = [f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#bg)"/>']
    for db in (-10, -5, 0, 5, 10):
        y = yc - db * sc
        g.append(f'<rect x="{x0-60}" y="{r(y)}" width="{x1-x0+120}" height="1" fill="{FROST}" opacity="{.18 if db==0 else .06}"/>')
    for i, x in enumerate(xs):
        g.append(f'<rect x="{r(x-.5)}" y="{yc-105}" width="1" height="210" fill="{FROST}" opacity=".07"/>')
        t, _ = text(bands[i], x, 318, 15, wght=500, opsz=14, fill=FROST, anchor='middle', extra='opacity=".55"')
        g.append(t)
    hz, _ = text('Hz', x1 + 46, 318, 13, wght=500, opsz=12, fill=FROST, extra='opacity=".4"')
    g.append(hz)
    a = f'<animate attributeName="d" dur="{T}s" repeatCount="indefinite" calcMode="spline" keyTimes="{ktimes}" keySplines="{spl}" values="{vals(curve)}"/>'
    def fill_d(v):
        return curve(v) + f' L{x1+60} {yc+130} L{x0-60} {yc+130} Z'
    af = f'<animate attributeName="d" dur="{T}s" repeatCount="indefinite" calcMode="spline" keyTimes="{ktimes}" keySplines="{spl}" values="{vals(fill_d)}"/>'
    g.append(f'<path d="{fill_d(presets[0][1])}" fill="url(#fl)">{af}</path>')
    g.append(f'<path d="{curve(presets[0][1])}" fill="none" stroke="url(#cv)" stroke-width="3.5" stroke-linecap="round" filter="url(#gl)">{a}</path>')
    for i, x in enumerate(xs):
        cyv = vals(lambda v, i=i: r(yc - v[i] * sc))
        g.append(f'<circle cx="{r(x)}" cy="{yc}" r="7" fill="{NIGHT}" stroke="{FROST}" stroke-width="2.5"><animate attributeName="cy" dur="{T}s" repeatCount="indefinite" calcMode="spline" keyTimes="{ktimes}" keySplines="{spl}" values="{cyv}"/></circle>')
    # preset name crossfade
    for i, (nm, _) in enumerate(presets):
        t, _ = text(nm, 70, 56, 26, wght=800, wdth=80, opsz=36, fill=FROST)
        a0, a1 = i / n, (i + 1) / n
        kts = sorted(set([0, max(0, a0 - .001), a0, a1 - .02, a1, 1]))
        ov = []
        for k in kts:
            ov.append('1' if a0 <= k < a1 - .01 else '0')
        if i == 0:
            ov[-1] = '0'
        g.append(f'<g opacity="0">{t}<animate attributeName="opacity" dur="{T}s" repeatCount="indefinite" keyTimes="{";".join(f"{k:.3f}" for k in kts)}" values="{";".join(ov)}"/></g>')
    sub, _ = text('10-band equalizer. Eight presets and your own curve.', 1130, 56, 16, wght=500, opsz=14, fill=FROST, anchor='end', extra='opacity=".6"')
    g.append(sub)
    g.append('</g>')
    save('eq.svg', svg(W, H, defs + ''.join(g)))

# ---------------------------------------------------------------- features
def features():
    W, H = 1200, 300
    items = [('Six sources, one search', 'YouTube Music, YouTube, SoundCloud,\nDeezer, Apple Music and Audius.'),
             ('Lyrics that follow along', 'Synced line by line from five\nlyric services.'),
             ('A real equalizer', 'Ten bands, presets, speed\nand pitch.'),
             ('Seven visualizers', 'Each one moves with the bass\nof the song.'),
             ('Playlists and imports', 'Bring playlists over from\nSpotify and YouTube links.'),
             ('Stays on your computer', 'No account, no ads, nothing\nsent anywhere.')]
    defs = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="{NIGHT}"/></linearGradient>'
            f'<linearGradient id="hl" x1="0" x2="1"><stop offset="0" stop-color="{GREEN}"/><stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></linearGradient>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath></defs>')
    g = [f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#bg)"/>']
    icons = [
        f'<circle cx="11" cy="11" r="8" fill="none" stroke="{GREEN}" stroke-width="2.2"/><path d="M17 17l6 6" stroke="{GREEN}" stroke-width="2.2" stroke-linecap="round"/>',
        f'<path d="M2 6h20M2 13h14M2 20h18" stroke="{GREEN}" stroke-width="2.2" stroke-linecap="round"/>',
        f'<path d="M5 2v20M12 2v20M19 2v20" stroke="{FROST}" stroke-opacity=".35" stroke-width="2"/><circle cx="5" cy="15" r="3" fill="{GREEN}"/><circle cx="12" cy="7" r="3" fill="{GREEN}"/><circle cx="19" cy="12" r="3" fill="{GREEN}"/>',
        f'<path d="M1 12c3-8 5-8 8 0s5 8 8 0 4-6 6-2" fill="none" stroke="{GREEN}" stroke-width="2.2" stroke-linecap="round"/>',
        f'<path d="M2 5h13M2 11h13M2 17h8" stroke="{GREEN}" stroke-width="2.2" stroke-linecap="round"/><path d="M18 13v8M14 17h8" stroke="{CYAN}" stroke-width="2.2" stroke-linecap="round"/>',
        f'<g transform="translate(-2 -1) scale(.115)">' f'<path d="{SHIELD}" fill="none" stroke="{GREEN}" stroke-width="18"/></g>',
    ]
    cols, colw = 3, 1060 / 3
    for i, (t, d) in enumerate(items):
        cx, cy = 70 + (i % cols) * colw, 60 + (i // cols) * 120
        g.append(f'<g transform="translate({r(cx)} {cy})">{icons[i]}</g>')
        tt, _ = text(t, cx + 40, cy + 19, 21, wght=700, opsz=24)
        g.append(tt)
        for j, ln in enumerate(d.split('\n')):
            dd, _ = text(ln, cx + 40, cy + 47 + j * 22, 16, wght=400, opsz=14, extra='opacity=".62"')
            g.append(dd)
    g.append(f'<rect x="70" y="160" width="1060" height="1" fill="{FROST}" opacity=".08"/>')
    g.append('</g>')
    save('features.svg', svg(W, H, defs + ''.join(g)))

# ---------------------------------------------------------------- footer
def footer():
    W, H = 1200, 190
    HOR = 120
    defs = ('<defs>' + aurora_defs('f') +
            f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050D1A"/><stop offset="1" stop-color="#123150"/></linearGradient>'
            f'<linearGradient id="loch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D2742"/><stop offset="1" stop-color="#030A14"/></linearGradient>'
            f'<clipPath id="card"><rect width="{W}" height="{H}" rx="22"/></clipPath></defs>')
    c1, _ = curtain(W, 70, 14, 70, 13, 'fcur', 'drift1', 'filter="url(#fblur)" opacity=".8"')
    rd, _ = ridge_path(W, HOR, 34, 23)
    t, _ = text('Made in Scotland', 600, 168, 20, wght=700, opsz=24, anchor='middle')
    t2, _ = text('Your music. Your device. Your choice.', 600, 92, 16, wght=500, opsz=14, anchor='middle', extra='opacity=".75"')
    body = (f'<g clip-path="url(#card)"><rect width="{W}" height="{H}" fill="url(#sky)"/>' + stars(W, H, 50, 4, HOR - 20) +
            f'{c1}<rect y="{HOR}" width="{W}" height="{H-HOR}" fill="url(#loch)"/><path d="{rd}" fill="{RIDGE}"/>'
            f'<rect y="{HOR}" width="{W}" height="1" fill="{CYAN}" opacity=".3"/>' + t2 + t + '</g>')
    style = ('.drift1{animation:dr 60s linear infinite}@keyframes dr{from{transform:translateX(0)}to{transform:translateX(-50%)}}'
             '.tw{animation:tw 4s ease-in-out infinite}@keyframes tw{50%{opacity:.1}}')
    save('footer.svg', svg(W, H, defs + body, style))

# visualizers and equalizer are real recordings of the app now (assets/visualizers/*.webp, assets/equalizer.webp)
banner(); divider(); sources(); lyrics(); features(); footer()
