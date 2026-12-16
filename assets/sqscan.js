// 12쪽 2차 그래프(.sq-chart): 세로 막대가 0 → 60초를 천천히 지나가며 두 선과 만나는 곳을 작은 동그라미로 짚는다.
// 동그라미 옆에 그 순간의 해상도, 막대 아래에 경과 시간. 두 점 사이는 옅은 주황 띠로 이어 '같은 시각, 다른 화질'을 보여 준다.
// 막대는 0 → 35초 구간만 지나간다(2026-11-27 이상협 요청, 35초 = 이전 빌드가 아직 648p인 때). 쪽에 들어오면 시작해 8초 동안 지나가고, 끝에서 잠깐 멈췄다가 처음부터 다시. 스페이스(영상 멈춤)로 함께 멈춘다. 인쇄본에는 없음.
// 선 모양은 index.html의 .sq-old · .sq-new 경로와 같다: 이전 빌드 388p → 16초 648p → 40초 1080p, 1.2.0 빌드 388p → 2.4초 1080p
// (2026-11-27 이상협 요청)
(function () {
  var svg = document.querySelector('.sq-chart');
  if (!svg) return;
  var slide = svg.closest('.slide');
  var NS = 'http://www.w3.org/2000/svg';
  var X0 = 130, X1 = 870, T = 60, TMAX = 35, AXIS = 490;   // T: 그래프 가로축 끝(60초), TMAX: 막대가 가는 끝
  var Y = { 388: 420, 648: 307.3, 1080: 120 };
  var DELAY = 900, SWEEP = 8000, HOLD = 2200, FADE = 600, CYCLE = SWEEP + HOLD + FADE;

  function oldRes(t) { return t < 16 ? 388 : t < 40 ? 648 : 1080; }
  function newY(t) { return t >= 2.4 ? Y[1080] : Y[388] - t / 2.4 * (Y[388] - Y[1080]); }

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || g).appendChild(e);
    return e;
  }
  var g = el('g', { 'class': 'sq-scan', 'aria-hidden': 'true' }, svg);
  var gap = el('line', { 'class': 'sq-scan-gap' });
  var line = el('line', { 'class': 'sq-scan-line', y1: 100, y2: AXIS });
  var dOld = el('circle', { 'class': 'sq-scan-old', r: 7 });
  var dNew = el('circle', { 'class': 'sq-scan-new', r: 7 });
  var lOld = el('text', { 'class': 'sq-scan-vo' });
  var lNew = el('text', { 'class': 'sq-scan-vn' });
  var chip = el('g', { 'class': 'sq-scan-chip' });
  var chipBg = el('rect', { x: -34, y: -14, width: 68, height: 28, rx: 14 }, chip);
  var chipT = el('text', { x: 0, y: 7, 'text-anchor': 'middle' }, chip);

  function draw(p, alpha) {
    var t = p * TMAX, x = X0 + t / T * (X1 - X0);
    var yo = Y[oldRes(t)], yn = newY(t);
    var flip = x > 760, dx = flip ? -16 : 16, anchor = flip ? 'end' : 'start';
    g.style.opacity = alpha;
    line.setAttribute('x1', x); line.setAttribute('x2', x);
    gap.setAttribute('x1', x); gap.setAttribute('x2', x);
    gap.setAttribute('y1', yn); gap.setAttribute('y2', yo);
    dOld.setAttribute('cx', x); dOld.setAttribute('cy', yo);
    dNew.setAttribute('cx', x); dNew.setAttribute('cy', yn);
    var same = Math.abs(yo - yn) < 14;
    gap.style.opacity = same ? 0 : 1;
    [lOld, lNew].forEach(function (l) { l.setAttribute('x', x + dx); l.setAttribute('text-anchor', anchor); });
    // 1080p 줄의 글씨는 줄 아래에(위에는 '2.4초' · '약 40초'가 있음), 나머지는 줄 위에
    if (same) {
      lNew.textContent = '둘 다 ' + (t < 2.4 ? '388p' : '1080p');
      lNew.setAttribute('class', 'sq-scan-vn both');
      lNew.setAttribute('y', t < 2.4 ? yn - 16 : yn + 34);
      lOld.textContent = '';
    } else {
      lNew.textContent = t < 2.4 ? '' : '1080p';
      lNew.setAttribute('class', 'sq-scan-vn');
      lNew.setAttribute('y', yn + 34);
      lOld.textContent = oldRes(t) + 'p';
      lOld.setAttribute('y', yo - 16);
    }
    chip.setAttribute('transform', 'translate(' + x + ' ' + AXIS + ')');
    chipT.textContent = Math.floor(t) + '초';
  }

  var raf = 0, t0 = 0, last = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (slide.classList.contains('vpaused')) { t0 += now - last; last = now; return; }
    last = now;
    var ph = now - t0;
    if (ph < 0) { g.style.opacity = 0; return; }
    ph %= CYCLE;
    var p = Math.min(1, ph / SWEEP);
    var a = ph < 300 ? ph / 300 : ph > SWEEP + HOLD ? 1 - (ph - SWEEP - HOLD) / FADE : 1;
    draw(p, Math.max(0, a));
  }
  function sync() {
    var on = slide.classList.contains('active');
    if (on && !raf) { t0 = last = performance.now() + DELAY; last = performance.now(); g.style.opacity = 0; raf = requestAnimationFrame(frame); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; g.style.opacity = 0; }
  }
  g.style.opacity = 0;
  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
