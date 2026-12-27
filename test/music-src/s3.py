from band import *
G = {'F6': '1x021x', 'D7': 'x5453x', 'Gm7': '3x333x', 'C9': 'x3233x', 'G9': 'x' + 'A9AA' + 'x', 'Bb6': '6x576x', 'Bbm6': '6x566x', 'F9': 'x8788x', 'C7': 'x3231x', 'F69': 'x87788'}
A = 'F6 D7 Gm7 C9 F6 D7 G9 C9'.split(); A2 = 'F6 D7 Gm7 C9 F6 D7 Gm7,C9 F6'.split(); B = 'Bb6 Bbm6 F6 D7 Gm7 C9 F6 F9'.split(); B2 = B[:-1] + ['C9']
mA = "c5 1 d5 1 f5 1 a5 2 g5 1 f5 1 d5 1|f#5 2 a5 1 c6 1 a5 4|- 1 bb5 1 a5 1 g5 1 d5 2 f5 2|e5 2 g5 1 e5 1 d5 4|c5 1 d5 1 f5 1 a5 2 g5 1 f5 1 d5 1|f#5 2 a5 1 c6 1 d6 4|b5 2 a5 1 g5 1 f5 2 d5 2|e5 1 f5 1 g5 1 a5 1 bb5 2 g5 2"
mA2 = '|'.join(mA.split('|')[:6]) + '|bb5 2 a5 1 g5 1 d5 2 e5 2|f5 2 a5 1 c6 1 f5 2 - 2'
mB = 'd6 3 bb5 1 g5 4|- 1 db6 1 bb5 2 g5 2 f5 2|a5 3 c6 1 a5 4|- 1 a5 1 f#5 2 a5 2 c6 2|bb5 3 a5 1 g5 4|- 1 g5 1 e5 2 g5 2 bb5 2|a5 2 g5 1 f5 1 d5 2 c5 2|- 8'
zi = "c5 1 d5 1 f5 2 g5 1 a5 1 c6 2|a5 1 c6 1 a5 1 f#5 1 d5 4|g5 1 bb5 1 d6 2 c6 1 a5 1 g5 2|e5 1 g5 1 d5 1 e5 1 c5 4|f5 1 g5 1 a5 1 c6 1 d6 1 c6 1 a5 2|f#5 1 a5 1 c6 1 d6 1 c6 2 a5 2|bb5 1 a5 1 g5 1 d5 1 e5 1 g5 1 bb5 2|a5 1 g5 1 f5 2 f5 2 - 2"
form = [('i', ['F6', 'D7', 'Gm7', 'C9']), ('A', A), ('A2', A2), ('B', B), ('A3', A2), ('Z', A2), ('B2', B2), ('A4', A2), ('o', ['Gm7,C9', 'F6', 'Gm7,C9', 'F69'])]
plan = [c for _, x in form for c in x]
def make(seed=7):
    s = Song('菜市場', 112, 4, 160, seed, swing=.30); band(s, 'gtr', 'bass', 'cl', 'cls', 'mar', 'fl', 'fls', 'tr', 'pz', 'wb', 'shd', 'shu', 'tb', 'cjl', 'cjh', 'glk', 'vn', 'va', 'vc', gtr=dict(lp=5200), mar=dict(pan=.22), cl=dict(pan=-.05), cls=dict(pan=-.05)); b = 0; nb = len(plan)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); cs = plan[i].split(','); at = lambda e: cs[min(len(cs) - 1, int(e // 4))] if len(cs) > 1 else cs[0]
            if i == nb - 1:
                for e, v in ((0, .66),): s.strum('gtr', [m for _, m in tab(G['F69'])], T(e), E * 9, .62, sp=.03); s.play('bass', 29, T(0), E * 8, .7); s.play('mar', 77, T(0), 1, .6); s.play('mar', 84, T(1), 1, .5); s.play('mar', 89, T(2), 1.5, .5); s.play('tr', 53, T(0), 4, .5); s.play('wb', 60, T(4), .4, .4)
                continue
            for e, d, v in ((2, .55, .60), (6, .55, .58)): s.strum('gtr', [m for _, m in tab(G[at(e)])], T(e), E * d, v - (.08 if name == 'Z' else 0), sp=.006, rel=.06)
            if k % 2: s.strum('gtr', [m for _, m in tab(G[at(7)])][1:], T(7), E * .4, .42, sp=.005, up=True, rel=.05)
            r = low(at(0)); r2 = low(at(4)); f = fifth(at(0)); s.play('bass', r, T(0), E * 1.7, .70); s.play('bass', r2 if r2 != r else f, T(4), E * 1.7, .62)
            nx = low(plan[min(i + 1, nb - 1)].split(',')[0])
            if k % 4 == 3 or name in ('B', 'B2', 'A4'): s.play('bass', nx - 1 if nx - 1 >= 28 else nx + 1, T(6), E * 1.2, .48) if nx != r2 else None
            if name == 'i' and k < 2: s.play('wb', 60, T(2), .3, .45); s.play('wb', 60, T(6), .3, .45); continue
            for q in range(8): s.play('shd' if q % 2 == 0 else 'shu', 60, T(q), .2, (.38, .24, .52, .26, .38, .24, .52, .30)[q])
            for e, v in (((0, .5), (3, .34), (6, .42)) if k % 2 == 0 else ((2, .42), (3, .3), (6, .46), (7, .3))): s.play('wb', 60, T(e), .3, v - (.08 if name in ('A', 'Z') else 0))
            s.play('cjl', 60, T(0), .4, .42); s.play('cjl', 60, T(4), .4, .36); name in ('B', 'B2', 'A3', 'A4') and (s.play('cjh', 60, T(2), .3, .36), s.play('cjh', 60, T(6), .3, .38))
            if name in ('B2', 'A4'): s.play('tb', 60, T(2), .3, .34); s.play('tb', 60, T(6), .3, .36)
        third = "a4 1 bb4 1 d5 1 f5 2 e5 1 d5 1 bb4 1|c5 2 f#5 1 a5 1 f#5 4|- 1 g5 1 f5 1 d5 1 bb4 2 d5 2|c5 2 e5 1 c5 1 bb4 4|a4 1 bb4 1 d5 1 f5 2 e5 1 d5 1 bb4 1|c5 2 f#5 1 a5 1 a5 4|g5 2 f5 1 d5 1 bb4 2 c5 2|a4 2 f5 1 a5 1 c5 2 - 2"
        if name == 'i': s.sing('mar', '- 8|- 8|- 1 bb5 1 a5 1 g5 1 d5 2 f5 2|e5 1 f5 1 g5 1 a5 1 c6 2 - 2', b, .62)
        if name == 'A': s.sing('mar', mA, b, .70); s.sing('cl', '- 8|- 4 f#4 1 a4 1 c5 2|- 8|- 4 - 1 e4 1 g4 1 bb4 1|a4 6 - 2|- 4 a4 1 c5 1 d5 2|b4 4 g4 4|bb4 4 g4 2 - 2', b, .46, stac='cls')
        if name == 'A2': s.sing('cl', mA2, b, .66, stac='cls'); s.sing('mar', '- 8|- 4 a5 1 c6 1 d6 1 c6 1|- 8|- 4 d5 1 e5 1 g5 1 e5 1|- 8|- 4 d6 1 c6 1 a5 1 f#5 1|- 4 - 2 bb4 1 d5 1|f5 1 a5 1 c6 1 a5 1 f5 2 - 2', b, .58); [s.play('pz', m, s.T(b + i, e), .4, .46) for i, c in enumerate(A2) for e in (0,) for m in voice(c.split(',')[0], None, 60, 77)[:3]]
        if name in ('B', 'B2'):
            s.sing('cl', mB, b, .68 if name == 'B' else .72); s.sing('fl', 'bb5 3 g5 1 d5 4|- 1 bb5 1 g5 2 db5 2 db5 2|f5 3 a5 1 f5 4|- 1 f#5 1 d5 2 f#5 2 a5 2|g5 3 f5 1 d5 4|- 1 e5 1 c5 2 e5 2 g5 2|f5 2 e5 1 d5 1 a4 2 a4 2|- 8', b, .48, tr=0, stac='fls'); pad(s, B, b, .46, 55, 72)
            s.sing('mar', '- 4 - 1 d5 1 f5 1 g5 1|- 8|- 4 - 1 c5 1 f5 1 a5 1|- 8|- 4 - 1 d5 1 g5 1 bb5 1|- 8|- 8|c5 1 d5 1 eb5 1 f5 1 g5 1 a5 1 c6 1 d6 1' if name == 'B' else '- 4 - 1 d5 1 f5 1 g5 1|- 8|- 4 - 1 c5 1 f5 1 a5 1|- 8|- 4 - 1 d5 1 g5 1 bb5 1|- 8|- 8|c5 1 d5 1 e5 1 g5 1 a5 1 bb5 1 c6 1 d6 1', b, .56)
        if name == 'A3': s.sing('mar', mA2, b, .70); s.sing('mar', third, b, .54); s.sing('fl', '- 8|- 4 - 1 c6 1 d6 2|- 8|- 4 - 1 g5 1 bb5 2|- 8|- 4 - 1 a5 1 c6 2|bb5 4 g5 4|a5 4 f5 2 - 2', b, .46, stac='fls')
        if name == 'Z':
            s.sing('tr', zi, b, .66); [s.play('tr', m, s.T(b + i, 0), 2.4, .44) for i, m in enumerate((53, 54, 55, 48, 53, 50, 55, 53))]; s.sing('cl', 'c5 8|c5 6 - 2|d5 8|bb4 6 - 2|a4 8|c5 6 - 2|bb4 4 bb4 4|a4 6 - 2', b, .40)
        if name == 'A4': s.sing('cl', mA2, b, .70, stac='cls'); s.sing('mar', mA2, b, .60); s.sing('mar', third, b, .48); s.sing('fl', 'a5 4 c6 4|a5 4 - 4|bb5 4 a5 4|g5 4 - 4|a5 4 c6 4|d6 4 - 4|d6 2 c6 1 bb5 1 g5 2 bb5 2|a5 4 c6 2 - 2', b, .44, stac='fls')
        if name == 'o': s.sing('cl', 'bb5 2 a5 1 g5 1 d5 2 e5 2|f5 4 - 4|bb5 2 a5 1 g5 1 d5 2 e5 2|f5 1 - 7', b, .64, stac='cls'); s.sing('mar', '- 8|c5 1 d5 1 f5 1 a5 1 c6 1 a5 1 f5 1 d5 1|g5 2 f5 1 d5 1 bb4 2 c5 2|- 8', b, .60)
        b += n
    check(s, plan, ('cl', 'mar', 'fl', 'tr'))
    s.mix({'cl': (-21.5, [hpf(140), bell(1500, -1.5, 1.)], .14, .14), 'cls': (-24, [hpf(140)], .14, .14), 'mar': (-21.5, [hpf(110)], .18, .10), 'fl': (-26, [hpf(180), shelf(7000, 2.)], .10, .18), 'fls': (-28, [hpf(180)], .1, .18), 'gtr': (-24, [hpf(100), bell(240, -2., .9), shelf(4500, 2.5)], .16, .03), 'bass': (-22, [hpf(38), bell(110, 1.5, .9), bell(900, 2.5, .8)], .05, 0), 'tr': (-22, [hpf(120), shelf(6000, -1.5)], .14, .14), 'pz': (-29, [hpf(150)], .12, .2), 'str': (-30, [hpf(180), shelf(5000, -2.)], .05, .3),
           'wb': (-32, [hpf(300), shelf(6000, -4.)], .2, .06), 'shd': (-35, [hpf(2200), shelf(9000, -3.)], .10, .03), 'caj': (-29, [hpf(55), shelf(5000, -3.)], .14, .02), 'tb': (-37, [hpf(2500), shelf(9000, -4.)], .14, .06)}, target=-17.5)
    return s
if __name__ == '__main__': s = make(); s.save('n3')
