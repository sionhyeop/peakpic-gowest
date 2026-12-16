// 16쪽 폰 안 포즈 추천: 왼쪽 폰(앱 셀프촬영 화면) · 오른쪽 계산 세 단계를 카메라 영상 시간에 맞춰 움직인다.
// 데이터: assets/ondevice-data.js (tools/ondevice/build.py — 앱 계산 방식을 옮겨 이 영상 프레임 · 포즈 풀 2,056장으로 다시 계산한 값)
// 쪽에 들어오면 영상이 처음부터 한 번 돌고 마지막 장면에 멈춘다(2026-11-25: 반복하지 않음). 떠나 있거나 인쇄할 때는 '고른 가이드에 맞춰 찍는 순간'의 멈춘 모습이다.
// 위 클라우드에서는 포즈 데이터 2MB(관절 · 배경 수치)를 처음 한 번 받고, 추천된 6장만 사진을 요청해 캐시한다. 나머지 계산은 점선 안(폰 안)에서.
(function () {
  'use strict';
  var D = window.OD16;
  var slide = document.querySelector('.slide[data-id="ondevice-ai"]');
  if (!D || !slide) return;
  var body = slide.querySelector('.od16');
  var $ = function (s, r) { return (r || slide).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || slide).querySelectorAll(s)); };
  var NS = 'http://www.w3.org/2000/svg';
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var eo = function (u) { return 1 - Math.pow(1 - u, 3); };
  var eio = function (u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  var lerp = function (a, b, u) { return a + (b - a) * u; };

  // 시간표(영상 초): 포즈추천 → 시트 → (오른쪽 계산) → 추천 6장 → 4번째 고름 → ✓ 적용 → 다시 포즈 → 셔터
  var T = {
    // 누르면: 클라우드에서 포즈 데이터 2MB(처음 한 번) → 관절 · 배경 · 유사도 계산 → 6장만 사진 요청 → 시트 → 고름 → 적용
    // 클라우드 선 흐름은 3배로 느리게(2026-11-26), 다시 2배로 느리게(2026-11-27): 요청 1.8초 · 사진 2.4초.
    // 포즈 데이터 2MB 받기만 다시 2배 빠르게(4.5 → 2.25초, 2026-11-27 이상협 요청). 뒤 순서는 그만큼 당기고
    // 카메라 영상의 누른 뒤 구간도 맞춰 줄였다(tools/ondevice/build.py SEGMENTS)
    tap: D.tapOut, sheetUp: D.tapOut + .05, load: [D.tapOut + .1, D.tapOut + 2.35], calc: D.tapOut + 2.4, req: D.tapOut + 3.4, img: D.tapOut + 5.2,
    cards: D.tapOut + 8.5, pick: D.tapOut + 8.9, apply: D.tapOut + 9.3, raise: D.segments[4].o, shot: D.shotOut, end: D.endPlay, total: D.total
  };

  function srcAt(t) {
    var s = D.segments;
    for (var i = 0; i < s.length; i++) {
      var len = (s[i].b - s[i].a) / s[i].sp;
      if (t < s[i].o + len) return s[i].a + Math.max(0, t - s[i].o) * s[i].sp;
    }
    return s[s.length - 1].b;
  }
  function frameIdx(src) { return clamp(Math.round(src * D.fps), 0, D.frames.length - 1); }
  function frameAt(t) { return D.frames[frameIdx(srcAt(t))]; }
  // 누르기 전 실시간 후보(0.25초마다 다시 계산한 값): 지금 원본 프레임 이전의 마지막 표본
  function liveAt(t) {
    var fi = frameIdx(srcAt(t)), L = D.live[0];
    for (var i = 0; i < D.live.length; i++) if (D.live[i].f <= fi) L = D.live[i];
    return L;
  }
  function thumb(id) { return 'assets/img/ondevice/t/' + id + '.jpg'; }

  // ---------- 관절 그림(BODY14, 뼈 13개 — 앱 가이드처럼 뼈마다 무지개색)
  var LIMBS = [[1, 2], [1, 5], [2, 3], [3, 4], [5, 6], [6, 7], [1, 8], [8, 9], [9, 10], [1, 11], [11, 12], [12, 13], [1, 0]];
  var RAINBOW = ['#ff9500', '#ffcc00', '#ff3b30', '#ff6b3d', '#a8e01a', '#34c759', '#30b0ff', '#007aff', '#5856d6', '#00c7be', '#af52de', '#ff2d92', '#ff3b5c'];
  function skel(svg, opt) {
    var g = document.createElementNS(NS, 'g'), lines = [], dots = [];
    LIMBS.forEach(function (l, i) {
      var e = document.createElementNS(NS, 'line');
      e.setAttribute('stroke', opt.color || RAINBOW[i]); e.setAttribute('stroke-width', opt.w || 7); e.setAttribute('stroke-linecap', 'round');
      if (opt.op) e.setAttribute('opacity', opt.op);
      g.appendChild(e); lines.push(e);
    });
    for (var j = 0; j < 14; j++) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', opt.r || 5.5); c.setAttribute('fill', opt.dot || '#fff');
      g.appendChild(c); dots.push(c);
    }
    svg.appendChild(g);
    return {
      g: g,
      set: function (kp, kc, fit) {
        var P = function (j) {
          var x = kp[j * 2], y = kp[j * 2 + 1];
          if (fit) { x = fit.s * x + fit.x; y = fit.s * y + fit.y; }
          return [x * 300, y * 400];
        };
        LIMBS.forEach(function (l, i) {
          var ok = kc[l[0]] >= .3 && kc[l[1]] >= .3, a = P(l[0]), b = P(l[1]);
          lines[i].setAttribute('visibility', ok ? 'visible' : 'hidden');
          if (ok) { lines[i].setAttribute('x1', a[0].toFixed(1)); lines[i].setAttribute('y1', a[1].toFixed(1)); lines[i].setAttribute('x2', b[0].toFixed(1)); lines[i].setAttribute('y2', b[1].toFixed(1)); }
        });
        dots.forEach(function (d, j) {
          var ok = kc[j] >= .3, p = P(j);
          d.setAttribute('visibility', ok ? 'visible' : 'hidden');
          if (ok) { d.setAttribute('cx', p[0].toFixed(1)); d.setAttribute('cy', p[1].toFixed(1)); }
        });
      }
    };
  }
  // 카메라 화면 위 관절(앱의 '내 뼈대'와 같은 하늘색)
  var skc = skel($('.od-camsk'), { color: '#5ac8ff', w: 3.2, r: 3.6, dot: '#fff' });

  // ② 관절 비교 칸(누른 순간의 내 관절 ↔ 후보 관절)
  var skG = skel($('.s2 .od-skel svg'), { color: '#fff', op: .85, w: 9, r: 6, dot: '#fff' });
  var skL = skel($('.s2 .od-skel svg'), { color: '#5ac8ff', w: 5, r: 4.5, dot: '#5ac8ff' });
  var skTag = $('.s2 .od-skel .tag');

  // ---------- ① 장소 인식: 1초마다 읽고 반감기 1.5초로 평균(앱 PlaceRead)
  var order = D.classes.map(function (c, i) { return i; }).sort(function (a, b) { return D.frames[D.query.frame].pl[b] - D.frames[D.query.frame].pl[a]; }).slice(0, 5);
  var placeOl = $('.od-place ol');
  var bars = order.map(function (k) {
    var li = document.createElement('li');
    li.innerHTML = '<span>' + D.classes[k] + '</span><span class="tr"><span></span></span><em></em>';
    placeOl.appendChild(li);
    return { li: li, bar: li.querySelector('.tr span'), em: li.querySelector('em'), k: k, last: '' };
  });
  var PL_STEP = .1, plTrack = [];
  (function () {
    var ema = null, a = 1 - Math.pow(.5, PL_STEP / 1.5);
    for (var x = 0; x <= D.total + 1e-6; x += PL_STEP) {
      var p = frameAt(x).pl;
      if (!ema) ema = p.slice(); else for (var i = 0; i < p.length; i++) ema[i] += a * (p[i] - ema[i]);
      plTrack.push(ema.slice());
    }
  })();
  function placeAt(t) { return plTrack[clamp(Math.round(t / PL_STEP), 0, plTrack.length - 1)]; }
  function drawPlace(p) {
    var top = order.reduce(function (m, k) { return p[k] > p[m] ? k : m; }, order[0]);
    bars.forEach(function (b) {
      var v = Math.round(p[b.k] * 100), key = v + (b.k === top ? '*' : '');
      if (b.last === key) return;
      b.last = key; b.bar.style.width = Math.max(1, v) + '%'; b.em.textContent = v + '%';
      b.li.classList.toggle('top', b.k === top && p[top] >= .55);
    });
  }

  // ---------- ② 배경 6×6
  var cells = D.query.grid.map(function (c) { var i = document.createElement('i'); $('.od-grid .cells').appendChild(i); return { el: i, key: null }; });
  function drawGrid(grid, u) {   // grid: 36칸 색 · 덮임, u: 0~1 칠한 정도(칸마다 차례로, 누른 순간 다시 칠함)
    cells.forEach(function (x, i) {
      var on = u * 36 > i, c = grid[i], key = on ? c.c + c.v : '-';
      if (x.key === key) return;
      x.key = key;
      x.el.style.background = on && c.v >= .15 ? c.c : '';
      x.el.classList.toggle('p', on && c.v < .6);
    });
  }

  // ---------- ② 포즈 풀: 클라우드에서 2MB를 받는 막대(처음 한 번) → 누르면 포즈 풀 › 장소 › 배경 · 포즈 › 6
  var load = $('.od-load'), loadBar = $('.od-load i'), loadTx = $('.od-load span');
  // 포즈 풀 막대: 2MB가 선을 따라 내려오는 동안은 비어 있다가, 닿는 순간 0.45초 만에 빠르게 찬다(2026-11-27 이상협 요청)
  function drawLoad(u, coming) {
    loadBar.style.width = (u * 100).toFixed(1) + '%';
    var txt = u >= 1 ? '2MB · 폰에 저장됨' : u > 0 ? '받는 중 ' + (u * 2).toFixed(1) + ' / 2MB' : coming ? '클라우드에서 받는 중…' : '클라우드에서 받기 전';
    if (loadTx.textContent !== txt) loadTx.textContent = txt;
    load.classList.toggle('wait', u < .35);
  }
  var funnel = $$('.od-funnel li');

  // ---------- ② 추천 6장
  var top6 = $('.od-top6 ol');
  var tops = D.top.map(function (o, i) {
    var li = document.createElement('li');
    li.innerHTML = '<img src="assets/img/ondevice/top' + (i + 1) + '.jpg" alt=""><i>' + (i + 1) + '</i><span class="sc">' + o.score.toFixed(1) + '</span>' +
      '<small>배경 ' + o.bg.toFixed(1) + '<br>포즈 ' + (o.pose == null ? '–' : o.pose.toFixed(2)) + '</small>';
    top6.appendChild(li);
    li._img = li.querySelector('img'); li._sc = li.querySelector('.sc'); li._sm = li.querySelector('small'); li._key = 'fixed';
    return li;
  });
  // ② 관절 비교: 순위를 매긴 뒤 사진이 오기 전까지, 칸마다 그 후보의 관절(흰색)을 누른 순간의 내 관절(하늘색)에 겹쳐 보인다.
  //   폰에 받아 둔 포즈 풀은 관절 · 배경 수치뿐이라 사진 없이 이것끼리 비교해 순위를 매긴다(산식의 '포즈' 거리, 2026-11-27 이상협 요청)
  function fitTo(g, live) {   // 후보 관절을 내 관절에 겹치는 이동 · 크기(build.py fit과 같음)
    var pts = [];
    for (var j = 0; j < 14; j++) if (g.kc[j] >= .3 && live.kc[j] >= .3) pts.push([g.kp[j * 2], g.kp[j * 2 + 1], live.kp[j * 2], live.kp[j * 2 + 1]]);
    if (pts.length < 3) return { s: 1, x: 0, y: 0 };
    var gx = 0, gy = 0, lx = 0, ly = 0, num = 0, den = 0;
    pts.forEach(function (p) { gx += p[0]; gy += p[1]; lx += p[2]; ly += p[3]; });
    gx /= pts.length; gy /= pts.length; lx /= pts.length; ly /= pts.length;
    pts.forEach(function (p) { num += (p[0] - gx) * (p[2] - lx) + (p[1] - gy) * (p[3] - ly); den += (p[0] - gx) * (p[0] - gx) + (p[1] - gy) * (p[1] - gy); });
    var k = num / (den || 1);
    return { s: k, x: lx - k * gx, y: ly - k * gy };
  }
  var fits = [];
  (function () {
    var q = D.frames[D.query.frame];
    tops.forEach(function (li, i) {
      var o = D.top[i];
      if (!o.kp) return;
      var f = fitTo(o, q), xs = [], ys = [];
      fits[i] = f;
      for (var j = 0; j < 14; j++) {
        if (q.kc[j] >= .3) { xs.push(q.kp[j * 2] * 300); ys.push(q.kp[j * 2 + 1] * 400); }
        if (o.kc[j] >= .3) { xs.push((f.s * o.kp[j * 2] + f.x) * 300); ys.push((f.s * o.kp[j * 2 + 1] + f.y) * 400); }
      }
      // 두 관절이 칸에 꽉 차게(칸 비율 3:4 유지)
      var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
      var h = Math.max((y1 - y0) * 1.22, (x1 - x0) * 1.22 * 4 / 3), w = h * 3 / 4, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      var px = w / 86;   // 화면 1px이 viewBox에서 몇인지
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'sk'); svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].map(function (v) { return v.toFixed(1); }).join(' '));
      li.insertBefore(svg, li._img.nextSibling);
      skel(svg, { color: '#fff', op: .85, w: 3.6 * px, r: 2.4 * px, dot: '#fff' }).set(o.kp, o.kc, f);
      skel(svg, { color: '#5ac8ff', w: 2.2 * px, r: 1.9 * px, dot: '#5ac8ff' }).set(q.kp, q.kc);
      li._sk = svg;
    });
  })();
  var state = $('.od-state');
  function drawTops(mode, L) {   // mode: 'wait'(누르기 전) · 'blank'(순위만, 사진 요청 중) · 'fixed'(받은 사진)
    tops.forEach(function (li, i) {
      var key = mode;
      if (mode === 'wait') {
        if (li._key === key) return;
        li._key = key; li._sc.textContent = '–'; li._sm.innerHTML = '&nbsp;<br>&nbsp;';
        li.classList.add('wait'); li.classList.remove('blank'); return;
      }
      li.classList.remove('wait');
      if (li._key === key) return;
      li._key = key;
      if (mode === 'live') {
        li._img.src = thumb(L.top[i]); li._sc.textContent = L.sc[i].toFixed(1); li._sm.innerHTML = '실시간 후보<br>&nbsp;';
      } else {
        var o = D.top[i];
        li._img.src = 'assets/img/ondevice/top' + (i + 1) + '.jpg'; li._sc.textContent = o.score.toFixed(1);
        li._sm.innerHTML = '배경 ' + o.bg.toFixed(1) + '<br>포즈 ' + (o.pose == null ? '–' : o.pose.toFixed(2));
      }
      li.classList.toggle('blank', mode === 'blank');
    });
    var st = mode === 'wait' ? '포즈추천을 누르면 10,264장 중 6장' : mode === 'blank' ? '관절끼리 비교 <span class="lg"><i class="g"></i>후보 <i class="l"></i>지금</span> · 사진은 요청 중' : '이 6장만 사진을 받아 캐시';
    if (state._st !== st) { state._st = st; state.innerHTML = st; state.classList.toggle('fix', mode !== 'wait'); }
  }

  // ---------- ③ 자세 점수: 프레임 점수를 220ms로 부드럽게, 80 이상이 0.3초 이어지면 '자세 일치', 75 아래로 내려가면 풀림(앱 PoseScoreGate)
  var STEP = 1 / 30, track = [];
  (function () {
    var v = null, above = 0, matched = false;
    for (var t = T.apply; t <= T.total + 1e-6; t += STEP) {
      var f = frameAt(t), pre = false;
      var raw = f.sc;
      v = v == null ? raw : v + (raw - v) * (1 - Math.exp(-STEP / .22));
      above = !pre && v >= 80 ? above + STEP : 0;
      if (!matched && above >= .3) matched = true;
      if (matched && v < 75) matched = false;
      track.push({ t: t, v: v, m: matched, pre: pre });
    }
  })();
  function trackAt(t) { return track[clamp(Math.round((t - T.apply) / STEP), 0, track.length - 1)]; }
  var chart = $('.od-score svg'), CW = 400, CH = 150, chartEnd = T.end + .4;
  (function () {
    var l80 = document.createElementNS(NS, 'line');
    l80.setAttribute('x1', 0); l80.setAttribute('x2', CW); l80.setAttribute('y1', CH * .2); l80.setAttribute('y2', CH * .2);
    l80.setAttribute('stroke', '#5aeb82'); l80.setAttribute('stroke-width', 2); l80.setAttribute('stroke-dasharray', '6 6'); chart.appendChild(l80);
    var t80 = document.createElementNS(NS, 'text');
    t80.setAttribute('x', 0); t80.setAttribute('y', CH * .2 - 7); t80.setAttribute('text-anchor', 'start'); t80.setAttribute('font-size', 15); t80.setAttribute('font-weight', 700); t80.setAttribute('fill', '#2fb45a');
    t80.textContent = '80 이상 = 자세 일치'; chart.appendChild(t80);
    var base = document.createElementNS(NS, 'line');
    base.setAttribute('x1', 0); base.setAttribute('x2', CW); base.setAttribute('y1', CH); base.setAttribute('y2', CH); base.setAttribute('stroke', '#e0e0e0'); base.setAttribute('stroke-width', 2); chart.appendChild(base);
  })();
  var prePath = document.createElementNS(NS, 'path');
  prePath.setAttribute('fill', 'none'); prePath.setAttribute('stroke', '#c9c9c9'); prePath.setAttribute('stroke-width', 3); prePath.setAttribute('stroke-linejoin', 'round'); chart.appendChild(prePath);
  var applyLn = document.createElementNS(NS, 'line'), applyTx = document.createElementNS(NS, 'text');
  applyLn.setAttribute('stroke', '#bbb'); applyLn.setAttribute('stroke-width', 1.5); applyLn.setAttribute('stroke-dasharray', '3 4');
  applyTx.setAttribute('font-size', 13); applyTx.setAttribute('font-weight', 700); applyTx.setAttribute('fill', '#999'); applyTx.textContent = '가이드 적용';
  chart.appendChild(applyLn); chart.appendChild(applyTx);
  var path = document.createElementNS(NS, 'path');
  path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#f4511e'); path.setAttribute('stroke-width', 4); path.setAttribute('stroke-linejoin', 'round'); chart.appendChild(path);
  var shotMark = document.createElementNS(NS, 'circle');
  shotMark.setAttribute('r', 7); shotMark.setAttribute('fill', '#fff'); shotMark.setAttribute('stroke', '#f4511e'); shotMark.setAttribute('stroke-width', 4); chart.appendChild(shotMark);
  function cX(t) { return (t - T.apply) / (chartEnd - T.apply) * CW; }
  function cY(v) { return CH - v / 100 * CH; }
  var pathKey = -1;
  function drawChart(upto) {
    var n = upto < T.apply ? -1 : clamp(Math.round((Math.min(upto, chartEnd) - T.apply) / STEP), 0, track.length - 1);
    if (n === pathKey) return;
    pathKey = n;
    var d = '', d0 = '';
    for (var i = 0; i <= n && n >= 0; i++) {
      var pt = cX(track[i].t).toFixed(1) + ' ' + cY(track[i].v).toFixed(1);
      if (track[i].pre) d0 += (d0 ? 'L' : 'M') + pt; else d += (d ? 'L' : 'M') + pt;
    }
    prePath.setAttribute('d', d0 || 'M0 0'); path.setAttribute('d', d || 'M0 0');
    var ax = cX(T.apply).toFixed(1);
    applyLn.setAttribute('x1', ax); applyLn.setAttribute('x2', ax); applyLn.setAttribute('y1', 0); applyLn.setAttribute('y2', CH);
    applyTx.setAttribute('x', +ax + 5); applyTx.setAttribute('y', CH - 6);
    applyLn.setAttribute('visibility', 'hidden'); applyTx.setAttribute('visibility', 'hidden');
    var s = trackAt(T.shot);
    shotMark.setAttribute('cx', cX(T.shot)); shotMark.setAttribute('cy', cY(s.v));
    shotMark.setAttribute('visibility', upto >= T.shot ? 'visible' : 'hidden');
  }
  var num = $('.od-score .num b'), badge = $('.od-score .num span');

  // ---------- 폰
  var video = $('.od-video'), sheet = $('.od-sheet'), cards = $$('.od-cards span'), guide = $('.od-guide');
  var fit = D.guide.fit;
  guide.style.left = (fit.x * 330) + 'px'; guide.style.top = (fit.y * 440) + 'px';
  guide.style.width = (fit.s * 330) + 'px'; guide.style.height = (fit.s * 440) + 'px';
  var tapEl = $('.od-tap'), screen = $('.od-screen'), thumb = $('.od-thumb');
  var buzz = Array.prototype.slice.call(thumb.querySelectorAll('.buzz path'));
  var album = $('.od-album img'), flash = $('.od-flash'), col = $('.od-col'), on = $('.od-rec em'), pill = $('.od-pill'), wait = $('.od-sh-wait');
  // ③ 고른 가이드 · 찍은 사진을 나란히
  var result = $('.od-shot'), gph = $('.od-gph');
  function drawBox(box, src, cap) {
    var img = box.querySelector('img'), fc = box.querySelector('figcaption');
    img.style.visibility = src ? '' : 'hidden';
    if (src && img.getAttribute('src') !== src) img.setAttribute('src', src);
    if (fc.innerHTML !== cap) fc.innerHTML = cap;
  }
  function drawResult(src, cap) { drawBox(result, src, cap); }
  function drawSkCmp(gi, me, tag) {
    skG.g.style.display = gi >= 0 ? '' : 'none';
    if (gi >= 0) skG.set(D.top[gi].kp, D.top[gi].kc, fits[gi]);
    skL.set(me.kp, me.kc);
    if (skTag.textContent !== tag) skTag.textContent = tag;
  }
  function poseTag(i) { var p = D.top[i].pose; return (i + 1) + '위 · 포즈 거리 ' + (p == null ? '–' : p.toFixed(2)); }

  // ---------- 날아가는 것들(폰 ↔ 계산)
  var fx = $('.od-fx');
  function rel(el, r0) {
    var r = el.getBoundingClientRect(), b = r0 || body.getBoundingClientRect(), s = b.width / 1700;
    return { x: (r.left - b.left) / s, y: (r.top - b.top) / s, w: r.width / s, h: r.height / s };
  }
  var P = null;
  function measure() {   // 시트가 열린 멈춘 모습에서 한 번 잰다
    var b = body.getBoundingClientRect();
    if (!b.width) return;
    P = {
      cam: rel($('.od-cam'), b), tile1: rel($('.od-place'), b), cloud: rel($('.od-cloud'), b), top6: rel(top6, b), grid: rel($('.od-grid .cells'), b), tile3: rel(gph, b), res: rel(result, b),
      cards: cards.map(function (c) { return rel(c, b); }), tops: tops.map(function (li) { return rel(li.querySelector('img'), b); })
    };
    P.col = { x: P.cam.x + 330 - 8 - 3 - 40, y: P.cam.y + 96 + 3, w: 40, h: 40 };
    // 클라우드 ↔ 폰 선로(index.html .od-rails와 같은 좌표): A ← 포즈 데이터 2MB → 포즈 풀, B ⇄ 사진 요청 · 사진 → 추천 6장
    layoutRails(b);
    var sr = screen.getBoundingClientRect(), ss = sr.width / 330;
    P.taps = [$('.od-rec'), cards[D.pick], $('.od-sh-bottom .ok'), $('.od-shutter')].map(function (el) {
      var r = el.getBoundingClientRect(), q = rel(el, b);
      return { x: (r.left + r.width / 2 - sr.left) / ss, y: (r.top + r.height / 2 - sr.top) / ss, bx: q.x + q.w / 2, by: q.y + q.h / 2 };
    });
  }
  // 클라우드 선: 클라우드 아래에서 ①과 ② 사이 틈으로 내려와 A → 포즈 풀(받는 막대), B → 추천 6장
  function layoutRails(b) {
    b = b || body.getBoundingClientRect();
    if (!b.width) return;
    var C = rel($('.od-cloud'), b), s1 = rel($('.od-st.s1'), b), s2 = rel($('.od-st.s2'), b), L = rel($('.od-load'), b), im = rel(tops[0].querySelector('img'), b);
    var gx = (s1.x + s1.w + s2.x) / 2, ax = gx - 9, bx = gx + 7, y0 = C.y + C.h, ly = L.y + L.h / 2, ry = im.y + im.h / 2, rx = im.x;
    P = P || {};
    P.railA = [[ax, y0], [ax, ly], [L.x - 2, ly]];
    P.railB = [[bx, y0], [bx, ry], [rx - 2, ry]];
    lenA = (ly - y0) + (L.x - 8 - ax); lenB = (ry - y0) + (rx - 8 - bx);
    var f = function (v) { return v.toFixed(1); };
    var dA = 'M' + f(ax) + ' ' + f(y0) + ' V' + f(ly) + ' H' + f(L.x - 8), dB = 'M' + f(bx) + ' ' + f(y0) + ' V' + f(ry) + ' H' + f(rx - 8);
    $('.od-rails').innerHTML =
      '<g class="ra"><path class="bg" d="' + dA + '"/><path class="fg" d="' + dA + '"/><polygon points="' + f(L.x) + ',' + f(ly) + ' ' + f(L.x - 10) + ',' + f(ly - 6) + ' ' + f(L.x - 10) + ',' + f(ly + 6) + '"/></g>' +
      '<g class="rb"><path class="bg" d="' + dB + '"/><path class="fg" d="' + dB + '"/><polygon points="' + f(rx) + ',' + f(ry) + ' ' + f(rx - 10) + ',' + f(ry - 6) + ' ' + f(rx - 10) + ',' + f(ry + 6) + '"/><polygon points="' + f(bx) + ',' + f(y0 - 4) + ' ' + f(bx - 6) + ',' + f(y0 + 6) + ' ' + f(bx + 6) + ',' + f(y0 + 6) + '"/></g>';
    railA = $('.od-rails .ra'); railB = $('.od-rails .rb'); fgA = $('.od-rails .ra .fg'); fgB = $('.od-rails .rb .fg');
  }
  function fxEl(kind, src) {
    var e = kind === 'img' ? document.createElement('img') : document.createElement('div');
    if (kind === 'img') { e.src = src; e.alt = ''; } else e.className = 'pk';
    fx.appendChild(e); return e;
  }
  var packets = [0, 1, 2, 3, 4, 5].map(function () { return fxEl('pk'); });
  var pkData = fxEl('pk'), pkReq = fxEl('pk');
  pkData.className = 'pk data'; pkData.setAttribute('data-t', '2MB'); pkReq.className = 'pk req'; pkReq.setAttribute('data-t', '6장 요청');
  var flyCloud = D.top.map(function (o, i) { return fxEl('img', 'assets/img/ondevice/top' + (i + 1) + '.jpg'); });
  function along(e, pts, u, w, h, lin) {   // 꺾인 선을 따라 이동(lin: 같은 빠르기로 — 컨베이어 위에 올라탄 듯)
    if (u <= 0 || u >= 1) { e.style.opacity = 0; return; }
    var L = [], tot = 0;
    for (var i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    var k = (lin ? u : eio(u)) * tot, i2 = 0;
    while (i2 < L.length - 1 && k > L[i2]) { k -= L[i2]; i2++; }
    var a = pts[i2], b = pts[i2 + 1], r = L[i2] ? k / L[i2] : 0;
    e.style.width = w + 'px'; e.style.height = h + 'px';
    e.style.transform = 'translate(' + (lerp(a[0], b[0], r) - w / 2).toFixed(1) + 'px,' + (lerp(a[1], b[1], r) - h / 2).toFixed(1) + 'px)';
    e.style.opacity = 1;
  }
  var flyTops = D.top.map(function (o, i) { return fxEl('img', 'assets/img/ondevice/top' + (i + 1) + '.jpg'); });
  var flyGuide = fxEl('img', 'assets/img/ondevice/top' + (D.pick + 1) + '.jpg'), flyShot = fxEl('img', 'assets/img/ondevice/shot.jpg');
  function place(e, a, b, u, arc) {
    if (u <= 0 || u >= 1) { e.style.opacity = 0; return; }
    var k = eio(u);
    var x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k) - Math.sin(Math.PI * k) * (arc || 0);
    e.style.width = lerp(a.w, b.w, k) + 'px'; e.style.height = lerp(a.h, b.h, k) + 'px';
    e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    e.style.opacity = 1;
  }
  function drawFx(t) {
    if (!P) return;
    var used = 0;
    var pk = function (a, b, u, arc) { if (used < packets.length) place(packets[used++], a, b, u, arc); };
    var small = function (r, w, h) { return { x: r.x + r.w / 2 - w / 2, y: r.y + r.h / 2 - h / 2, w: w, h: h }; };
    var camR = { x: P.cam.x + P.cam.w - 30, y: P.cam.y + P.cam.h * .4, w: 24, h: 32 };
    for (var i = 0; i < packets.length; i++) packets[i].style.opacity = 0;   // 카메라 프레임 사각형은 보이지 않음(2026-11-26)
    // 클라우드: 처음 한 번 포즈 데이터 2MB → 포즈 풀, 누른 뒤 6장 요청 ↑ → 사진 6장 ↓ → 추천 칸
    // 선이 먼저 빛나며 돌기 시작하고, 그 위를 데이터가 선과 같은 빠르기로 천천히 지나간다(2026-11-27)
    along(pkData, P.railA, seg(t, T.load[0], T.load[1]), 46, 24, true);
    along(pkReq, P.railB.slice().reverse(), seg(t, T.req, T.img), 70, 24, true);   // 1.8초
    flyCloud.forEach(function (e, i) {
      var tgt = P.tops[i], pts = P.railB.concat([[tgt.x + tgt.w / 2, tgt.y + tgt.h / 2]]);
      along(e, pts, seg(t, T.img + i * .16, T.img + 2.4 + i * .16), 34, 45, true);
    });
    // 추천 6장이 폰 시트로
    flyTops.forEach(function (e, i) { place(e, P.tops[i], P.cards[i], seg(t, T.cards - .35 + i * .03, T.cards + .05 + i * .03), 40); });
    // 고른 가이드가 ③으로, 찍은 사진이 결과로
    place(flyGuide, P.col, small(P.tile3, 60, 80), seg(t, T.apply + .25, T.apply + .7), 50);
    place(flyShot, { x: P.cam.x + 40, y: P.cam.y + 40, w: 250, h: 333 }, P.res, seg(t, T.shot + .15, T.shot + .65), 30);
  }

  // ---------- 클라우드 선 켜기 · 산식 켜기
  var railA, railB, fgA, fgB, lenA = 400, lenB = 400;
  var fRows = [1, 2, 3, 4, 5].map(function (k) { return $('.od-formula .f' + k); });
  var heads = $$('.od-st h3');
  function drawRails(t) {
    if (!railA) layoutRails();
    if (!railA) return;
    // 컨베이어: 데이터보다 조금 먼저 선이 빛나며 돌기 시작하고, 점선은 데이터와 같은 빠르기 · 같은 쪽으로 움직인다
    var a = t >= T.load[0] - .35 && t < T.load[1] + .4, b = t >= T.req - .35 && t < T.img + 3.3;
    railA.classList.toggle('hot', a); railB.classList.toggle('hot', b);
    var vA = lenA / (T.load[1] - T.load[0]), vUp = lenB / (T.img - T.req), vDn = (lenB + 60) / 2.4;
    fgA.setAttribute('stroke-dashoffset', (-(t - T.load[0]) * vA).toFixed(1));
    fgB.setAttribute('stroke-dashoffset', (t < T.img ? (t - T.req) * vUp : -(t - T.img) * vDn).toFixed(1));   // 요청은 위로(클라우드 쪽), 사진은 아래로
    load.classList.toggle('hot', a);
  }
  function drawFormula(t) {
    var on = t < T.tap ? [1] : t < T.calc ? [] : t < T.calc + .35 ? [1, 2] : t < T.calc + .7 ? [2, 3] : t < T.req ? [4] : t < T.apply ? [] : [5];
    fRows.forEach(function (r, i) { r.classList.toggle('on', on.indexOf(i + 1) >= 0); });
  }

  // ---------- 그리기
  function setOpacity(e, v) { var s = v <= .001 ? '0' : v >= .999 ? '1' : v.toFixed(3); if (e.style.opacity !== s) e.style.opacity = s; }
  function render(t) {
    // 지금 단계 제목 표시: ① 누르기 전 · ② 누른 뒤 적용까지 · ③ 적용 뒤
    var stg = t < T.tap ? 0 : t < T.apply ? 1 : 2;
    heads.forEach(function (h, i) { h.classList.toggle('cur', i === stg); });
    // 폰
    var openU = eo(seg(t, T.sheetUp, T.sheetUp + .22)) * (1 - eio(seg(t, T.apply + .05, T.apply + .27)));
    sheet.style.transform = 'translateY(' + ((1 - openU) * 100).toFixed(1) + '%)';
    wait.style.display = t >= T.sheetUp && t < T.cards ? 'block' : 'none';
    var wt = t < T.load[1] ? '추천 준비 중…' : '배경·장소 분석 중…';
    if (wait.textContent !== wt) wait.textContent = wt;
    cards.forEach(function (c, i) { setOpacity(c, seg(t, T.cards + i * .03, T.cards + .08 + i * .03)); c.classList.toggle('on', i === D.pick && t >= T.pick + .1); });
    setOpacity(guide, t >= T.pick + .1 ? .7 * seg(t, T.pick + .1, T.pick + .3) : 0);
    setOpacity(pill, openU);
    on.style.display = t >= T.apply + .2 ? 'block' : 'none';
    col.style.display = t >= T.apply + .25 ? 'block' : 'none';
    setOpacity(flash, t >= T.shot ? 1 - seg(t, T.shot, T.shot + .3) : 0);
    setOpacity(album, t >= T.shot + .15 ? 1 : 0);
    var tap = null;
    [T.tap, T.pick, T.apply, T.shot - .05].forEach(function (tt, i) { if (t > tt - .45 && t < tt + .35 && P && P.taps) tap = { p: P.taps[i], u: (t - tt + .45) / .8 }; });
    // 엄지가 오른쪽 아래에서 다가와 누르고(살짝 눌림 + 물결) 떠난다
    if (tap) {
      var u = clamp(tap.u, 0, 1), inU = eo(seg(u, 0, .38)), outU = eio(seg(u, .66, 1)), press = Math.sin(Math.PI * seg(u, .38, .66));
      var dx = 30 * (1 - inU) + 22 * outU, dy = 56 * (1 - inU) + 40 * outU;
      var jit = press > .2 ? Math.sin(t * 190) * 1.6 * press : 0;   // 햅틱: 누르는 동안 짧게 떨림
      thumb.style.transform = 'translate(' + (tap.p.bx - 28 + dx + jit).toFixed(1) + 'px,' + (tap.p.by - 4 + dy).toFixed(1) + 'px) rotate(-14deg) scale(' + (1 - .08 * press).toFixed(3) + ')';
      setOpacity(thumb, inU * (1 - outU));
      buzz.forEach(function (b, k) { b.style.opacity = (press * (k % 2 ? .55 : .9)).toFixed(2); });
      tapEl.style.left = tap.p.x + 'px'; tapEl.style.top = tap.p.y + 'px';
      tapEl.style.transform = 'scale(' + (0.6 + .7 * seg(u, .4, .9)).toFixed(2) + ')';
      setOpacity(tapEl, u > .4 ? .9 * (1 - seg(u, .45, .95)) : 0);
    } else { setOpacity(tapEl, 0); setOpacity(thumb, 0); }

    // 카메라 위 관절 · ① 관절 좌표 · 장소
    var f = frameAt(t), L = liveAt(t);
    skc.set(f.kp, f.kc);
    drawPlace(placeAt(t));
    // ② 배경 · 풀 · 추천: 누르기 전에는 실시간 후보, 누르면 그 프레임으로 고정
    var tapped = t >= T.calc;
    drawGrid(tapped ? D.query.grid : L.grid, tapped ? seg(t, T.calc, T.calc + .4) : 1);
    var s1 = seg(t, T.calc + .35, T.calc + .6), s2 = seg(t, T.calc + .6, T.calc + .8), s3 = seg(t, T.calc + .8, T.calc + 1.0);
    drawLoad(eo(seg(t, T.load[1] - .45, T.load[1])), t >= T.load[0]);
    drawRails(t); drawFormula(t);
    funnel.forEach(function (li, i) { var v = i === 0 ? (t >= T.load[1] ? 1 : .35) : [s1, s2, s3][i - 1]; setOpacity(li, i === 0 ? v : v > 0 ? .35 + .65 * v : .35); });
    drawTops(t < T.calc + .85 ? 'wait' : t < T.img + 2.9 ? 'blank' : 'fixed', L);
    tops.forEach(function (li, i) { li.classList.toggle('pick', i === D.pick && t >= T.pick + .1); if (li._sk) setOpacity(li._sk, seg(t, T.calc + .85 + i * .12, T.calc + 1.15 + i * .12)); });
    // ③ 가이드 · 자세 점수 · 결과: 적용 전에는 추천 1순위(누르기 전은 실시간 1순위)와 비교
    // ② 관절 비교: 누르기 전에는 카메라 속 내 관절, 누르면 그 순간의 관절에 추천 6장의 관절을 차례로 겹쳐 보고(그 칸에 테두리), 고르면 그 후보
    var q = D.frames[D.query.frame], c0 = T.calc + .85, c1 = T.img + 2.9, cmpI = -1;
    if (t < T.tap) drawSkCmp(-1, f, '카메라 속 내 관절');
    else if (t < c0) drawSkCmp(-1, q, '누른 순간의 내 관절');
    else if (t < c1) { cmpI = Math.min(5, Math.floor((t - c0) / ((c1 - c0) / 6))); drawSkCmp(cmpI, q, poseTag(cmpI)); }
    else if (t < T.pick + .1) drawSkCmp(0, q, poseTag(0));
    else drawSkCmp(D.pick, q, (D.pick + 1) + '위 · 고른 가이드');
    tops.forEach(function (li, i) { li.classList.toggle('od-cmp', i === cmpI); });
    // ③ 고른 가이드(적용하면 날아와 앉음) · 찍은 사진
    if (t >= T.apply + .7) drawBox(gph, 'assets/img/ondevice/top' + (D.pick + 1) + '.jpg', '고른 가이드');
    else drawBox(gph, '', '가이드를 고르기 전');
    var tr = trackAt(t);
    if (t >= T.apply) { num.textContent = Math.round(tr.v); badge.style.visibility = tr.m ? 'visible' : 'hidden'; }
    else { num.textContent = '–'; badge.style.visibility = 'hidden'; }
    num.classList.remove('pre');
    drawChart(t);
    if (t >= T.shot + .6) drawResult('assets/img/ondevice/shot.jpg', '촬영 <b>' + Math.round(trackAt(T.shot).v) + '점</b>');
    else drawResult('', '촬영 전');
    result.style.opacity = '';
    drawFx(t);
  }

  // 멈춘 모습(쪽 밖 · 인쇄): 시트가 열리고 4번째가 골라져 가이드가 뜬 채, 사람이 그 자세로 선 셔터 순간
  function renderStatic() {
    // 영상이 한 번 불려 왔으면 셔터 순간 프레임에 세운다(안 불렸으면 첫 화면 그림이 그 프레임)
    if (video.getAttribute('src') && video.readyState >= 1) { try { video.currentTime = T.shot - .02; } catch (e) {} }
    sheet.style.transform = '';
    wait.style.display = 'none';
    cards.forEach(function (c, i) { c.style.opacity = ''; c.classList.toggle('on', i === D.pick); });
    guide.style.opacity = .7; pill.style.opacity = ''; on.style.display = 'none'; col.style.display = 'none';
    flash.style.opacity = 0; album.style.opacity = 1; tapEl.style.opacity = 0;
    var f = D.frames[frameIdx(D.shotSrc)];
    skc.set(f.kp, f.kc);
    drawPlace(D.frames[D.query.frame].pl);
    drawGrid(D.query.grid, 1); drawLoad(1);
    funnel.forEach(function (li) { li.style.opacity = ''; });
    drawTops('fixed');
    tops.forEach(function (li, i) { li.style.opacity = ''; li.classList.toggle('pick', i === D.pick); });
    drawSkCmp(D.pick, D.frames[D.query.frame], (D.pick + 1) + '위 · 고른 가이드');
    tops.forEach(function (li) { li.classList.remove('od-cmp'); });
    drawBox(gph, 'assets/img/ondevice/top' + (D.pick + 1) + '.jpg', '고른 가이드');
    layoutRails(); if (railA) { railA.classList.remove('hot'); railB.classList.remove('hot'); } load.classList.remove('hot');
    fRows.forEach(function (r) { r.classList.remove('on'); });
    heads.forEach(function (h) { h.classList.remove('cur'); });
    num.textContent = Math.round(trackAt(T.shot).v); num.classList.remove('pre'); badge.style.visibility = 'visible';
    drawChart(chartEnd);
    drawResult('assets/img/ondevice/shot.jpg', '촬영 <b>' + Math.round(trackAt(T.shot).v) + '점</b>');
    result.style.opacity = '';
    $$('.od-fx > *').forEach(function (e) { e.style.opacity = 0; });
    thumb.style.opacity = 0;
    layoutRails();
  }

  // ---------- 쪽에 들어오면 돌리고, 떠나면 멈춘 모습
  var running = false, raf = 0, fallback0 = 0, introT = 0, INTRO = 1800, REVEAL = 600;
  function now() {
    // 영상이 불려 왔으면 영상 시간을 따른다(스페이스로 멈추면 화면도 그 자리에 멈춤). 아직이면 시계로
    if (video.readyState >= 2) return video.ended ? T.total : video.currentTime;
    return Math.max(0, Math.min(T.total, (performance.now() - fallback0) / 1000));
  }
  function loop() {
    if (!running) return;
    render(now());
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running) return;
    if (!video.getAttribute('src')) video.src = video.getAttribute('data-src');
    measure();
    running = true; fallback0 = performance.now() + INTRO + REVEAL;
    try { video.currentTime = 0; } catch (e) {}
    video.pause();
    body.classList.add('od-intro');
    clearTimeout(introT);
    introT = setTimeout(function () {
      body.classList.remove('od-intro');
      introT = setTimeout(function () {
        if (!running) return;
        fallback0 = performance.now();
        var p = video.play(); if (p && p.catch) p.catch(function () {});
      }, REVEAL);
    }, INTRO);
    loop();
  }
  function stop() {
    running = false; cancelAnimationFrame(raf);
    clearTimeout(introT); body.classList.remove('od-intro');
    video.pause();
    renderStatic();
  }
  // 한 번만: 끝나면 마지막 장면(촬영 직후)에 그대로 둔다. 스페이스로 다시 틀면 처음부터
  video.loop = false;
  function sync() { if (slide.classList.contains('active')) start(); else stop(); }
  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('beforeprint', function () { running = false; cancelAnimationFrame(raf); video.pause(); renderStatic(); });
  window.addEventListener('afterprint', sync);
  window.addEventListener('resize', function () { if (running) measure(); });
  // 확인용(헤드리스 캡처): 원하는 시각의 모습을 그린다
  window.__od16 = { T: T, render: function (t) { running = false; cancelAnimationFrame(raf); measure(); render(t); }, still: function () { running = false; renderStatic(); } };
  P = {};
  renderStatic();
  sync();
})();
