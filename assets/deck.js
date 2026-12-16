(function () {
  var stage = document.getElementById('stage');
  var bar = document.getElementById('bar');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var total = slides.length;
  var current = 0;

  function pad(n) { return typeof n === 'number' && n < 10 ? '0' + n : '' + n; }

  // 수정 번호: <html data-rev data-rev-date data-rev-author>에서 읽는다
  var root = document.documentElement;
  var rev = root.getAttribute('data-rev') || '';
  var revLabel = rev ? ['수정 ' + rev,
    (root.getAttribute('data-rev-date') || '').replace(/-/g, '.'),
    root.getAttribute('data-rev-author') || ''].filter(Boolean).join(' · ') : '';

  // 모든 슬라이드에 쪽번호와 수정 번호가 들어간 하단 바를 붙인다
  // data-nonum 쪽(10 · 11쪽 사이 기술 개요)은 쪽번호를 세지 않는다 → 뒤 쪽번호가 밀리지 않음.
  // 값이 있으면(data-nonum="10-1") 그 글자를 쪽번호 자리에 그대로 쓰고, 비어 있으면 쪽번호를 달지 않는다.
  // 주소(#N)는 그대로 덱 순서라, 기술 개요 뒤로는 주소 번호가 화면 쪽번호보다 1 크다
  var pageNo = [], numbered = 0;
  slides.forEach(function (s) { pageNo.push(s.hasAttribute('data-nonum') ? (s.getAttribute('data-nonum') || 0) : ++numbered); });
  slides.forEach(function (s, i) {
    var foot = document.createElement('div');
    foot.className = 'foot';
    foot.innerHTML =
      '<div class="brand">Peakpic<span>비가시연구소 · Venture Frontier</span>' + (revLabel ? '<em class="rev"></em>' : '') + '</div>' +
      '<div class="right"><span class="sec"></span>' +
      (pageNo[i] ? '<span class="page" title="두 번 눌러 쪽 번호로 이동">' + pad(pageNo[i]) + '<small>/ ' + pad(numbered) + '</small></span>' : '') + '</div>';
    foot.querySelector('.sec').textContent = s.getAttribute('data-section') || '';
    if (revLabel) foot.querySelector('.rev').textContent = revLabel;
    s.appendChild(foot);
  });

  // 오른쪽 위 대주제 인덱스(01 문제 › 02 서비스 › 시연 › …): 지금 쪽의 대주제를 강조. 대주제는 쪽의 data-part를 덱 순서대로 모은 것
  // 도입(표지 · 목차) · 마무리 · 부록 표지 · 영상 한 장짜리 쪽(위 줄을 따로 씀)에는 달지 않고, 부록 쪽에는 끝에 '부록'을 붙여 강조한다
  var PART_SKIP = { '도입': 1, '마무리': 1, '부록': 1 };
  var PART_SHORT = { '04 수행 과정 · 사업화': '04 사업화' };
  var parts = [];
  slides.forEach(function (s) {
    var p = s.getAttribute('data-part');
    if (p && !PART_SKIP[p] && parts.indexOf(p) < 0) parts.push(p);
  });
  slides.forEach(function (s) {
    var p = s.getAttribute('data-part');
    if (!p || p === '도입' || p === '마무리' || s.classList.contains('divider') || s.classList.contains('closing') || s.classList.contains('cover') || s.classList.contains('videoslide')) return;
    var nav = document.createElement('nav');
    nav.className = 'part-idx';
    nav.setAttribute('aria-label', '발표 순서');
    var list = p === '부록' ? parts.concat('부록') : parts;
    list.forEach(function (name, k) {
      if (k) { var sep = document.createElement('i'); sep.textContent = '›'; nav.appendChild(sep); }
      var item = document.createElement('span');
      item.textContent = PART_SHORT[name] || name;
      if (name === p) { item.className = 'on'; item.setAttribute('aria-current', 'step'); }
      nav.appendChild(item);
    });
    s.appendChild(nav);
  });

  // 수정 보기(R 키): data-rev가 달린 쪽에 표시를 붙이고, 바뀐 쪽 목록을 띄운다
  var changed = [];
  slides.forEach(function (s, i) {
    var r = s.getAttribute('data-rev');
    if (!r) return;
    var note = s.getAttribute('data-rev-note') || '';
    var badge = document.createElement('div');
    badge.className = 'rev-badge';
    badge.textContent = '수정 ' + r + '에서 바뀜' + (note ? ' · ' + note : '');
    s.appendChild(badge);
    changed.push({ index: i, rev: r, note: note });
  });
  var panel = document.createElement('aside');
  panel.className = 'rev-panel';
  var head = document.createElement('h4');
  head.textContent = revLabel || '수정 내역';
  panel.appendChild(head);
  // 수정 표시는 누적이다: 쪽마다 마지막으로 바꾼 수정 번호가 붙는다 (REVISIONS.md)
  var count = document.createElement('p');
  count.textContent = '수정 1 이후 바뀐 쪽 ' + changed.length + '개 · 쪽마다 마지막으로 바꾼 수정 번호';
  panel.appendChild(count);
  if (changed.length) {
    var list = document.createElement('ol');
    changed.forEach(function (c) {
      var li = document.createElement('li');
      li.setAttribute('data-go', c.index);
      li.innerHTML = '<b></b><span></span>';
      li.querySelector('b').textContent = pad(c.index + 1) + '쪽';
      li.querySelector('span').textContent = '수정 ' + c.rev + (c.note ? ' · ' + c.note : '');
      li.addEventListener('click', function () { go(c.index); });
      list.appendChild(li);
    });
    panel.appendChild(list);
  } else {
    var empty = document.createElement('p');
    empty.textContent = '아직 바뀐 쪽이 없습니다.';
    panel.appendChild(empty);
  }
  var tip = document.createElement('p');
  tip.className = 'rev-tip';
  tip.textContent = '이전 버전과 나란히 보기: C 키 또는 위 메뉴의 "버전 비교" · 자세한 내역은 REVISIONS.md · R 키로 닫기';
  panel.appendChild(tip);
  stage.appendChild(panel);

  // 현장 사진 칸: assets/photos/<이름>.(jpg|jpeg|png|webp) 파일이 있으면 채우고, 없으면 자리 표시
  Array.prototype.forEach.call(document.querySelectorAll('.photo[data-photo]'), function (box) {
    var key = box.getAttribute('data-photo');
    var label = box.getAttribute('data-label') || '';
    var exts = ['jpg', 'jpeg', 'png', 'webp', 'JPG', 'PNG'];
    var i = 0;
    var img = new Image();
    img.alt = label;
    img.onload = function () {
      box.style.setProperty('--bg', 'url("' + img.src + '")');
      box.appendChild(img);
    };
    img.onerror = function () {
      i += 1;
      if (i < exts.length) { img.src = 'assets/photos/' + key + '.' + exts[i]; return; }
      box.classList.add('empty');
      box.innerHTML = '<b>사진 넣을 자리</b><span></span><code></code>';
      box.querySelector('span').textContent = label;
      box.querySelector('code').textContent = 'assets/photos/' + key + '.jpg';
    };
    img.src = 'assets/photos/' + key + '.' + exts[0];
  });

  // 영상 칸(.vid[data-video]): assets/video/<이름>.mp4 가 있으면 칸 안의 그림 대신 소리 없이 반복 재생한다.
  // 첫 화면(PDF로 인쇄할 때도 이것)은 assets/video/<이름>.jpg. 영상은 그 쪽의 앞뒤 한 쪽 안에 왔을 때 불러온다.
  // 파일이 없으면 칸 안의 그림을 그대로 두고, 수정 보기(R)에서만 "영상 넣을 자리"와 경로를 보여 준다 (assets/video/README.md).
  var vids = [];
  function exists(url, cb) {
    if (/^https?:$/.test(location.protocol)) {
      fetch(url, { method: 'HEAD' }).then(function (r) { cb(r.ok); }, function () { cb(false); });
      return;
    }
    var probe = document.createElement('video');
    probe.preload = 'metadata'; probe.muted = true;
    probe.onloadedmetadata = function () { cb(true); probe.removeAttribute('src'); probe.load(); };
    probe.onerror = function () { cb(false); };
    probe.src = url;
  }
  function loadNear() {
    vids.forEach(function (o) {
      if (Math.abs(o.slide - current) <= 1 && !o.v.getAttribute('src')) o.v.src = o.src;
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.vid[data-video]'), function (box) {
    var key = box.getAttribute('data-video');
    var src = 'assets/video/' + key + '.mp4';
    exists(src, function (ok) {
      if (!ok) { box.classList.add('empty'); return; }
      var v = document.createElement('video');
      v.className = 'clip';
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      ['muted', 'loop', 'playsinline'].forEach(function (a) { v.setAttribute(a, ''); });
      v.poster = 'assets/video/' + key + '.jpg';
      // 칸에 data-rate="1.5"가 있으면 그 배속으로 튼다(23쪽 현장 영상). 영상을 불러올 때 playbackRate가 기본값으로 돌아가므로 기본값째 바꾼다
      var rate = +box.getAttribute('data-rate');
      if (rate > 0) v.defaultPlaybackRate = v.playbackRate = rate;
      // 칸에 data-loop-from="23"이 있으면 처음부터 한 번 튼 뒤, 그 초부터 끝까지만 반복한다(15쪽 포즈 데이터: 마지막 공장 장면만 반복)
      var loopFrom = parseFloat(box.getAttribute('data-loop-from'));
      if (loopFrom >= 0) {
        v.loop = false; v.removeAttribute('loop');
        v.addEventListener('ended', function () {
          try { v.currentTime = loopFrom; } catch (err) {}
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        });
      }
      box.insertBefore(v, box.firstChild);
      box.classList.add('has-video');
      if (box.hasAttribute('data-chapters')) chapterBar(box, v);
      var o = { v: v, src: src, slide: slides.indexOf(box.closest('.slide')) };
      vids.push(o);
      loadNear();
      if (o.slide === current) startClips(slides[current]);
    });
  });

  // 영상 칸에 data-chapters="0:참고 사진|3.7:포즈 · 맥락 뽑기|…"가 있으면, 커서를 영상 아래쪽에 가져갈 때 진행 막대와
  // 장면 표시가 나타나고 표시(또는 막대)를 누르면 그 시각으로 넘어가 재생한다(13쪽 포즈 데이터 영상, 2026-11-26)
  function chapterBar(box, v) {
    var marks = box.getAttribute('data-chapters').split('|').map(function (x) {
      var i = x.indexOf(':'); return { t: parseFloat(x.slice(0, i)), name: x.slice(i + 1) };
    }).filter(function (m) { return m.t >= 0; });
    var zone = document.createElement('div'); zone.className = 'vchap';
    zone.innerHTML = '<div class="vchap-in"><div class="vchap-track"><i class="vchap-fill"></i></div></div>';
    var track = zone.querySelector('.vchap-track'), fill = zone.querySelector('.vchap-fill');
    var btns = marks.map(function (m, k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'vchap-mark';
      b.innerHTML = '<span><b>' + (k + 1) + '</b>' + m.name + '</span>';
      b.addEventListener('click', function (e) { e.stopPropagation(); seek(m.t); });
      track.appendChild(b); return b;
    });
    box.appendChild(zone);
    function dur() { return isFinite(v.duration) && v.duration > 0 ? v.duration : 0; }
    function place() {
      var d = dur(); if (!d) return;
      marks.forEach(function (m, k) { btns[k].style.left = (m.t / d * 100) + '%'; });
    }
    function seek(t) {
      var sl = box.closest('.slide'); if (sl) sl.classList.remove('vpaused');
      try { v.currentTime = t; } catch (err) {}
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      tick();
    }
    function tick() {
      var d = dur(); if (!d) return;
      fill.style.width = (v.currentTime / d * 100) + '%';
      var cur = 0; marks.forEach(function (m, k) { if (v.currentTime >= m.t - .05) cur = k; });
      btns.forEach(function (b, k) { b.classList.toggle('on', k === cur); });
    }
    track.addEventListener('click', function (e) {
      var r = track.getBoundingClientRect(), d = dur(); if (!d || !r.width) return;
      seek(Math.max(0, Math.min(d - .05, (e.clientX - r.left) / r.width * d)));
    });
    v.addEventListener('loadedmetadata', place);
    v.addEventListener('timeupdate', tick);
    v.addEventListener('seeked', tick);
    place();
  }

  // 반복 영상 재생: 한 쪽에 여러 개면 동시에 돌리지 않고 SEQ_MS(6초)씩 하나만 차례로 재생한다(시선을 하나씩 끌도록).
  // 쪽에 data-seq="<밀리초>"가 있으면 그 간격으로 돈다(4쪽 공감 장면은 4초).
  // 차례가 아닌 영상은 멈추고 조금 어둡게 둔다(.slide.vseq .vid:not(.playing), deck.css). 차례가 오면 처음부터 다시
  // data-seq="all"이면 차례 없이 모든 영상을 동시에 반복 재생한다(26쪽).
  // data-seq="chain"이면 칸의 data-chain 순서대로 한 번씩 재생하고 마지막 장면에 멈춘 채 다음 영상으로 넘어간다.
  // 마지막 영상만 반복한다. 마지막 칸에 data-once가 있으면 그것도 한 번만(23쪽: 현장 영상 1.5배속 → 정산 메일 한 번, 계산서 장면에 멈춤).
  var SEQ_MS = 6000, seqTimer = null, seqRun = 0, seqResume = null, seqStep = null;
  function playFromStart(v) {
    try { v.currentTime = 0; } catch (err) {}
    v.playbackRate = v.defaultPlaybackRate;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function startClips(slide) {
    clearTimeout(seqTimer);
    seqResume = null; seqStep = null;
    slides.forEach(function (s) { s.classList.remove('vpaused'); });
    var run = ++seqRun;
    var clips = Array.prototype.filter.call(slide.querySelectorAll('video.clip'), function (v) { return !v.classList.contains('manual'); });
    var mode = slide.getAttribute('data-seq');
    slide.classList.toggle('vseq', clips.length > 1 && mode !== 'all' && mode !== 'chain');
    if (mode === 'chain' && clips.length > 1) {
      var rank = function (v) { return +v.closest('.vid').getAttribute('data-chain') || 99; };
      var order = clips.slice().sort(function (a, b) { return rank(a) - rank(b); });
      order.forEach(function (v, k) {
        // 마지막 영상만 반복. 칸에 data-once가 있으면 마지막 영상도 한 번만 틀고 마지막 장면에 멈춘다(23쪽 정산 메일)
        v.onended = null; v.loop = k === order.length - 1 && !v.closest('.vid').hasAttribute('data-once'); v.pause();
        try { v.currentTime = 0; } catch (err) {}
      });
      var chainAt = 0;
      // 칸에 data-rest="2.5"가 있으면 다 돈 뒤 그 초의 장면에 멈춰 둔다(23쪽 현장 영상: 끝 장면 대신 줄 선 장면)
      function rest(v) {
        var t = parseFloat(v.closest('.vid').getAttribute('data-rest'));
        v.pause();
        if (t >= 0) { try { v.currentTime = t; } catch (err) {} }
      }
      function step(k) {
        if (run !== seqRun) return;
        chainAt = k;
        var v = order[k];
        playFromStart(v);
        if (k === order.length - 1) return;
        var done = false;
        function go() {
          if (done || run !== seqRun) return;
          done = true; clearTimeout(seqTimer); v.onended = null;
          rest(v);
          step(k + 1);
        }
        v.onended = go;
        // 영상을 못 불러와 ended가 오지 않을 때를 대비한 상한
        seqTimer = setTimeout(go, ((isFinite(v.duration) && v.duration > 0 ? v.duration : 8) / (v.playbackRate || 1) + 2) * 1000);
      }
      step(0);
      // 방향키: 다음 · 앞 영상 칸으로(뒤 칸은 처음으로 돌려 둔다). 끝 칸을 넘으면 false → 쪽을 넘김
      seqStep = function (dir) {
        var to = chainAt + dir;
        if (to < 0 || to >= order.length) return false;
        clearTimeout(seqTimer); slide.classList.remove('vpaused');
        order.forEach(function (v, i) { v.onended = null; if (i !== to) { v.pause(); if (i > to) { try { v.currentTime = 0; } catch (err) {} } else rest(v); } });
        step(to);
        return true;
      };
      return;
    }
    if (clips.length < 2 || mode === 'all') { clips.forEach(playFromStart); return; }
    var turn = 0, ms = +mode || SEQ_MS;
    function next() {
      clips.forEach(function (v, k) {
        var box = v.closest('.vid');
        if (box) box.classList.toggle('playing', k === turn);
        if (k === turn) playFromStart(v); else v.pause();
      });
      turn = (turn + 1) % clips.length;
      seqTimer = setTimeout(next, ms);
    }
    next();
    // 스페이스로 멈췄다가 다시 틀면 지금 영상부터 한 칸 시간만큼 이어서 돈다
    seqResume = function () { clearTimeout(seqTimer); seqTimer = setTimeout(function () { if (run === seqRun) next(); }, ms); };
    // 방향키: 다음 · 앞 영상 칸으로 바로(첫 칸에서 ← · 끝 칸에서 →는 false → 쪽을 넘김)
    seqStep = function (dir) {
      var cur = (turn - 1 + clips.length) % clips.length, to = cur + dir;
      if (to < 0 || to >= clips.length) return false;
      clearTimeout(seqTimer); slide.classList.remove('vpaused');
      turn = to; next();
      return true;
    };
  }

  function fit() {
    var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.setProperty('--scale', scale);
  }

  function go(n, replace, jump) {
    // jump: 쪽번호 입력 · 아래 막대로 고른 쪽은 칸 단계를 거치지 않고 바로 그 쪽으로
    // [data-zoom] 쪽은 '다음' · '이전'이 먼저 칸을 오간다(칸 띄우기 시작 · 다음 칸 · 앞 칸). 칸이 받지 않을 때만 쪽을 넘긴다
    if (!replace && !jump && slides[current] && window.deckZoomStep && (n === current + 1 || n === current - 1) &&
        window.deckZoomStep(slides[current], n - current)) return;
    // 영상 칸이 여럿인 쪽(3쪽 · 26쪽)은 '다음' · '이전'이 먼저 영상 칸을 하나씩 오간다. 끝 칸을 넘을 때만 쪽을 넘긴다
    if (!replace && !jump && seqStep && (n === current + 1 || n === current - 1) && seqStep(n - current)) return;
    current = Math.max(0, Math.min(total - 1, n));
    slides.forEach(function (s, i) { s.classList.toggle('active', i === current); });
    // data-over-prev 쪽(19쪽 '예산보다 공간'): 앞 쪽을 그대로 아래에 두고, 이 쪽은 90% 검은 막으로 그 위에 얹힌다
    var over = slides[current].hasAttribute('data-over-prev');
    slides.forEach(function (s, i) { s.classList.toggle('under', over && i === current - 1); });
    if (window.navPrevBtn) { window.navPrevBtn.disabled = current === 0; window.navNextBtn.disabled = current === total - 1; }
    bar.style.width = ((current + 1) / total * 100) + '%';
    Array.prototype.forEach.call(panel.querySelectorAll('li'), function (li) {
      li.classList.toggle('on', +li.getAttribute('data-go') === current);
    });
    // 영상: 직접 트는 영상(.manual)은 쪽을 떠나면 멈추기만 하고, 나머지는 쪽에 들어오면 처음부터 재생
    loadNear();
    Array.prototype.forEach.call(document.querySelectorAll('video.clip'), function (v) {
      if (v.classList.contains('manual') || !slides[current].contains(v)) v.pause();
    });
    startClips(slides[current]);
    var hash = '#' + (current + 1);
    if (location.hash !== hash) {
      if (replace) history.replaceState(null, '', hash); else history.pushState(null, '', hash);
    }
  }

  function fromHash() {
    var n = parseInt(location.hash.slice(1), 10);
    return isNaN(n) ? 0 : n - 1;
  }

  // 영상이 있는 쪽: 스페이스(또는 P · K)로 그 쪽 영상을 모두 멈추고 다시 튼다. 차례로 도는 쪽은 차례 타이머도 함께 멈춘다.
  // 직접 트는 영상(39쪽)은 멈춰 있으면 튼다. 영상이 없는 쪽이면 false(스페이스는 다음 쪽)
  var vtoast = document.createElement('div');
  vtoast.className = 'vtoast';
  document.body.appendChild(vtoast);
  var vtoastTimer = null;
  function toast(msg) {
    vtoast.textContent = msg; vtoast.classList.add('show');
    clearTimeout(vtoastTimer); vtoastTimer = setTimeout(function () { vtoast.classList.remove('show'); }, 1400);
  }
  function toggleVideos() {
    var s = slides[current];
    var vs = Array.prototype.filter.call(s.querySelectorAll('video'), function (v) { return v.getAttribute('src') || v.currentSrc; });
    if (!vs.length) return false;
    var play = function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    if (s.classList.contains('vpaused')) {
      s.classList.remove('vpaused');
      (s._vResume || vs).forEach(play);
      if (seqResume) seqResume();
      toast('▶ 다시 재생');
      return true;
    }
    var playing = vs.filter(function (v) { return !v.paused; });
    if (!playing.length) { play(vs[0]); toast('▶ 재생'); return true; }
    clearTimeout(seqTimer);
    s._vResume = playing;
    playing.forEach(function (v) { v.pause(); });
    s.classList.add('vpaused');
    toast('⏸ 멈춤 · 스페이스로 다시 재생');
    return true;
  }

  // 단계 그림([data-stepper="초 초 …"], 11쪽 세션 연결): 쪽에 들어오면 정한 초마다 a1, a2 …(지금 단계 n#)를 붙이고 data-cycle초마다 반복.
  // 쪽 밖 · 전체 흐름도 · 인쇄 때는 모든 단계가 붙은 완성 모습(run 없음)
  var printing = false;
  var steppers = Array.prototype.map.call(document.querySelectorAll('[data-stepper]'), function (el) {
    return { el: el, slide: el.closest('.slide'), times: el.getAttribute('data-stepper').trim().split(/\s+/).map(Number), cycle: +el.getAttribute('data-cycle') || 8, t0: 0, last: null };
  });
  function stepSet(o, cls) {
    var key = cls.join(' ');
    if (key === o.last) return;
    o.last = key;
    for (var i = 1; i <= o.times.length; i++) { o.el.classList.remove('a' + i); o.el.classList.remove('n' + i); }
    o.el.classList.remove('run');
    cls.forEach(function (c) { o.el.classList.add(c); });
  }
  function stepTick() {
    steppers.forEach(function (o) {
      var on = !printing && o.slide === slides[current] && !document.body.classList.contains('board-open');
      if (!on) { o.t0 = 0; stepSet(o, o.times.map(function (x, i) { return 'a' + (i + 1); })); return; }
      if (!o.t0) o.t0 = performance.now();
      var t = ((performance.now() - o.t0) / 1000) % o.cycle, at = 0, cls = ['run'];
      o.times.forEach(function (x, i) { if (t >= x) at = i + 1; });
      for (var i = 1; i <= at; i++) cls.push('a' + i);
      if (at) cls.push('n' + at);
      stepSet(o, cls);
    });
  }
  if (steppers.length) {
    setInterval(stepTick, 80);
    window.addEventListener('beforeprint', function () { printing = true; stepTick(); });
    window.addEventListener('afterprint', function () { printing = false; });
  }

  // 숫자 굴리기([data-roll="40"], 20쪽 40통): 쪽에 들어오면 자리마다 0~9 띠가 촤라락 올라가 그 숫자에 멈춘다.
  // 쪽 밖 · 전체 흐름도 썸네일 · 인쇄에서는 처음부터 마지막 숫자(띠가 멈춘 자리)
  var rolls = Array.prototype.map.call(document.querySelectorAll('[data-roll]'), function (el) {
    var digits = el.getAttribute('data-roll').split(''), strips = [];
    el.textContent = '';
    el.setAttribute('aria-label', digits.join(''));
    digits.forEach(function (d, i) {
      var col = document.createElement('span'), strip = document.createElement('span');
      col.className = 'rd'; strip.className = 'rs'; col.setAttribute('aria-hidden', 'true');
      if (!/\d/.test(d)) { strip.textContent = d; col.appendChild(strip); el.appendChild(col); return; }
      var turns = 2 + (digits.length - 1 - i), seq = [];   // 앞자리일수록 한 바퀴씩 덜, 끝자리가 가장 오래 돈다
      for (var k = 0; k < turns * 10 + (+d) + 1; k++) seq.push(k % 10);
      strip.innerHTML = seq.map(function (n) { return '<i>' + n + '</i>'; }).join('');
      strip._n = seq.length - 1; strip._dur = 1.1 + .35 * (digits.length - 1 - i);
      strip.style.transform = 'translateY(' + (-strip._n) + 'em)';
      col.appendChild(strip); el.appendChild(col); strips.push(strip);
    });
    return { slide: el.closest('.slide'), strips: strips, on: false };
  });
  function rollSync() {
    rolls.forEach(function (r) {
      var on = r.slide === slides[current] && !document.body.classList.contains('board-open');
      if (on === r.on) return;
      r.on = on;
      r.strips.forEach(function (s) {
        if (!on) { s.style.transition = 'none'; s.style.transform = 'translateY(' + (-s._n) + 'em)'; return; }
        s.style.transition = 'none'; s.style.transform = 'translateY(0)'; void s.offsetWidth;
        s.style.transition = 'transform ' + s._dur + 's cubic-bezier(.12,.7,.25,1) .25s';
        s.style.transform = 'translateY(' + (-s._n) + 'em)';
      });
    });
  }
  if (rolls.length) setInterval(rollSync, 100);

  // 구성 전체보기(board.js)가 열려 있거나 입력 칸에 쓰는 중이면 슬라이드 조작을 하지 않는다
  function boardOpen() { return document.body.classList.contains('board-open'); }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (boardOpen() || e.target.closest('input, textarea, [contenteditable]')) return;
    // 글자 키는 물리 키로 본다 (한글 입력 상태에서도 P · F · R이 동작하도록)
    var key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key;
    switch (key) {
      case ' ':
        e.preventDefault(); if (!toggleVideos()) go(current + 1); break;
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case 'Enter':
        e.preventDefault(); go(current + 1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
        e.preventDefault(); go(current - 1); break;
      case 'Home': e.preventDefault(); go(0); break;
      case 'End': e.preventDefault(); go(total - 1); break;
      case 'p': case 'P': case 'k': case 'K':
        toggleVideos();
        break;
      case 'r': case 'R':
        document.body.classList.toggle('rev-view');
        break;
      case 'f': case 'F':
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen();
        break;
    }
  });

  // 직접 트는 영상(.manual): 가운데 재생 버튼 · 영상 클릭 · P 키로 재생, 재생 중에는 버튼 숨김
  Array.prototype.forEach.call(document.querySelectorAll('video.manual'), function (v) {
    var slide = v.closest('.slide');
    var btn = slide.querySelector('.vs-play');
    function sync() { slide.classList.toggle('is-playing', !v.paused && !v.ended); }
    v.addEventListener('play', sync); v.addEventListener('pause', sync); v.addEventListener('ended', sync);
    if (btn) btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (v.ended) { try { v.currentTime = 0; } catch (err) {} }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });
  // [data-goto="쪽 id"] 버튼(부록 표지의 부록 목차): 그 쪽 번호를 채우고, 누르면 그 쪽으로 바로 간다
  Array.prototype.forEach.call(document.querySelectorAll('[data-goto]'), function (b) {
    var idx = -1;
    slides.forEach(function (s, i) { if (s.getAttribute('data-id') === b.getAttribute('data-goto')) idx = i; });
    if (idx < 0) { b.style.display = 'none'; return; }
    var pg = b.querySelector('.pg');
    if (pg) pg.textContent = pageNo[idx] ? pad(pageNo[idx]) : '';
    b.addEventListener('click', function (e) { e.stopPropagation(); b.blur(); go(idx); });
  });
  // [data-next] 버튼: 다음 쪽으로
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-next]')) go(current + 1);
  });

  // 아래 쪽번호를 두 번 누르면 번호를 적어 그 쪽으로 간다(2026-11-27 이상협 요청). 화면의 쪽번호 기준이라 '10-1'도 그대로 받는다.
  // Enter로 이동, Esc · 바깥을 누르면 취소. 없는 번호면 알려 주고 입력 칸을 그대로 둔다
  function pageIndex(v) {
    v = String(v).trim().replace(/쪽$/, '').replace(/\s+/g, '').replace(/^(\d+)[.·_](\d+)$/, '$1-$2');
    if (!v) return -1;
    for (var i = 0; i < total; i++) if (typeof pageNo[i] === 'string' && pageNo[i] === v) return i;
    if (!/^\d+$/.test(v)) return -1;
    var n = Math.max(1, Math.min(numbered, parseInt(v, 10)));
    for (var j = 0; j < total; j++) if (pageNo[j] === n) return j;
    return -1;
  }
  document.addEventListener('dblclick', function (e) {
    var pg = e.target.closest('.foot .page');
    if (!pg || boardOpen() || pg.querySelector('input')) return;
    e.preventDefault();
    var keep = pg.innerHTML, done = false;
    pg.classList.add('editing');
    pg.innerHTML = '<input class="pg-in" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label="이동할 쪽 번호"><small>/ ' + pad(numbered) + '</small>';
    var inp = pg.querySelector('input');
    inp.value = String(pageNo[current] || '');
    inp.focus(); inp.select();
    function close(to) {
      if (done) return; done = true;
      pg.innerHTML = keep; pg.classList.remove('editing');
      if (to >= 0 && to !== current) go(to, false, true);
    }
    inp.addEventListener('keydown', function (k) {
      k.stopPropagation();
      if (k.key === 'Enter') {
        k.preventDefault();
        var to = pageIndex(inp.value);
        if (to < 0) { toast('없는 쪽: ' + inp.value); inp.select(); return; }
        close(to);
      } else if (k.key === 'Escape') { k.preventDefault(); close(-1); }
    });
    inp.addEventListener('blur', function () { close(-1); });
  });

  // 아래 주황 막대: 누르거나 잡고 끌어 그 자리의 쪽으로 간다(2026-11-27 이상협 요청). 막대 위에 커서를 대면 굵어지고,
  // 끄는 동안 막대와 말풍선(쪽번호 · 제목)이 따라오고 손을 떼면 그 쪽으로 넘어간다
  var prog = bar.parentNode;
  var tip = document.createElement('div');
  tip.className = 'progress-tip';
  prog.appendChild(tip);
  // 부록이 시작하는 자리에 작은 점(커서를 댈 때만 보임, 글자 없이)
  for (var ai = 0; ai < total; ai++) {
    if (slides[ai].getAttribute('data-part') === '부록') {
      var mk = document.createElement('span');
      mk.className = 'progress-mark';
      mk.style.left = (ai / total * 100) + '%';
      prog.appendChild(mk);
      break;
    }
  }
  var dragIdx = -1;
  function progIdx(x) {
    var r = prog.getBoundingClientRect();
    return Math.max(0, Math.min(total - 1, Math.floor((x - r.left) / r.width * total)));
  }
  function slideName(s) {
    var h = s.querySelector('h1, h2');
    var t = (h ? h.textContent : '') || s.getAttribute('data-topic') || '';
    t = t.replace(/\s+/g, ' ').trim();
    return t.length > 34 ? t.slice(0, 33) + '…' : t;
  }
  function showTip(i) {
    tip.innerHTML = '<b></b><span></span>';
    tip.firstChild.textContent = pageNo[i] ? pad(pageNo[i]) : '·';
    tip.lastChild.textContent = slideName(slides[i]);
    var w = prog.offsetWidth, half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half + 8, Math.min(w - half - 8, (i + .5) / total * w)) + 'px';
  }
  prog.addEventListener('pointermove', function (e) {
    if (boardOpen()) return;
    var i = progIdx(e.clientX);
    showTip(i);
    if (dragIdx >= 0 && i !== dragIdx) { dragIdx = i; bar.style.width = ((i + 1) / total * 100) + '%'; }
  });
  prog.addEventListener('pointerdown', function (e) {
    if (boardOpen() || e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    try { prog.setPointerCapture(e.pointerId); } catch (err) {}
    dragIdx = progIdx(e.clientX);
    prog.classList.add('drag');
    bar.style.width = ((dragIdx + 1) / total * 100) + '%';
    showTip(dragIdx);
  });
  function dragEnd(e, cancel) {
    if (dragIdx < 0) return;
    var to = dragIdx; dragIdx = -1;
    prog.classList.remove('drag');
    if (!cancel && to !== current) go(to, false, true);
    else bar.style.width = ((current + 1) / total * 100) + '%';
  }
  prog.addEventListener('pointerup', function (e) { dragEnd(e, false); });
  prog.addEventListener('pointercancel', function (e) { dragEnd(e, true); });

  // 화면을 클릭해도 넘어가지 않는다(2026-11-24 이상협 요청). 넘기기는 화살표 버튼 · 키보드 · 밀기로만.
  // 화살표 버튼: 화면 양옆 가운데. 마우스를 움직이면 나타나고 멈추면 바로(0.7초) 숨는다(화살표 위에 올려 두면 그대로, deck.css .nav-arrow)
  var navPrev = document.createElement('button'), navNext = document.createElement('button');
  [[navPrev, 'prev', '이전 쪽', -1], [navNext, 'next', '다음 쪽', 1]].forEach(function (a) {
    a[0].type = 'button';
    a[0].className = 'nav-arrow ' + a[1];
    a[0].setAttribute('aria-label', a[2]);
    a[0].title = a[2];
    a[0].innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (a[3] < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
    a[0].addEventListener('click', function (e) { e.stopPropagation(); go(current + a[3]); a[0].blur(); });
    document.body.appendChild(a[0]);
  });
  window.navPrevBtn = navPrev; window.navNextBtn = navNext;
  navPrev.disabled = current === 0; navNext.disabled = current === total - 1;
  var navTimer = null, navXY = '';
  function navShow(ms) {
    if (boardOpen()) return;
    document.body.classList.add('nav-show');
    clearTimeout(navTimer);
    navTimer = setTimeout(function () {
      if (navPrev.matches(':hover') || navNext.matches(':hover')) { navShow(500); return; }
      document.body.classList.remove('nav-show');
    }, ms || 700);
  }
  document.addEventListener('mousemove', function (e) {
    var xy = e.clientX + ',' + e.clientY; // 슬라이드가 바뀌며 생기는 가짜 mousemove는 무시
    if (xy !== navXY) { navXY = xy; navShow(); }
  }, { passive: true });
  document.addEventListener('touchstart', function () { navShow(2000); }, { passive: true });

  // 커서도 1초 동안 움직이지 않으면 숨긴다(발표 화면을 가리지 않게). 전체 흐름도 · 버전 비교 · 팝업이 열려 있을 때는 숨기지 않는다 (deck.css .cursor-idle)
  var curTimer = null, curXY = '';
  function curIdle() {
    var b = document.body;
    if (b.classList.contains('board-open') || b.classList.contains('vc-open') || document.querySelector('.dm-pop:not([hidden])')) { curTimer = setTimeout(curIdle, 1000); return; }
    b.classList.add('cursor-idle');
  }
  document.addEventListener('mousemove', function (e) {
    var xy = e.clientX + ',' + e.clientY;
    if (xy === curXY) return;
    curXY = xy;
    document.body.classList.remove('cursor-idle');
    clearTimeout(curTimer);
    curTimer = setTimeout(curIdle, 1000);
  }, { passive: true });
  document.addEventListener('mousedown', function () { document.body.classList.remove('cursor-idle'); clearTimeout(curTimer); curTimer = setTimeout(curIdle, 1000); });
  curTimer = setTimeout(curIdle, 1000);

  var touchX = null;
  document.addEventListener('touchstart', function (e) { touchX = e.target.closest('.progress, .foot .page') ? null : e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (touchX === null || boardOpen()) return;
    var dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
  });

  // 전체 화면(F 키 · 메뉴 · 브라우저 자체 전체 화면)일 때 <html class="is-fullscreen">: 하단 바는 숨기고 쪽번호만 띄운다 (deck.css)
  var fsMq = window.matchMedia ? window.matchMedia('(display-mode: fullscreen)') : null;
  function syncFs() {
    root.classList.toggle('is-fullscreen', !!(document.fullscreenElement || document.webkitFullscreenElement || (fsMq && fsMq.matches)));
  }
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  if (fsMq && fsMq.addEventListener) fsMq.addEventListener('change', syncFs);
  syncFs();

  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', function () { go(fromHash(), true); });

  fit();
  go(fromHash(), true);
  window.deckGo = function (n) { go(n); };
})();

// 쪽에 data-zoom 이 있으면, 쪽에 들어와 '다음'(→ · 스페이스 · 오른쪽 화살표 버튼)을 한 번 누르면 [data-zoom-item] 칸을
// 하나씩 쪽 가운데로 크게 띄웠다가 제자리로 돌려놓는다(19쪽). 그 전에는 칸이 흐리게 기다린다.
// 그대로 두면 칸마다 data-hold(밀리초)만큼 머물고 다음 칸으로 넘어간다. 도는 중에 '다음'은 다음 칸, '이전'은 앞 칸을 바로 띄우고
// 그 칸부터 다시 저절로 이어 간다. 첫 칸에서 '이전'은 시작 전(흐린 대기)으로, 마지막 칸에서 '다음'은 전체 모습으로.
// 다 돈 뒤에는 '이전'이 마지막 칸을 다시 띄우고, '다음'은 다음 쪽. 쪽을 떠나면 바로 처음 모습으로 돌아간다.
(function () {
  var IN = 500, HOLD = 1850, GAP = 200;
  var ctl = new Map();
  window.deckZoomStep = function (slide, dir) {
    var c = ctl.get(slide);
    return c ? c.step(dir) : false;
  };
  document.querySelectorAll('.slide[data-zoom]').forEach(function (slide) {
    var timers = [];
    var items = Array.prototype.slice.call(slide.querySelectorAll('[data-zoom-item]'));
    // idle: 쪽 밖 · armed: 흐린 대기 · run: 칸을 도는 중 · done: 다 돈 뒤 전체 모습
    var mode = 'idle', cur = -1, focused = null;
    function clear() { timers.forEach(clearTimeout); timers = []; }
    function reset() {
      clear(); mode = 'idle'; cur = -1; focused = null;
      slide.classList.remove('zooming', 'has-focus', 'armed', 'zoom-done');
      items.forEach(function (el) { el.classList.remove('focus', 'seen'); el.style.transform = ''; });
    }
    function arm() { reset(); mode = 'armed'; slide.classList.add('zooming', 'armed'); }
    function focus(el) {
      // 칸을 제목 · 부제 아래부터 아래 쪽번호 줄 위까지의 영역 가운데로, 그 안에 들어오는 만큼 키운다(제목을 가리지 않게, 2026-11-25)
      var x = 0, y = 0, n = el;
      while (n && n !== slide) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      var w = el.offsetWidth, h = el.offsetHeight;
      var head = slide.querySelector('header'), foot = slide.querySelector('.foot');
      var top = head ? head.offsetTop + head.offsetHeight + 20 : 60;
      // data-zoom="manual"(17쪽)은 흰 막이 제목을 덮으므로 제목 위까지 써서 칸을 더 크게
      if (slide.getAttribute('data-zoom') === 'manual') top = 40;
      var cap = slide.querySelector('.zoom-cap');
      // 아래 설명 자막(.zoom-cap)이 있는 쪽은 그 자리만큼 비워 둔다
      var bottom = (foot ? foot.offsetTop : slide.offsetHeight) - 20 - (cap ? 76 : 0);
      var s = Math.min(1560 / w, (bottom - top) / h);
      // 다시 띄우는 칸도 칸 안 움직임(터미널 줄 · 사진 채우기)을 처음부터
      el.classList.remove('focus', 'seen'); void el.offsetWidth;
      // data-zoom-stay 칸(17쪽 01 · 04)은 키우지 않고 제자리에서 앞으로만(뒤는 흰 막)
      if (el.hasAttribute('data-zoom-stay')) el.style.transform = '';
      else el.style.transform = 'translate(' + (slide.offsetWidth / 2 - x - w / 2) + 'px,' + ((top + bottom) / 2 - y - h / 2) + 'px) scale(' + s.toFixed(3) + ')';
      el.classList.add('focus'); slide.classList.add('has-focus');
      focused = el;
      if (cap) cap.textContent = el.getAttribute('data-cap') || '';
      // 띄운 칸에 영상이 있으면 처음부터(19쪽 넷째 칸: 프레임 넘기기 → 시작)
      Array.prototype.forEach.call(el.querySelectorAll('video'), function (v) { try { v.currentTime = 0; } catch (err) {} var p = v.play(); if (p && p.catch) p.catch(function () {}); });
    }
    function unfocus(el, now) {
      el.style.transform = ''; el.classList.add('seen'); slide.classList.remove('has-focus');
      if (focused === el) focused = null;
      // 저절로 넘어갈 때는 제자리로 갈 때까지 위에 두고, 손으로 넘길 때는 바로 흰 막 아래로
      if (now) el.classList.remove('focus');
      else timers.push(setTimeout(function () { if (focused !== el) el.classList.remove('focus'); }, IN));
    }
    function show(i) {
      clear();
      mode = 'run'; cur = i;
      slide.classList.remove('armed', 'zoom-done'); slide.classList.add('zooming');
      if (focused && focused !== items[i]) unfocus(focused, true);
      items.forEach(function (el, k) { if (k !== i) el.classList.remove('focus'); });
      var el = items[i];
      focus(el);
      // data-zoom="manual" 이면 저절로 넘어가지 않고 '다음'을 눌러야 다음 칸(18쪽, 2026-11-25)
      if (slide.getAttribute('data-zoom') === 'manual') return;
      var hold = +el.getAttribute('data-hold') || HOLD;
      timers.push(setTimeout(function () {
        unfocus(el);
        timers.push(setTimeout(function () { if (i + 1 < items.length) show(i + 1); else finish(); }, IN + GAP));
      }, IN + hold));
    }
    function finish() {
      clear();
      if (focused) unfocus(focused);
      mode = 'done'; cur = items.length;
      slide.classList.remove('zooming');
      // 다 돌면 아래 고리(17쪽: 기록 → 다음 산정)를 한 번 강조
      slide.classList.remove('zoom-done'); void slide.offsetWidth; slide.classList.add('zoom-done');
    }
    function step(dir) {
      if (mode === 'armed') { if (dir > 0) { show(0); return true; } return false; }
      if (mode === 'done') { if (dir < 0) { show(items.length - 1); return true; } return false; }
      if (mode !== 'run') return false;
      // 칸이 제자리로 돌아가는 사이(다음 칸 전)에 '이전'을 누르면 방금 본 칸을 다시
      var target = dir > 0 ? cur + 1 : (focused ? cur - 1 : cur);
      if (target < 0) arm();
      else if (target >= items.length) finish();
      else show(target);
      return true;
    }
    ctl.set(slide, { step: step });
    var was = false;
    new MutationObserver(function () {
      var on = slide.classList.contains('active');
      if (on && !was) arm(); else if (!on && was) reset();
      was = on;
    }).observe(slide, { attributes: true, attributeFilter: ['class'] });
    if (slide.classList.contains('active')) { was = true; arm(); }
  });
})();
