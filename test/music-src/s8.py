from band import *
G = {'G': '320003', 'C': 'x32010', 'D': 'xx0232', 'Em': '022000', 'Am': 'x02210', 'Gadd9': '3x0203', 'Cadd9': 'x32030', 'Dsus4': 'xx0233', 'Em7': '022030'}
A = 'G G C D G Em C,D G'.split(); B = 'Em C G D C G Am,D G'.split(); C_ = 'C G Am Em C G Am D'.split()
mA = 'd5 2 b5 1 a5 1 g5 2 e5 2|d5 3 e5 1 g5 4|e5 2 g5 1 a5 1 g5 2 e5 2|d5 3 b4 1 a4 4|b4 2 d5 1 e5 1 g5 2 a5 2|b5 3 a5 1 g5 4|e5 1 g5 1 a5 1 g5 1 a5 2 b5 2|g5 6 - 2'
mB = 'b5 2 b5 1 d6 1 b5 2 a5 2|g5 2 a5 1 b5 1 a5 4|d6 2 b5 1 a5 1 g5 2 b5 2|a5 6 - 2|g5 2 e5 1 g5 1 a5 2 g5 2|b5 2 d6 1 b5 1 a5 2 g5 2|e5 1 g5 1 a5 1 b5 1 a5 2 d5 2|g5 6 - 2'
mC = 'e5 4 g5 4|d5 6 e5 2|a4 4 c5 2 d5 2|e5 6 - 2|g5 4 a5 4|b5 4 d5 4|c5 2 d5 2 e5 2 g5 2|a5 6 - 2'
form = [('p', ['G', 'G']), ('i', ['G', 'C', 'G', 'D']), ('A', A), ('A2', A), ('B', B), ('C', C_), ('A3', A), ('B2', B), ('o', ['C,D', 'G', 'C,D', 'G', 'G'])]
plan = [c for _, x in form for c in x]
def make(seed=17):
    s = Song('圍爐', 126, 4, 150, seed, swing=.03); band(s, 'gtr', 'bass', 'tr', 'trv', 'trt', 'rcs', 'rct', 'cl', 'pz', 'vn', 'va', 'vc', 'mar', 'glk', 'bd', 'cjl', 'cjh', 'cgh', 'cgl', 'cgt', 'cc', 'gg', 'wb', 'tb', 'shd', 'shu', gtr=dict(lp=7500, pan=-.36), rcs=dict(pan=.1), tr=dict(pan=-.05)); b = 0; nb = len(plan); s.tempo(nb - 1, 108)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); cs = plan[i].split(','); at = lambda e: cs[min(len(cs) - 1, int(e // 4))] if len(cs) > 1 else cs[0]
            if name == 'p': # 鼓點開場
                for e, v in (((0, .7), (2, .6), (4, .5), (5, .5), (6, .66)) if k == 0 else ((0, .6), (1, .5), (2, .6), (3, .5), (4, .7), (5, .56), (6, .74), (7, .6))): s.play('cgl' if e % 2 == 0 else 'cgh', 60, T(e), .4, v); s.play('bd', 60, T(e), .5, v - .22) if e % 4 == 0 else None
                k == 0 and s.play('gg', 60, T(0), 5, .5); [s.play('cc', 60, T(e), .5, .44) for e in ((0, 4) if k == 0 else (4, 6))]; [s.play('wb', 60, T(e), .3, .44) for e in (2, 6)]; k == 1 and s.play('trt', 67, T(0), E * 7, .5); continue
            if i == nb - 1:
                s.strum('gtr', [m for _, m in tab(G['G'])], T(0), E * 8, .70, sp=.02); s.play('bass', 31, T(0), E * 7, .74); s.strum('tr', (55, 59, 62, 67, 71, 74, 79), T(0), E * 8, .62, sp=.055); s.play('gg', 60, T(0), 5, .5); s.play('bd', 60, T(0), 1, .6); s.play('cc', 60, T(0), 1.5, .5); s.play('glk', 91, T(0), 2, .4); continue
            quiet = name == 'C'
            for e, up, v, d in ((0, 0, .58, 1.7), (2, 0, .44, .9), (3, 1, .40, .9), (5, 1, .42, .9), (6, 0, .50, .9), (7, 1, .38, .9)): 
                if quiet and e not in (0, 3, 6): continue
                L = [m for _, m in tab(G[at(e)])]; s.strum('gtr', L if e == 0 else L[-4:], T(e), E * d, v, sp=.007, up=bool(up), rel=.08)
            r = low(at(0)); r2 = low(at(4)); f = fifth(at(0)); s.play('bass', r, T(0), E * 2.4, .72); s.play('bass', r2 if r2 != r else f, T(4), E * 1.7, .64); k % 2 and s.play('bass', r2 if r2 != r else r, T(6), E * 1.4, .54)
            for q in range(8): s.play('shd' if q % 2 == 0 else 'shu', 60, T(q), .15, .44 if q % 2 == 0 else .30)
            if quiet: s.play('cjl', 60, T(0), .4, .4); s.play('wb', 60, T(4), .3, .36); s.play('cgt', 60, T(6), .3, .3); continue
            for e, v, hi in ((0, .62, 0), (3, .42, 1), (4, .50, 0), (6, .52, 1), (7, .40, 1)): s.play('cgh' if hi else 'cgl', 60, T(e), .4, v - (.1 if name == 'i' else 0))
            s.play('bd', 60, T(0), .6, .46); s.play('bd', 60, T(4), .6, .36)
            if name != 'i': [s.play('wb', 60, T(e), .3, .42) for e in (2, 6)]; [s.play('cc', 60, T(e), .3, .36 if k % 4 != 3 else .42) for e in ((2, 6) if k % 4 != 3 else (2, 5, 6, 7))]; name in ('B', 'B2', 'A3') and [s.play('tb', 60, T(e), .3, .34) for e in (2, 6)]
        def koto(txt, v, tr=0, oct_=True): # 古箏：主音加低八度，長音前帶刮奏
            for i, x in enumerate(txt.split('|')):
                at = 0; w = x.split()
                for a in range(0, len(w), 2):
                    d = float(w[a + 1])
                    if w[a] != '-':
                        m = midi(w[a]) + tr; t = s.T(b + i, at); E = s.E(b + i, 0); s.play('trv' if d >= 3 and m <= 82 else 'tr', m, t, E * d + .3, v + (.05 if at in (0, 4) else 0) + s.rng.normal(0, .02), bus='tr')
                        if oct_ and (d >= 2 or at in (0, 4)) and m - 12 >= 47: s.play('tr', m - 12, t + .004, E * d + .2, v - .14)
                    at += d
        def run_(bar, e, notes, v=.42, step=.055): [s.play('tr', midi(m), s.T(bar, e) + q * step, .5, v + q * .015) for q, m in enumerate(notes.split())]
        if name == 'i': koto('d5 1 e5 1 g5 1 a5 1 b5 2 d5 2|e5 1 g5 1 a5 1 b5 1 a5 2 g5 2|b5 1 a5 1 g5 1 e5 1 d5 2 b4 2|a4 1 b4 1 d5 1 e5 1 a5 2 - 2', .62)
        if name == 'A': koto(mA, .68); run_(b + 3, 5, 'a3 b3 d4 e4 g4 a4 b4 d5'); run_(b + 7, 4, 'g3 a3 b3 d4 e4 g4 a4 b4 d5 e5')
        if name == 'A2': s.sing('rcs', mA, b, .62, tr=12 if False else 0, stac='rct'); koto('- 4 d5 1 g5 1 b5 2|- 4 b4 1 d5 1 g5 2|- 4 c5 1 e5 1 g5 2|- 4 d5 1 e5 1 a5 2|- 4 d5 1 g5 1 b5 2|- 4 e5 1 g5 1 b5 2|- 8|g4 1 b4 1 d5 1 e5 1 g5 2 - 2', .52, oct_=False); s.sing('cl', 'b4 8|g4 6 - 2|g4 4 e4 4|f#4 6 - 2|d4 4 g4 4|g4 6 - 2|g4 4 f#4 4|b4 6 - 2', b, .46)
        if name in ('B', 'B2'):
            s.sing('rcs', mB, b, .68 if name == 'B' else .72, stac='rct'); koto(mB, .54 if name == 'B' else .62); pad(s, B, b, .50, 55, 74); run_(b + 3, 4, 'a3 b3 d4 e4 g4 a4 b4 d5 e5 g5 a5'); run_(b + 7, 4, 'g3 b3 d4 e4 g4 a4 b4 d5 e5 g5'); [s.play('glk', m, s.T(b + i, e), 1.5, .40) for i, e, m in ((3, 4, 86), (3, 5, 88), (3, 6, 91), (7, 4, 86), (7, 5, 91))]
        if name == 'C': s.sing('cl', mC, b, .60); s.sing('trv', '- 2 c5 1 e5 1 g5 2 e5 2|- 2 b4 1 d5 1 g5 2 d5 2|- 2 a4 1 c5 1 e5 2 c5 2|- 2 b4 1 e5 1 g5 2 e5 2|- 2 c5 1 e5 1 g5 2 e5 2|- 2 b4 1 d5 1 g5 2 d5 2|- 2 a4 1 c5 1 e5 2 c5 2|d5 1 e5 1 g5 1 a5 1 b5 1 a5 1 g5 1 e5 1', b, .44); pad(s, C_, b, .52, 54, 72)
        if name == 'A3': s.sing('rcs', mA, b, .70, stac='rct'); koto(mA, .60); s.sing('mar', 'b4 2 g5 1 e5 1 d5 2 c5 2|b4 3 b4 1 d5 4|c5 2 e5 1 e5 1 e5 2 c5 2|a4 3 f#4 1 f#4 4|g4 2 b4 1 b4 1 d5 2 e5 2|g5 3 e5 1 e5 4|c5 1 e5 1 e5 1 e5 1 f#5 2 f#5 2|d5 6 - 2', b, .50); [s.play('pz', m, s.T(b + i, 0), .4, .46) for i, c in enumerate(A) for m in voice(c.split(',')[0], None, 60, 77)]
        if name == 'o': s.sing('rcs', 'e5 1 g5 1 a5 1 g5 1 a5 2 b5 2|g5 4 - 4|e5 1 g5 1 a5 1 b5 1 a5 2 d6 2|b5 2 d6 2 g6 4|g6 1 - 7', b, .66, stac='rct'); koto('e5 1 g5 1 a5 1 g5 1 a5 2 b5 2|g5 4 - 4|e5 1 g5 1 a5 1 b5 1 a5 2 d5 2|g5 6 - 2', .60); run_(b + 1, 4, 'g3 b3 d4 e4 g4 a4 b4 d5'); run_(b + 3, 5, 'g3 a3 b3 d4 e4 g4 a4 b4 d5 e5 g5', .46)
        b += n
    s.sing('trv', '- 8', 0, .1) if False else None
    check(s, plan, ('rcs', 'cl', 'tr', 'mar'))
    s.mix({'tr': (-19.5, [hpf(130), shelf(6000, -1.)], .14, .14), 'trv': (-22.5, [hpf(130)], .14, .16), 'trt': (-25, [hpf(130)], .14, .16), 'rcs': (-22.5, [hpf(350), bell(3200, -2.5, 1.), shelf(7000, -1.5)], .12, .22), 'rct': (-24, [hpf(350)], .12, .2), 'cl': (-24, [hpf(150)], .12, .2), 'gtr': (-25.5, [hpf(110), bell(240, -2.5, .9), shelf(5000, 2.)], .14, .04), 'bass': (-23, [hpf(38), bell(900, 2., .8)], .05, 0), 'mar': (-27, [hpf(150)], .16, .12), 'pz': (-28, [hpf(150)], .12, .2), 'str': (-28, [hpf(170), shelf(5000, -2.)], .05, .32), 'glk': (-34, [hpf(500)], .1, .3),
           'cng': (-26, [hpf(80), shelf(6000, -2.)], .16, .08), 'bd': (-25.5, [hpf(34), lpf(1800)], .10, .10), 'caj': (-30, [hpf(60)], .14, .03), 'cc': (-34, [hpf(600), shelf(8000, -4.)], .14, .12), 'gg': (-31, [hpf(60), shelf(4000, -3.)], .08, .2), 'wb': (-33, [hpf(300), shelf(6000, -4.)], .2, .06), 'tb': (-37, [hpf(2500), shelf(9000, -4.)], .14, .06), 'shd': (-39, [hpf(2500), shelf(9000, -3.)], .1, .03)}, target=-17.5)
    return s
if __name__ == '__main__': s = make(); s.save('n8')
