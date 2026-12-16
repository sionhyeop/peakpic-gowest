# 개체 목록(deck.json) → 편집 가능한 파워포인트. 사용: python build.py <추출 폴더> <out.pptx> [보정.json]
import copy, hashlib, json, math, os, re, subprocess, sys, urllib.parse
from lxml import etree
from PIL import Image
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn
X, OUTF = sys.argv[1], sys.argv[2]
FIX = json.load(open(sys.argv[3])) if len(sys.argv) > 3 and os.path.exists(sys.argv[3]) else {}
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MED = X + '/media'; os.makedirs(MED, exist_ok=True)
deck = json.load(open(X + '/deck.json'))
PX = 6350
E = lambda v: int(round(v * PX))
NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
esc = lambda s: re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', str(s)).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

LK = lambda d: d['part'] + ('|dark' if d['dark'] else '') + ('|map' if d['id'] == 'route-map' else '')  # 쪽이 쓰는 레이아웃

# ---------- 테마 ----------
THEME = {'dk1': '111111', 'lt1': 'FFFFFF', 'dk2': '17324F', 'lt2': 'F5F5F4', 'accent1': 'F4511E', 'accent2': 'D8391F', 'accent3': 'E3A72F', 'accent4': '2F9E44', 'accent5': '1C7ED6', 'accent6': '7048E8', 'hlink': 'D9400C', 'folHlink': '6F6F6F'}
SCH = {v: {'dk1': 'tx1', 'lt1': 'bg1', 'dk2': 'tx2', 'lt2': 'bg2'}.get(k, k) for k, v in THEME.items() if 'link' not in k.lower()}
def clr(c):
    h = '%02X%02X%02X' % tuple(int(round(v)) for v in c[:3]); al = '' if c[3] >= .996 else '<a:alpha val="%d"/>' % round(c[3] * 100000)
    return ('<a:schemeClr val="%s">%s</a:schemeClr>' % (SCH[h], al)) if h in SCH else '<a:srgbClr val="%s">%s</a:srgbClr>' % (h, al)
solid = lambda c: '<a:solidFill>%s</a:solidFill>' % clr(c)
def gradx(g):
    ang = (g['ang'] - 90) % 360
    return '<a:gradFill rotWithShape="1"><a:gsLst>%s</a:gsLst><a:lin ang="%d" scaled="0"/></a:gradFill>' % (''.join('<a:gs pos="%d">%s</a:gs>' % (round(p * 1000), clr(c)) for p, c in sorted(g['stops'], key=lambda z: z[0])), round(ang * 60000))

# ---------- 도형 모양 ----------
def geom(r, w, h):
    r = r or [0, 0, 0, 0]; m = min(w, h) or 1
    if max(r) < .6: return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
    if max(r) - min(r) < 1.2:
        if abs(w - h) < 1.5 and r[0] >= m / 2 - .6: return '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>'
        return '<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val %d"/></a:avLst></a:prstGeom>' % min(50000, round(r[0] / m * 100000))
    if abs(r[0] - r[1]) < 1.2 and abs(r[2] - r[3]) < 1.2:
        return '<a:prstGeom prst="round2SameRect"><a:avLst><a:gd name="adj1" fmla="val %d"/><a:gd name="adj2" fmla="val %d"/></a:avLst></a:prstGeom>' % (round(r[0] / m * 100000), round(r[2] / m * 100000))
    W, H = E(w), E(h); a, b, c, d = [E(v) for v in r]
    def arc(v, st): return '<a:arcTo wR="%d" hR="%d" stAng="%d" swAng="5400000"/>' % (v, v, st) if v else ''
    L = lambda x, y: '<a:lnTo><a:pt x="%d" y="%d"/></a:lnTo>' % (x, y)
    return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="%d" h="%d"><a:moveTo><a:pt x="0" y="%d"/></a:moveTo>%s%s%s%s%s%s%s<a:close/></a:path></a:pathLst></a:custGeom>' % (W, H, a, arc(a, 10800000), L(W - b, 0), arc(b, 16200000), L(W, H - c), arc(c, 0), L(d, H), arc(d, 5400000))
def xfrm(x, y, w, h, rot=0, tag='a'):
    return '<%s:xfrm%s><a:off x="%d" y="%d"/><a:ext cx="%d" cy="%d"/></%s:xfrm>' % (tag, ' rot="%d"' % round((rot % 360) * 60000) if abs(rot) > .05 else '', E(x), E(y), max(E(w), 0), max(E(h), 0), tag)
def shadow(sh):
    s = [z for z in sh or [] if not z['inset'] and z['b'] > 0]
    if not s: return ''
    s = max(s, key=lambda z: z['b'] * z['c'][3]); dist = math.hypot(s['x'], s['y']); ang = math.degrees(math.atan2(s['y'], s['x'])) % 360
    return '<a:effectLst><a:outerShdw blurRad="%d" dist="%d" dir="%d" algn="ctr" rotWithShape="0">%s</a:outerShdw></a:effectLst>' % (E(s['b']), E(dist), round(ang * 60000), clr(s['c']))
def line(b):
    if not b: return '<a:ln><a:noFill/></a:ln>'
    return '<a:ln w="%d">%s%s</a:ln>' % (E(b['w']), solid(b['c']), {'dashed': '<a:prstDash val="dash"/>', 'dotted': '<a:prstDash val="sysDot"/>'}.get(b.get('s'), ''))

# ---------- 글 ----------
FAM = {400: ('Pretendard', 0), 500: ('Pretendard Medium', 0), 600: ('Pretendard SemiBold', 0), 700: ('Pretendard', 1), 800: ('Pretendard ExtraBold', 0), 900: ('Pretendard Black', 0)}
def rpr(s, k=1, tag='a:rPr', extra=''):
    fam, b = ('Noto Serif KR Black', 0) if s['fam'] == 'GW Serif' else FAM[min(FAM, key=lambda w: abs(w - s['w']))]
    lt, ea = {'Pretendard': ('+mn-lt', '+mn-ea'), 'Pretendard ExtraBold': ('+mj-lt', '+mj-ea')}.get(fam, (fam, fam)); d = s.get('d')
    at = ' lang="ko-KR" altLang="en-US" sz="%d" b="%d" i="%d"' % (round(s['fs'] * k * 50), b, s['i'])
    if d: at += ' u="sng"' if 'underline' in d['l'] else ' strike="sngStrike"' if 'through' in d['l'] else ''
    if abs(s['ls']) > .01: at += ' spc="%d"' % round(s['ls'] * k * 50)
    uf = '<a:uFill>%s</a:uFill>' % solid(d['c']) if d and 'underline' in d['l'] and d['c'] else ''
    return '<%s%s dirty="0">%s%s<a:latin typeface="%s"/><a:ea typeface="%s"/><a:cs typeface="%s"/>%s</%s>' % (tag, at, solid(s['c']), uf, lt, ea, lt, extra, tag)
BASE = .768
def spw():  # 글꼴의 띄어쓰기 폭(em)
    from fontTools.ttLib import TTFont
    o = {}
    for w, n in {400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'}.items():
        f = TTFont(os.path.expanduser('~/Library/Fonts/Pretendard-%s.ttf' % n), lazy=True); o[w] = f['hmtx'][f.getBestCmap()[32]][0] / f['head'].unitsPerEm
    return o
SPW = spw()
def lhof(it):
    L = it['lines']
    return (L[-1]['base'] - L[0]['base']) / (len(L) - 1) if len(L) > 1 else it['lh']
def para(it, k=1, bef=0, al=None):
    L, lh = it['lines'], lhof(it); b = it.get('bullet'); pp = ''
    at = ' algn="%s"' % (al or it['al'])
    if b:
        ind = (L[0]['x0'] - b['x']) * k; at += ' marL="%d" indent="-%d"' % (E(ind), E(ind)); q = b['d'] / L[0]['fs'] if b.get('d') else 0; ch, sz = ('●', q / .43) if q >= .42 else ('•', min(1.1, q / .248)) if q else (b['ch'], 1)
        pp = '<a:buClr>%s</a:buClr><a:buSzPct val="%d"/><a:buFont typeface="Arial"/><a:buChar char="%s"/>' % (clr(b['c']), round(sz * 100000), esc(ch))
    else: at += ' marL="0" indent="0"'; pp = '<a:buNone/>'
    o = '<a:p><a:pPr%s><a:lnSpc><a:spcPts val="%d"/></a:lnSpc><a:spcBef><a:spcPts val="%d"/></a:spcBef>%s</a:pPr>' % (at, round(lh * k * 50), max(0, round(bef * 50)), pp)
    for i, l in enumerate(L):
        if i: o += '<a:br>%s</a:br>' % rpr(l['runs'][0]['s'], k)
        for r in l['runs']:
            st = dict(r['s'], ls=r['gap'] - SPW.get(r['s']['w'], .23) * r['s']['fs'], d=None) if r.get('gap') else r['s']
            o += '<a:r>%s<a:t>%s</a:t></a:r>' % (rpr(st, k), esc(r['text']))
    return o + '</a:p>'
def tbox(items):  # 글 묶음의 자리(회전 전 좌표): x, y, w, h
    f, l = items[0], items[-1]; lh0 = lhof(f); y = f['lines'][0]['base'] - BASE * lh0; h = l['lines'][-1]['base'] + (1 - BASE) * lhof(l) - y
    x0 = min(q['x0'] for t in items for q in t['lines']); x1 = max(q['x1'] for t in items for q in t['lines'])
    if f.get('bullet'): x0 = min([t['bullet']['x'] for t in items if t.get('bullet')] + [x0])
    if f['al'] == 'ctr': c = (f['bx'] + f['bw'] / 2) if f['tag'] != 'svgtext' else (x0 + x1) / 2; c = c if abs(c - (x0 + x1) / 2) < 6 else (x0 + x1) / 2; w = x1 - x0 + 8; x0 = c - w / 2
    elif f['al'] == 'r': w = x1 - x0 + 8; x0 = x1 - w
    else: w = x1 - x0 + 6
    return x0, y, w, h
def body(items, k=1, ins=(0, 0, 0, 0), anchor='t', vert=False):
    ps, prev = '', None
    for it in items:
        bef = 0
        if prev is not None: bef = (it['lines'][0]['base'] - BASE * lhof(it)) - (prev['lines'][-1]['base'] + (1 - BASE) * lhof(prev))
        ps += para(it, k, bef * k); prev = it
    return '<p:txBody><a:bodyPr wrap="none" lIns="%d" tIns="%d" rIns="%d" bIns="%d" anchor="%s"%s rtlCol="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>%s</p:txBody>' % (tuple(E(v) for v in ins) + (anchor, ' vert="vert"' if vert else '', ps))
plain = lambda items: ' '.join(''.join(r['text'] for r in l['runs']) for t in items for l in t['lines'])

# ---------- 그림 ----------
def bleed(f):  # 투명한 화소에 이웃 색을 채워 둔다(파워포인트가 줄여 그릴 때 검은 테가 생기지 않게)
    from PIL import ImageFilter
    im = Image.open(f)
    if im.mode != 'RGBA' or im.getextrema()[3][0] == 255: return
    a = im.getchannel('A'); bg = im.convert('RGBa').filter(ImageFilter.BoxBlur(3)).convert('RGBA').convert('RGB'); o = Image.composite(im.convert('RGB'), bg, a.point(lambda v: 255 if v > 2 else 0)); o.putalpha(a); o.save(f, optimize=True)
for f in os.listdir(X + '/r'): bleed(X + '/r/' + f)
disp = {}
def allitems():
    for s in deck['slides'] + deck['days']: yield from s['items']
    for l in deck['layers'].values(): yield from l
for it in allitems():
    if it['t'] == 'img': disp[it['src']] = max(disp.get(it['src'], 0), it['d']['w'])
cache = {}
def imgfile(src):
    if src in cache: return cache[src]
    rel = urllib.parse.unquote(urllib.parse.urlparse(src).path).lstrip('/'); f = os.path.join(ROOT, rel)
    if rel.endswith('.svg'): f = '%s/r/%s.png' % (X, os.path.basename(rel)); cache[src] = f; return f
    im = Image.open(f); mx = disp[src] * 2.2; al = im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getextrema()[3][0] < 255
    ok = rel.lower().endswith(('.jpg', '.jpeg', '.png')) and im.size[0] <= mx * 1.15
    if ok: cache[src] = f; return f
    if im.size[0] > mx: im = im.resize((round(mx), round(im.size[1] * mx / im.size[0])), Image.LANCZOS)
    o = '%s/%s%s' % (MED, os.path.splitext(os.path.basename(rel))[0], '.png' if al or rel.endswith('.png') else '.jpg')
    im.convert('RGBA' if al else 'RGB').save(o, **({} if o.endswith('png') else {'quality': 90})); cache[src] = o; return o
def clip(it):  # 영상: 칸 비율에 맞춰 자르고 다시 인코딩(소리 없음)
    k, w, h = it['key'], it['w'], it['h']; src = '%s/assets/video/%s.mp4' % (ROOT, k); pos = '%s/assets/video/%s.jpg' % (ROOT, k)
    a = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(',')
    vw, vh = int(a[0]), int(a[1]); x, y = it['x'], it['y']
    if it['fit'] == 'contain': s = min(w / vw, h / vh); x, y, w, h = x + (w - vw * s) / 2, y + (h - vh * s) / 2, vw * s, vh * s; cw, ch = vw, vh
    else: s = max(w / vw, h / vh); cw, ch = w / s, h / s
    ow = round(min(cw, w * 1.6) / 2) * 2; oh = round(ow * ch / cw / 2) * 2
    vf = 'crop=%d:%d:%d:%d,scale=%d:%d:flags=lanczos,setsar=1' % (cw, ch, (vw - cw) / 2, (vh - ch) / 2, ow, oh); o, p = '%s/%s.mp4' % (MED, k), '%s/%s-poster.jpg' % (MED, k)
    if not os.path.exists(o):
        sp = ',setpts=PTS/%g' % it['rate'] if it['rate'] != 1 else ''
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-vf', vf + sp + ',format=yuv420p', '-an', '-r', '30', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', o], check=True)
    im = Image.open(pos).convert('RGB'); pw, ph = im.size; s = pw / vw
    im.crop((round((vw - cw) / 2 * s), round((vh - ch) / 2 * ph / vh), round((vw + cw) / 2 * s), round((vh + ch) / 2 * ph / vh))).resize((ow, oh), Image.LANCZOS).save(p, quality=90)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', o], capture_output=True, text=True).stdout)
    return o, p, round(d * 1000), x, y, w, h

# ---------- 한 쪽 그리기 ----------
class Page:
    def __init__(s, obj, key): s.obj, s.part, s.tree, s.key, s.n, s.vids, s.log = obj, obj.part, obj.shapes._spTree, key, 10, [], []
    def nid(s): s.n += 1; return s.n
    def put(s, x): e = etree.fromstring(x); s.tree.append(e); return e
    def rid(s, f): return s.part.get_or_add_image_part(f)[1]
    def nv(s, name, descr='', link=None, tx=False, ph=None, kind='sp'):
        i = s.nid(); hl = '<a:hlinkClick r:id="%s" action="ppaction://hlinksldjump"/>' % link if link else ''
        c = '<p:cNvPr id="%d" name="%s"%s>%s</p:cNvPr>' % (i, esc(name), ' descr="%s"' % esc(descr) if descr else '', hl)
        if kind == 'pic': return i, '<p:nvPicPr>%s<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' % c
        return i, '<p:nvSpPr>%s<p:cNvSpPr%s>%s</p:cNvSpPr><p:nvPr>%s</p:nvPr></p:nvSpPr>' % (c, ' txBox="1"' if tx else '', '<a:spLocks noGrp="1"/>' if ph else '', ph or '')
    def box(s, it, txt=None, link=None):
        x, y, w, h = it['x'], it['y'], it['w'], it['h']; r = list(it.get('radii') or [0] * 4); b = it.get('border'); sh = it.get('shadow') or []
        for q in sh:
            if q['b'] == 0 and q['s'] > 0 and not q['x'] and not q['y']:
                if q['inset']: b = {'w': q['s'], 'c': q['c']}
                else: s.box({'x': x - q['s'], 'y': y - q['s'], 'w': w + 2 * q['s'], 'h': h + 2 * q['s'], 'radii': [v + q['s'] for v in r] if max(r) else r, 'fill': q['c'], 'rot': it.get('rot', 0), 'name': '테두리'})
        if b: d = b['w'] / 2; x, y, w, h = x + d, y + d, w - b['w'], h - b['w']; r = [max(0, v - d) if v else 0 for v in r]
        if it.get('r'): f = '<a:blipFill rotWithShape="1"><a:blip r:embed="%s"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>' % s.rid('%s/r/%s.png' % (X, it['r']['id']))
        elif it.get('grad'): f = gradx(it['grad'])
        elif it.get('fill'): f = solid(it['fill'])
        else: f = '<a:noFill/>'
        if f != '<a:noFill/>' or b or txt:
            tb = '<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="ko-KR" altLang="en-US" dirty="0"/></a:p></p:txBody>'; nm = it.get('name') or '도형'
            if txt:
                tx, ty, tw, th = tbox(txt); fx = s.fix(txt); ctr = txt[0]['al'] == 'ctr'; nm = '칸: ' + plain(txt)[:22]
                g = geom(r, w, h); ix = r[0] * .29289 if 'ound' in g.split('>')[0] else w * .14645 if 'ellipse' in g else 0; dy = (ty + th / 2 + fx[1]) - (y + h / 2); al = txt[0]['al']
                tb = body(txt, 1, (max(0, tx - x + fx[0] - ix) if al == 'l' else 0, max(0, 2 * dy), max(0, x + w - tx - tw - ix) if al == 'r' else 0, max(0, -2 * dy)), 'ctr'); s.note(txt)
            i, nv = s.nv(nm, link=link)
            s.put('<p:sp %s>%s<p:spPr>%s%s%s%s%s</p:spPr>%s</p:sp>' % (NS, nv, xfrm(x, y, w, h, it.get('rot', 0)), geom(r, w, h), f, line(b), shadow(sh) if f != '<a:noFill/>' else '', tb))
        for k, q in enumerate(it.get('sides') or []):
            if q:
                X0, Y0, W, H = it['x'], it['y'], it['w'], it['h']; R = [(X0, Y0 + q['w'] / 2, W, 0), (X0 + W - q['w'] / 2, Y0, 0, H), (X0, Y0 + H - q['w'] / 2, W, 0), (X0 + q['w'] / 2, Y0, 0, H)][k]; s.line(*R, q)
    def line(s, x, y, w, h, b, name='선'):
        s.put('<p:cxnSp %s><p:nvCxnSpPr><p:cNvPr id="%d" name="%s"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>%s<a:prstGeom prst="line"><a:avLst/></a:prstGeom>%s</p:spPr></p:cxnSp>' % (NS, s.nid(), name, xfrm(x, y, w, h), line(b)))
    def pic(s, f, it, crop=None, deco=None):
        a = it.get('a', 1); am = '<a:alphaModFix amt="%d"/>' % round(a * 100000) if a < .99 else ''; sr = '<a:srcRect l="%d" t="%d" r="%d" b="%d"/>' % tuple(max(0, round(v * 100000)) for v in crop) if crop and max(crop) > .0005 else ''
        i, nv = s.nv((it.get('alt') or (it.get('r') or {}).get('name') or '그림')[:40], it.get('alt') or '', kind='pic'); b = (deco or {}).get('border')
        s.put('<p:pic %s>%s<p:blipFill><a:blip r:embed="%s">%s</a:blip>%s<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>%s%s%s%s</p:spPr></p:pic>' % (NS, nv, s.rid(f), am, sr, xfrm(it['x'], it['y'], it['w'], it['h'], it.get('rot', 0)), geom(it.get('radii'), it['w'], it['h']), line(b) if b else '', shadow((deco or {}).get('shadow'))))
    def fix(s, txt): return FIX.get('%s|%s' % (s.key, fk(txt)), [0, 0])
    def note(s, txt): s.log.append({'k': '%s|%s' % (s.key, fk(txt)), 'lines': [{'t': ''.join(r['text'] for r in l['runs']), 'x': l['x0'], 'x1': l['x1'], 'b': l['base']} for t in txt for l in t['lines']], 'rot': 1 if txt[0].get('map') and abs(txt[0]['map']['a']) > .05 else 0, 'al': txt[0]['al'], 'vert': txt[0]['vert']})
    def text(s, txt, ph=None, link=None):
        f = txt[0]
        if f['vert']:
            i, nv = s.nv('세로 글: ' + plain(txt), tx=True); t = dict(f, al='ctr', lh=f['lh']); s.note(txt)
            s.put('<p:sp %s>%s<p:spPr>%s<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>%s</p:sp>' % (NS, nv, xfrm(f['bx'], f['by'], f['bw'], f['bh']), body([t], 1, (0, 0, 0, 0), 'ctr', True).replace('<a:br>', '<!--').replace('</a:br>', '-->') if 0 else body([dict(t, lines=[{'runs': [{'text': f['vert'], 's': t['lines'][0]['runs'][0]['s']}], 'base': 0, 'x0': 0, 'x1': 0}])], 1, (0, 0, 0, 0), 'ctr', True))); return
        x, y, w, h = tbox(txt); k, rot = 1, 0; fx = s.fix(txt); x += fx[0]; y += fx[1]
        if f.get('map'):
            m = f['map']; M = m['M']; cx, cy = x + w / 2 - m['ox'], y + h / 2 - m['oy']; nx, ny = m['ox'] + M[0] * cx + M[2] * cy + M[4], m['oy'] + M[1] * cx + M[3] * cy + M[5]; k = m['s']; w *= k; h *= k; x, y, rot = nx - w / 2, ny - h / 2, m['a'] if abs(m['a']) > .05 else 0
        pre = {'title': '제목', 'sub': '부제', 'kick': '머리말'}.get(ph, '글'); phx = {'title': '<p:ph type="title"/>', 'sub': '<p:ph type="body" sz="quarter" idx="14"/>', 'kick': '<p:ph type="body" sz="quarter" idx="13"/>'}.get(ph)
        i, nv = s.nv(pre if ph else '글: ' + plain(txt)[:24], tx=not ph, ph=phx, link=link); s.note(txt)
        s.put('<p:sp %s>%s<p:spPr>%s<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>%s</p:sp>' % (NS, nv, xfrm(x, y, w, h, rot), body(txt, k)))
    def video(s, it):
        o, p, ms, x, y, w, h = clip(it); m = s.obj.shapes.add_movie(o, E(x), E(y), E(w), E(h), poster_frame_image=p, mime_type='video/mp4'); e = m._element
        c = e.find('.//' + qn('p:cNvPr')); c.set('id', str(s.nid())); c.set('name', '영상: ' + it['alt']); c.set('descr', it['alt'])
        sp = e.find(qn('p:spPr')); g = sp.find(qn('a:prstGeom')); r = it['radii'] if it['fit'] != 'contain' else [0] * 4; sp.replace(g, etree.fromstring(geom(r, w, h).replace('>', ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">', 1))); s.vids.append((c.get('id'), ms))
    def timing(s):
        sl = s.obj._element
        for t in sl.findall(qn('p:timing')): sl.remove(t)
        if not s.vids: return
        n = [4]
        def nn(): n[0] += 1; return n[0]
        play = ''.join('<p:par><p:cTn id="%d" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="%s"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="%d" dur="%d" fill="hold"/><p:tgtEl><p:spTgt spid="%s"/></p:tgtEl></p:cBhvr></p:cmd></p:childTnLst></p:cTn></p:par>' % (nn(), 'withEffect' if j else 'afterEffect', nn(), ms, i) for j, (i, ms) in enumerate(s.vids))
        med = ''.join('<p:video><p:cMediaNode vol="0" mute="1"><p:cTn id="%d" repeatCount="indefinite" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="%s"/></p:tgtEl></p:cMediaNode></p:video>' % (nn(), i) for i, ms in s.vids)
        x = '<p:timing %s><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>%s</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>%s</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>' % (NS, play, med)
        t = etree.fromstring(x); cm = sl.find(qn('p:clrMapOvr')); cm.addnext(t)
    def table(s, it):
        cols = [c['w'] for c in it['rows'][0]['cells']]; o = '<a:tbl><a:tblPr firstRow="1"><a:tableStyleId>{2D5ABB26-0587-4C30-8999-92F81FD0307C}</a:tableStyleId></a:tblPr><a:tblGrid>%s</a:tblGrid>' % ''.join('<a:gridCol w="%d"/>' % E(w) for w in cols)
        for r in it['rows']:
            o += '<a:tr h="%d">' % E(r['h'])
            for c in r['cells']:
                t = c['text']; ml = t['lines'][0]['x0'] - c['x']; nl = lambda k: '<a:%s w="0"><a:noFill/></a:%s>' % (k, k)
                lb = '<a:lnB w="%d">%s</a:lnB>' % (E(c['bb']['w']), solid(c['bb']['c'])) if c['bb'] and c['bb']['c'] else nl('lnB')
                s.note([t]); o += '<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>%s</a:txBody><a:tcPr marL="%d" marR="0" marT="0" marB="0" anchor="ctr">%s%s%s%s%s</a:tcPr></a:tc>' % (para(t), E(ml), nl('lnL'), nl('lnR'), nl('lnT'), lb, solid(c['fill']) if c['fill'] else '<a:noFill/>')
            o += '</a:tr>'
        s.put('<p:graphicFrame %s><p:nvGraphicFramePr><p:cNvPr id="%d" name="표: 검증 가설"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>%s<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">%s</a:tbl></a:graphicData></a:graphic></p:graphicFrame>' % (NS, s.nid(), xfrm(it['x'], it['y'], it['w'], it['h'], 0, 'p'), o))
    def chart(s, it): (downloads if it['kind'] == 'downloads' else budget)(s, it)
    def draw(s, items, links=None):
        items = [it for it in items if not (it['t'] == 'img' and it['src'].endswith('seal.svg') and it['w'] < 100)]; i = 0
        for c in [z for z in items if z['t'] == 'chart']:  # 축 글자는 차트가 직접 그린다
            sv = [z for z in items if z['t'] == 'text' and z['tag'] == 'svgtext' and (z['cls'] == 'xl' or (z['cls'] == 'ax' and plain([z]) != '건'))]
            for z in sv: c[z['cls']] = z['lines'][0]['runs'][0]['s']
            items = [z for z in items if not any(z is q for q in sv)]
        while i < len(items):
            it = items[i]; t = it['t']; nx = items[i + 1] if i + 1 < len(items) else None
            if t == 'box':
                if it.get('name') == '그림 바탕' and nx and nx['t'] == 'img': s.img(nx, it); i += 2; continue
                lk = (links or {}).get(round(it['x'])) if it.get('name') in ('all', 'button', 'on') or it.get('name', '').startswith('all') else None
                # 같은 요소의 글이면 도형 안에 넣는다
                j = next((j for j in range(i + 1, min(i + 4, len(items))) if items[j]['t'] == 'text' and not items[j].get('used') and not items[j].get('map') and not items[j]['vert'] and abs(items[j]['bx'] - it['x']) < .6 and abs(items[j]['by'] - it['y']) < .6 and abs(items[j]['bw'] - it['w']) < .6 and abs(items[j]['bh'] - it['h']) < .6), None)
                if j is not None and not it.get('rot') and not it.get('map') and all(items[q]['t'] == 'box' for q in range(i + 1, j)): items[j]['used'] = 1; s.box(it, [items[j]], lk)
                else: s.box(it, link=lk)
            elif t == 'text' and not it.get('used'):
                ph = {'h1': 'title', 'h2': 'title'}.get(it['tag']) or ('kick' if 'kicker' in it['cls'] else 'sub' if it['cls'] == 'sub' else None)
                if ph and (ph in s.ph): ph = None
                if ph: s.ph.add(ph)
                g = [it]
                if it.get('li') and not it.get('map'):
                    j = i + 1
                    while j < len(items) and items[j]['t'] == 'text' and items[j].get('pid') == it['pid'] and it['pid'] and abs(items[j]['lines'][0]['x0'] - it['lines'][0]['x0']) < 1.5: g.append(items[j]); j += 1
                    i = j - 1
                s.text(g, ph, (links or {}).get(('t', round(it['bx'])))) if True else None
            elif t == 'img': s.img(it)
            elif t == 'raster':
                p = it['r']['pad']; s.pic('%s/r/%s.png' % (X, it['r']['id']), dict(it, x=it['x'] - p, y=it['y'] - p, w=it['w'] + 2 * p, h=it['h'] + 2 * p, radii=None))
            elif t == 'tri':
                _, nv = s.nv('화살표'); s.put('<p:sp %s>%s<p:spPr>%s<a:prstGeom prst="triangle"><a:avLst/></a:prstGeom>%s<a:ln><a:noFill/></a:ln></p:spPr></p:sp>' % (NS, nv, xfrm(it['x'] + it['w'] / 2 - it['h'] / 2, it['y'] + it['h'] / 2 - it['w'] / 2, it['h'], it['w'], 270), solid(it['fill'])))
            elif t == 'ev': s.line(it['x'], it['y'], 0, it['h'], {'w': 1.5, 'c': [120, 120, 120, 1], 's': 'dashed'}, '기준선')
            elif t in ('video', 'table', 'chart'): getattr(s, t)(it)
            i += 1
    ph = None
    def img(s, it, deco=None):
        d = it['d']; s.pic(imgfile(it['src']), it, ((it['x'] - d['x']) / d['w'], (it['y'] - d['y']) / d['h'], (d['x'] + d['w'] - it['x'] - it['w']) / d['w'], (d['y'] + d['h'] - it['y'] - it['h']) / d['h']), dict(deco or {}, shadow=(deco or {}).get('shadow') or it.get('shadow')))
fk = lambda txt: hashlib.md5((plain(txt) + '%d,%d' % (txt[0]['lines'][0]['x0'], txt[0]['lines'][0]['base'])).encode()).hexdigest()[:10]

# ---------- 차트 ----------
C = 'http://schemas.openxmlformats.org/drawingml/2006/chart'
cx = lambda x: etree.fromstring(x.replace('>', ' xmlns:c="%s" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' % C, 1) if not x.split('>')[0].endswith('/') else x.replace('/>', ' xmlns:c="%s" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>' % C, 1))
HX = lambda h: [int(h[i:i + 2], 16) for i in (0, 2, 4)] + [1]
def addchart(s, it, typ, cd):
    g = s.obj.shapes.add_chart(typ, E(it['x']), E(it['y']), E(it['w']), E(it['h']), cd); c = g._element.find('.//' + qn('p:cNvPr')); c.set('id', str(s.nid())); return g, g.chart
def layout(x, y, w, h): return cx('<c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="%.5f"/><c:y val="%.5f"/><c:w val="%.5f"/><c:h val="%.5f"/></c:manualLayout></c:layout>' % (x, y, w, h))
def txpr(px, col, w=600): return cx('<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>%s</a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>' % rpr({'fs': px, 'w': w, 'c': HX(col), 'fam': '', 'ls': 0, 'i': False}, 1, 'a:defRPr').replace(' lang="ko-KR" altLang="en-US"', '').replace(' dirty="0"', ''))
WK = ['8/31', '9/7', '9/14', '9/21', '9/28', '10/5', '10/12', '10/19', '10/26', '11/2', '11/9', '11/16']
AND = [0, 30, 3, 3, 6, 1, 0, 102, 156, 482, 672, 1139]; IOS = [0, 0, 0, 6, 4, 1, 9, 39, 234, 208, 263, 541]
def downloads(s, it):
    k = min(it['w'] / 1700, it['h'] / 604); ox, oy = (it['w'] - 1700 * k) / 2, (it['h'] - 604 * k) / 2; cum, c = [], 0
    for a, b in zip(AND, IOS): c += a + b; cum.append(c)
    cum[-1] = 4056  # 웹 장표의 표기(11/22까지 누적)와 같게
    cd = CategoryChartData(); cd.categories = WK; cd.add_series('안드로이드 신규 사용자', AND); cd.add_series('iOS 최초 다운로드', IOS); cd.add_series('누적 다운로드', cum)
    g, ch = addchart(s, it, XL_CHART_TYPE.COLUMN_STACKED, cd); g.name = '차트: 다운로드 추이'; ch.has_legend = False; ch.has_title = False
    cs = ch._chartSpace; pa = cs.find('.//' + qn('c:plotArea')); bc = pa.find(qn('c:barChart')); ser = bc.findall(qn('c:ser'))
    for q, col in zip(ser[:2], ('3A3A44', 'C9C4C9')):
        sp = q.find(qn('c:spPr'));
        if sp is not None: q.remove(sp)
        q.find(qn('c:tx')).addnext(cx('<c:spPr>%s</c:spPr>' % solid(HX(col))))
    gw = bc.find(qn('c:gapWidth'))
    if gw is None: gw = cx('<c:gapWidth val="97"/>'); (bc.find(qn('c:overlap')) if bc.find(qn('c:overlap')) is not None else bc.find(qn('c:axId'))).addprevious(gw)
    gw.set('val', '97'); L = ser[2]; bc.remove(L)
    for t in ('c:invertIfNegative', 'c:spPr'):
        for q in L.findall(qn(t)): L.remove(q)
    L.find(qn('c:tx')).addnext(cx('<c:spPr><a:ln w="31750" cap="rnd">%s<a:round/></a:ln></c:spPr>' % solid(HX('F4511E')))); L.find(qn('c:spPr')).addnext(cx('<c:marker><c:symbol val="circle"/><c:size val="7"/><c:spPr>%s<a:ln w="19050">%s</a:ln></c:spPr></c:marker>' % (solid(HX('FFFFFF')), solid(HX('F4511E'))))); L.append(cx('<c:smooth val="0"/>'))
    ln = cx('<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/></c:lineChart>'); ln.append(L); ln.append(cx('<c:marker val="1"/>'))
    for a in bc.findall(qn('c:axId')): ln.append(copy.deepcopy(a))
    bc.addnext(ln); vy = 604
    old = pa.find(qn('c:layout'));
    if old is not None: pa.remove(old)
    pa.insert(0, layout((ox + 86.8 * k) / it['w'], (oy + 126 * k) / it['h'], 1516.4 * k / it['w'], 430 * k / it['h']))
    va, ca = ch.value_axis, ch.category_axis; va.maximum_scale = 4500; va.minimum_scale = 0; va.major_unit = 1000; va.has_major_gridlines = True; va.tick_labels.number_format = '#,##0'; va.tick_labels.number_format_is_linked = False
    for ax, lc in ((va, None), (ca, 'CFCFCF')):
        e = ax._element
        for t in ('c:spPr', 'c:txPr'):
            for q in e.findall(qn(t)): e.remove(q)
        for t in ('c:majorTickMark', 'c:minorTickMark'):
            q = e.find(qn(t))
            if q is None: continue
            q.set('val', 'none')
        tl = e.find(qn('c:tickLblPos')); sp = cx('<c:spPr><a:ln%s>%s</a:ln></c:spPr>' % (' w="12700"' if lc else '', solid(HX(lc)) if lc else '<a:noFill/>')); tl.addnext(sp); q = it['xl' if lc else 'ax']; sp.addnext(txpr(q['fs'], '%02X%02X%02X' % tuple(q['c'][:3]), q['w']))
    gl = va._element.find(qn('c:majorGridlines'))
    for q in list(gl): gl.remove(q)
    gl.append(cx('<c:spPr><a:ln w="9525">%s</a:ln></c:spPr>' % solid(HX('ECECEC'))))
    P = lambda vx, vyy: (it['x'] + ox + vx * k, it['y'] + oy + vyy * k); a, b = P(1196, 28); s.line(a, b, 34 * k, 0, {'w': 4, 'c': HX('F4511E')}, '범례')
    for yy, col in ((19, '3A3A44'), (49, 'C9C4C9')): a, b = P(1372, yy); s.box({'x': a, 'y': b, 'w': 18 * k, 'h': 18 * k, 'radii': [3] * 4, 'fill': HX(col), 'name': '범례'})
def budget(s, it):
    cd = CategoryChartData(); cd.categories = ['항공', '숙박', '일비']; cd.add_series('지원 예산(원)', (3500000, 1843800, 632160)); g, ch = addchart(s, it, XL_CHART_TYPE.DOUGHNUT, cd); g.name = '차트: 지원 예산'; ch.has_legend = False; ch.has_title = False
    pl = ch.plots[0]; e = pl._element; pl.has_data_labels = False
    for i, col in enumerate(('F4511E', '17324F', 'E3A72F')): f = pl.series[0].points[i].format; f.fill.solid(); sp = pl.series[0].points[i]._element if hasattr(pl.series[0].points[i], '_element') else None; from pptx.dml.color import RGBColor; f.fill.fore_color.rgb = RGBColor.from_string(col); f.line.fill.background()
    hs = e.find(qn('c:holeSize'))
    if hs is None: hs = cx('<c:holeSize val="67"/>'); e.append(hs)
    hs.set('val', '67'); fa = e.find(qn('c:firstSliceAng')); fa is not None and fa.set('val', '0'); pa = ch._chartSpace.find('.//' + qn('c:plotArea')); old = pa.find(qn('c:layout'))
    if old is not None: pa.remove(old)
    pa.insert(0, layout(.02, .02, .96, .96))

# ---------- 조립 ----------
prs = Presentation(); prs.slide_width, prs.slide_height = 1920 * PX, 1080 * PX; m = prs.slide_master
th = m.part.part_related_by(RT.THEME); t = th.blob.decode('utf-8')
t = re.sub(r'<a:clrScheme.*?</a:clrScheme>', '<a:clrScheme name="Peakpic 한국">' + ''.join('<a:%s><a:srgbClr val="%s"/></a:%s>' % (k, v, k) for k, v in THEME.items()) + '</a:clrScheme>', t, flags=re.S)
t = re.sub(r'<a:fontScheme.*?</a:fontScheme>', '<a:fontScheme name="Pretendard"><a:majorFont><a:latin typeface="Pretendard ExtraBold"/><a:ea typeface="Pretendard ExtraBold"/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Pretendard"/><a:ea typeface="Pretendard"/><a:cs typeface=""/></a:minorFont></a:fontScheme>', t, flags=re.S)
t = re.sub(r'(<a:theme [^>]*name=")[^"]*', r'\1Peakpic Go West', t); th._blob = t.encode('utf-8')
for sp in list(m.placeholders): # 마스터: 제목 · 본문 자리만
    if sp.placeholder_format.type not in (1, 2): sp._element.getparent().remove(sp._element)
for sp in m.placeholders:
    if sp.placeholder_format.type == 1: sp.left, sp.top, sp.width, sp.height = E(110), E(100), E(1500), E(80)
    else: sp.left, sp.top, sp.width, sp.height = E(110), E(282), E(1700), E(696)
keys = list(deck['layers']); L = list(prs.slide_layouts); lay = {}
names = {'도입': '도입', '마무리': '마무리'}
for lo in L[len(keys):]: prs.slide_layouts.remove(lo)
first = {}
for s in deck['slides']: first.setdefault(LK(s), s)
def ptx(i, ty, idx, x, y, w, h, px, w8, col, label):
    sty = rpr({'fs': px, 'w': w8, 'c': col, 'fam': '', 'ls': 0, 'i': False}, 1, 'a:defRPr').replace(' lang="ko-KR" altLang="en-US"', '').replace(' dirty="0"', '')
    return '<p:sp %s><p:nvSpPr><p:cNvPr id="%d" name="%s"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="%s"%s/></p:nvPr></p:nvSpPr><p:spPr>%s<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle><a:lvl1pPr marL="0" indent="0" algn="l"><a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/>%s</a:lvl1pPr></a:lstStyle><a:p><a:r><a:rPr lang="ko-KR" altLang="en-US"/><a:t>%s</a:t></a:r></a:p></p:txBody></p:sp>' % (NS, i, label, ty, ' sz="quarter" idx="%d"' % idx if idx else '', xfrm(x, y, w, h), sty, label)
numfmt = {}
for k, lo in zip(keys, L):
    for e in list(lo.shapes._spTree):
        if e.tag in (qn('p:sp'), qn('p:pic'), qn('p:grpSp'), qn('p:graphicFrame'), qn('p:cxnSp')): lo.shapes._spTree.remove(e)
    lay[k] = lo; dark = k.endswith('|dark'); lo.name = k.replace('|dark', ' (어두운 배경)').replace('|map', ' (지도)'); c = first[k]; tcol = HX('FFFFFF') if dark else HX('111111')
    lo._element.set('type', 'obj'); lo._element.attrib.pop('type', None); lo._element.set('userDrawn', '1'); lo._element.set('preserve', '1')
    pg = Page(lo, 'L' + k); pg.ph = set(); its = [dict(z) for z in deck['layers'][k]]
    num = next((z for z in its if z['t'] == 'text' and z['cls'] == 'page'), None)
    if num: numfmt[k] = num; its.remove(num); r = num['lines'][0]; tot = dict(num, lines=[dict(r, runs=r['runs'][-1:], x0=r['runs'][-1]['x0'])], al='r'); its.append(tot)
    its = [z for z in its if not (z['t'] == 'box' and z.get('fill') and z['h'] > 40 and z['fill'][:3] == [255, 255, 255] and c['cover'])] if c['cover'] else its
    for z in its:
        if z['t'] == 'img': pg.pic(imgfile(z['src']), z)
    pg.draw([z for z in its if z['t'] != 'img'])
    T = pg.tree; big = c['cover']
    T.append(etree.fromstring(ptx(pg.nid(), 'title', 0, 110, 100, 1500, 84, 60, 800, tcol, '제목')))
    if not big:
        T.append(etree.fromstring(ptx(pg.nid(), 'body', 13, 110, 66, 900, 34, 24, 700, HX('D9400C'), '장 이름 · 태그'))); T.append(etree.fromstring(ptx(pg.nid(), 'body', 14, 110, 196, 1500, 40, 28, 400, HX('6F6F6F'), '부제')))
    if num: T.append(etree.fromstring(ptx(pg.nid(), 'sldNum', 12, 1660, 1030, 80, 30, 22, 800, tcol, '‹#›').replace('<a:r><a:rPr lang="ko-KR" altLang="en-US"/><a:t>‹#›</a:t></a:r>', '<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>‹#›</a:t></a:fld>')))
sc = {}
for k, n in numfmt.items():
    l = n['lines'][0]; r0 = l['runs'][0]; one = dict(n, al='r', lines=[dict(l, runs=[r0])]); numfmt[k] = one
log = []
def slide(d, key, number=None, links=None, hidden=False):
    k = LK(d); sl = prs.slides.add_slide(lay[k])
    for sp in list(sl.placeholders): sp._element.getparent().remove(sp._element)
    pg = Page(sl, key); pg.ph = set()
    if d['bg'].get('r'):
        rid = pg.rid('%s/r/%s.png' % (X, d['bg']['r']['id'])); cs = sl._element.find(qn('p:cSld')); cs.insert(0, etree.fromstring('<p:bg %s><p:bgPr><a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="%s"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>' % (NS, rid)))
    pg.draw([dict(z) for z in d['items']], links(sl) if links else None)
    if k in numfmt:
        n = numfmt[k]; l = n['lines'][0]; st = l['runs'][0]['s']; lh = n['lh']; y = l['base'] - BASE * lh; xr = l['runs'][0]['x1']
        t = '<a:r>%s<a:t>%s</a:t></a:r>' % (rpr(st), number) if number else '<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">%s<a:t>%d</a:t></a:fld>' % (rpr(st), len(prs.slides))
        pg.put('<p:sp %s><p:nvSpPr><p:cNvPr id="%d" name="쪽 번호"/><p:cNvSpPr>%s</p:cNvSpPr><p:nvPr>%s</p:nvPr></p:nvSpPr><p:spPr>%s%s</p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="r"><a:lnSpc><a:spcPts val="%d"/></a:lnSpc></a:pPr>%s</a:p></p:txBody></p:sp>' % (NS, pg.nid(), '' if number else '<a:spLocks noGrp="1"/>', '' if number else '<p:ph type="sldNum" sz="quarter" idx="12"/>', xfrm(xr - 80, y, 80, lh), '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>' if number else '', round(lh * 50), t))
    pg.timing()
    if hidden: sl._element.set('show', '0')
    log.append(pg.log); return sl, pg
S0, days = [], []
for i, d in enumerate(deck['slides']):
    S0.append(slide(d, d['id'], number=str(i + 1) if days else None))
    if d['id'] == 'route-map': days = [slide(q, 'day%d' % (j + 1), number=str(i + 1), hidden=True) for j, q in enumerate(deck['days'])]
# 동선 지도 쪽: 날짜 단추를 누르면 그날 동선(숨긴 쪽)으로
mi = [d['id'] for d in deck['slides']].index('route-map'); tabs = [S0[mi][0]] + [x[0] for x in days]
for sl in tabs:
    for sp in sl.shapes:
        if sp.shape_type is None or not sp.has_text_frame: pass
        x, y, w = sp.left / PX, sp.top / PX, sp.width / PX
        if 530 < y < 600 and x > 950:
            src = deck['slides'][mi]['items']; bt = [z for z in src if z['t'] == 'box' and 530 < z['y'] < 600 and z['h'] > 50 and z['h'] < 70]
            j = next((j for j, b in enumerate(bt) if b['x'] - 3 <= x + w / 2 <= b['x'] + b['w'] + 3), None)
            if j is None or tabs[j] is sl: continue
            c = sp._element.find('.//' + qn('p:cNvPr')); rid = sl.part.relate_to(tabs[j].part, RT.SLIDE)
            if c.find(qn('a:hlinkClick')) is None: h = etree.SubElement(c, qn('a:hlinkClick')); h.set(qn('r:id'), rid); h.set('action', 'ppaction://hlinksldjump')
# 구역
ids = prs.slides._sldIdLst.sldId_lst; secs = []; mi2 = mi + len(days)
for n, i in enumerate(ids):
    part = '05 탐방 계획 · 하루 동선(숨김, 18쪽 단추로 열림)' if mi < n <= mi2 else deck['slides'][n if n <= mi else n - len(days)]['part']
    if not secs or secs[-1][0] != part: secs.append((part, []))
    secs[-1][1].append(i.id)
ext = '<p:extLst %s><p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">%s</p14:sectionLst></p:ext></p:extLst>' % (NS, ''.join('<p14:section name="%s" id="{%s}"><p14:sldIdLst>%s</p14:sldIdLst></p14:section>' % (esc(n), '%08X-0000-4000-8000-%012X' % (i + 1, i + 1), ''.join('<p14:sldId id="%d"/>' % q for q in l)) for i, (n, l) in enumerate(secs)))
pe = prs.part._element
for q in pe.findall(qn('p:extLst')): pe.remove(q)
pe.append(etree.fromstring(ext))
import fonts
print('글꼴', fonts.embed(prs, ''.join(r['text'] for it in allitems() if it['t'] == 'text' for l in it['lines'] for r in l['runs'])) // 1024, 'KB')
cp = prs.core_properties; cp.title = 'K-네컷, 이제 세계로 · Peakpic Go West (2026 Venture Frontier 2차 대면심사)'; cp.author = '비가시연구소'; cp.last_modified_by = '비가시연구소'; cp.subject = '해외 시장검증 발표'; cp.keywords = 'Peakpic, K-네컷, 샌프란시스코'; cp.comments = ''
prs.save(OUTF); json.dump(log, open(X + '/log.json', 'w'), ensure_ascii=False); print('저장', OUTF, os.path.getsize(OUTF) // 1024, 'KB', len(prs.slides), '쪽')
