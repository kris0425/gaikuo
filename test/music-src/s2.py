from band import *
G = {'Gmaj7': '3x443x', 'G': '320003', 'Em7': '022030', 'Cmaj7': 'x32000', 'D9sus': 'xx0010', 'D9': 'x5455x', 'Bm7': 'x20202', 'Am9': 'x05500', 'C6': 'x32210', 'G6': '320000', 'Em9': '020002', 'D': 'xx0232', 'Am7': 'x02010', 'Gadd9': '3x0203'}
A = 'G Gmaj7 Em7 Em7 Cmaj7 Cmaj7 D9sus D9 Bm7 Em7 Am9 D9 Gmaj7 C6 D9sus G6'.split(); B = 'Em9 Bm7 Cmaj7 Gmaj7 Am9 Bm7 Cmaj7 D9sus'.split()
mA = 'b4 2 d5 2 g5 2|f#5 4 d5 2|e5 2 g5 2 b5 2|a5 4 g5 2|g5 2 e5 2 g5 2|b5 4 a5 2|a5 6|- 2 d5 2 e5 2|f#5 4 d5 2|g5 4 e5 2|c6 2 b5 2 a5 2|f#5 4 e5 2|d5 2 g5 2 b5 2|a5 4 e5 2|g5 2 e5 2 c5 2|d5 6'
mB = '- 2 b5 2 b5 2|a5 2 f#5 4|- 2 a5 2 g5 2|f#5 2 d5 4|- 2 e5 2 g5 2|a5 2 b5 2 d6 2|b5 4 g5 2|a5 6'
cA = '- 6|- 2 a4 2 b4 2|b4 4 g4 2|- 6|- 2 g4 2 c5 2|e5 4 d5 2|d5 6|c5 4 - 2|- 2 a4 2 f#4 2|b4 4 g4 2|- 2 e4 2 a4 2|c5 4 a4 2|b4 4 g4 2|- 2 g4 2 a4 2|c5 4 a4 2|b4 6'
k1 = '- 2 d5 1 e5 1 g5 1 b5 1|d6 3 b5 1 a5 2|g5 1 a5 1 b5 2 g5 2|e5 4 - 2|- 2 e5 1 g5 1 a5 1 b5 1|c6 3 b5 1 g5 2|a5 1 b5 1 a5 2 g5 2|e5 4 d5 2'
k2 = 'd5 2 f#5 2 a5 2|b5 3 a5 1 g5 2|- 2 c5 1 e5 1 g5 1 a5 1|f#5 4 a5 2|b5 1 a5 1 g5 2 d5 2|e5 3 g5 1 a5 2|g5 1 a5 1 c6 2 a5 2|b5 4 - 2'
form = [('i', ['G', 'Cmaj7', 'G', 'D9sus']), ('A', A), ('B', B), ('K', A), ('A2', A), ('B2', B), ('A3', A[8:]), ('o', ['Cmaj7', 'D9sus', 'G6', 'Gadd9'])]
plan = [c for _, x in form for c in x]
def make(seed=5):
    s = Song('海線慢車', 104, 3, 178, seed); band(s, 'gtr', 'sgt', 'bass', 'ob', 'sv', 'cl', 'fl', 'vn', 'va', 'vc', 'shd', 'shu', 'glk', 'tb', 'cjl', 'cjh', gtr=dict(pan=-.38), ob=dict(pan=.05, late=-.02), sv=dict(pan=-.02, late=-.02), cl=dict(pan=.25)); b = 0; nb = len(plan)
    s.tempo(nb - 3, 96); s.tempo(nb - 2, 84)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); L = [m for _, m in tab(G[plan[i]])]; lo = L[0]; up = L[1:]; end = i == nb - 1
            if end: s.strum('gtr', L, T(0), E * 13, .56, sp=.085, tilt=-.04); s.play('bass', low('G'), T(0), E * 9, .55); s.play('glk', 86, T(2), 3, .4); s.play('glk', 91, T(3), 3, .36); continue
            # 吉他：低音＋分散和弦；每四小節換一種走法
            hi = up[-3:] if len(up) >= 3 else up; pat = ((1, 0), (2, 2), (3, 1), (4, 2), (5, 0)) if k % 4 != 3 else ((1, 0), (2, 1), (3, 2), (4, 1), (5, 0)); s.play('gtr', lo, T(0), E * 5.6, .60)
            for e, q in pat: s.play('gtr', hi[min(q, len(hi) - 1)], T(e), E * min(3.2, 6.2 - e), .40 + (.05 if e in (2, 4) else 0) + s.rng.normal(0, .015))
            if name in ('A2', 'B2', 'A3'): s.strum('gtr', up[-3:], T(2), E * 1.7, .34, sp=.007); s.strum('gtr', up[-3:], T(4), E * 1.6, .32, sp=.007)
            if name == 'i' and k < 2: continue
            r = low(plan[i]); f = fifth(plan[i]); nx = low(plan[min(i + 1, nb - 1)]); s.play('bass', r, T(0) - .003, E * 3.4, .64)
            if k % 2: s.play('bass', f, T(4), E * 1.7, .46)
            elif nx != r: s.play('bass', nx + (2 if nx < r else -1 if (nx - 1) % 12 in (0, 2, 4, 6, 7, 9, 11) else -2), T(5), E * .8, .38)
            # 車輪聲：沙鈴走八分音符，木箱鼓輕點
            if name != 'i':
                for q in range(6): s.play('shd' if q % 2 == 0 else 'shu', 60, T(q), .2, (.54, .30, .42, .30, .42, .32)[q] - (.10 if name == 'A' and k < 8 else 0))
                if name in ('K', 'B', 'A2', 'B2', 'A3'): s.play('cjl', 60, T(0), .4, .40); s.play('cjh', 60, T(2), .3, .34); s.play('cjh', 60, T(4), .3, .36)
        if name == 'i': s.sing('ob', '- 6|- 6|- 2 d5 2 e5 2|g5 4 a5 2', b, .50)
        if name == 'A': s.sing('ob', mA, b, .60)
        if name in ('B', 'B2'): s.sing('sv', mB, b, .66 if name == 'B' else .70); name == 'B2' and s.sing('ob', mB, b, .54); pad(s, B, b, .52 if name == 'B' else .58, 55, 74); s.sing('cl', 'g4 6|f#4 6|e4 4 g4 2|b4 6|c5 4 b4 2|a4 4 f#4 2|g4 6|c5 4 d5 2', b, .42)
        if name == 'K': s.sing('fl', k1 + '|' + k2, b, .60); s.sing('cl', 'b4 6|a4 6|g4 6|- 2 g4 2 b4 2|c5 4 b4 2|e5 6|d5 6|c5 4 - 2|a4 6|b4 4 g4 2|e4 4 g4 2|a4 6|b4 4 g4 2|c5 6|c5 4 e5 2|d5 4 - 2', b, .44); pad(s, A, b, .42, 52, 69)
        if name == 'A2': s.sing('sv', mA, b, .66); s.sing('cl', cA, b, .50); pad(s, A, b, .46, 55, 72)
        if name == 'A3': s.sing('ob', '|'.join(mA.split('|')[8:]), b, .64); s.sing('fl', '- 2 d6 2 a5 2|b5 4 g5 2|e5 2 g5 2 c6 2|a5 4 f#5 2|b5 4 d6 2|c6 4 g5 2|e5 2 a5 2 g5 2|b5 6', b, .48); pad(s, A[8:], b, .48, 55, 72); [s.play('glk', m, s.T(b + 7, 1 + q), 2, .36) for q, m in enumerate((79, 83, 86, 91))]
        if name == 'o': s.sing('ob', 'e5 2 g5 2 b5 2|a5 4 d5 2|g5 6|. 5 - 1', b, .54); pad(s, ch, b, .40, 55, 71)
        b += n
    check(s, plan, ('ob', 'sv', 'cl', 'fl'))
    s.mix({'ob': (-21.5, [hpf(200), bell(2800, -2., 1.)], .12, .24), 'sv': (-21.5, [hpf(180), shelf(5000, -2.5), bell(2500, -1.5, 1.)], .10, .28), 'cl': (-26, [hpf(140)], .12, .2), 'fl': (-22, [hpf(180), shelf(7000, 2.), bell(2600, -1.5, 1.2)], .10, .22), 'gtr': (-21.5, [hpf(75), bell(220, -2., .9), shelf(5000, 3.)], .14, .08), 'bass': (-23, [hpf(38), bell(110, 1.5, .9), bell(900, 2., .8)], .05, 0), 'str': (-28, [hpf(170), shelf(5000, -2.)], .05, .34), 'glk': (-35, [hpf(500)], .1, .3), 'shd': (-37, [hpf(2200), shelf(9000, -3.)], .12, .04), 'caj': (-33, [hpf(60), shelf(5000, -3.)], .15, .04)}, target=-17.5)
    return s
if __name__ == '__main__': s = make(); s.save('n2')
