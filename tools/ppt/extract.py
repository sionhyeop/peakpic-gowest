# 웹 덱 → 개체 목록(out/deck.json) + 그림 조각(out/r/*.png). 사용: python extract.py <출력 폴더>
import base64, http.server, json, os, subprocess, sys, threading, time, urllib.request, functools
import websocket
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = sys.argv[1]; os.makedirs(OUT + '/r', exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); PORT = srv.server_port
threading.Thread(target=srv.serve_forever, daemon=True).start()
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
DP = 9377
pr = subprocess.Popen([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-allow-origins=*', '--remote-debugging-port=%d' % DP, '--user-data-dir=/tmp/gw-ppt', '--window-size=1920,1080', '--autoplay-policy=no-user-gesture-required', 'about:blank'], stderr=subprocess.DEVNULL)
try:
    for _ in range(60):
        try: tabs = json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % DP)); break
        except Exception: time.sleep(.2)
    ws = websocket.create_connection([t for t in tabs if t['type'] == 'page'][0]['webSocketDebuggerUrl'], max_size=None, timeout=120); mid = 0
    def cmd(m, **p):
        global mid; mid += 1; ws.send(json.dumps({'id': mid, 'method': m, 'params': p}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid:
                if 'error' in r: raise SystemExit(str(r['error']))
                return r['result']
    def js(x):
        r = cmd('Runtime.evaluate', expression=x, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r: raise SystemExit(json.dumps(r['exceptionDetails'])[:1500])
        return r['result'].get('value')
    cmd('Page.enable'); cmd('Emulation.setDeviceMetricsOverride', width=1920, height=1080, deviceScaleFactor=1, mobile=False)
    cmd('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce'}])
    cmd('Page.navigate', url='http://127.0.0.1:%d/index.html' % PORT); time.sleep(4)
    js('document.fonts.ready.then(()=>1)'); js(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extract.js'), encoding='utf-8').read()); time.sleep(.5)
    n = js('document.querySelectorAll(".slide").length')
    def shot(it, scale=3):
        r = it['r']; x, y, w, h = json.loads(js('__iso(%s,true)' % json.dumps(r['id'])))
        p = 3 if r['mode'] == 'el' and w < 140 else 0
        cmd('Emulation.setDefaultBackgroundColorOverride', color={'r': 0, 'g': 0, 'b': 0, 'a': 0})
        d = cmd('Page.captureScreenshot', format='png', clip={'x': x - p, 'y': y - p, 'width': w + 2 * p, 'height': h + 2 * p, 'scale': scale if w > 140 else 4}, captureBeyondViewport=True)['data']
        open('%s/r/%s.png' % (OUT, r['id']), 'wb').write(base64.b64decode(d)); r['pad'] = p; js('__iso(%s,false)' % json.dumps(r['id']))
    def grab(i):
        s = json.loads(js('__slide(%d)' % i))
        for it in s['items']:
            if it.get('r'): shot(it, 2 if it['w'] > 1200 else 3)
        if s['bg'].get('r'): shot(s['bg'], 1.5)
        return s
    deck = {'slides': [], 'layers': {}, 'days': []}
    for i in range(n):
        s = grab(i); deck['slides'].append(s); k = s['part'] + ('|dark' if s['dark'] else '') + ('|map' if s['id'] == 'route-map' else '')
        if k not in deck['layers']: deck['layers'][k] = json.loads(js('__layer(%d)' % i))
        ref = cmd('Page.captureScreenshot', format='png')['data']; open('%s/ref%02d.png' % (OUT, i + 1), 'wb').write(base64.b64decode(ref))
    mi = [s['id'] for s in deck['slides']].index('route-map')
    for d in range(1, 9):
        js('__slide(%d);document.querySelector(".gw-tabs button[data-d=\\"%d\\"]").click();1' % (mi, d)); time.sleep(.15); deck['days'].append(grab(mi))
    js('document.querySelector(".gw-tabs button[data-d=\\"0\\"]").click();1')
    # SVG 파일은 그림으로 구워 둔다
    svgs = sorted({it['src'] for s in deck['slides'] + deck['days'] for it in s['items'] if it['t'] == 'img' and it['src'].endswith('.svg')} | {it['src'] for l in deck['layers'].values() for it in l if it['t'] == 'img' and it['src'].endswith('.svg')})
    for u in svgs:
        W = max([it['d']['w'] for s in deck['slides'] for it in s['items'] if it['t'] == 'img' and it['src'] == u] or [80])
        js('document.body.innerHTML=%s;document.documentElement.style.background="transparent";document.body.style.cssText="margin:0;background:transparent";new Promise(r=>{var i=document.images[0];i.decode().then(()=>setTimeout(r,150))})' % json.dumps('<img src="%s" style="display:block;position:absolute;left:0;top:0;width:%dpx">' % (u, W)))
        w, h = json.loads(js('JSON.stringify([document.images[0].width,document.images[0].height])'))
        d = cmd('Page.captureScreenshot', format='png', clip={'x': 0, 'y': 0, 'width': w, 'height': h, 'scale': 2 if W > 600 else 4}, captureBeyondViewport=True)['data']
        open('%s/r/%s.png' % (OUT, os.path.basename(u).split('?')[0]), 'wb').write(base64.b64decode(d)); print('svg', os.path.basename(u), w, h)
    json.dump(deck, open(OUT + '/deck.json', 'w'), ensure_ascii=False)
    from collections import Counter
    for i, s in enumerate(deck['slides']): print(i + 1, s['id'], dict(Counter(x['t'] for x in s['items'])))
    print({k: len(v) for k, v in deck['layers'].items()}, 'days', len(deck['days']))
finally:
    pr.kill()
