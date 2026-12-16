// Peakpic Go West: 탐방 동선 지도(일차 선택) · 표지 확대 렌즈
(function () {
  // 상태: ok 섭외 확정 · pend 섭외 중 · field 현장 검증 · visit 견학 · prep 정리 · base 이동
  var ST = { ok: '섭외 확정', pend: '섭외 중', field: '현장 검증', visit: '견학', prep: '정리', base: '이동' };
  var DAYS = [
    { d: 1, date: '1. 6.(수)', title: '도착 · 시내 답사', h: 3, items: [
      ['~15:00', '인천 출발 → SFO 도착, BART로 숙소(Union Square) 이동', 'base'],
      ['16:30–18:30', 'Union Square · Powell St 관광객 동선 관찰, 주말 B2C 테스트 장소 답사', 'field'],
      ['20:00–21:00', '영문 빌드 · 미국 전용 프레임 · 영문 QR 포스터 세팅, 역할 점검', 'prep']] },
    { d: 2, date: '1. 7.(목)', title: 'San Jose: KIC · KOTRA · LIFE4CUTS', h: 7.5, items: [
      ['10:00–12:00', 'KIC 실리콘밸리 간담회: 미국 앱 출시 · 법인 · CCPA 상담', 'ok'],
      ['13:30–15:30', 'KOTRA 실리콘밸리무역관 상담(13:30, 12/16 회신) → SJSU · 다운타운 현장 검증', 'ok'],
      ['16:00–18:30', 'LIFE4CUTS H Mart San Jose 관찰 · 이용객 인터뷰, 한인 상권 QR 포토존 제안', 'pend'],
      ['20:30–21:30', '간담회 회의록 정리 · 토의', 'prep']] },
    { d: 3, date: '1. 8.(금)', title: 'Palo Alto · Menlo Park', h: 7, items: [
      ['10:00–12:00', 'Stanford 캠퍼스(겨울학기) 대학생 QR 네컷 체험 테스트 · 설문', 'field'],
      ['13:00–15:00', 'Computer History Museum: 카메라 · 이미징 · AI 전시 조사', 'visit'],
      ['15:30–17:30', 'Meta 현직자 기술 간담회(노수진 멘토): 카메라 · AR UX, 온디바이스 포즈 AI', 'ok'],
      ['20:00–21:00', '설문 · 간담회 결과 1차 정리', 'prep']] },
    { d: 4, date: '1. 9.(토)', title: 'SF Japantown · Union Square', h: 7, items: [
      ['11:00–15:00', 'Japantown 한국식 포토부스(LIFE4CUTS 등) 관찰 · 이용객 인터뷰 · 체험 테스트', 'field'],
      ['16:00–18:00', 'Union Square 관광객 B2C 테스트(영문 QR 포스터, 체험 후 설문 · 인터뷰)', 'field'],
      ['20:00–21:00', '설문 결과 정리, 체험 동선 보완', 'prep']] },
    { d: 5, date: '1. 10.(일)', title: "Pier 39 · Fisherman's Wharf", h: 7, items: [
      ['11:00–15:00', '관광객(커플 · 친구 · 가족) B2C 테스트 · 심층 인터뷰', 'field'],
      ['15:30–17:30', '상점 · 카페 점주 인터뷰, 매장 전용 프레임 · QR을 현장에서 만들어 무료 파일럿 제안', 'field'],
      ['20:00–21:00', '중간 결과 정리, 제품 개선 과제 도출', 'prep']] },
    { d: 6, date: '1. 11.(월)', title: 'Sunnyvale · Santa Clara', h: 7.5, items: [
      ['10:00–12:00', 'Plug and Play Tech Center 일대 현장 검증(회신 시 견학 · 간담회)', 'pend'],
      ['13:30–15:30', 'Bay Area K Group 등 한인 창업가 · 초기 투자사 미팅', 'pend'],
      ['16:00–18:30', 'Westfield Valley Fair · Santana Row 쇼핑객 B2C 테스트 · 인터뷰', 'field'],
      ['20:30–21:30', '간담회 회의록 정리 · 토의', 'prep']] },
    { d: 7, date: '1. 12.(화)', title: 'Berkeley · 파일럿 설치', h: 8, items: [
      ['10:00–12:00', 'Berkeley SkyDeck · Downtown Berkeley 현장 검증(회신 시 견학)', 'field'],
      ['12:30–14:30', 'UC Berkeley · Telegraph Ave 대학생 체험 테스트 · 설문', 'field'],
      ['15:30–17:30', '파일럿 수락 매장 재방문: 전용 프레임 · QR 포스터 설치', 'field'],
      ['19:30–21:30', '최종 결과 공유, 후속 사업화 계획 수립', 'prep']] },
    { d: 8, date: '1. 13.(수)', title: '정리 · 귀국', h: 1.5, items: [
      ['08:30–10:00', '결과보고서 초안 · 증빙(회의록 · 사진 · 설문) 정리', 'prep'],
      ['오후', 'SFO 출발 → 1. 14.(목) 저녁 인천 도착', 'base']] }
  ];

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ · /g, '\u00a0· '); }

  Array.prototype.forEach.call(document.querySelectorAll('[data-gw-map]'), function (root) {
    var tabs = root.querySelector('.gw-tabs');
    var panel = root.querySelector('.gw-day');
    var maps = root.querySelectorAll('.gw-mapwrap, .gw-sfwrap');
    var html = '<button class="all on" data-d="0">전체<small>8일</small></button>';
    DAYS.forEach(function (x) { html += '<button data-d="' + x.d + '">' + x.d + '<small>' + x.date.replace(/\(.\)/, '') + '</small></button>'; });
    tabs.innerHTML = html;
    function render(d) {
      Array.prototype.forEach.call(tabs.children, function (b) { b.classList.toggle('on', +b.getAttribute('data-d') === d); });
      Array.prototype.forEach.call(maps, function (m) { if (d) m.setAttribute('data-sel', d); else m.removeAttribute('data-sel'); });
      if (!d) {
        panel.innerHTML = '<h4>8일 전체 동선<span class="hr">숫자를 누르면 그날 동선</span></h4><ol class="all-list">' + DAYS.map(function (x) {
          return '<li data-d="' + x.d + '"><b>' + x.d + '</b><span class="dd">' + x.date + '</span><span class="tt">' + esc(x.title) + '</span><span class="hh">' + x.h + '시간</span></li>';
        }).join('') + '</ol>';
        Array.prototype.forEach.call(panel.querySelectorAll('li[data-d]'), function (li) { li.addEventListener('click', function () { render(+li.getAttribute('data-d')); }); });
        return;
      }
      var x = DAYS[d - 1];
      panel.innerHTML = '<h4><span class="dt">' + d + '일차 · ' + x.date + '</span>' + esc(x.title) + '<span class="hr">활동 ' + x.h + '시간</span></h4><ol>' + x.items.map(function (it) {
        return '<li><span class="tm">' + it[0] + '</span><span>' + esc(it[1]) + '</span><span class="st ' + it[2] + '">' + ST[it[2]] + '</span></li>';
      }).join('') + '</ol>';
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) render(+b.getAttribute('data-d')); });
    render(0);
    // 지도 위 장소를 누르면 그 장소가 들어 있는 첫 일차로
    Array.prototype.forEach.call(root.querySelectorAll('.stop[class*=" d"]'), function (g) {
      g.style.cursor = 'pointer';
      g.addEventListener('click', function () { var m = g.getAttribute('class').match(/\bd(\d)\b/); if (m && !g.classList.contains('hotel')) render(+m[1]); });
    });
  });

  // 일정표(4×2 카드): 짧은 문구
  var SHORT = { 1: ["인천 출발 → SFO 도착 · 숙소 이동", "Union Square 동선 · 테스트 장소 답사", "영문 QR 포스터 · 미국 프레임 세팅"], 2: ["KIC 간담회: 미국 출시 · 법인 · CCPA", "KOTRA 상담 → SJSU 현장 검증", "LIFE4CUTS H Mart 관찰 · 인터뷰", "간담회 회의록 정리 · 토의"], 3: ["Stanford 학생 네컷 체험 · 설문", "Computer History Museum 조사", "Meta 기술 간담회(노수진 멘토)", "설문 · 간담회 1차 정리"], 4: ["Japantown 한국식 부스 관찰 · 인터뷰", "Union Square 관광객 체험 · 설문", "설문 정리 · 체험 동선 보완"], 5: ["관광객 네컷 체험 · 심층 인터뷰", "상점 · 카페 점주에 무료 파일럿 제안", "중간 정리 · 제품 개선 과제"], 6: ["Plug and Play 일대 현장 검증", "한인 창업가 · 초기 투자사 미팅", "Valley Fair · Santana Row 체험", "간담회 회의록 정리 · 토의"], 7: ["SkyDeck · Downtown Berkeley 검증", "UC Berkeley 학생 체험 · 설문", "수락 매장에 QR 포스터 설치", "최종 결과 공유 · 후속 계획"], 8: ["결과보고서 초안 · 증빙 정리", "SFO 출발 → 1. 14.(목) 인천 도착"] };
  Array.prototype.forEach.call(document.querySelectorAll('[data-gw-tt]'), function (tt) {
    tt.innerHTML = DAYS.map(function (x) {
      return '<article class="dcard"><header><b>' + x.d + '</b><div><p>' + x.date + '<em>활동 ' + x.h + '시간</em></p><h4>' + esc(x.d === 2 ? 'San Jose: KIC · KOTRA' : x.title) + '</h4></div></header><ol>' + x.items.map(function (it, k) {
        return '<li class="' + it[2] + '"><i>' + it[0] + '</i><span>' + esc(SHORT[x.d][k]) + '</span></li>';
      }).join('') + (x.d === 8 ? '<li class="tot"><b>48.5<small>시간</small></b><span>현지 활동 합계<br>기준 28시간 이상</span></li>' : '') + '</ol></article>';
    }).join('');
  });
})();
