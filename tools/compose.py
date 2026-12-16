# index.html 만들기: tools/src.html(새 쪽) + 소마 최종발표 덱(~/dev/2026 soma/ppt/index.html)에서 가져온 쪽 + 지도 SVG
# 사용: python3 tools/compose.py [소마 index.html 경로]
import re, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOMA = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/dev/2026 soma/ppt/index.html')
soma = open(SOMA, encoding='utf-8').read()
src = open(os.path.join(HERE, 'src.html'), encoding='utf-8').read()

P2, P3, P4, P6 = '02 Peakpic', '03 국내 성과', '04 팀 · 실행력', '06 성과 활용'
# 가져오는 쪽: 대주제 · 바꿀 문구
BORROW = {
    'appx-visitor-flow': (P2, []),
    'booth-compare': (P2, []),
    'service': (P2, []),
    'competitors': (P2, []),
    'mirroring-arch': (P2, []),
    'pose-dataset': (P2, []),
    'ondevice-ai': (P2, []),
    'research': (P2, []),
    'photozone-arch': (P2, []),
    'b2c-validation': (P3, [('5개국 출시, <em>4,056명</em>이 설치했습니다', '5개국 출시, <em>4,370명</em>이 설치했습니다'),
                            ('2026년 9월 Android · iOS 출시 · 한국 · 필리핀 · 베트남 · 미국 · 일본 스토어 배포',
                             '2026년 9월 Android · iOS 출시 · 미국 포함 5개국 · 12. 7. 기준 4,370명(그래프는 11. 22.까지)')]),
    'journey': (P3, []),
    'field-wave': (P3, []),
    'field-yuja': (P3, []),
    'field-gstar-store': (P3, []),
    'user-feedback': (P3, [('중간점검 의견 “사용자 반응을 받아 개선할 것”에 따라, 스토어 리뷰', '출시 뒤 스토어 리뷰')]),
    'field-outreach': (P4, []),
    'impact': (P6, []),
}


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
    return html


out = re.sub(r'<!--@borrow:([\w-]+)-->', lambda m: '<!-- 소마 최종발표에서: %s -->\n%s' % (m.group(1), adapt(m.group(1), grab(m.group(1)))), src)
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
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(HEAD + out + TAIL)
print('slides:', len(re.findall(r'<section class="slide', out)))
