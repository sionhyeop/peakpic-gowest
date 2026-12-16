# 덱 글꼴을 파워포인트에 넣을 수 있는 .fntdata(EOT, 압축 없음)로 만든다. 모두 SIL OFL 글꼴.
# KS X 1001 한글 2,350자 + 라틴 · 기호 + 덱에 쓴 글자만 담아 크기를 줄인다.
import io, os, struct
from fontTools import subset
from fontTools.ttLib import TTFont, newTable
LIB = os.path.expanduser('~/Library/Fonts/')
FACES = [('Pretendard', 'regular', 'Pretendard-Regular.ttf'), ('Pretendard', 'bold', 'Pretendard-Bold.ttf'), ('Pretendard Medium', 'regular', 'Pretendard-Medium.ttf'), ('Pretendard SemiBold', 'regular', 'Pretendard-SemiBold.ttf'),
         ('Pretendard ExtraBold', 'regular', 'Pretendard-ExtraBold.ttf'), ('Pretendard Black', 'regular', 'Pretendard-Black.ttf'), ('Noto Serif KR Black', 'regular', 'NotoSerifKR-Black.otf')]
def ks():
    o = set()
    for a in range(0xB0, 0xC9):
        for b in range(0xA1, 0xFF): o.add(ord(bytes([a, b]).decode('euc-kr')))
    return o
BASIC = set(range(0x20, 0x250)) | set(range(0x2000, 0x2070)) | set(range(0x20A0, 0x20C0)) | set(range(0x2100, 0x2500)) | set(range(0x25A0, 0x2600)) | set(range(0x3000, 0x3040)) | set(range(0x3130, 0x3190))
def to_ttf(f):  # CFF 윤곽 → 트루타입(파워포인트는 글리프 표만 넣을 수 있음)
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    gs, order, g = f.getGlyphSet(), f.getGlyphOrder(), {}
    for n in order: p = TTGlyphPen(gs); gs[n].draw(Cu2QuPen(p, f['head'].unitsPerEm / 1000, reverse_direction=True)); g[n] = p.glyph()
    f['loca'] = newTable('loca'); gl = f['glyf'] = newTable('glyf'); gl.glyphOrder = order; gl.glyphs = g; del f['CFF ']
    for t in ('VORG',):
        if t in f: del f[t]
    for n in order: g[n].recalcBounds(gl); adv, _ = f['hmtx'][n]; f['hmtx'][n] = (adv, getattr(g[n], 'xMin', 0) or 0)
    m = f['maxp']; m.tableVersion = 0x00010000
    for k in ('maxZones', 'maxTwilightPoints', 'maxStorage', 'maxFunctionDefs', 'maxInstructionDefs', 'maxStackElements', 'maxSizeOfInstructions'): setattr(m, k, 1 if k == 'maxZones' else 0)
    m.maxComponentElements = max([0]); f['post'].formatType = 3.0; f.sfntVersion = '\x00\x01\x00\x00'
def eot(ttf):
    f = TTFont(io.BytesIO(ttf)); o, h = f['OS/2'], f['head']; P = o.panose
    pan = bytes([P.bFamilyType, P.bSerifStyle, P.bWeight, P.bProportion, P.bContrast, P.bStrokeVariation, P.bArmStyle, P.bLetterForm, P.bMidline, P.bXHeight])
    nm = lambda i: (f['name'].getDebugName(i) if f['name'].getName(i, 3, 1, 0x409) is None else f['name'].getName(i, 3, 1, 0x409).toUnicode() or '').encode('utf-16-le')
    s = lambda b: struct.pack('<H', len(b)) + b + b'\0\0'
    body = struct.pack('<III', len(ttf), 0x00020001, 0) + pan + struct.pack('<BBIHH', 1, 0, o.usWeightClass, 0, 0x504C) + struct.pack('<IIII', o.ulUnicodeRange1, o.ulUnicodeRange2, o.ulUnicodeRange3, o.ulUnicodeRange4) + struct.pack('<II', getattr(o, 'ulCodePageRange1', 0), getattr(o, 'ulCodePageRange2', 0)) + struct.pack('<I', struct.unpack('>I', ttf[f.reader.tables['head'].offset + 8:f.reader.tables['head'].offset + 12])[0]) + b'\0' * 16 + b'\0\0'
    body += s(nm(1)) + s(nm(2)) + s(nm(5)) + s(nm(4)) + struct.pack('<H', 0) + ttf
    return struct.pack('<I', len(body) + 4) + body
def make(fam, file, chars, rename=None):
    f = TTFont(LIB + file); op = subset.Options(); op.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'liga', 'calt']; op.name_IDs = ['*']; op.notdef_outline = True; op.glyph_names = False; op.hinting = True
    sb = subset.Subsetter(op); sb.populate(unicodes=ks() | BASIC | {ord(c) for c in chars}); sb.subset(f)
    if 'CFF ' in f: to_ttf(f)
    if rename:
        for r in list(f['name'].names):
            if r.nameID in (1, 4, 16): r.string = rename
            elif r.nameID == 6: r.string = rename.replace(' ', '')
    b = io.BytesIO(); f.save(b); return eot(b.getvalue()), b.getvalue()
def embed(prs, chars, faces=None, cache=None):
    from lxml import etree
    from pptx.opc.package import Part
    from pptx.opc.packuri import PackURI
    from pptx.oxml.ns import qn
    pe = prs.part._element; l = etree.SubElement(pe, qn('p:embeddedFontLst')); pe.find(qn('p:notesSz')).addnext(l); cur = {}; tot = 0
    for i, (fam, kind, file, *rn) in enumerate(faces or FACES, 1):
        blob, _ = make(fam, file, chars, *rn); tot += len(blob)
        part = Part(PackURI('/ppt/fonts/font%d.fntdata' % i), 'application/x-fontdata', prs.part.package, blob)
        rid = prs.part.relate_to(part, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/font'); fam = rn[0] if rn else fam
        if fam not in cur: cur[fam] = etree.SubElement(l, qn('p:embeddedFont')); etree.SubElement(cur[fam], qn('p:font')).set('typeface', fam)
        etree.SubElement(cur[fam], qn('p:' + kind)).set(qn('r:id'), rid)
    pe.set('embedTrueTypeFonts', '1'); pe.set('saveSubsetFonts', '1'); return tot
