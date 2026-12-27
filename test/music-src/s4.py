from band import *
A = 'Dmaj9 C#m7 Bm9 E13 Amaj9 F#m9 Bm9 E13'.split(); B = 'F#m9 B9 Dmaj9 E13 C#m7 F#m9 Bm9 E9sus'.split()
mA = '- 2 c#6 1 b5 1 a5 2 f#5 2|g#5 3 e5 1 b4 4|- 2 d5 1 f#5 1 a5 2 c#6 2|b5 3 g#5 1 c#6 4|- 2 c#6 1 e6 1 c#6 2 b5 2|a5 3 g#5 1 e5 4|f#5 2 a5 2 d6 2 c#6 2|b5 3 a5 1 g#5 4'
mB = 'a5 2 g#5 1 a5 1 c#6 4|- 2 d#6 2 c#6 1 a5 3|f#5 2 a5 2 c#6 4|d6 2 c#6 2 g#5 4|- 2 e6 2 b5 1 g#5 3|a5 3 g#5 1 e5 4|- 2 d5 1 f#5 1 a5 2 b5 2|a5 4 b5 4'
so = '- 1 f#5 1 a5 1 c#6 1 e6 1 c#6 1 a5 1 f#5 1|g#5 1 b5 1 e6 2 d#6 1 b5 1 g#5 2|- 1 d5 1 f#5 1 a5 1 b5 1 c#6 1 d6 1 c#6 1|b5 2 g#5 1 e5 1 f#5 2 g#5 2|a5 1 c#6 1 e6 2 c#6 1 b5 1 a5 1 b5 1|c#6 2 a5 1 g#5 1 e5 2 f#5 2|- 1 d6 1 c#6 1 b5 1 a5 1 f#5 1 d5 1 f#5 1|g#5 3 a5 1 b5 2 - 2'
form = [('i', ['Dmaj9', 'C#m7', 'Bm9', 'E9sus']), ('A', A), ('A2', A), ('B', B), ('K', A), ('B2', B), ('A3', A), ('o', ['Dmaj9', 'C#m7', 'Bm9', 'E9sus', 'Amaj9'])]
plan = [c for _, x in form for c in x]
def make(seed=11):
    s = Song('直達高樓', 104, 4, 170, seed, swing=.04); band(s, 'pno', 'bass', 'fl', 'fls', 'vib', 'cl', 'pz', 'kk', 'sn', 'sc', 'xs', 'hh', 'ho', 'hp', 'cr', 'shd', 'shu', 'vn', 'va', 'vc', 'sgt', pno=dict(spread=.5, rel=.14), vib=dict(pan=.3), sgt=dict(pan=-.35)); b = 0; nb = len(plan); pv = None
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); c = plan[i]; pv = voice(c, pv, 55, 73); r = low(c); f = fifth(c); nx = low(plan[min(i + 1, nb - 1)])
            if i == nb - 1:
                s.strum('pno', [45, 52] + pv, T(0), E * 10, .56, sp=.03); s.play('bass', r, T(0), E * 9, .66); s.play('kk', 60, T(0), .5, .5); s.play('cr', 60, T(0), 3, .34); [s.play('vib', m, T(1 + q), 3, .44 - .03 * q) for q, m in enumerate((76, 80, 83, 85, 88))]; continue
            # 鋼琴：切分和弦＋右手高音呼應
            hits = ((0, 2.6, .56), (3, 1.6, .50), (6, 1.5, .46)) if k % 2 == 0 else ((0, 1.4, .54), (2, .9, .42), (3, 2.4, .52), (7, .9, .46))
            for e, d, v in hits: s.strum('pno', pv, T(e), E * d, v - (.05 if name in ('A', 'K') else 0), sp=.005)
            if name in ('B', 'B2', 'A3'): s.play('pno', r + 12, T(0), E * 3, .50); s.play('pno', f + 12, T(4), E * 3, .42)
            if name == 'i' and k < 2: s.play('hh', 60, T(2), .2, .4); s.play('hh', 60, T(6), .2, .4); continue
            for e, m, d, v in (((0, r, 1.4, .74), (3, r, .9, .56), (4, f, 1.2, .60), (6, r + 12 if r + 12 < 47 else r, .8, .52), (7, nx + (1 if nx < r else -1), .8, .50)) if k % 2 == 0 else ((0, r, 1.4, .74), (2.5, f, .9, .46), (4, r, 1.6, .62), (6, f, .9, .52), (7, nx, .8, .5))): s.play('bass', m, T(e), E * d, v)
            full = name not in ('i', 'A')
            for e, v in (((0, .62), (3, .42), (5, .50)) if k % 2 == 0 else ((0, .62), (3.5, .38), (5, .52))): s.play('kk', 60, T(e), .4, v)
            for e in (2, 6): s.play('sn' if full else 'xs', 60, T(e), .35, .56 if full else .54)
            for q in range(8):
                if full and q == 7 and k % 2: s.play('ho', 60, T(7), .35, .40)
                else: s.play('hh', 60, T(q), .22, (.50, .30, .40, .34, .50, .30, .42, .34)[q])
            if full: [s.play('shd' if q % 2 == 0 else 'shu', 60, (T(q // 2) + T(q // 2 + 1)) / 2 if q % 2 else T(q // 2), .15, .34 if q % 4 else .44) for q in range(16)]
            if k == n - 1 and name != 'o': [s.play('sc', 60, T(e), .2, v) for e, v in ((5, .34), (6.5, .40), (7, .46), (7.5, .52))]
            if k == 0 and name in ('A2', 'B', 'K', 'B2', 'A3'): s.play('cr', 60, T(0), 2.5, .40)
        if name == 'A': s.sing('fl', mA, b, .60, stac='fls')
        if name == 'A2': s.sing('fl', mA, b, .66, stac='fls'); s.sing('cl', 'f#4 8|e4 4 g#4 4|a4 6 f#4 2|g#4 8|c#5 6 b4 2|a4 4 g#4 4|f#4 4 a4 4|g#4 6 - 2', b, .48); s.sing('vib', '- 8|- 4 - 1 g#5 1 b5 1 e6 1|- 8|- 8|- 8|- 4 - 1 c#6 1 a5 1 e6 1|- 8|- 4 - 1 b5 1 c#6 1 e6 1', b, .46)
        if name in ('B', 'B2'):
            s.sing('vib', mB, b, .64); s.sing('fl', mB, b, .56 if name == 'B' else .64); pad(s, B, b, .52 if name == 'B' else .58, 57, 76)
            for i, c in enumerate(B): [s.play('pz', m, s.T(b + i, e), .35, .46) for e, m in zip((1, 3, 5, 7), [x + 12 for x in voice(c, None, 55, 72)])]
        if name == 'K': s.sing('sgt', so, b, .72); pad(s, A, b, .40, 54, 71); s.sing('cl', 'a4 8|g#4 8|f#4 6 a4 2|b4 8|a4 8|c#5 6 a4 2|a4 8|g#4 6 - 2', b, .40)
        if name == 'A3': s.sing('fl', mA, b, .70, stac='fls'); s.sing('vib', mA, b, .52); s.sing('cl', '- 2 a5 1 f#5 1 f#5 2 c#5 2|e5 3 b4 1 g#4 4|- 2 a4 1 d5 1 f#5 2 a5 2|g#5 3 e5 1 g#5 4|- 2 a5 1 c#6 1 a5 2 g#5 2|e5 3 e5 1 c#5 4|d5 2 f#5 2 a5 2 a5 2|g#5 3 f#5 1 e5 4', b, .48); pad(s, A, b, .50, 55, 73)
        if name == 'o': s.sing('fl', '- 2 c#6 1 b5 1 a5 2 f#5 2|g#5 3 e5 1 b4 4|- 2 d5 1 f#5 1 a5 2 c#6 2|b5 4 a5 4|b5 6 - 2', b, .60); pad(s, ch, b, .44, 55, 73)
        b += n
    check(s, plan, ('fl', 'cl', 'vib', 'sgt'))
    s.mix({'pno': (-22.5, [hpf(90), bell(300, -2.5, .8), shelf(5000, 2.)], .12, .07), 'bass': (-21, [hpf(38), bell(100, 1.5, .9), bell(900, 3., .8)], .04, 0), 'fl': (-21, [hpf(180), shelf(7000, 2.), bell(2600, -1.5, 1.2)], .10, .20), 'fls': (-23, [hpf(180)], .1, .2), 'vib': (-25.5, [hpf(200)], .1, .22), 'cl': (-27, [hpf(150)], .12, .2), 'sgt': (-20.5, [hpf(100), shelf(4500, 3.)], .14, .12), 'pz': (-30, [hpf(200)], .12, .2), 'str': (-28, [hpf(180), shelf(5000, -1.5)], .05, .32),
           'kk': (-24, [hpf(40), bell(70, 2., 1.), lpf(6000)], .06, 0), 'sn': (-28.5, [hpf(150), shelf(7000, -2.)], .16, .06), 'xs': (-30, [hpf(220)], .16, .06), 'hh': (-34, [hpf(3000), shelf(9000, -3.)], .08, .02), 'cr': (-36, [hpf(500)], .1, .15), 'shd': (-39, [hpf(2500), shelf(9000, -3.)], .08, .02)}, target=-17.5)
    return s
if __name__ == '__main__': s = make(); s.save('n4')
