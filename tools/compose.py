# index.html 만들기: tools/src.html(새 쪽) + 소마 최종발표 덱(~/dev/2026 soma/ppt/index.html)에서 가져온 쪽 + 지도 SVG
# 사용: python3 tools/compose.py [소마 index.html 경로]
import re, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOMA = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/dev/2026 soma/ppt/index.html')
soma = open(SOMA, encoding='utf-8').read()
src = open(os.path.join(HERE, 'src.html'), encoding='utf-8').read()

P1, P2, P3, P4, P5, P6 = '01 K-네컷, 세계로', '02 서비스', '03 국내 성과', '04 실행력', '05 탐방 계획', '06 세계로 확산'
# 가져오는 쪽: 대주제 · 바꿀 문구
BORROW = {
    'appx-visitor-flow': (P2, [('</h2>\n  </header>', '</h2>\n    <p class="sub">앱 설치 · 회원가입 없이, 방문객 자기 폰으로 스캔부터 저장까지</p>\n  </header>')]),
    'booth-compare': (P2, [('</h2>\n  </header>', '</h2>\n    <p class="sub">기계 · 공간 · 인화지 없이 포스터 한 장으로 여는 포토존</p>\n  </header>')]),
    'service': (P2, []),
    'b2c-validation': (P3, [('5개국 출시, <em>4,056명</em>이 설치했습니다', '미국 포함 5개국 출시, <em>4,370명</em>이 설치했습니다'),
                            ('2026년 9월 Android · iOS 출시 · 한국 · 필리핀 · 베트남 · 미국 · 일본 스토어 배포',
                             '2026년 9월 Android · iOS 출시 · 한국 · 필리핀 · 베트남 · 미국 · 일본 · 12. 7. 기준 4,370명(그래프는 11. 22.까지)')]),
    'field-yuja': (P3, []),
    'field-gstar-store': (P3, []),
    'impact': (P6, [('<article class="card pad">\n        <p class="tag">사용자</p>', '<article class="card pad">\n        <figure class="fxp"><img src="assets/photos/wave-2.webp" alt="박람회 방문객 체험" style="object-position:50% 42%"></figure>\n        <p class="tag">사용자</p>'),
                    ('<article class="card pad">\n        <p class="tag">비즈니스</p>', '<article class="card pad">\n        <figure class="fxp"><img src="assets/photos/yuja-1.jpg" alt="고흥유자축제 QR 배너" style="object-position:50% 62%"></figure>\n        <p class="tag">비즈니스</p>')]),
}

# 아이콘: <i data-ic="이름" class="…"></i> → Lucide(ISC) 아이콘. tools/icons/<이름>.svg에 모아 두고, 없으면 LUCIDE 폴더에서 만든다
LUCIDE = os.environ.get('LUCIDE', os.path.expanduser('~/dev/2026sideproject/uoasis/node_modules/lucide-react/dist/esm/icons'))
ICON_DIR = os.path.join(HERE, 'icons'); os.makedirs(ICON_DIR, exist_ok=True)


def icon_body(name):
    f = os.path.join(ICON_DIR, name + '.svg')
    if not os.path.exists(f):
        js = open(os.path.join(LUCIDE, name + '.js'), encoding='utf-8').read()
        parts = []
        for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{([^}]*)\}\s*\]', js):
            kv = re.findall(r'(\w+): "([^"]*)"', attrs)
            parts.append('<%s %s/>' % (tag, ' '.join('%s="%s"' % (k, v) for k, v in kv if k != 'key')))
        open(f, 'w').write(''.join(parts))
    return open(f, encoding='utf-8').read()


# 가져온 쪽 제목(짧게)
TITLES = {'appx-visitor-flow': '<em>QR 하나로</em> 네컷 5단계', 'booth-compare': '포토부스 대신 <em>QR코드</em>', 'service': '구도 · 타이밍 · 포즈, <em>찍히는 사람에게</em>', 'b2c-validation': '5개국 출시 · <em>4,370명</em> 설치', 'field-yuja': '고흥유자축제 나흘, <em>네컷 275건</em>', 'field-gstar-store': '축제 너머 <em>전시회 · 매장</em>으로', 'impact': '<em>K-놀이문화</em>, 네컷을 세계로'}


def grab(sid):
    m = re.search(r'<section [^>]*data-id="%s"[^>]*>.*?\n</section>' % re.escape(sid), soma, re.S)
    if not m:
        raise SystemExit('소마 덱에 없는 쪽: ' + sid)
    return m.group(0)


def adapt(sid, html):
    part, reps = BORROW[sid]
    html = re.sub(r'\s+data-rev(-note)?="[^"]*"', '', html)
    html = re.sub(r'\s+data-seq="[^"]*"', '', html)
    html = re.sub(r'data-part="[^"]*"', 'data-part="%s"' % part, html, 1)
    html = re.sub(r'data-section="[^"]*"', 'data-section="%s"' % part, html, 1)
    html = re.sub(r'<b class="kc">[^<]*</b>', '<b class="kc">%s</b>' % part, html, 1)
    html = html.replace('data-id="%s"' % sid, 'data-id="%s" data-from="soma"' % sid, 1)
    for a, b in reps:
        if a not in html:
            raise SystemExit('바꿀 문구가 없음(%s): %s' % (sid, a))
        html = html.replace(a, b)
    if sid in TITLES:
        html = re.sub(r'(<h2[^>]*>).*?(</h2>)', lambda m: m.group(1) + TITLES[sid] + m.group(2), html, 1, flags=re.S)
    return html


out = re.sub(r'<!--@borrow:([\w-]+)-->', lambda m: '<!-- 소마 최종발표에서: %s -->\n%s' % (m.group(1), adapt(m.group(1), grab(m.group(1)))), src)
used = []
def ic(m):
    name, cls = m.group(1), (m.group(2) or '')
    if name not in used: used.append(name)
    return '<span class="gi %s"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-%s"/></svg></span>' % (cls.strip(), name)
out = re.sub(r'<i data-ic="([\w-]+)"(?: class="([^"]*)")?></i>', ic, out)
sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><filter id="sketch" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.4"/></filter>' + ''.join('<symbol id="i-%s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">%s</symbol>' % (n, icon_body(n)) for n in used) + '</defs></svg>'
out = sprite + '\n' + out
for name in ('bay', 'sf'):
    svg = open(os.path.join(HERE, 'out', name + '.svg'), encoding='utf-8').read()
    out = out.replace('<!--@svg:%s-->' % name, svg)

HEAD = '''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Peakpic Go West · 비가시연구소 · Venture Frontier 대면심사</title>
<meta name="description" content="QR 한 장으로 찍는 인생네컷 포토존 Peakpic의 샌프란시스코 · 실리콘밸리 시장검증 계획 (2026 Venture Frontier 해외 시장검증 2차 대면심사)">
<link rel="icon" type="image/png" sizes="32x32" href="assets/img/app-icon/favicon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="assets/img/app-icon/favicon-64.png">
<link rel="apple-touch-icon" sizes="180x180" href="assets/img/app-icon/apple-touch-icon.png">
<link rel="stylesheet" href="assets/deck.css">
<link rel="stylesheet" href="assets/gowest.css">
<link rel="stylesheet" href="assets/korean.css">
</head>
<body>
<div class="deck" id="deck">
<div class="stage" id="stage">
'''
TAIL = '''
<div class="progress"><i id="bar"></i></div>
</div>
</div>
<script src="assets/gowest.js"></script>
<script src="assets/deck.js"></script>
<script src="assets/ondevice-data.js"></script>
<script src="assets/ondevice.js"></script>
<script src="assets/sqscan.js"></script>
</body>
</html>
'''
# 줄이 ' · '로 시작하거나 'K-/콘텐츠'처럼 끊기지 않게: 가운뎃점 앞은 붙임 공백, 하이픈 뒤는 단어 결합자
def glue(html):
    def f(m):
        t = m.group(1).replace(' · ', '\u00a0· ')
        return '>' + re.sub(r'(?<=[KGB가-힣])-(?=[A-Z가-힣])', '-\u2060', t) + '<'
    return re.sub(r'>([^<>]+)<', f, html)
out = glue(out)
import hashlib
def bust(html):
    # 스타일 · 스크립트 주소에 내용 해시를 붙여 브라우저 캐시 때문에 옛 화면이 보이지 않게
    def v(m):
        f = os.path.join(ROOT, m.group(2))
        h = hashlib.md5(open(f, 'rb').read()).hexdigest()[:8] if os.path.exists(f) else '0'
        return '%s="%s?v=%s"' % (m.group(1), m.group(2), h)
    return re.sub(r'(href|src)="(assets/[\w./-]+\.(?:css|js))"', v, html)
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(bust(HEAD + out + TAIL))
print('slides:', len(re.findall(r'<section class="slide', out)))
