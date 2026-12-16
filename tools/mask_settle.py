# 정산 메일 영상 속 전자세금계산서의 등록번호 · 승인번호 · 대표자 이름 · 주소 · 이메일 칸을 회색으로 가린다.
# 사용: python mask_settle.py <원본.mp4> <결과.mp4> <작업 폴더>   (계산서는 97번째 장면부터 커졌다 자리를 잡는다)
import glob, os, shutil, subprocess, sys
from PIL import Image, ImageDraw
SRC, OUT, W = sys.argv[1:4]; shutil.rmtree(W, ignore_errors=True); os.makedirs(W)
subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC, W + '/%03d.png'], check=True); F = sorted(glob.glob(W + '/*.png'))
BOX = [(632, 48, 826, 68), (347, 74, 454, 97), (621, 74, 727, 97), (783, 102, 827, 128), (346, 132, 554, 157), (346, 190, 554, 221), (620, 189, 828, 203)]
def card(im):  # 흰 계산서의 자리(감사 문구 위쪽만 본다)
    g = im.convert('L').crop((150, 0, 960, 480)).point(lambda v: 255 if v > 225 else 0)
    row = [y for y in range(0, 480, 1) if g.crop((0, y, 810, y + 1)).histogram()[255] > 120]; col = [x for x in range(810) if g.crop((x, 0, x + 1, 480)).histogram()[255] > 60]
    return 150 + col[0], row[0], 150 + col[-1] + 1, row[-1] + 1
E = card(Image.open(F[-1]).convert('RGB')); print('자리', E)
for i in range(96, len(F)):
    im = Image.open(F[i]).convert('RGB'); c = card(im) if i < 107 else E; k = (c[2] - c[0]) / (E[2] - E[0]); cx, cy = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2; ex, ey = (E[0] + E[2]) / 2, (E[1] + E[3]) / 2; d = ImageDraw.Draw(im)
    if i < 108: print(i + 1, c, round(k, 3))
    for b in BOX: d.rounded_rectangle([cx + (b[0] - ex) * k - 1, cy + (b[1] - ey) * k - 1, cx + (b[2] - ex) * k + 1, cy + (b[3] - ey) * k + 1], 4, fill=(206, 206, 206))
    im.save(F[i])
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', '30', '-i', W + '/%03d.png', '-an', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-movflags', '+faststart', OUT], check=True)
