from band import *
A = 'Dmaj9 Bm9 Gmaj9 A9sus Dmaj9 F#m7 Gmaj9 A9sus'.split(); B = 'Em9 A9sus F#m7 Bm9 Em9 Gm6 Dmaj9 Dmaj9'.split()
mA = 'a5 6 f#5 2|e5 2 f#5 2 d5 4|- 2 b4 2 d5 2 a5 2|g5 4 e5 4|- 2 f#5 2 a5 2 c#6 2|b5 2 a5 2 e5 4|d5 3 e5 1 f#5 4|e5 6 - 2'
mB = 'g5 2 f#5 2 b4 4|- 2 e5 2 g5 2 b5 2|a5 4 e5 4|- 2 d5 2 f#5 2 a5 2|b5 4 g5 4|bb5 3 a5 1 g5 4|f#5 8|- 8'
form = [('i', ['Dmaj9', 'Gmaj9']), ('A', A), ('B', B), ('K', A[:4] + ['Dmaj9', 'F#m7', 'Gmaj9', 'A9sus']), ('A2', A), ('o', ['Gmaj9', 'Gm6', 'Dmaj9', 'Dmaj9'])]
plan = [c for _, x in form for c in x]
H = {'Dmaj9': (38, 45, 50, 57, 61, 64, 66, 69), 'Bm9': (35, 42, 50, 54, 57, 61, 66, 69), 'Gmaj9': (43, 50, 54, 59, 62, 66, 69, 71), 'A9sus': (45, 52, 55, 59, 62, 64, 67, 71), 'F#m7': (42, 49, 52, 57, 61, 64, 66, 69), 'Em9': (40, 47, 50, 55, 59, 62, 66, 67), 'Gm6': (43, 50, 52, 58, 62, 64, 67, 70)}
def make(seed=14):
    s = Song('港邊路燈', 62, 4, 175, seed, loose=.010); band(s, 'harp', 'pno', 'rca', 'fl', 'sv', 'vn', 'va', 'vc', 'cbs', 'chm', 'vib', harp=dict(pan=-.22), pno=dict(spread=.4, rel=.4, pan=.1), rca=dict(pan=.05)); b = 0; nb = len(plan); s.tempo(nb - 3, 58); s.tempo(nb - 2, 53)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); h = H[plan[i]]
            if i == nb - 1: s.strum('harp', h, T(0), E * 9, .50, sp=.13, tilt=-.06); s.play('chm', 74, T(4), 5, .40); s.play('chm', 81, T(5), 5, .36); continue
            pats = {'i': (0, 2, 3, 5, 6, 5, 4, 3), 'A': (0, 1, 3, 4, 5, 4, 3, 2), 'B': (0, 2, 4, 5, 7, 5, 4, 3), 'K': (0, 1, 3, 5, 7, 6, 5, 4), 'A2': (0, 1, 3, 4, 6, 5, 4, 3), 'o': (0, 2, 3, 5, 6, 5, 4, 3)}[name]
            for q in range(8): s.play('harp', h[pats[q]], T(q), E * min(8 - q + 1.5, 5), (.58 if q == 0 else .44 + (.05 if q == 4 else 0)) + s.rng.normal(0, .02))
            if name in ('K', 'A2') and k % 2 == 0: s.strum('harp', [m + 12 for m in h[3:7]], T(6), E * 3, .34, sp=.05)
            if name != 'i': s.play('pno', h[0] if h[0] >= 38 else h[0] + 12, T(0), E * 8, .34); k % 2 == 1 and s.play('pno', h[-1] + 12, T(6), E * 3, .32) and None
        if name == 'A': s.sing('rca', mA, b, .56); pad(s, A, b, .40, 53, 69)
        if name == 'B': s.sing('sv', mB, b, .58); pad(s, B, b, .52, 54, 71, bass='cbs'); [s.play('chm', m, s.T(b + i, e), 4, .36) for i, e, m in ((0, 6, 79), (2, 6, 76), (4, 6, 79), (6, 2, 78), (6, 4, 81), (7, 0, 86))]
        if name == 'K': [s.play('vib', midi(m), s.T(b + i, e), s.E(b, 0) * 3, .46) for i, e, m in ((0, 2, 'f#5'), (0, 4, 'a5'), (0, 6, 'e6'), (1, 2, 'd6'), (1, 5, 'c#6'), (2, 2, 'a5'), (2, 4, 'b5'), (2, 6, 'f#6'), (3, 2, 'e6'), (3, 5, 'd6'), (4, 2, 'a5'), (4, 4, 'c#6'), (4, 6, 'e6'), (5, 2, 'c#6'), (5, 5, 'a5'), (6, 2, 'b5'), (6, 4, 'd6'), (6, 6, 'a5'), (7, 2, 'g5'), (7, 4, 'b5'))]; pad(s, ch, b, .50, 55, 73, bass='cbs')
        if name == 'A2': s.sing('fl', mA, b, .60); s.sing('sv', 'f#5 8|d5 4 c#5 4|b4 8|d5 6 - 2|c#5 6 e5 2|e5 4 c#5 4|b4 4 a4 4|b4 6 - 2', b, .44); pad(s, A, b, .50, 53, 70, bass='cbs')
        if name == 'o': s.sing('rca', '- 2 b4 2 d5 2 a5 2|g5 3 a5 1 bb5 4|a5 8', b, .50); pad(s, ch[:3], b, .42, 53, 70, bass='cbs')
        b += n
    check(s, plan, ('rca', 'fl', 'sv', 'vib'))
    s.mix({'harp': (-20.5, [hpf(60), bell(300, -1.5, .8), shelf(5000, 2.)], .12, .26), 'pno': (-29, [hpf(60)], .1, .3), 'rca': (-21.5, [hpf(250), bell(3000, -1.5, 1.)], .10, .34), 'fl': (-21.5, [hpf(180), shelf(7000, 1.5)], .1, .32), 'sv': (-22.5, [hpf(180), shelf(5000, -2.5), bell(2500, -1.5, 1.)], .08, .38), 'str': (-25.5, [hpf(140), shelf(5000, -2.)], .05, .38), 'cbs': (-28, [hpf(38)], .05, .2), 'chm': (-31, [hpf(300)], .1, .45), 'vib': (-23, [hpf(200)], .1, .38)}, target=-18.5, comp=1.5)
    return s
if __name__ == '__main__': s = make(); s.save('n6')
