#!/bin/bash
# 쪽 화면 찍기: tools/shots.sh <출력 폴더> [쪽번호...]  (번호를 안 주면 전체)
OUT=$1; shift; mkdir -p "$OUT"
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
DIR=$(cd "$(dirname "$0")/.." && pwd)
N=$(grep -c '<section class="slide' "$DIR/index.html")
LIST=${@:-$(seq 1 $N)}
for n in $LIST; do
  "$CH" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --user-data-dir=/tmp/gw-chrome-$n --window-size=1920,1080 --virtual-time-budget=5000 --screenshot="$OUT/s$(printf %02d $n).png" "file://${DIR// /%20}/index.html#$n" >/dev/null 2>&1 &
  if (( n % 8 == 0 )); then wait; fi
done
wait
