from band import *
G = {'Abmaj9': '4x554x', 'Gm7': '3x333x', 'Fm9': 'x8688x', 'Bb13': '6x678x', 'Ebmaj9': 'x6576x', 'Cm9': 'x3133x', 'Dbmaj9': 'x4354x', 'Bb9sus': '6x654x', 'C7b9': 'x3232x', 'Eb69': 'x65566'}
A = 'Abmaj9 Gm7 Fm9 Bb13 Ebmaj9 Cm9 Fm9 Bb13'.split(); B = 'Cm9 Fm9 Dbmaj9 Bb13 Cm9 Abmaj9 Fm9 Bb9sus'.split()
mA = '- 2 g5 2 eb5 1 c5 3|d5 3 f5 1 bb4 4|- 2 ab5 2 g5 1 eb5 3|d5 2 c5 2 g4 4|- 2 bb4 1 d5 1 f5 2 g5 2|eb5 3 d5 1 bb4 4|- 2 c5 1 eb5 1 g5 2 ab5 2|g5 3 f5 1 d5 4'
mB = 'eb5 2 g5 2 bb5 4|ab5 3 g5 1 c5 4|- 2 ab5 1 f5 1 eb5 2 c5 2|d5 6 - 2|- 2 g5 1 bb5 1 d6 2 bb5 2|c6 3 bb5 1 g5 4|ab5 2 g5 2 eb5 2 c5 2|f5 4 eb5 4'
so = '- 1 c5 1 eb5 1 g5 1 bb5 1 g5 1 eb5 2|d5 1 f5 1 bb5 2 a5 1 bb5 1 f5 2|- 1 g5 1 ab5 1 c6 1 bb5 1 ab5 1 g5 1 eb5 1|d5 2 f5 1 g5 1 bb4 4|- 1 bb4 1 d5 1 f5 1 g5 1 bb5 1 d6 2|c6 1 bb5 1 g5 1 eb5 1 d5 2 bb4 2|- 1 c5 1 eb5 1 f5 1 g5 1 ab5 1 c6 1 ab5 1|g5 2 f5 1 d5 1 c5 2 - 2'
form = [('i', ['Abmaj9', 'Gm7', 'Fm9', 'Bb13']), ('A', A), ('B', B), ('K', A), ('A2', A), ('o', ['Fm9', 'Bb9sus', 'Ebmaj9', 'Abmaj9', 'Eb69'])]
plan = [c for _, x in form for c in x]
def make(seed=9):
    s = Song('夜市收攤', 74, 4, 170, seed, swing=.20, loose=.009); band(s, 'jgt', 'bass', 'sax', 'vib', 'pno', 'kk', 'xs', 'hh', 'hp', 'rd', 'vn', 'va', 'vc', 'fl', jgt=dict(pan=-.30), sax=dict(pan=.08), xs=dict(late=.012)); b = 0; nb = len(plan); s.tempo(nb - 2, 66)
    S16 = lambda i, q: s.T(i, 0) + (s.T(i, 8) - s.T(i, 0)) * (q // 2 * 2 + (1.18 if q % 2 else 0)) / 16 # 十六分音符略帶搖擺
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); L = [m for _, m in tab(G[plan[i]])]
            if i == nb - 1: s.strum('jgt', L, T(0), E * 10, .55, sp=.06, tilt=-.04); s.play('bass', 27 + 12 if low('Eb') < 28 else low('Eb'), T(0), E * 8, .6); [s.play('vib', m, T(1 + q), 3, .40 - q * .02) for q, m in enumerate((79, 82, 86, 91))]; s.play('rd', 60, T(0), 2, .3); continue
            # 爵士吉他：第一拍整把，後面用反拍輕點
            s.strum('jgt', L, T(0), E * (3.4 if k % 2 == 0 else 2.6), .52, sp=.022)
            if k % 2 == 0: s.strum('jgt', L[1:], S16(i, 7), E * 1.0, .40, sp=.010); s.strum('jgt', L[1:], T(6), E * 1.7, .42, sp=.012)
            else: s.strum('jgt', L[1:], T(3), E * 1.6, .44, sp=.012); s.strum('jgt', L[1:], S16(i, 11), E * .9, .38, sp=.009)
            if name == 'i' and k < 2: continue
            r = low(plan[i]); f = fifth(plan[i]); nx = low(plan[min(i + 1, nb - 1)]); s.play('bass', r, T(0) + .004, E * 2.6, .68); s.play('bass', r, S16(i, 7), E * .9, .46); s.play('bass', f, T(4) + .004, E * 2.2, .56)
            if k % 2: s.play('bass', nx + (1 if nx < f else -1), S16(i, 14), E * .9, .46)
            else: s.play('bass', r + 12 if r + 12 < 46 else r, T(6), E * .9, .40)
            # 鼓：軟大鼓、側擊、踩鑔
            s.play('kk', 60, T(0), .5, .56); s.play('kk', 60, S16(i, 7), .4, .38); s.play('kk', 60, T(5), .4, .44) if k % 2 else s.play('kk', 60, S16(i, 10), .4, .40)
            s.play('xs', 60, T(2), .4, .62); s.play('xs', 60, T(6), .4, .62)
            for q in range(8): s.play('hh', 60, T(q), .3, (.50, .34, .42, .36, .50, .34, .42, .38)[q] - (.1 if name == 'i' else 0))
            if k % 4 == 3: s.play('hh', 60, S16(i, 13), .2, .30); s.play('hp', 60, T(7), .3, .40)
        if name == 'A': s.sing('sax', mA, b, .56, tr=-12)
        if name == 'B': s.sing('sax', mB, b, .64, tr=-12); pad(s, B, b, .50, 55, 72); s.sing('vib', '- 8|- 4 - 1 c6 1 g5 2|- 8|- 2 f5 1 g5 1 c6 1 d6 1 g6 2|- 8|- 4 - 1 eb6 1 c6 2|- 8|- 2 c5 1 eb5 1 f5 1 ab5 1 c6 2', b, .46)
        if name == 'K': s.sing('vib', so, b, .62); pad(s, A, b, .40, 52, 69)
        if name == 'A2': s.sing('sax', mA, b, .62, tr=-12); s.sing('fl', 'c5 8|- 4 d5 2 f5 2|eb5 8|- 4 c5 2 d5 2|f5 6 g5 2|g5 6 - 2|eb5 6 c5 2|d5 4 f5 4', b, .42); pad(s, A, b, .46, 55, 72); s.sing('vib', '- 8|- 4 - 1 bb5 1 f5 2|- 8|- 4 - 1 g5 1 d5 2|- 8|- 4 - 1 d6 1 bb5 2|- 8|- 4 - 1 c6 1 g5 2', b, .42)
        if name == 'o': s.sing('sax', '- 2 c5 1 eb5 1 g5 2 ab5 2|f5 4 eb5 4|g5 6 f5 2|eb5 6 c5 2|bb4 8', b, .54, tr=-12); pad(s, ch, b, .42, 55, 71)
        b += n
    check(s, plan, ('sax', 'vib', 'fl'))
    s.mix({'sax': (-20.5, [hpf(110), bell(400, -1.5, .9), shelf(5000, 1.5)], .12, .22), 'jgt': (-23, [hpf(90), bell(260, -2.5, .9), shelf(3500, 3.)], .14, .10), 'bass': (-21.5, [hpf(36), bell(100, 1.5, .9), bell(850, 2.5, .8)], .05, 0), 'vib': (-25, [hpf(180)], .10, .24), 'str': (-28, [hpf(170), shelf(5000, -2.)], .05, .34), 'fl': (-27, [hpf(180), shelf(7000, 2.)], .1, .25),
           'kk': (-27, [hpf(38), lpf(3500)], .08, 0), 'xs': (-29, [hpf(220), shelf(6000, -2.)], .18, .10), 'hh': (-36, [hpf(3000), shelf(9000, -3.)], .10, .02), 'rd': (-34, [hpf(400)], .1, .1)}, target=-18)
    return s
if __name__ == '__main__': s = make(); s.save('n5')
