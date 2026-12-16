/* 쪽마다 잘림 · 넘침 · 빈 공간을 잰다 (tools/audit.py가 index.html에 끼워 헤드리스 Chrome으로 돌림) */
(function () {
  function run() {
    var out = [], st = document.getElementById('stage'), slides = [].slice.call(document.querySelectorAll('.slide'));
    st.style.transform = 'none';
    slides.forEach(function (s, i) {
      slides.forEach(function (x) { x.classList.remove('active'); }); s.classList.add('active');
      var R = s.getBoundingClientRect(), foot = R.top + 1080 - 56, iss = [];
      var name = function (e) { return (e.className && e.className.baseVal === undefined ? e.tagName.toLowerCase() + '.' + String(e.className).trim().split(/\s+/).join('.') : e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 18) + '"'; };
      var leaf = [];
      s.querySelectorAll('*').forEach(function (e) {
        if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return;
        var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
        var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
        var txt = [].some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
        var media = /^(IMG|VIDEO|SVG|CANVAS)$/i.test(e.tagName);
        if (txt) {
          var fs = parseFloat(cs.fontSize);
          if (fs < 16) iss.push(['작은글씨 ' + fs, name(e)]);
          // 글이 조상의 overflow:hidden 또는 아래 줄에 잘리는지
          var p = e.parentElement, rg = document.createRange(); rg.selectNodeContents(e); var t = rg.getBoundingClientRect();
          if (t.bottom > foot + 1 && !e.closest('.foot,footer') && t.top < foot) iss.push(['바닥넘침 ' + Math.round(t.bottom - foot), name(e)]);
          if (t.right > R.left + 1921 || t.left < R.left - 1) iss.push(['옆넘침', name(e)]);
          while (p && p !== s) { var pc = getComputedStyle(p); if (pc.overflow !== 'visible') { var q = p.getBoundingClientRect(); if (t.bottom > q.bottom + 2 || t.right > q.right + 2 || t.top < q.top - 2) { iss.push(['글잘림', name(e)]); break; } } p = p.parentElement; }
        }
        if (txt || media) leaf.push([r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]);
      });
      // 카드 안 아래 빈 공간
      s.querySelectorAll('.gw-box,.card,.mailcard,.col,.sec,.next,.unk,.org,.r,.pc,.mem,.b,.tile').forEach(function (c) {
        var r = c.getBoundingClientRect(); if (r.height < 120) return; var bot = r.top, top = r.bottom;
        c.querySelectorAll('*').forEach(function (e) { var q = e.getBoundingClientRect(); if (q.height < 2 || (e.children.length && !/^(IMG|svg|FIGURE)$/i.test(e.tagName))) return; if (getComputedStyle(e).position === 'absolute' && q.height > r.height * .9) { bot = r.bottom; top = r.top; return; } bot = Math.max(bot, q.bottom); top = Math.min(top, q.top); });
        var gap = r.bottom - bot; if (gap > 70 && gap / r.height > .22) iss.push(['카드빈칸 ' + Math.round(gap) + '/' + Math.round(r.height), name(c)]);
      });
      // 본문 영역(110~1810, 200~1000) 격자 빈 비율
      var W = 34, H = 16, hit = 0;
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var cx = 110 + (x + .5) * 1700 / W, cy = 230 + (y + .5) * 750 / H; if (leaf.some(function (b) { return cx >= b[0] - 14 && cx <= b[2] + 14 && cy >= b[1] - 14 && cy <= b[3] + 14; })) hit++; }
      out.push({ n: i + 1, id: s.dataset.id, empty: Math.round(100 - hit / W / H * 100), iss: iss });
    });
    var pre = document.createElement('pre'); pre.id = 'audit'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }
  window.addEventListener('load', function () { setTimeout(run, 2500); });
})();
