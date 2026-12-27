# 編曲共用：樂器設定、和弦、墊底弦樂、低音
from eng import *
Q = {'maj9': [4, 7, 11, 14], 'maj7': [0, 4, 7, 11], '6': [0, 4, 7, 9], '69': [4, 7, 9, 14], 'm7': [0, 3, 7, 10], 'm9': [3, 7, 10, 14], 'm6': [0, 3, 7, 9], '7': [0, 4, 7, 10], '9': [4, 7, 10, 14], '13': [4, 9, 10, 14], '9sus': [5, 7, 10, 14], '7b9': [4, 7, 10, 13], 'm7b5': [0, 3, 6, 10], 'dim7': [0, 3, 6, 9], '': [0, 4, 7], 'm': [0, 3, 7], 'sus2': [0, 2, 7], 'add9': [0, 2, 4, 7], 'sus4': [0, 5, 7], 'm11': [3, 7, 10, 17]}
def chord(n):
    n, _, bs = n.partition('/'); m = re.match(r'^([A-G])([#b]?)(.*)$', n); r = (PC[m[1].lower()] + (m[2] == '#') - (m[2] == 'b')) % 12; b = r
    if bs: b = (PC[bs[0].lower()] + bs.count('#') - bs[1:].count('b')) % 12
    return r, Q[m[3]], b
def voice(n, prev=None, lo=55, hi=72, k=None): # 和弦往最近的位置移
    r, iv, _ = chord(n); iv = [i % 12 for i in iv]; iv = iv[:k] if k else iv; best = None
    for base in range(lo, hi - 6):
        v = sorted(base + (r + i - base) % 12 for i in iv); c = abs(np.mean(v) - (lo + hi) / 2) * (.5 if prev else 2) + 4 * sum(b - a < 2 for a, b in zip(v, v[1:]))
        if prev: c += sum(min(abs(x - y) for y in prev) for x in v) * 1.2
        if best is None or c < best[0]: best = (c, v)
    return best[1]
def low(n, lo=28): _, _, b = chord(n); return lo + (b - lo) % 12
def fifth(n, lo=28):
    r, iv, b = chord(n); f = 6 if 6 in [i % 12 for i in iv] and 7 not in [i % 12 for i in iv] else 7; x = low(n, lo); y = lo + (r + f - lo) % 12; return y if abs(y - x) <= 7 else y - 12 if y > x else y + 12
SWAP = json.loads(os.environ.get('SWAP', '{}')) # 試奏用：{名字: [樂器, 檔名篩選, {設定}]}
def band(s, *names, **over): # 常用樂器與擺位
    D = dict(
        gtr=('gtr', None, dict(pan=-.34, spread=.12, rel=.10, lp=6200, dyn=17, width=.5, norm=.6)), sgt=('gtr', None, dict(pan=-.12, rel=.16, lp=7500, dyn=15, width=.5, src='gtr', ring=.12)),
        jgt=('jgt', None, dict(pan=-.32, spread=.1, rel=.12, lp=5200, dyn=15, width=.5)), pno=('pno', None, dict(pan=0., spread=.55, rel=.22, dyn=17, width=.9)), upr=('upr', None, dict(pan=-.15, spread=.45, rel=.18, dyn=17, width=.8)),
        bass=('bass', None, dict(pan=0, rel=.07, dyn=13, width=.2, norm=.8, loose=.004)), cbs=('cbs', None, dict(pan=.1, rel=.3, sus=1, att=.12, start=.10, dyn=16, width=.5)),
        fl=('flu', 'susvib', dict(sus=1, att=.035, join=.10, rel=.10, pan=.14, swell=.16, dyn=15, width=.5, late=-.014, scoop=-16, scoopT=.035)), fls=('flu', 'stac', dict(pan=.14, rel=.06, dyn=15, width=.5)),
        cl=('cla', 'susLong', dict(sus=1, att=.03, join=.09, rel=.10, pan=.3, swell=.16, dyn=15, width=.5, late=-.022)), cls=('cla', 'stac', dict(pan=.3, rel=.06, dyn=15, width=.5)),
        ob=('obo', '^Vib', dict(sus=1, att=.04, join=.12, rel=.10, pan=-.2, swell=.16, dyn=15, width=.5)), hm=('harm', '(Super64.*Vib|Super64_Normal)', dict(sus=1, att=.03, join=.12, rel=.11, pan=.05, swell=.2, dyn=14, width=.6, scoop=-28, scoopT=.05)),
        hv=('harm', 'Special20_Vib', dict(sus=1, att=.03, join=.14, rel=.12, pan=.05, swell=.22, dyn=14, width=.6, scoop=-28, scoopT=.05)), sax=('sax', '^Vib', dict(sus=1, att=.03, join=.11, rel=.12, pan=.10, swell=.18, dyn=15, width=.5, late=.012, scoop=-45, scoopT=.05)),
        rec=('rect', 'SusVib', dict(sus=1, att=.04, join=.12, rel=.10, pan=.1, swell=.14, dyn=13, width=.5, scoop=-22, scoopT=.04)), rcs=('recs', 'Sustain', dict(sus=1, att=.025, join=.09, rel=.07, pan=.12, swell=.12, dyn=13, width=.5, scoop=-25, scoopT=.03)), rct=('recs', 'Staccato', dict(pan=.12, rel=.05, dyn=13, width=.5)),
        rca=('reca', 'SusVib', dict(sus=1, att=.035, join=.10, rel=.09, pan=.1, swell=.14, dyn=13, width=.5, scoop=-22, scoopT=.04)), oca=('oca', 'SusVib', dict(sus=1, att=.04, join=.12, rel=.12, pan=.1, swell=.12, dyn=13, width=.5)),
        vib=('vib', None, dict(pan=.34, spread=.2, rel=.5, dyn=17, width=.7)), mar=('mar', None, dict(pan=.36, spread=.2, rel=.3, dyn=17, width=.7)), glk=('glk', None, dict(pan=.42, rel=.8, dyn=17, width=.6)), chm=('chm', None, dict(pan=.3, spread=.3, rel=.9, dyn=17, width=.8)),
        tr=('tranh', '^(Normal)', dict(pan=-.18, spread=.25, rel=.35, dyn=16, width=.7, ring=.5)), trv=('tranh', '^(Vibrato)', dict(pan=-.18, spread=.25, rel=.35, dyn=16, width=.7, ring=.5)), trt=('tranh', '^(Tremolo)', dict(pan=-.18, rel=.2, dyn=16, width=.7)),
        harp=('harp', None, dict(pan=-.28, spread=.4, rel=.7, dyn=17, width=.8)), pz=('pizz', None, dict(pan=.2, spread=-.5, rel=.2, dyn=15, width=.8)),
        vn=('vns', None, dict(sus=1, att=.35, start=.35, rel=.55, pan=-.35, dyn=14, width=.9, bus='str')), va=('vas', None, dict(sus=1, att=.35, start=.35, rel=.55, pan=.1, dyn=14, width=.9, bus='str')), vc=('vcs', None, dict(sus=1, att=.3, start=.25, rel=.5, pan=.38, dyn=14, width=.9, bus='str')),
        sv=('svn', None, dict(sus=1, att=.07, start=.22, join=.35, rel=.16, pan=-.12, swell=.2, dyn=13, width=.5)),
        shd=('shk', 'ShakerLowFaster_Down', dict(pan=.5, rel=.05, dyn=24, maxd=.07, pre=.05)), shu=('shk', 'ShakerLowFaster_Up', dict(pan=.5, rel=.05, dyn=24, maxd=.055, pre=.026, bus='shd')), xs=('kit', 'oh_snareoff_crossstick_vl[3-7]', dict(pan=-.1, rel=.1, dyn=18)),
        kk=('kit', 'kickmic_kick_snoff_vl[12]', dict(pan=0, rel=.1, dyn=18)), hh=('kit', 'oh_hh_closed_vl[12]', dict(pan=-.35, rel=.08, dyn=20)), hp=('kit', 'oh_hh_pedal', dict(pan=-.35, rel=.1, dyn=20, bus='hh')), ho=('kit', 'oh_hh_34_vl[12]', dict(pan=-.35, rel=.12, dyn=20, bus='hh')),
        rd=('kit', 'oh_flatride_ride_vl[12]', dict(pan=.3, rel=.3, dyn=20)), sn=('kit', 'oh_snareoff_stickshot1_vl[2-6]', dict(pan=0, rel=.12, dyn=18)), sc=('kit', 'oh_snareoff_center_vl[2-6]\\.', dict(pan=0, rel=.12, dyn=18, bus='sn')), cr=('kit', 'oh_crash_sizzle', dict(pan=.35, rel=.6, dyn=20)),
        cjl=('caj', 'hit1_(mp|f)_', dict(pan=-.05, rel=.1, dyn=18, bus='caj')), cjh=('caj', 'hit[23]_(mp|pp|p)_', dict(pan=-.05, rel=.1, dyn=18, bus='caj')), wb=('wbk', 'click_(mp|pp|f)', dict(pan=.45, rel=.1, dyn=18)), cv=('clv', 'Claves1', dict(pan=.4, rel=.1, dyn=18)),
        tb=('tmb', 'Hit', dict(pan=.4, rel=.15, dyn=20)), tg=('tri', 'Triangle1_Hit_v1', dict(pan=.5, rel=.5, dyn=20)), fc=('fcy', None, dict(pan=.3, rel=.8, dyn=18)), bd=('bdr', 'hit_v[235]', dict(pan=0, rel=.4, dyn=18)), gg=('gng', 'gong_(p|mf)', dict(pan=.15, rel=2., dyn=18)), cc=('cym', 'crash1_(short|mp|pp)', dict(pan=-.25, rel=.3, dyn=18)),
        cgh=('cng', 'Quinto-HitN', dict(pan=-.3, rel=.1, dyn=18, bus='cng')), cgl=('cng', 'Conga-HitN', dict(pan=-.3, rel=.1, dyn=18, bus='cng')), cgt=('cng', '(Tap)', dict(pan=-.3, rel=.05, dyn=18, bus='cng')), cab=('cab', 'Rub_v1', dict(pan=.5, rel=.05, dyn=20)))
    for n in names: k, art, o = D[n]; o = {**o, **over.get(n, {})}; k, art, o = (SWAP[n][0], SWAP[n][1], {**o, **SWAP[n][2]}) if n in SWAP else (k, art, o); s.inst(n, k, art, **o)
def pad(s, chords, bar, v=.5, lo=57, hi=76, names=('vn', 'va', 'vc'), bass=None, k=3): # 弦樂長音：同音不換弓，其他聲部平滑移動
    held = {}; prev = None; ev = []
    for i, c in enumerate(chords):
        cs = c.split(','); 
        for j, q in enumerate(cs): e0 = j * s.beats * 2 / len(cs); V = voice(q, prev, lo, hi, None); V = V[-k:] if len(V) > k else V; prev = V; ev.append((bar + i, e0, V, q))
    end = (bar + len(chords), 0)
    tt = [s.T(b, e) for b, e, _, _ in ev] + [s.T(*end)]
    for i, (b, e, V, q) in enumerate(ev):
        for m in V:
            if m in held: continue
            j = i
            while j + 1 < len(ev) and m in ev[j + 1][2] and tt[j + 2] - tt[i] < 7.5: j += 1
            nm = names[0] if m >= 67 else names[1] if m >= 58 else names[2]; s.play(nm, m, tt[i] - .05, tt[j + 1] - tt[i] + .12, v)
            for kx in range(i + 1, j + 1): held.setdefault(m, set()).add(kx)
        held = {m: {x for x in S if x > i} for m, S in held.items()}; held = {m: S for m, S in held.items() if S and i + 1 in S}
        if bass: s.play(bass, low(q, 36), tt[i] - .03, tt[i + 1] - tt[i] + .1, v - .05)
def check(s, plan, lead): # 旋律長音和和弦撞不撞
    bad = []
    for nm, m, t, d, v in s.log:
        if nm not in lead or d < .55: continue
        b = next((i for i in range(len(plan)) if s.T(i) <= t + .03 < s.T(i + 1)), None)
        if b is None: continue
        cs = plan[b].split(','); q = cs[min(len(cs) - 1, int((t + .03 - s.T(b)) / (s.T(b + 1) - s.T(b)) * len(cs)))]; r, iv, _ = chord(q); S = {(r + i) % 12 for i in iv} | {r}; x = round(m) % 12
        if x not in S and any((x - y) % 12 == 1 for y in S): bad.append(f'{nm} 第{b + 1}小節 {q} 音{round(m)} {d:.1f}秒')
    if bad: print('  撞音', len(bad), bad[:8])
