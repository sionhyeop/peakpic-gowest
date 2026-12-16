# 디자인 점검: python3 tools/audit.py  (잘림 · 넘침 · 작은 글씨 · 빈 공간)
import os, re, json, html, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
s = open(R + '/index.html', encoding='utf-8').read().replace('</body>', '<script src="tools/audit.js"></script></body>')
t = R + '/.audit.html'; open(t, 'w', encoding='utf-8').write(s)
try:
    d = subprocess.run([CH, '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=/tmp/gw-audit', '--window-size=1920,1080', '--virtual-time-budget=9000', '--dump-dom', 'file://' + t], capture_output=True, text=True).stdout
finally:
    os.remove(t)
m = re.search(r'<pre id="audit">(.*?)</pre>', d, re.S)
for x in json.loads(html.unescape(m.group(1))):
    print('%2d %-20s 빈 공간 %d%%' % (x['n'], x['id'], x['empty']))
    seen = set()
    for k, n in x['iss']:
        if (k, n) in seen: continue
        seen.add((k, n)); print('      -', k, '|', n)
