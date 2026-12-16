# 지도 SVG 만들기: Natural Earth(공개 도메인) 지형 → 베이 지역 상세 동선 지도 · 샌프란시스코 확대 · 표지용 미국 지도
# 사용: python3 tools/make_maps.py <natural-earth geojson 폴더>
#   필요한 파일: ne_10m_land.geojson, ne_50m_admin_1_states_provinces.geojson
#   (https://github.com/nvkelso/natural-earth-vector/tree/master/geojson)
# 결과: tools/out/bay.svg(덱 9쪽에 끼워 넣는 조각) · tools/out/sf.svg · assets/img/usa-map.svg
import json, math, sys, os

GEO = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.dirname(HERE)


def load(name):
    with open(os.path.join(GEO, name)) as f:
        return json.load(f)


def polys(geom):
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    return []


def clip_ring(ring, x0, y0, x1, y1):
    # Sutherland–Hodgman (경위도 상자에 자르기)
    def clip(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ia, ib = inside(a), inside(b)
            if ib:
                if not ia: out.append(inter(a, b))
                out.append(b)
            elif ia:
                out.append(inter(a, b))
        return out
    def ix(x):
        return lambda a, b: (x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))
    def iy(y):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y)
    p = [tuple(c[:2]) for c in ring]
    for inside, inter in [(lambda q: q[0] >= x0, ix(x0)), (lambda q: q[0] <= x1, ix(x1)),
                          (lambda q: q[1] >= y0, iy(y0)), (lambda q: q[1] <= y1, iy(y1))]:
        if not p: break
        p = clip(p, inside, inter)
    return p


class Merc:
    def __init__(self, lon0, lon1, lat0, lat1, W):
        self.lon0, self.lat1 = lon0, lat1
        self.k = W / ((lon1 - lon0) * math.cos(math.radians((lat0 + lat1) / 2)))
        self.c = math.cos(math.radians((lat0 + lat1) / 2))
        self.W = W
        self.H = (lat1 - lat0) * self.k
    def __call__(self, lon, lat):
        return ((lon - self.lon0) * self.c * self.k, (self.lat1 - lat) * self.k)


def path_of(rings, P, prec=1):
    d = []
    for r in rings:
        if len(r) < 3: continue
        pts = [P(*q) for q in r]
        s = 'M' + ' L'.join('%.*f,%.*f' % (prec, x, prec, y) for x, y in pts) + 'Z'
        d.append(s)
    return ''.join(d)


# ---------------------------------------------------------------- 장소 · 동선
PLACES = {
    # id: (이름, lat, lon, 상태)   상태: ok 섭외 확정 · pend 섭외 중 · field 현장 검증 · base 숙소/공항 · visit 견학
    'sfo':   ('SFO 공항', 37.6213, -122.3790, 'base'),
    'hotel': ('숙소 · Union Square', 37.7880, -122.4075, 'base'),
    'jtown': ('Japantown · LIFE4CUTS', 37.7853, -122.4295, 'field'),
    'pier':  ("Pier 39 · Fisherman's Wharf", 37.8087, -122.4098, 'field'),
    'kic':   ('KIC 실리콘밸리 · KOTRA 무역관', 37.3950, -121.9455, 'ok'),
    'sjsu':  ('SJSU · San Jose', 37.3352, -121.8811, 'field'),
    'hmart': ('LIFE4CUTS H Mart San Jose', 37.2990, -121.9900, 'pend'),
    'stan':  ('Stanford 캠퍼스', 37.4275, -122.1697, 'field'),
    'chm':   ('Computer History Museum', 37.4143, -122.0774, 'visit'),
    'meta':  ('Meta (Menlo Park)', 37.4848, -122.1484, 'ok'),
    'pnp':   ('Plug and Play (Sunnyvale)', 37.3866, -122.0137, 'pend'),
    'kg':    ('Bay Area K Group (Santa Clara)', 37.3541, -121.9552, 'pend'),
    'vf':    ('Valley Fair · Santana Row', 37.3245, -121.9466, 'field'),
    'sky':   ('UC Berkeley · SkyDeck', 37.8700, -122.2650, 'field'),
}
DAYS = {
    1: ['sfo', 'hotel'],
    2: ['hotel', 'kic', 'sjsu', 'hmart', 'hotel'],
    3: ['hotel', 'stan', 'chm', 'meta', 'hotel'],
    4: ['hotel', 'jtown', 'hotel'],
    5: ['hotel', 'pier', 'hotel'],
    6: ['hotel', 'pnp', 'kg', 'vf', 'hotel'],
    7: ['hotel', 'sky', 'hotel'],
    8: ['hotel', 'sfo'],
}
CALTRAIN = [(37.7766, -122.3947), (37.7573, -122.3924), (37.7097, -122.4014), (37.6575, -122.4056), (37.6311, -122.4120),
            (37.6003, -122.3867), (37.5795, -122.3450), (37.5680, -122.3237), (37.5375, -122.2973), (37.5207, -122.2758),
            (37.5076, -122.2600), (37.4854, -122.2317), (37.4545, -122.1823), (37.4434, -122.1650), (37.4292, -122.1420),
            (37.4072, -122.1074), (37.3946, -122.0760), (37.3784, -122.0308), (37.3705, -121.9972), (37.3532, -121.9366),
            (37.3297, -121.9026)]
BART_E = [(37.7844, -122.4079), (37.7894, -122.4013), (37.7929, -122.3970), (37.8048, -122.2951), (37.8037, -122.2716),
          (37.8083, -122.2687), (37.8290, -122.2671), (37.8529, -122.2700), (37.8700, -122.2681)]
BART_S = [(37.7844, -122.4079), (37.7796, -122.4139), (37.7650, -122.4196), (37.7522, -122.4186), (37.7330, -122.4338),
          (37.7215, -122.4474), (37.7063, -122.4690), (37.6847, -122.4662), (37.6642, -122.4440), (37.6380, -122.4163),
          (37.6159, -122.3924)]

land = load('ne_10m_land.geojson')


def land_paths(P, box):
    x0, y0, x1, y1 = box
    rings = []
    for f in land['features']:
        for poly in polys(f['geometry']):
            ring = poly[0]
            xs = [c[0] for c in ring]; ys = [c[1] for c in ring]
            if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1: continue
            r = clip_ring(ring, x0 - .05, y0 - .05, x1 + .05, y1 + .05)
            if len(r) > 2: rings.append(r)
    return path_of(rings, P)


def curve(a, b, bend=.18):
    (x1, y1), (x2, y2) = a, b
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    dx, dy = x2 - x1, y2 - y1
    return 'M%.1f,%.1f Q%.1f,%.1f %.1f,%.1f' % (x1, y1, mx - dy * bend, my + dx * bend, x2, y2)


# ---------------------------------------------------------------- 1) 베이 지역
LON0, LON1, LAT0, LAT1 = -122.62, -121.70, 37.24, 37.93
P = Merc(LON0, LON1, LAT0, LAT1, 1000)
W, H = P.W, P.H
o = []
o.append('<svg class="bay-svg" viewBox="0 0 %d %d" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="샌프란시스코 · 실리콘밸리 탐방 동선 지도">' % (W, H))
o.append('<defs><pattern id="bayDots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#9fc3db" opacity=".45"/></pattern>'
         '<marker id="mArr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="context-stroke"/></marker></defs>')
o.append('<rect class="water" width="%d" height="%d"/>' % (W, H))
o.append('<rect width="%d" height="%d" fill="url(#bayDots)"/>' % (W, H))
o.append('<path class="land" d="%s"/>' % land_paths(P, (LON0, LAT0, LON1, LAT1)))
# 위도 · 경도 눈금
for lat in [37.3, 37.4, 37.5, 37.6, 37.7, 37.8, 37.9]:
    y = P(LON0, lat)[1]
    o.append('<path class="grat" d="M0,%.1f H%.1f"/><text class="gratt" x="6" y="%.1f">%.1f°N</text>' % (y, W, y - 4, lat))
for lon in [-122.5, -122.3, -122.1, -121.9]:
    x = P(lon, LAT0)[0]
    o.append('<path class="grat" d="M%.1f,0 V%.1f"/><text class="gratt" x="%.1f" y="%.1f">%.1f°W</text>' % (x, H, x + 4, H - 8, -lon))
# 물 · 도시 이름
def lab(txt, lat, lon, cls):
    x, y = P(lon, lat)
    o.append('<text class="%s" x="%.1f" y="%.1f">%s</text>' % (cls, x, y, txt))
lab('Pacific Ocean', 37.36, -122.585, 'sea')
lab('San Francisco Bay', 37.60, -122.30, 'bayname')
for t, la, lo in [('San Francisco', 37.752, -122.505), ('Oakland', 37.795, -122.235), ('Berkeley', 37.885, -122.235),
                  ('Daly City', 37.690, -122.49), ('San Mateo', 37.555, -122.36), ('Redwood City', 37.488, -122.30),
                  ('Palo Alto', 37.452, -122.215), ('Milpitas', 37.43, -121.90), ('Fremont', 37.55, -121.99),
                  ('Half Moon Bay', 37.47, -122.47), ('Hayward', 37.665, -122.115)]:
    lab(t, la, lo, 'city')
# 철도
def line(pts, cls, name):
    d = 'M' + ' L'.join('%.1f,%.1f' % P(lo, la) for la, lo in pts)
    o.append('<path class="rail %s" d="%s"/>' % (cls, d))
line(CALTRAIN, 'caltrain', 'Caltrain'); line(BART_E, 'bart', 'BART'); line(BART_S, 'bart', 'BART')
x, y = P(-122.235, 37.47); o.append('<text class="railt ct" x="%.1f" y="%.1f" transform="rotate(38 %.1f %.1f)">Caltrain</text>' % (x, y, x, y))
x, y = P(-122.335, 37.812); o.append('<text class="railt bt" x="%.1f" y="%.1f" transform="rotate(-8 %.1f %.1f)">BART</text>' % (x, y, x, y))
# 동선: 시내 → 실리콘밸리는 Caltrain, 버클리는 BART, 공항은 BART를 따라 그리고(일차마다 옆으로 조금씩 비켜서), 역에서 장소까지는 곡선
def offset(pts, off):
    out = []
    for i, (x, y) in enumerate(pts):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
        out.append((x - dy / L * off, y + dx / L * off))
    return out
def poly(pts):
    return 'M' + ' L'.join('%.1f,%.1f' % p for p in pts)
CT = [P(lo, la) for la, lo in CALTRAIN]; BE = [P(lo, la) for la, lo in BART_E]; BS = [P(lo, la) for la, lo in BART_S]
def pl(k): return P(PLACES[k][2], PLACES[k][1])
HOTEL = pl('hotel')
LEGS = {
    1: [('line', BS[::-1], 0), ('curve', ['hotel'])],
    2: [('line', CT[:20], 7), ('curve', ['kic', 'sjsu', 'hmart'])],
    3: [('line', CT[:14], 0), ('curve', ['stan', 'chm', 'meta'])],
    6: [('line', CT[:18], -7), ('curve', ['pnp', 'kg', 'vf'])],
    7: [('line', BE, 0), ('curve', ['sky'])],
    8: [('line', BS, 6), ('curve', ['sfo'])],
}
o.append('<g class="routes">')
for d, legs in LEGS.items():
    dd = ''; last = None
    for kind, a, off in [(l[0], l[1], l[2] if len(l) > 2 else 0) for l in legs]:
        if kind == 'line':
            pts = offset(a, off)
            if d != 1: dd += curve(HOTEL, pts[0], .1)
            dd += poly(pts); last = pts[-1]
        else:
            pts = [last] + [pl(k) for k in a]
            dd += ''.join(curve(pts[i], pts[i + 1], .16 if i % 2 == 0 else -.16) for i in range(len(pts) - 1))
    o.append('<path class="route d%d" data-day="%d" d="%s" marker-end="url(#mArr)"/>' % (d, d, dd))
o.append('</g>')
# 샌프란시스코 확대 범위 표시
SF = (-122.475, -122.375, 37.762, 37.818)
ax, ay = P(SF[0], SF[3]); bx, by = P(SF[1], SF[2])
o.append('<rect class="sfbox" x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="6"/>' % (ax, ay, bx - ax, by - ay))
o.append('<text class="sfboxt" x="%.1f" y="%.1f">시내 확대 ▸</text>' % (ax, ay - 8))
# 장소 표시 (시내 장소는 확대 지도에서)
o.append('<g class="stops">')
LABEL_POS = {'sfo': (14, 6, 'start'), 'kic': (16, -10, 'start'), 'sjsu': (14, 8, 'start'), 'hmart': (-14, 22, 'end'),
             'stan': (-14, 8, 'end'), 'chm': (0, -16, 'middle'), 'meta': (14, -10, 'start'), 'pnp': (-14, 24, 'end'),
             'kg': (-14, 26, 'end'), 'vf': (14, 22, 'start'), 'sky': (14, 6, 'start')}
for k, (name, la, lo, st) in PLACES.items():
    if k in ('hotel', 'jtown', 'pier'): continue
    x, y = P(lo, la)
    days = ' '.join('d%d' % d for d, s in DAYS.items() if k in s)
    dx, dy, an = LABEL_POS.get(k, (14, 6, 'start'))
    o.append('<g class="stop %s %s" data-stop="%s"><circle class="halo" cx="%.1f" cy="%.1f" r="17"/><circle class="pin" cx="%.1f" cy="%.1f" r="9"/>'
             '<text class="sl" x="%.1f" y="%.1f" text-anchor="%s">%s</text></g>' % (st, days, k, x, y, x, y, x + dx, y + dy, an, name))
# 숙소(시내)
x, y = P(-122.4075, 37.788)
o.append('<g class="stop base hotel d1 d2 d3 d4 d5 d6 d7 d8"><circle class="halo" cx="%.1f" cy="%.1f" r="19"/><rect class="home" x="%.1f" y="%.1f" width="22" height="22" rx="6"/><text class="hm" x="%.1f" y="%.1f">⌂</text></g>' % (x, y, x - 11, y - 11, x, y + 7))
o.append('</g>')
# 방위 · 축척
sx, sy = W - 190, H - 40
km10 = 10 / (111.32 * P.c) * P.c * P.k  # 10km in px (경도 방향)
km10 = 10 / 111.32 * P.k
o.append('<g class="scale"><path d="M%.1f,%.1f h%.1f" /><path d="M%.1f,%.1f v-8 M%.1f,%.1f v-8"/><text x="%.1f" y="%.1f">10 km</text></g>' % (sx, sy, km10, sx, sy, sx + km10, sy, sx + km10 / 2, sy - 12))
o.append('<g class="north" transform="translate(%d,60)"><path d="M0,-26 L10,8 L0,2 L-10,8Z"/><text y="28">N</text></g>' % (W - 50))
o.append('</svg>')
open(os.path.join(OUT, 'bay.svg'), 'w').write('\n'.join(o))
print('bay', W, H)

# ---------------------------------------------------------------- 2) 샌프란시스코 시내 확대
Q = Merc(SF[0], SF[1], SF[2], SF[3], 640)
o = ['<svg class="sf-svg" preserveAspectRatio="xMidYMid slice" viewBox="0 0 %d %d" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="샌프란시스코 시내 확대">' % (Q.W, Q.H)]
o.append('<rect class="water" width="%d" height="%d"/>' % (Q.W, Q.H))
o.append('<path class="land" d="%s"/>' % land_paths(Q, (SF[0], SF[2], SF[1], SF[3])))
# 시내 주요 길(대략): Market St · Van Ness · Geary · The Embarcadero
STREETS = {
    'Market St': [(37.7946, -122.3950), (37.7700, -122.4270), (37.7625, -122.4350)],
    'Geary Blvd': [(37.7875, -122.4040), (37.7840, -122.4320), (37.7810, -122.4600)],
    'Van Ness Ave': [(37.8050, -122.4250), (37.7750, -122.4190)],
    'The Embarcadero': [(37.8085, -122.4100), (37.7990, -122.3975), (37.7800, -122.3880)],
    'Columbus Ave': [(37.7955, -122.4040), (37.8055, -122.4170)],
}
for n, pts in STREETS.items():
    d = 'M' + ' L'.join('%.1f,%.1f' % Q(lo, la) for la, lo in pts)
    o.append('<path class="street" d="%s"/>' % d)
for t, la, lo, rot in [('Market St', 37.7745, -122.4205, 40), ('Geary Blvd', 37.7838, -122.448, -3), ('Van Ness', 37.799, -122.4245, 84),
                       ('Embarcadero', 37.7975, -122.3985, 55)]:
    x, y = Q(lo, la); o.append('<text class="streett" x="%.1f" y="%.1f" transform="rotate(%d %.1f %.1f)">%s</text>' % (x, y, rot, x, y, t))
for t, la, lo in [('Golden Gate Park →', 37.7700, -122.4720), ('Presidio', 37.7990, -122.4650), ('Chinatown', 37.7945, -122.4085)]:
    x, y = Q(lo, la); o.append('<text class="city sm" x="%.1f" y="%.1f">%s</text>' % (x, y, t))
x, y = Q(-122.462, 37.8125); o.append('<text class="bayname sm" x="%.1f" y="%.1f">San Francisco Bay</text>' % (x, y))
line_pts = BART_S[:3] + []
d = 'M' + ' L'.join('%.1f,%.1f' % Q(lo, la) for la, lo in BART_E[:3]); o.append('<path class="rail bart" d="%s"/>' % d)
d = 'M' + ' L'.join('%.1f,%.1f' % Q(lo, la) for la, lo in BART_S[:3]); o.append('<path class="rail bart" d="%s"/>' % d)
x, y = Q(-122.3947, 37.7766); o.append('<circle class="cstn" cx="%.1f" cy="%.1f" r="6"/><text class="stnt" x="%.1f" y="%.1f" text-anchor="end">Caltrain 4th &amp; King</text>' % (x, y, x - 14, y + 26))

SFR = {4: ['hotel', 'jtown', 'hotel'], 5: ['hotel', 'pier', 'hotel']}
o.append('<g class="routes">')
for d, seq in SFR.items():
    pts = [Q(PLACES[k][2], PLACES[k][1]) for k in seq]
    segs = ''.join(curve(pts[i], pts[i + 1], .18 if i % 2 == 0 else -.18) for i in range(len(pts) - 1))
    if segs: o.append('<path class="route d%d" data-day="%d" d="%s" marker-end="url(#mArr2)"/>' % (d, d, segs))
for d, pts, off in [(1, BART_S[:6][::-1], 0), (8, BART_S[:6], 8), (7, BART_E[:3], 0), (2, [(37.788, -122.4075), (37.7766, -122.3947), (37.7573, -122.3924)], 0), (3, [(37.788, -122.4075), (37.7766, -122.3947), (37.7573, -122.3924)], 7), (6, [(37.788, -122.4075), (37.7766, -122.3947), (37.7573, -122.3924)], -7)]:
    q = offset([Q(lo, la) for la, lo in pts], off)
    o.append('<path class="route d%d" data-day="%d" d="%s"/>' % (d, d, poly(q)))
o.append('</g><defs><marker id="mArr2" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="context-stroke"/></marker></defs>')
SFPOS = {'jtown': (0, -26, 'middle'), 'pier': (-16, 30, 'end')}
o.append('<g class="stops">')
for k in ['jtown', 'pier']:
    name, la, lo, st = PLACES[k]
    x, y = Q(lo, la)
    days = ' '.join('d%d' % d for d, s in DAYS.items() if k in s)
    dx, dy, an = SFPOS[k]
    o.append('<g class="stop %s %s"><circle class="halo" cx="%.1f" cy="%.1f" r="17"/><circle class="pin" cx="%.1f" cy="%.1f" r="9"/><text class="sl" x="%.1f" y="%.1f" text-anchor="%s">%s</text></g>' % (st, days, x, y, x, y, x + dx, y + dy, an, name))
x, y = Q(-122.4075, 37.788)
o.append('<g class="stop base hotel d1 d2 d3 d4 d5 d6 d7 d8"><circle class="halo" cx="%.1f" cy="%.1f" r="20"/><rect class="home" x="%.1f" y="%.1f" width="24" height="24" rx="6"/><text class="hm" x="%.1f" y="%.1f">⌂</text><text class="sl" x="%.1f" y="%.1f">숙소 · Union Square</text></g>' % (x, y, x - 12, y - 12, x, y + 8, x + 22, y + 40))
o.append('</g></svg>')
open(os.path.join(OUT, 'sf.svg'), 'w').write('\n'.join(o))
print('sf', Q.W, Q.H)

# ---------------------------------------------------------------- 3) 표지용 미국 지도 (Albers 등적 원추)
st = load('ne_50m_admin_1_states_provinces.geojson')
lat1, lat2, la0, lo0 = map(math.radians, (29.5, 45.5, 37.5, -96))
n = (math.sin(lat1) + math.sin(lat2)) / 2
C = math.cos(lat1) ** 2 + 2 * n * math.sin(lat1)
r0 = math.sqrt(C - 2 * n * math.sin(la0)) / n
def alb(lon, lat):
    lon, lat = math.radians(lon), math.radians(lat)
    r = math.sqrt(C - 2 * n * math.sin(lat)) / n
    th = n * (lon - lo0)
    return r * math.sin(th), r0 - r * math.cos(th)
S = 1600 / 1.0
feats = [f for f in st['features'] if f['properties'].get('adm0_a3') == 'USA' and f['properties'].get('postal') not in ('AK', 'HI')]
allp = [alb(*c[:2]) for f in feats for poly in polys(f['geometry']) for c in poly[0]]
minx = min(p[0] for p in allp); maxx = max(p[0] for p in allp); miny = min(p[1] for p in allp); maxy = max(p[1] for p in allp)
UW = 1600; sc = UW / (maxx - minx); UH = (maxy - miny) * sc
def U(lon, lat):
    x, y = alb(lon, lat)
    return (x - minx) * sc, (maxy - y) * sc
o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 %d %d">' % (UW + 40, UH + 40)]
o.append('<g fill="#fff" stroke="#e6c3b5" stroke-width="1.2" stroke-linejoin="round">')
for f in feats:
    rings = [poly[0] for poly in polys(f['geometry'])]
    o.append('<path d="%s"/>' % path_of(rings, U, 1))
o.append('</g>')
# 도시 점
for t, la, lo in [('Seattle', 47.61, -122.33), ('Los Angeles', 34.05, -118.24), ('New York', 40.71, -74.0), ('Chicago', 41.88, -87.63), ('Austin', 30.27, -97.74)]:
    x, y = U(lo, la)
    o.append('<circle cx="%.1f" cy="%.1f" r="5" fill="#e3c4b6"/>' % (x, y))
x, y = U(-122.42, 37.77)
print('usa SF at', round(x), round(y), 'size', UW, round(UH))
o.append('</svg>')
open(os.path.join(ROOT, 'assets/img/usa-map.svg'), 'w').write('\n'.join(o))
json.dump({'sf': [x + 20, y + 20], 'w': UW + 40, 'h': UH + 40}, open(os.path.join(OUT, 'usa.json'), 'w'))
