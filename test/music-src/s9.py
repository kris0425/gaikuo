from band import *
A = 'Dadd9 Bm7 Gmaj9 A9sus Dadd9 F#m7 Gmaj9 A9sus'.split(); B = 'Bm7 F#m7 Gmaj7 Dadd9 Em9 F#m7 Gmaj7 A9sus'.split()
mA = 'f#5 3 a5 1 b5 4|a5 2 f#5 1 e5 1 d5 4|- 2 b4 1 d5 1 e5 2 f#5 2|e5 6 - 2|f#5 3 a5 1 d6 4|b5 2 a5 1 f#5 1 a5 4|- 2 e5 1 f#5 1 a5 2 f#5 2|e5 3 d5 1 d5 4'
mB = 'b5 3 a5 1 f#5 4|a5 2 b5 1 a5 1 e5 4|- 2 d5 1 e5 1 f#5 2 b5 2|a5 6 - 2|b5 3 d6 1 b5 4|a5 2 f#5 1 e5 1 f#5 4|- 2 b4 1 d5 1 e5 2 f#5 2|e5 8'
form = [('i', ['Dadd9', 'Gmaj9']), ('A', A), ('B', B), ('A2', A), ('B2', B), ('o', ['Gmaj9', 'A9sus', 'Dadd9', 'Dadd9'])]
plan = [c for _, x in form for c in x]
H = {'Dadd9': (38, 45, 50, 54, 57, 62, 64, 69), 'Bm7': (35, 42, 50, 54, 57, 62, 66, 69), 'Gmaj9': (43, 50, 54, 59, 62, 66, 69, 71), 'Gmaj7': (43, 50, 54, 59, 62, 66, 67, 71), 'A9sus': (45, 52, 55, 59, 62, 64, 67, 71), 'F#m7': (42, 49, 52, 57, 61, 64, 66, 69), 'Em9': (40, 47, 50, 55, 59, 62, 66, 67)}
def make(seed=19):
    s = Song('天燈', 66, 4, 175, seed, loose=.010); band(s, 'tr', 'trv', 'trt', 'harp', 'chm', 'fl', 'vn', 'va', 'vc', 'cbs', 'glk', 'pno', trv=dict(pan=-.08), harp=dict(pan=.25), bd=dict()); b = 0; nb = len(plan); s.tempo(nb - 3, 62); s.tempo(nb - 2, 56)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); h = H[plan[i]]
            if i == nb - 1: s.strum('harp', h, T(0), E * 9, .46, sp=.14, tilt=-.05); [s.play('chm', m, T(2 + 1.5 * q), 5, .40 - .03 * q) for q, m in enumerate((74, 78, 81))]; s.play('tr', 50, T(0), 5, .4); continue
            pat = {'i': (0, 2, 4, 5, 6, 5, 7, 6), 'A': (0, 2, 3, 4, 5, 4, 3, 2), 'B': (0, 1, 3, 4, 5, 6, 5, 4), 'A2': (0, 2, 4, 5, 6, 5, 4, 3), 'B2': (0, 1, 3, 5, 7, 6, 5, 4), 'o': (0, 2, 4, 5, 6, 5, 4, 2)}[name]
            for q in range(8): s.play('harp', h[pat[q]], T(q), E * min(8 - q + 1.5, 5), (.52 if q == 0 else .40) + (.04 if q == 4 else 0) + s.rng.normal(0, .02))
            if name == 'i': [s.play('chm', m, T(e), 4, .38) for e, m in ((0, 81), (3, 78), (5, 74))] if k == 0 else [s.play('chm', m, T(e), 4, .36) for e, m in ((0, 83), (3, 78), (6, 76))]
            elif k % 2 == 1: s.play('chm', [m for m in (81, 78, 76, 74) if m % 12 in {x % 12 for x in h}][0], T(4), 4, .30)
        def zh(txt, v, tr=0): # 古箏獨奏：長音用揉弦，前面偶爾加裝飾音
            for i, x in enumerate(txt.split('|')):
                at = 0; w = x.split()
                for a in range(0, len(w), 2):
                    d = float(w[a + 1])
                    if w[a] != '-':
                        m = midi(w[a]) + tr; t = s.T(b + i, at); E = s.E(b + i, 0)
                        if d >= 3 and at % 4 == 0 and s.rng.random() < .55: lo = [q for q in range(m - 1, m - 5, -1) if q % 12 in (2, 4, 6, 9, 11)][0]; s.play('tr', lo, t - .085, .3, v - .16, bus='trv')
                        s.play('trv' if d >= 2 else 'tr', m, t, E * d + .8, v + (.04 if at == 0 else 0) + s.rng.normal(0, .02), bus='trv')
                        if d >= 4: s.play('tr', m - 12, t + .01, E * d + .5, v - .16, bus='trv')
                    at += d
        if name == 'A': zh(mA, .62); pad(s, A, b, .38, 53, 69)
        if name == 'B': s.sing('fl', mB, b, .58); pad(s, B, b, .50, 54, 71, bass='cbs'); zh('- 8|- 4 - 1 c#5 1 e5 1 f#5 1|- 8|- 4 - 1 d5 1 f#5 1 a5 1|- 8|- 4 - 1 a4 1 c#5 1 e5 1|- 8|- 4 d5 1 e5 1 g5 1 a5 1', .46)
        if name == 'A2': zh(mA, .64); s.sing('fl', '- 8|- 4 - 2 f#5 2|g5 4 a5 4|b5 6 - 2|a5 8|- 2 c#6 2 b5 2 a5 2|b5 6 a5 2|a5 4 g5 4', b, .46); pad(s, A, b, .48, 53, 70, bass='cbs')
        if name == 'B2': s.sing('fl', mB, b, .66); zh(mB, .52); pad(s, B, b, .60, 55, 74, bass='cbs'); [s.play('glk', m, s.T(b + i, e), 2, .32) for i, e, m in ((3, 4, 90), (3, 5, 93), (7, 2, 86), (7, 4, 91), (7, 6, 93))]
        if name == 'o': zh('- 2 b4 1 d5 1 e5 2 f#5 2|e5 3 d5 1 a4 4|d5 8', .54); s.sing('fl', '- 8|- 4 - 2 e5 2|f#5 8', b, .44); pad(s, ch[:3], b, .42, 53, 70, bass='cbs')
        b += n
    check(s, plan, ('fl', 'trv'))
    s.mix({'trv': (-20, [hpf(130), shelf(6000, -1.)], .12, .30), 'tr': (-26, [hpf(130)], .12, .3), 'harp': (-22.5, [hpf(55), bell(300, -1.5, .8), shelf(5000, 1.5)], .12, .28), 'chm': (-29.5, [hpf(300)], .1, .45), 'fl': (-22, [hpf(180), shelf(7000, 1.5), bell(2600, -1.5, 1.2)], .1, .34), 'str': (-25, [hpf(140), shelf(5000, -2.)], .05, .4), 'cbs': (-28, [hpf(38)], .05, .2), 'glk': (-36, [hpf(500)], .1, .45)}, target=-18.5, comp=1.5)
    return s
if __name__ == '__main__': s = make(); s.save('n9')
