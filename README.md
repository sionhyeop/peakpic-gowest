# Peakpic Go West

2026 Venture Frontier 해외 시장검증 2차 대면심사 발표 자료(비가시연구소 · 이상협 · 이주연).
QR 한 장으로 찍는 인생네컷 포토존 Peakpic의 샌프란시스코 · 실리콘밸리 시장검증 계획입니다.

- 웹에서 보기: GitHub Pages 주소(저장소 Settings → Pages)
- 넘기기: `→` `Space` / 이전 `←` · 전체 화면 `F` · 주소 뒤 `#18`처럼 쪽번호로 바로 이동
- 18쪽 동선 지도: 위의 숫자(1~8)를 누르면 그날 동선과 시간표가 나옵니다

## 만드는 법

- `tools/src.html`: 이 덱에서 새로 쓴 쪽. `<!--@borrow:쪽id-->` 자리에 Peakpic 최종발표 덱의 쪽을 가져와 끼웁니다
- `python3 tools/make_maps.py <Natural Earth geojson 폴더>`: 베이 지역 · 샌프란시스코 · 미국 지도 SVG (지형 Natural Earth, 공개 도메인)
- `python3 tools/compose.py [최종발표 덱 index.html]`: `index.html` 만들기
- `tools/shots.sh <폴더> [쪽번호…]`: 헤드리스 Chrome으로 쪽 화면 찍기
- 덱 엔진(`assets/deck.js` · `deck.css`)과 사진 · 영상은 Peakpic 최종발표 덱에서 가져왔습니다
- 아이콘: Lucide(ISC 라이선스), `tools/icons/`에 모아 둠
