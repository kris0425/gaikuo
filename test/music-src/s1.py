from band import *
G = {'Cmaj9': 'x3243x', 'Am7': '5x555x', 'Dm9': 'x5355x', 'G13': '3x345x', 'Em7': 'x7578x', 'A7': '5x565x', 'Fmaj9': 'x8798x', 'Fm6': '1x011x', 'C69': 'x32233', 'Gm7': '3x333x', 'C9': 'x3233x', 'Am9': '5x557x', 'C6': 'x3223x'}
G['Am9'] = '5x555x'
A = 'Cmaj9 Am7 Dm9 G13 Em7 A7 Dm9 G13'.split(); A2 = 'Cmaj9 Am7 Dm9 G13 Em7 A7 Dm9,G13 C69'.split(); B = 'Fmaj9 Fm6 Em7 Am9 Dm9 G13 C69 Gm7,C9'.split()
mA = '- 2 e5 1 g5 1 a5 3 g5 1|e5 3 d5 1 c5 4|- 2 d5 1 e5 1 g5 3 e5 1|d5 6 - 2|- 2 e5 1 g5 1 b5 3 a5 1|g5 3 e5 1 c#5 4|- 1 d5 1 e5 1 f5 1 a5 2 g5 1 f5 1|e5 3 d5 1 b4 4'
mA2 = '- 2 e5 1 g5 1 a5 3 g5 1|e5 3 d5 1 c5 4|- 2 d5 1 e5 1 g5 3 e5 1|d5 6 - 2|- 2 e5 1 g5 1 b5 3 a5 1|g5 3 e5 1 c#5 4|- 1 d5 1 f5 1 a5 1 b5 2 a5 1 e5 1|g5 6 - 2'
mB = 'c6 3 a5 1 g5 4|- 2 ab5 2 g5 1 f5 1 d5 2|e5 3 g5 1 b5 4|- 2 a5 2 g5 1 e5 1 c5 2|d5 3 f5 1 a5 2 c6 2|b5 3 a5 1 e5 4|g5 6 - 2|- 8'
cl2 = "- 8|- 4 e4 1 g4 1 a4 1 g4 1|f4 6 e4 2|- 2 b3 1 d4 1 f4 1 e4 1 d4 2|d4 6 b3 2|c#4 4 - 1 e4 1 g4 1 a4 1|f4 4 f4 4|e4 6 - 2"
solo = '- 1 g5 1 e5 1 d5 1 b4 1 d5 1 e5 1 g5 1|a5 2 g5 1 e5 1 c5 2 - 1 d5 1|f5 1 e5 1 d5 1 c5 1 a4 1 c5 1 d5 1 f5 1|e5 3 d5 1 b4 2 - 2|- 1 b4 1 d5 1 e5 1 g5 2 a5 1 g5 1|b5 1 a5 1 g5 1 e5 1 c#5 2 e5 2|f5 1 a5 1 c6 1 a5 1 g5 1 f5 1 e5 1 d5 1|e5 2 d5 1 b4 1 a4 2 - 2'
form = [('i', A[:4]), ('A', A), ('A2', A2), ('B', B), ('A2m', A2), ('K', A), ('B2', B), ('A3', A2), ('o', ['Dm9', 'G13', 'Em7', 'A7', 'Dm9,G13', 'C69', 'C69'])]
plan = [c for _, x in form for c in x]
def make(seed=3):
    s = Song('騎樓早晨', 96, 4, 178, seed, swing=.05); band(s, 'gtr', 'sgt', 'bass', 'fl', 'fls', 'cl', 'vib', 'mar', 'vn', 'va', 'vc', 'shd', 'shu', 'xs', 'kk', 'tg'); b = 0; nb = len(plan)
    nxt = lambda i: plan[min(i + 1, nb - 1)].split(',')[0]; at = lambda i, e: (lambda c: c[min(len(c) - 1, int(e // 4)) if len(c) > 1 else 0])(plan[i].split(','))
    for name, ch in form:
        n = len(ch); first, last = b, b + n - 1
        for i in range(b, b + n):
            T = lambda e: s.T(i, e); E = s.E(i, 0); end = name == 'o' and i >= last - 1; k = i - b
            if end:
                if i == last - 1: s.strum('gtr', [m for _, m in tab('x32233')] + [76], T(0), E * 13, .62, sp=.075, tilt=-.05); s.play('bass', 36, T(0), E * 9, .6); s.play('vib', 76, T(2), 3, .4); s.play('vib', 79, T(3), 3, .36); s.play('vib', 86, T(4), 4, .34)
                continue
            # 吉他：拇指 1、3 拍低音，三指反拍和弦；偶數小節最後半拍先換到下一個和弦
            odd = (i % 2 == 0); quiet = name == 'i' and k < 2; base = .52 if name in ('i', 'K') else .47
            for e, d, v in ((0, 3.4, .56), (4, 3.4, .50)):
                L = tab(G[at(i, e)]); lo = L[0][1]; s.play('gtr', lo if e == 0 or not L[0][1] >= 45 else lo, T(e), E * d, v)
            for e, d, v, ant in ([(0, 2.2, .46, 0), (3, 1.5, .52, 0), (6, 1.6, .46, 0)] if odd else [(2, 2.4, .52, 0), (5, 1.3, .48, 0), (7, 1.1, .50, 1)]):
                if odd and e == 0 and i > first: continue
                c = nxt(i) if ant else at(i, e); L = [m for q, m in tab(G[c])][1:]; s.strum('gtr', L, T(e), E * d, base + v - .47, sp=.009, up=s.rng.random() < .2)
            if quiet: continue
            r = low(at(i, 0)); f = fifth(at(i, 0)); r2 = low(at(i, 4)); two = r2 != r
            s.play('bass', r, T(0) - .004, E * 2.7, .68); s.play('bass', r, T(3), E * .8, .40); s.play('bass', r2 if two else f, T(4) - .004, E * 2.7, .60); s.play('bass', low(nxt(i)) if name != 'o' or i < last - 2 else r2, T(7), E * .8, .42)
            full = name not in ('i',) or k >= 2
            if full:
                for q in range(16): v = (.60, .34, .46, .36)[q % 4] - (.10 if name in ('A', 'i') else 0); s.play('shd' if q % 2 == 0 else 'shu', 60, T(q / 2) if q % 2 == 0 else (T((q - 1) / 2) + T((q + 1) / 2)) / 2, .2, v)
                s.play('kk', 60, T(0), .5, .5); s.play('kk', 60, T(4), .5, .42); s.play('kk', 60, T(3), .3, .3)
                if name != 'A' or k >= 4: [s.play('xs', 60, T(e), .3, .5 + (.05 if e else 0)) for e in ((0, 3, 6) if odd else (2, 5))]
        T = s.T
        if name == 'A': s.sing('fl', mA, b, .58, stac='fls')
        if name == 'A2': s.sing('fl', mA2, b, .62, stac='fls'); s.sing('cl', cl2, b, .46)
        if name in ('B', 'B2'):
            s.sing('fl', mB, b, .66 if name == 'B' else .70, stac='fls'); pad(s, B, b, .5 if name == 'B' else .56, 57, 74)
            pv = None
            for i, c in enumerate(B):
                pv = voice(c.split(',')[0], pv, 64, 82)
                for q, e in enumerate((1, 3, 4, 6) if i % 2 else (2, 4, 5, 7)): s.play('vib', pv[(q * 2 + i) % 4], T(b + i, e), 1.6, .38)
            s.play('tg', 60, T(b), 1, .4); s.play('tg', 60, T(b + 4), 1, .36)
        if name == 'A2m':
            s.sing('mar', mA2, b, .66); third = '- 2 c5 1 e5 1 e5 3 e5 1|c5 3 b4 1 a4 4|- 2 a4 1 c5 1 e5 3 c5 1|b4 6 - 2|- 2 b4 1 e5 1 g5 3 e5 1|e5 3 c#5 1 a4 4|- 1 a4 1 c5 1 f5 1 f5 2 f5 1 b4 1|e5 6 - 2'; s.sing('mar', third, b, .50)
            s.sing('fl', '- 8|- 4 - 1 a5 1 b5 1 c6 1|a5 4 - 4|- 2 b5 1 c6 1 d6 2 b5 2|b5 4 - 4|- 4 - 1 a5 1 b5 1 c#6 1|d6 4 b5 4|g5 3 e5 1 c5 4', b, .44)
        if name == 'K': s.sing('sgt', solo, b, .70); s.sing('cl', 'b3 8|c4 6 a3 2|f4 8|e4 4 d4 4|d4 8|c#4 6 g3 2|c4 8|b3 6 - 2', b, .40)
        if name == 'A3': s.sing('fl', mA2, b, .68, stac='fls'); s.sing('cl', '- 2 c5 1 e5 1 e5 3 e5 1|c5 3 b4 1 a4 4|- 2 a4 1 c5 1 e5 3 c5 1|b4 6 - 2|- 2 b4 1 e5 1 g5 3 e5 1|e5 3 c#5 1 a4 4|- 1 a4 1 c5 1 f5 1 f5 2 f5 1 b4 1|e5 6 - 2', b, .50); pad(s, A2, b, .42, 55, 70); [s.play('vib', m, T(b + 7, 2 + q), 2, .42) for q, m in enumerate((76, 79, 81, 86))]
        if name == 'o': s.sing('fl', '- 1 d5 1 f5 1 a5 1 b5 2 a5 1 e5 1|g5 4 - 4|- 4 - 1 b5 1 a5 1 g5 1|e5 4 c#5 4|- 1 d5 1 f5 1 a5 1 b5 2 a5 1 e5 1|g5 8|. 6 - 2', b, .60); s.sing('cl', 'c4 8|b3 8|d4 8|c#4 8|c4 4 b3 4|c4 8|. 6 - 2', b, .42)
        b += n
    check(s, plan, ('fl', 'cl', 'mar', 'sgt'))
    s.mix({'fl': (-20.5, [hpf(180), shelf(7000, 2.), bell(2600, -1.5, 1.2)], .10, .20), 'fls': (-23, [hpf(180)], .1, .2), 'cl': (-25.5, [hpf(140)], .12, .2), 'gtr': (-22.5, [hpf(75), bell(220, -2., .9), shelf(5000, 3.)], .14, .06), 'sgt': (-20.5, [hpf(90), shelf(4500, 3.)], .14, .12), 'bass': (-22.5, [hpf(38), bell(110, 1.5, .9), bell(900, 2., .8)], .05, 0), 'vib': (-28, [hpf(180)], .1, .25), 'mar': (-22, [hpf(110)], .16, .14), 'str': (-28, [hpf(170), shelf(5000, -2.)], .05, .32),
           'shd': (-34, [hpf(2200), shelf(9000, -2.)], .10, .03), 'xs': (-33, [hpf(250)], .2, .05), 'kk': (-33, [lpf(2500)], .05, 0), 'tg': (-40, [hpf(1500)], .1, .3)}, target=-17.5)
    return s
if __name__ == '__main__': s = make(); s.save('n1')
