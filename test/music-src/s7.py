from band import *
A = 'Bbmaj9 C9sus Am7 Dm9 Gm9 C13 Fmaj9 A7b9'.split(); A2 = 'Bbmaj9 C9sus Am7 Dm9 Gm9 C13 Bbmaj9,C9 F69'.split(); B = 'Dm9 Am7 Bbmaj9 Fmaj9 Gm9 Am7 Bbmaj9 C9sus'.split()
mA = '- 2 a5 1 g5 1 f5 2 c5 2|d5 3 c5 1 g4 4|- 2 e5 1 d5 1 c5 2 g4 2|a4 6 - 2|- 2 bb4 1 c5 1 d5 2 a5 2|g5 3 f5 1 e5 4|- 1 c5 1 e5 1 g5 1 a5 2 g5 1 e5 1|c#5 3 d5 1 e5 4'
mA2 = '- 2 a5 1 g5 1 f5 2 c5 2|d5 3 c5 1 g4 4|- 2 e5 1 d5 1 c5 2 g4 2|a4 6 - 2|- 2 bb4 1 c5 1 d5 2 a5 2|g5 3 f5 1 e5 4|- 1 a4 1 d5 1 f5 1 g5 2 e5 1 d5 1|c5 6 - 2'
mB = 'f5 3 e5 1 d5 2 a5 2|g5 3 e5 1 c5 4|- 2 d5 1 f5 1 a5 2 c6 2|a5 3 g5 1 e5 4|- 2 bb5 1 a5 1 g5 2 d5 2|c5 3 d5 1 e5 4|- 2 f5 1 a5 1 c6 2 d6 2|c6 4 g5 4'
form = [('i', ['Bbmaj9', 'C9sus', 'Bbmaj9', 'C9sus']), ('A', A), ('A2', A2), ('B', B), ('A3', A2), ('o', ['Bbmaj9', 'C9sus', 'Fmaj9', 'F69'])]
plan = [c for _, x in form for c in x]
LH = {'Bbmaj9': (46, 53, 57, 60, 62, 65), 'C9sus': (48, 55, 58, 62, 65, 67), 'C9': (48, 55, 58, 62, 64, 67), 'C13': (48, 55, 58, 62, 64, 69), 'Am7': (45, 52, 55, 60, 64, 67), 'Dm9': (38, 45, 53, 57, 60, 64), 'Gm9': (43, 50, 58, 62, 65, 69), 'Fmaj9': (41, 48, 57, 60, 64, 67), 'A7b9': (45, 52, 55, 58, 61, 64), 'F69': (41, 48, 55, 57, 62, 67)}
def make(seed=12):
    s = Song('雨落騎樓', 74, 4, 170, seed, loose=.010); band(s, 'pno', 'glk', 'harp', 'fl', 'vn', 'va', 'vc', 'cbs', pno=dict(spread=.45, rel=.35, dyn=19), glk=dict(pan=.4)); b = 0; nb = len(plan)
    for i in range(nb): # 每四小節呼吸一次
        if i and i % 8 in (0,): s.tempo(i, 75)
        if i % 8 == 7: s.tempo(i, 69)
    s.tempo(nb - 2, 64); s.tempo(nb - 1, 56)
    for name, ch in form:
        n = len(ch)
        for i in range(b, b + n):
            k = i - b; T = lambda e: s.T(i, e); E = s.E(i, 0); cs = plan[i].split(',')
            if i == nb - 1: s.strum('pno', LH['F69'] + (72, 77), T(0), E * 11, .46, sp=.11, tilt=.02); s.play('glk', 84, T(4), 3, .34); s.play('glk', 89, T(5), 3, .30); continue
            for j, c in enumerate(cs):
                v = LH[c]; e0 = j * 4; ln = 8 // len(cs); end = s.T(i, e0 + ln) if e0 + ln < 8 else s.T(i + 1); pat = {'i': (0, 2, 3, 4, 5, 4, 3, 4), 'A': (0, 1, 2, 3, 4, 3, 2, 3), 'A2': (0, 1, 3, 2, 4, 3, 5, 3), 'B': (0, 1, 2, 4, 3, 4, 5, 4), 'A3': (0, 1, 3, 2, 4, 3, 5, 3), 'o': (0, 2, 3, 4, 5, 4, 3, 2)}[name]
                for q in range(ln):
                    m = v[pat[q]]; s.play('pno', m, T(e0 + q), end - T(e0 + q) + .10, .46 - (.09 if q else 0) + (.05 if name == 'B' else 0) + s.rng.normal(0, .02))
                if name in ('B', 'A3') and v[0] - 12 >= 26: s.play('pno', v[0] - 12, T(e0), end - T(e0) + .1, .38)
            # 屋簷滴水：很輕的高音，間隔不規則
            if name in ('i', 'A2', 'B', 'o'):
                tones = [m for m in range(77, 92) if m % 12 in {x % 12 for x in LH[cs[0]]}]
                for e in s.rng.choice([1.5, 2.5, 3.5, 5.5, 6.5, 7.5], 2 if name != 'i' else 3, replace=False): s.play('glk' if s.rng.random() < .55 else 'harp', int(s.rng.choice(tones)), T(float(e)) + s.rng.uniform(-.03, .03), 1.6, s.rng.uniform(.24, .36))
        ped = dict()
        def mel(txt, bar, v, tr=0): # 鋼琴旋律：踏板把音連起來
            for i, x in enumerate(txt.split('|')):
                at = 0; w = x.split()
                for a in range(0, len(w), 2):
                    d = float(w[a + 1])
                    if w[a] != '-': m = midi(w[a]) + tr; e = s.T(bar + i, at + d) if at + d < 8 else s.T(bar + i + 1, at + d - 8); s.play('pno', m, s.T(bar + i, at) + .008, e - s.T(bar + i, at) + .16, v + .012 * (m - 74) / 2 + (.03 if at == 0 else 0) - (.03 if d == 1 else 0) + s.rng.normal(0, .015))
                    at += d
        if name == 'A': mel(mA, b, .66)
        if name == 'A2': mel(mA2, b, .68); pad(s, [c for c in A2], b, .40, 52, 69)
        if name == 'B': mel(mB, b, .74); mel('a4 4 f4 4|e4 4 g4 4|- 2 f4 2 a4 2 d5 2|c5 4 g4 4|- 2 d5 2 bb4 4|g4 4 g4 4|- 2 a4 2 d5 2 f5 2|f5 4 d5 4', b, .50); pad(s, B, b, .52, 55, 74, bass='cbs')
        if name == 'A3': mel(mA2, b, .70); s.sing('fl', '- 8|- 4 - 2 d5 2|e5 6 - 2|- 2 e5 2 f5 2 a5 2|bb5 6 a5 2|a5 4 g5 4|f5 4 bb4 2 d5 2|d5 6 - 2', b, .44); pad(s, A2, b, .48, 53, 72, bass='cbs')
        if name == 'o': mel('- 2 a5 1 g5 1 f5 2 c5 2|d5 3 c5 1 g4 4|- 2 e5 1 g5 1 a5 2 e5 2', b, .56); pad(s, ch, b, .38, 53, 70)
        b += n
    s.st.setdefault('pno', None); check(s, plan, ('fl',))
    s.mix({'pno': (-19, [hpf(45), bell(260, -2., .8), shelf(5500, 1.5)], .10, .20), 'glk': (-34, [hpf(500), shelf(8000, -3.)], .1, .45), 'harp': (-33, [hpf(200)], .1, .4), 'str': (-26.5, [hpf(140), shelf(5000, -2.)], .05, .36), 'cbs': (-29, [hpf(40)], .05, .2), 'fl': (-24, [hpf(180), shelf(7000, 1.5)], .1, .3)}, target=-18.5, comp=1.5)
    return s
if __name__ == '__main__': s = make(); s.save('n7')
