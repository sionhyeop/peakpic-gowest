/* 웹 덱 한 쪽을 파워포인트 개체 목록(글 · 도형 · 그림 · 영상 · 표 · 차트)으로 읽는다. extract.py가 헤드리스 Chrome에 넣어 돌린다. */
(function () {
  var stage = document.getElementById('stage');
  var st = document.createElement('style');
  st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}' +
    'html.iso,html.iso body,html.iso #deck,html.iso #stage{background:transparent!important}html.iso *{visibility:hidden!important}' +
    'html.iso .isoT,html.iso .isoT *{visibility:visible!important}' +
    'html.iso .isoB{visibility:visible!important;box-shadow:none!important;border-radius:0!important;border-color:transparent!important;color:transparent!important}html.iso .isoB::before,html.iso .isoB::after{visibility:hidden!important}';
  document.head.appendChild(st);
  stage.style.transform = 'none'; stage.style.left = '0'; stage.style.top = '0';
  var rid = 0, gid = 0, S, O, LAYER;
  var num = function (v) { return parseFloat(v) || 0; };
  function rect(e) { var r = e.getBoundingClientRect(); return { x: r.left - O.left, y: r.top - O.top, w: r.width, h: r.height }; }
  function color(c, op) { var m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; var p = m[1].split(/[ ,\/]+/).map(Number); var a = (p.length > 3 ? p[3] : 1) * (op == null ? 1 : op); return a < .004 ? null : [p[0], p[1], p[2], +a.toFixed(3)]; }
  function split(s) { var o = [], d = 0, c = ''; for (var i = 0; i < s.length; i++) { var k = s[i]; if (k === '(') d++; if (k === ')') d--; if (k === ',' && !d) { o.push(c.trim()); c = ''; } else c += k; } if (c.trim()) o.push(c.trim()); return o; }
  function radii(cs, w, h) { var m = Math.min(w, h); return ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(function (k) { var v = cs['border' + k + 'Radius'].split(' ')[0]; var r = /%/.test(v) ? num(v) / 100 * m : num(v); return Math.min(r, m / 2); }); }
  function shadows(s, op) {
    if (!s || s === 'none') return [];
    return split(s).map(function (x) { var c = color(x, op), n = x.replace(/rgba?\([^)]+\)/, '').match(/-?[\d.]+px/g).map(num); return { c: c, x: n[0], y: n[1], b: n[2] || 0, s: n[3] || 0, inset: /inset/.test(x) }; }).filter(function (x) { return x.c; });
  }
  function gradient(g, op) {
    var a = split(g.replace(/^linear-gradient\(/, '').replace(/\)$/, '')), ang = 180;
    if (/deg$/.test(a[0])) ang = num(a.shift()); else if (/^to /.test(a[0])) ang = { 'to right': 90, 'to left': 270, 'to top': 0, 'to bottom': 180 }[a.shift()] || 180;
    var stops = a.map(function (s) { var c = color(s, op) || [0, 0, 0, 0]; var m = /([\d.]+)%\s*$/.exec(s); if (/rgba?\([^)]*, 0\)/.test(s)) { var p = /rgba?\(([^)]+)\)/.exec(s)[1].split(/[ ,]+/).map(Number); c = [p[0], p[1], p[2], 0]; } return [m ? +m[1] : null, c]; });
    if (stops[0][0] == null) stops[0][0] = 0; if (stops[stops.length - 1][0] == null) stops[stops.length - 1][0] = 100;
    for (var i = 1; i < stops.length; i++) if (stops[i][0] == null) { var j = i; while (stops[j][0] == null) j++; stops[i][0] = stops[i - 1][0] + (stops[j][0] - stops[i - 1][0]) / (j - i + 1); }
    return { ang: ang, stops: stops };
  }
  function boxItem(cs, r, op, name) {
    var it = { t: 'box', x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, radii: radii(cs, r.w, r.h), name: name }, on = false;
    var c = color(cs.backgroundColor, op); if (c) { it.fill = c; on = true; }
    var bi = cs.backgroundImage;
    if (bi && bi !== 'none') { if (/^linear-gradient/.test(bi) && split(bi).length === 1) { it.grad = gradient(bi, op); on = true; } else { it.bg = bi; on = true; } }
    var B = ['Top', 'Right', 'Bottom', 'Left'].map(function (k) { return { w: cs['border' + k + 'Style'] === 'none' ? 0 : num(cs['border' + k + 'Width']), s: cs['border' + k + 'Style'], c: color(cs['border' + k + 'Color'], op) }; });
    if (B.every(function (b) { return b.w && b.c && b.w === B[0].w; })) { it.border = B[0]; on = true; }
    else if (B.some(function (b) { return b.w && b.c; })) { it.sides = B.map(function (b) { return b.w && b.c ? b : null; }); on = true; }
    var sh = shadows(cs.boxShadow, op); if (sh.length) { it.shadow = sh; on = true; }
    return on ? it : null;
  }
  var ASC = { 'GW Serif': 1.151, 'Pretendard Variable': .9521 };
  var seg = new Intl.Segmenter('ko', { granularity: 'grapheme' });
  var EMO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
  function isInline(e) { var d = getComputedStyle(e).display; return d === 'inline' || d === 'contents'; }
  function hasInlineText(e) { return [].some.call(e.childNodes, function (n) { return n.nodeType === 3 ? n.textContent.trim() : n.nodeType === 1 && n.tagName !== 'BR' && n.tagName.toLowerCase() !== 'svg' && isInline(n) && hasInlineText(n); }); }
  function textItem(e, cs, op) {
    var lines = [], cur = null, brk = false, extra = [];
    function put(ch, r, sty) {
      var emo = EMO.test(ch), asc = ASC[sty.fam] || .9521, base = emo && cur ? cur.base : r.y + asc * sty.fs;
      if (!cur || brk || (r.x < cur.x1 - 3 && base > cur.base + sty.fs * .4)) { cur = { runs: [], x0: r.x, x1: r.x, base: base, fs: 0 }; lines.push(cur); brk = false; }
      var sp = /\s/.test(ch); if (!cur.runs.length && sp) { return; }
      if (cur.runs.length && cur.adv != null && r.x - cur.adv > 1.2 && !sp) { cur.runs.push({ k: 'gap', s: sty, text: ' ', gap: r.x - cur.adv, x0: cur.adv, x1: r.x }); }
      cur.adv = r.x + r.w;
      var k = JSON.stringify(sty), last = cur.runs[cur.runs.length - 1];
      if (!last || last.k !== k) { last = { k: k, s: sty, text: '', x0: r.x, x1: r.x }; cur.runs.push(last); }
      last.text += sp ? ' ' : ch; if (!sp) { last.x1 = r.x + r.w; cur.x1 = Math.max(cur.x1, r.x + r.w); if (!emo && sty.fs >= cur.fs) { cur.fs = sty.fs; } }
    }
    (function walk(n, op2) {
      [].forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) {
          var p = c.parentElement, pc = getComputedStyle(p), deco = null;
          for (var q = p; q; q = q.parentElement) { var qc = getComputedStyle(q), dl = qc.textDecorationLine; if (dl && dl !== 'none') { deco = { l: dl, c: color(qc.textDecorationColor, 1) }; break; } if (q === e) break; }
          var sty = { fs: num(pc.fontSize), w: +pc.fontWeight, c: color(pc.color, op2) || [0, 0, 0, 0], fam: pc.fontFamily.split(',')[0].replace(/["']/g, ''), ls: pc.letterSpacing === 'normal' ? 0 : num(pc.letterSpacing), i: pc.fontStyle === 'italic', d: deco };
          if (pc.visibility === 'hidden') return;
          var txt = c.textContent; for (var g of seg.segment(txt)) {
            var ch = g.segment.replace(/⁠/g, ''); if (!ch) continue;
            var rg = document.createRange(); rg.setStart(c, g.index); rg.setEnd(c, g.index + g.segment.length);
            var rr = rg.getClientRects(); if (!rr.length) continue; var r = rr[rr.length - 1]; if (r.width < .05) continue;
            put(ch, { x: r.left - O.left, y: r.top - O.top, w: r.width }, sty);
          }
        } else if (c.nodeType === 1) {
          if (c.tagName === 'BR') { brk = true; return; }
          if (/^\s*✈\s*$/.test(c.textContent)) { var q0 = rect(c); extra.push({ t: 'raster', r: raster(c, 'el', '비행기'), x: q0.x, y: q0.y, w: q0.w, h: q0.h, rot: 0, alt: '' }); return; }
          if (isInline(c)) walk(c, op2 * num(getComputedStyle(c).opacity));
        }
      });
    })(e, op);
    lines = lines.filter(function (l) { return l.runs.some(function (r) { return r.text.trim(); }); });
    if (!lines.length) return null;
    lines.forEach(function (l) { l.runs[l.runs.length - 1].text = l.runs[l.runs.length - 1].text.replace(/\s+$/, ''); l.runs = l.runs.filter(function (r) { return r.text; }).map(function (r) { return { text: r.text, s: r.s, gap: r.gap || 0, x0: r.x0, x1: r.x1 }; }); });
    var r = rect(e), pl = num(cs.paddingLeft) + num(cs.borderLeftWidth), pr = num(cs.paddingRight) + num(cs.borderRightWidth), al = 'l', ta = cs.textAlign;
    if (ta === 'center' || ta === '-webkit-center') al = 'ctr'; else if (ta === 'right' || ta === 'end') al = 'r';
    if (/flex/.test(cs.display) && /center/.test(cs.justifyContent) && cs.flexDirection === 'row' && lines.length === 1) { var cx = (lines[0].x0 + lines[0].x1) / 2; if (Math.abs(cx - (r.x + r.w / 2)) < 3) al = 'ctr'; }
    var lh = cs.lineHeight === 'normal' ? 1.193 * lines[0].fs : num(cs.lineHeight);
    return { t: 'text', tag: e.tagName.toLowerCase(), cls: String(e.className), x: r.x + pl, w: r.w - pl - pr, bx: r.x, by: r.y, bw: r.w, bh: r.h, rot: 0, al: al, lh: lh, lines: lines, vert: /vertical/.test(cs.writingMode) ? e.textContent.trim() : false, extra: extra, pid: e.tagName === 'LI' ? (e.parentElement.__g = e.parentElement.__g || ++gid) : 0, li: e.tagName === 'LI' };
  }
  function cblock(e) { while (e && e !== S) { var c = getComputedStyle(e); if (c.position !== 'static' || c.transform !== 'none') return e; e = e.parentElement; } return S; }
  function pseudo(e, which, op, txt) {
    var cs = getComputedStyle(e, which); if (cs.content === 'none' || cs.content === 'normal' || cs.display === 'none' || cs.visibility === 'hidden') return [];
    var o = op * num(cs.opacity); if (o < .01) return [];
    var str = cs.content.replace(/^"|"$/g, ''), bb = cs.boxSizing === 'border-box', bl = num(cs.borderLeftWidth), br = num(cs.borderRightWidth), bt = num(cs.borderTopWidth), bo = num(cs.borderBottomWidth);
    var w = num(cs.width) + (bb ? 0 : bl + br + num(cs.paddingLeft) + num(cs.paddingRight)), h = num(cs.height) + (bb ? 0 : bt + bo + num(cs.paddingTop) + num(cs.paddingBottom)), x, y;
    if (cs.position === 'absolute') { var cb = cblock(e), R = rect(cb); x = R.x + cb.clientLeft + num(cs.left) + num(cs.marginLeft); y = R.y + cb.clientTop + num(cs.top) + num(cs.marginTop); }
    else { var er = rect(e), ec = getComputedStyle(e); if (!/flex/.test(ec.display)) return []; x = er.x + e.clientLeft + num(ec.paddingLeft); y = er.y + er.h / 2 - h / 2; }
    if (txt && e.tagName === 'LI' && cs.position === 'absolute') {
      if (str) { txt.bullet = { ch: str, c: color(cs.color, o), x: x }; return []; }
      if (w <= 14 && Math.abs(w - h) < 1 && color(cs.backgroundColor, o)) { txt.bullet = { ch: '•', c: color(cs.backgroundColor, o), x: x, d: w }; return []; }
    }
    if (w < .5 && h < .5 && !bl && !br) return [];
    if (num(cs.width) === 0 && num(cs.height) === 0 && br && color(cs.borderRightColor)) return [{ t: 'tri', x: x, y: y, w: br, h: bt + bo, rot: 0, fill: color(cs.borderRightColor, o), name: '화살표' }];
    var u = /^url\("([^"]+)"\)$/.exec(cs.backgroundImage), it;
    if (u) it = { t: 'img', src: u[1], x: x, y: y, w: w, h: h, d: { x: x, y: y, w: w, h: h }, rot: 0, radii: [0, 0, 0, 0], a: o, alt: /seal/.test(u[1]) ? '케이네컷 낙관' : '' };
    else it = boxItem(cs, { x: x, y: y, w: w, h: h }, o, '장식');
    if (!it) return [];
    if (cs.transform !== 'none') { var m = cs.transform.match(/-?[\d.e-]+/g).map(Number); it.rot = Math.atan2(m[1], m[0]) * 180 / Math.PI; it.x += m[4]; it.y += m[5]; if (it.d) { it.d.x += m[4]; it.d.y += m[5]; } }
    it.z = cs.zIndex === 'auto' ? 0 : +cs.zIndex; it.pos = cs.position; return [it];
  }
  function clip(items, r, rad) {
    return items.filter(function (it) {
      if (it.rot) return true;
      if (it.t === 'text') { var m = it.lines[0]; return m.base > r.y && m.base - m.fs < r.y + r.h && m.x0 < r.x + r.w && m.x1 > r.x; }
      var x0 = Math.max(it.x, r.x), y0 = Math.max(it.y, r.y), x1 = Math.min(it.x + it.w, r.x + r.w), y1 = Math.min(it.y + it.h, r.y + r.h);
      if (x1 - x0 < .5 || y1 - y0 < .5) return false;
      if (!it.radii) it.radii = [0, 0, 0, 0];
      var near = function (a, b) { return Math.abs(a - b) < 1.2; };
      if (near(x0, r.x) && near(y0, r.y)) it.radii[0] = Math.max(it.radii[0], rad[0]);
      if (near(x1, r.x + r.w) && near(y0, r.y)) it.radii[1] = Math.max(it.radii[1], rad[1]);
      if (near(x1, r.x + r.w) && near(y1, r.y + r.h)) it.radii[2] = Math.max(it.radii[2], rad[2]);
      if (near(x0, r.x) && near(y1, r.y + r.h)) it.radii[3] = Math.max(it.radii[3], rad[3]);
      it.x = x0; it.y = y0; it.w = x1 - x0; it.h = y1 - y0; return true;
    });
  }
  function mapItems(items, M, ox, oy) {
    var s = Math.hypot(M[0], M[1]), a = Math.atan2(M[1], M[0]) * 180 / Math.PI;
    var P = function (x, y) { return [ox + M[0] * (x - ox) + M[2] * (y - oy) + M[4], oy + M[1] * (x - ox) + M[3] * (y - oy) + M[5]]; };
    items.forEach(function (it) {
      if (it.t === 'text') { it.map = { M: M, ox: ox, oy: oy, a: a, s: s }; return; }
      var c = P(it.x + it.w / 2, it.y + it.h / 2);
      if (it.d) { var q = P(it.d.x + it.d.w / 2, it.d.y + it.d.h / 2); if (Math.abs(a) < .05) it.d = { x: q[0] - it.d.w * s / 2, y: q[1] - it.d.h * s / 2, w: it.d.w * s, h: it.d.h * s }; else { it.d = { x: it.d.x + c[0] - (it.x + it.w / 2), y: it.d.y + c[1] - (it.y + it.h / 2), w: it.d.w, h: it.d.h }; } }
      it.w *= s; it.h *= s; it.x = c[0] - it.w / 2; it.y = c[1] - it.h / 2; it.rot = (it.rot || 0) + (Math.abs(a) < .05 ? 0 : a); if (it.radii) it.radii = it.radii.map(function (v) { return v * s; });
    });
  }
  function raster(e, mode, name) { var at = mode === 'bg' ? 'data-bid' : 'data-rid', id = e.getAttribute(at) || 'r' + (++rid); e.setAttribute(at, id); return { id: id, mode: mode, name: name }; }
  function imgItem(e, cs, op) {
    var fe = e, ff = 'none'; for (var fi = 0; fi < 2 && fe; fi++, fe = fe.parentElement) { var fv = getComputedStyle(fe).filter; if (/^drop-shadow/.test(fv)) { ff = fv; break; } }
    var r = rect(e), pad = ['Left', 'Top', 'Right', 'Bottom'].map(function (k) { return num(cs['padding' + k]) + num(cs['border' + k + 'Width']); });
    var c = { x: r.x + pad[0], y: r.y + pad[1], w: r.w - pad[0] - pad[2], h: r.h - pad[1] - pad[3] }, nw = e.naturalWidth, nh = e.naturalHeight, f = cs.objectFit, d = { x: c.x, y: c.y, w: c.w, h: c.h };
    if (f === 'cover' || f === 'contain') {
      var k = f === 'cover' ? Math.max(c.w / nw, c.h / nh) : Math.min(c.w / nw, c.h / nh), op2 = cs.objectPosition.split(' ').map(function (v, i) { var free = (i ? c.h - nh * k : c.w - nw * k); return /%/.test(v) ? num(v) / 100 * free : num(v); });
      d = { x: c.x + op2[0], y: c.y + op2[1], w: nw * k, h: nh * k };
    }
    var v = { x: Math.max(c.x, d.x), y: Math.max(c.y, d.y) }; v.w = Math.min(c.x + c.w, d.x + d.w) - v.x; v.h = Math.min(c.y + c.h, d.y + d.h) - v.y;
    var full = Math.abs(v.w - r.w) < 1.5 && Math.abs(v.h - r.h) < 1.5;
    return { t: 'img', src: e.currentSrc || e.src, x: v.x, y: v.y, w: v.w, h: v.h, d: d, nw: nw, nh: nh, rot: 0, radii: full ? radii(cs, r.w, r.h) : [0, 0, 0, 0], a: op, alt: e.alt || '', shadow: ff !== 'none' ? shadows(ff.replace(/^drop-shadow\((.*)\)$/, '$1'), op) : [] };
  }
  function svgTexts(e) {
    var out = [];
    e.querySelectorAll('text').forEach(function (t) {
      var cs = getComputedStyle(t), m = t.getScreenCTM(), fs = num(cs.fontSize) * Math.hypot(m.a, m.b), r = rect(t), y = num(t.getAttribute('y')), x = num(t.getAttribute('x')), a = cs.textAnchor;
      out.push({ t: 'text', tag: 'svgtext', cls: t.getAttribute('class') || '', x: r.x, w: r.w, bx: r.x, by: r.y, bw: r.w, bh: r.h, rot: 0, al: a === 'middle' ? 'ctr' : a === 'end' ? 'r' : 'l', lh: fs * 1.2, lines: [{ x0: r.x, x1: r.x + r.w, base: m.b * x + m.d * y + m.f - O.top, fs: fs, runs: [{ text: t.textContent, s: { fs: fs, w: +cs.fontWeight, c: color(cs.fill, 1), fam: 'Pretendard Variable', ls: 0, i: false, d: null } }] }], vert: false, pid: 0 });
    });
    return out;
  }
  function paint(e, op) {
    var cs = getComputedStyle(e); if (cs.display === 'none') return [];
    op *= num(cs.opacity); if (op < .01) return [];
    if (cs.transform !== 'none' && e !== S) {
      var M = cs.transform.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
      if (M.length === 6 && (Math.abs(M[1]) > 1e-4 || Math.abs(M[0] - 1) > 1e-3)) {
        var old = e.style.getPropertyValue('transform'), pr = e.style.getPropertyPriority('transform'); e.style.setProperty('transform', 'none', 'important');
        var r0 = rect(e), o = cs.transformOrigin.split(' ').map(num), its = inner(e, getComputedStyle(e), op);
        if (old) e.style.setProperty('transform', old, pr); else e.style.removeProperty('transform');
        mapItems(its, M, r0.x + o[0], r0.y + o[1]); return its;
      }
    }
    return inner(e, cs, op);
  }
  function inner(e, cs, op) {
    var out = [], tag = e.tagName.toLowerCase(), cl = e.classList, r = rect(e), vis = cs.visibility !== 'hidden';
    if (!LAYER && (cl.contains('foot') || cl.contains('part-idx'))) return [];
    if (/^(script|style|video|nav)$/.test(tag) && !(LAYER && tag === 'nav')) return [];
    if (tag === 'img') return vis && e.naturalWidth ? (function () { var it = imgItem(e, cs, op), b = boxItem(cs, r, op, '그림 바탕'); if (b && !b.border && !b.shadow) b = null; return b ? [b, it] : [it]; })() : [];
    if (/^\s*✈\s*$/.test(e.textContent) && !e.children.length) return [{ t: 'raster', r: raster(e, 'el', '비행기'), x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, alt: '' }];
    if (cl.contains('gi')) return [{ t: 'raster', r: raster(e, 'el', '아이콘'), x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, alt: '' }];
    if (cl.contains('flags')) { var fb = boxItem(cs, r, op, '국기 띠'); var fl = [].map.call(e.children, function (c) { var q = rect(c); return c.tagName === 'I' ? textItem(c, getComputedStyle(c), op) : { t: 'raster', r: raster(c, 'el', '국기'), x: q.x, y: q.y, w: q.w, h: q.h, rot: 0, alt: '국기' }; }); return [fb].concat(fl).filter(Boolean); }
    if (tag === 'svg') {
      if (r.w < 2) return [];
      if (cl.contains('dl-chart')) return [{ t: 'chart', kind: 'downloads', x: r.x, y: r.y, w: r.w, h: r.h, rot: 0 }].concat(svgTexts(e), [].map.call(e.querySelectorAll('path.ev'), function (p) { var q = rect(p); return { t: 'ev', x: q.x, y: q.y, w: q.w, h: q.h, rot: 0 }; }));
      if (e.closest('.donut')) return [{ t: 'chart', kind: 'budget', x: r.x, y: r.y, w: r.w, h: r.h, rot: 0 }];
      var lab = e.getAttribute('aria-label') || ''; return [{ t: 'raster', r: raster(e, 'el', lab ? '그림: ' + lab.slice(0, 30) : '그림'), x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, alt: lab }];
    }
    if (tag === 'table') {
      var T = { t: 'table', x: r.x, y: r.y, w: r.w, h: r.h, rot: 0, rows: [] }, ic = [];
      e.querySelectorAll('tr').forEach(function (tr) { T.rows.push({ h: rect(tr).h, cells: [].map.call(tr.children, function (td) { var c = getComputedStyle(td), q = rect(td); td.querySelectorAll('.gi').forEach(function (g) { ic = ic.concat(paint(g, op)); }); return { x: q.x, y: q.y, w: q.w, h: q.h, fill: color(c.backgroundColor, 1), bb: num(c.borderBottomWidth) ? { w: num(c.borderBottomWidth), c: color(c.borderBottomColor, 1) } : null, text: textItem(td, c, op) }; }) }); });
      return [T].concat(ic);
    }
    var name = e.id || (String(e.className).split(' ')[0] || tag);
    if (vis && e !== S) { var b = boxItem(cs, r, op, name); if (b) { if (b.bg) b.r = raster(e, 'bg', '배경'); out.push(b); } }
    var isVid = cl.contains('vid') && e.getAttribute('data-video');
    if (isVid) { var v = e.querySelector('video'), cv = v ? getComputedStyle(v).objectFit : 'cover'; out.push({ t: 'video', key: isVid, fit: cv, rate: +e.getAttribute('data-rate') || 1, x: r.x + e.clientLeft, y: r.y + e.clientTop, w: e.clientWidth, h: e.clientHeight, rot: 0, radii: radii(cs, r.w, r.h), alt: e.getAttribute('data-label') || '' }); }
    var txt = vis && hasInlineText(e) ? textItem(e, cs, op) : null, low = [], mid = [], pos = [];
    var add = function (items, z, p) { if (p && z < 0) low.push([z, items]); else if (p) pos.push([z, items]); else mid.push(items); };
    pseudo(e, '::before', op, txt).forEach(function (p) { add([p], p.z, p.pos !== 'static'); });
    (function kids(n) {
      [].forEach.call(n.children, function (c) {
        if (isVid && (c.tagName === 'IMG' || c.tagName === 'VIDEO' || c.classList.contains('vchap'))) return;
        var cc = getComputedStyle(c);
        if (cc.display === 'inline' && c.tagName !== 'IMG' && c.tagName.toLowerCase() !== 'svg') { var bx = boxItem(cc, rect(c), op, '강조'); if (bx) mid.push([bx]); kids(c); return; }
        if (cc.display === 'contents') { kids(c); return; }
        add(paint(c, op), cc.zIndex === 'auto' ? 0 : +cc.zIndex, cc.position !== 'static' || (cc.zIndex !== 'auto'));
      });
    })(e);
    if (!isVid) pseudo(e, '::after', op, null).forEach(function (p) { add([p], p.z, p.pos !== 'static'); });
    var srt = function (a) { return a.map(function (x, i) { return [x[0], i, x[1]]; }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }).map(function (x) { return x[2]; }); };
    srt(low).concat(mid, txt ? [[txt].concat(txt.extra || [])] : [], srt(pos)).forEach(function (x) { out = out.concat(x); });
    if (e !== S && cs.overflow !== 'visible') { var own = out[0] && out[0].t === 'box' && out[0].name === name ? out.shift() : null; out = clip(out, { x: r.x + e.clientLeft, y: r.y + e.clientTop, w: e.clientWidth, h: e.clientHeight }, radii(cs, r.w, r.h).map(function (v) { return Math.max(0, v - e.clientLeft); })); if (own) out.unshift(own); }
    return out;
  }
  window.__slide = function (i, layer) {
    var all = [].slice.call(document.querySelectorAll('.slide')); all.forEach(function (x) { x.classList.remove('active'); }); S = all[i]; S.classList.add('active'); O = S.getBoundingClientRect(); LAYER = layer;
    S.querySelectorAll('[data-rid],[data-bid]').forEach(function (q) { q.removeAttribute('data-rid'); q.removeAttribute('data-bid'); }); S.removeAttribute('data-bid');
    var cs = getComputedStyle(S), out = paint(S, 1), bg = { c: color(cs.backgroundColor, 1) }; if (cs.backgroundImage !== 'none') bg.r = raster(S, 'bg', '배경');
    return JSON.stringify({ id: S.getAttribute('data-id'), part: S.getAttribute('data-part'), dark: S.classList.contains('dark'), cover: S.classList.contains('kr'), bg: bg, items: out });
  };
  window.__layer = function (i) {  // 하단 바 · 대주제 안내 · 낙관
    var all = [].slice.call(document.querySelectorAll('.slide')); all.forEach(function (x) { x.classList.remove('active'); }); S = all[i]; S.classList.add('active'); O = S.getBoundingClientRect(); LAYER = true;
    var o = [], f = S.querySelector('.foot'), n = S.querySelector('.part-idx'), h = S.querySelector(':scope > header'); if (f) o = o.concat(paint(f, 1)); if (n) o = o.concat(paint(n, 1)); if (h) o = o.concat(pseudo(h, '::after', 1, null)); LAYER = false; return JSON.stringify(o);
  };
  window.__iso = function (id, on) { var e = document.querySelector('[data-rid="' + id + '"]') || document.querySelector('[data-bid="' + id + '"]'); document.documentElement.classList.toggle('iso', on); var c = document.querySelector('[data-rid="' + id + '"]') ? 'isoT' : 'isoB'; e.classList.toggle(c, on); var r = e.getBoundingClientRect(); return JSON.stringify([r.left, r.top, r.width, r.height]); };
})();
