# 한국식 그림: 일월오봉도(해 · 달 · 다섯 봉우리 · 물결) + 금문교 → assets/img/obong.svg
# 글꼴: Noto Serif KR Black(OFL)에서 제목 · 낙관에 쓰는 글자만 → assets/fonts/gw-serif.woff2
import os, math, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1920, 1024
o = []
a = o.append
a('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" preserveAspectRatio="xMidYMax slice">' % (W, H))
a('''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset=".55" stop-color="#fdf1e4"/><stop offset="1" stop-color="#fbdcc8"/></linearGradient>
<linearGradient id="p1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f3f6b"/><stop offset=".55" stop-color="#2a6f78"/><stop offset="1" stop-color="#5f9a78"/></linearGradient>
<linearGradient id="p2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d5a86"/><stop offset=".6" stop-color="#3d8580"/><stop offset="1" stop-color="#7cb08a"/></linearGradient>
<linearGradient id="p3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d7fa3"/><stop offset=".7" stop-color="#6ba59a"/><stop offset="1" stop-color="#a5c9a4"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b5d8c"/><stop offset="1" stop-color="#173a5e"/></linearGradient>
<pattern id="wv" width="84" height="34" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff" stroke-width="2.4">
<path d="M0 34A42 34 0 0 1 84 34" fill="#2b5d8c"/><path d="M13 34A29 24 0 0 1 71 34" opacity=".75"/><path d="M26 34A16 14 0 0 1 58 34" opacity=".55"/></g></pattern>
<pattern id="wv2" width="84" height="34" patternUnits="userSpaceOnUse" patternTransform="translate(42 17)"><g fill="none" stroke="#fff" stroke-width="2.4">
<path d="M0 34A42 34 0 0 1 84 34" fill="#234f79"/><path d="M13 34A29 24 0 0 1 71 34" opacity=".75"/><path d="M26 34A16 14 0 0 1 58 34" opacity=".55"/></g></pattern>
</defs>''')
a('<rect width="%d" height="%d" fill="url(#sky)"/>' % (W, H))


def peak(cx, top, w, base, grad):
    h = base - top
    def shape(k):  # k: 1 바깥선, 작을수록 안쪽 주름
        ww, t = w * k, top + h * (1 - k) * .75
        hh = base - t
        return ('M%.0f %.0f C%.0f %.0f %.0f %.0f %.0f %.0f C%.0f %.0f %.0f %.0f %.0f %.0f C%.0f %.0f %.0f %.0f %.0f %.0f C%.0f %.0f %.0f %.0f %.0f %.0f'
                % (cx - ww / 2, base,
                   cx - ww * .40, base - hh * .25, cx - ww * .30, base - hh * .55, cx - ww * .20, base - hh * .82,
                   cx - ww * .15, base - hh * .96, cx - ww * .07, t, cx, t,
                   cx + ww * .07, t, cx + ww * .15, base - hh * .96, cx + ww * .20, base - hh * .82,
                   cx + ww * .30, base - hh * .55, cx + ww * .40, base - hh * .25, cx + ww / 2, base))
    a('<path d="%sZ" fill="url(#%s)"/>' % (shape(1), grad))
    for i, k in enumerate((.82, .64, .46)):
        a('<path d="%s" fill="none" stroke="#fff" stroke-width="%.1f" opacity="%.2f"/>' % (shape(k), 3 - i * .5, .34 - i * .06))


def cloud(x, y, s, op=.95):
    a('<g transform="translate(%d %d) scale(%.2f)" fill="#fff" opacity="%.2f"><path d="M0 40 Q-34 40 -34 18 Q-34 -4 -10 -4 Q-4 -30 26 -30 Q54 -30 60 -8 Q74 -20 94 -12 Q112 -4 108 14 Q134 14 134 30 Q134 40 118 40Z"/><path d="M14 22a14 14 0 1 1 14 12M72 22a12 12 0 1 1 12 10" fill="none" stroke="#f3b59b" stroke-width="3" stroke-linecap="round"/></g>' % (x, y, s, op))


SUN, MOON = (1180, 150, 66), (1818, 150, 58)
a('<circle cx="%d" cy="%d" r="%d" fill="#d8391f"/>' % SUN)
a('<circle cx="%d" cy="%d" r="%d" fill="#fff" stroke="#e9d9c4" stroke-width="3"/>' % MOON)
B = 940
for p in [(150, 790, 520, B, 'p3'), (560, 760, 460, B, 'p3'), (930, 700, 520, B, 'p3')]: peak(*p)
for p in [(1180, 520, 560, B, 'p2'), (1790, 500, 560, B, 'p2'), (1490, 330, 640, B, 'p1')]: peak(*p)
cloud(1010, 560, 1.0); cloud(1640, 640, 1.1); cloud(330, 800, .8, .9); cloud(700, 730, .7, .9)

# 금문교
OR, DK = '#e4502a', '#b93a19'
deck, t1, t2, top = 868, 330, 900, 690
a('<g stroke-linecap="round">')
def cable(x1, y1, x2, y2, sag):
    pts = []
    for i in range(41):
        t = i / 40; x = x1 + (x2 - x1) * t; y = y1 + (y2 - y1) * t + sag * 4 * t * (1 - t); pts.append((x, y))
    a('<polyline points="%s" fill="none" stroke="%s" stroke-width="6"/>' % (' '.join('%.0f,%.0f' % p for p in pts), OR))
    for x, y in pts[2:-2:2]:
        a('<path d="M%.0f %.0fV%d" stroke="%s" stroke-width="2.2" opacity=".85"/>' % (x, y, deck, OR))
cable(t1, top + 10, t2, top + 10, 150); cable(-60, deck - 20, t1, top + 10, 34); cable(t2, top + 10, 1290, deck - 8, 34)
a('<path d="M-20 %d H1300" stroke="%s" stroke-width="13"/><path d="M-20 %d H1300" stroke="%s" stroke-width="4"/>' % (deck + 6, OR, deck + 15, DK))
for t in (t1, t2):
    for dx in (-19, 13):
        a('<rect x="%d" y="%d" width="9" height="%d" fill="%s"/>' % (t + dx, top, 1000 - top, OR))
    for y in (top + 2, top + 52, top + 102, top + 150):
        a('<rect x="%d" y="%d" width="41" height="11" fill="%s"/>' % (t - 19, y, OR))
    a('<rect x="%d" y="940" width="76" height="60" rx="8" fill="%s"/>' % (t - 38, DK))
a('</g>')

# 물결
a('<rect y="936" width="%d" height="90" fill="url(#sea)"/>' % W)
a('<rect y="918" width="%d" height="34" fill="url(#wv)" transform="translate(0 0)"/>' % W)
for i, (y, p) in enumerate([(918, 'wv'), (935, 'wv2'), (952, 'wv'), (969, 'wv2'), (986, 'wv'), (1003, 'wv2')]):
    a('<g transform="translate(0 %d)"><rect width="%d" height="34" fill="url(#%s)"/></g>' % (y, W, p))

# 소나무
def pine(x, y, s, flip=1):
    a('<g transform="translate(%d %d) scale(%.2f %.2f)"><path d="M0 0 C-10 -60 16 -90 2 -150 C-6 -190 14 -210 10 -240" fill="none" stroke="#a5492c" stroke-width="15" stroke-linecap="round"/><path d="M4 -110 C30 -120 46 -130 58 -150 M4 -160 C-20 -170 -34 -180 -42 -196" fill="none" stroke="#a5492c" stroke-width="9" stroke-linecap="round"/>' % (x, y, s * flip, s))
    for cx, cy, rx in [(10, -250, 62), (64, -160, 48), (-50, -206, 46)]:
        a('<path d="M%d %d q%d -42 %d 0z" fill="#2f6b4f"/><path d="M%d %d q%d -24 %d 0" fill="none" stroke="#8cc09a" stroke-width="3"/>' % (cx - rx, cy + 12, rx, rx * 2, cx - rx * .6, cy + 6, rx * .6, rx * 1.2))
    a('</g>')
pine(1850, 948, 1.05, -1); pine(1760, 950, .72)
a('</svg>')
open(R + '/assets/img/obong.svg', 'w').write('\n'.join(o))
print('obong.svg', len('\n'.join(o)))

TEXT = 'K-네컷,이제 세계로.케이QR 한 장으로어디서나인생미국첫무대는샌프란시스코실리콘밸리0123456789·'
src = os.path.expanduser('~/Library/Fonts/NotoSerifKR-Black.otf')
if os.path.exists(src):
    try:
        from fontTools import subset
        subset.main([src, '--text=' + TEXT, '--flavor=woff2', '--output-file=' + R + '/assets/fonts/gw-serif.woff2'])
        print('gw-serif.woff2', os.path.getsize(R + '/assets/fonts/gw-serif.woff2'))
    except ImportError:
        print('fontTools 없음: 글꼴은 그대로 둠')


# 낙관: 네 칸(=네컷)에 케 · 이 · 네 · 컷 → assets/img/seal.svg (글자는 윤곽선이라 글꼴 없이도 보임)
def seal():
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.boundsPen import BoundsPen
    f = TTFont(src); gs, cm = f.getGlyphSet(), f.getBestCmap()
    p = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M14 5 Q60 1 104 5 T188 6 Q197 8 196 22 Q199 70 195 104 T196 184 Q194 196 180 195 Q130 199 96 195 T18 196 Q5 195 6 180 Q2 140 5 98 T5 20 Q5 7 14 5Z" fill="#d8391f"/>']
    for i, ch in enumerate('케이네컷'):
        x, y = 17 + (i % 2) * 86, 17 + (i // 2) * 86
        p.append('<rect x="%d" y="%d" width="80" height="80" rx="5" fill="none" stroke="#fff" stroke-width="4"/>' % (x, y))
        g = gs[cm[ord(ch)]]; b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds
        s = 58 / max(x1 - x0, y1 - y0); q = SVGPathPen(gs, lambda v: '%g' % round(v)); g.draw(q)
        p.append('<path transform="translate(%.2f %.2f) scale(%.4f %.4f)" fill="#fff" d="%s"/>' % (x + 40 - (x0 + x1) / 2 * s, y + 40 + (y0 + y1) / 2 * s, s, -s, q.getCommands()))
    p.append('</svg>')
    open(R + '/assets/img/seal.svg', 'w').write(''.join(p)); print('seal.svg')


# 문창살(소슬빗꽃살) 무늬 → assets/img/lattice.svg (어두운 판에 옅게 까는 용도)
def lattice():
    pet = ''.join('<ellipse cx="40" cy="27" rx="5" ry="10" transform="rotate(%d 40 40)"/>' % a for a in range(0, 360, 60))
    open(R + '/assets/img/lattice.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><g fill="none" stroke="#fff" stroke-width="1.6"><path d="M0 0L80 80M80 0L0 80M0 40H80"/>%s</g></svg>' % pet)
    print('lattice.svg')


lattice()
if os.path.exists(src):
    seal()
