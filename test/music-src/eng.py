# 演奏引擎：用真樂器錄音（CC0）演奏樂譜，算成一首完整的曲子
import json, re, os, sys, subprocess, numpy as np, soundfile as sf
from collections import defaultdict, Counter
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
M = __import__('os').path.abspath(__file__ + '/../../../.work') + '/mus/'; SR = 44100
PC = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
def midi(s): m = re.match(r'^([a-gA-G])([#b]*)(-?\d)$', s); return 12 * (int(m[3]) + 1) + PC[m[1].lower()] + m[2].count('#') - m[2].count('b')
def N(*a): return [midi(x) for x in ' '.join(a).split()]
def tab(s, cap=0): return [(5 - i, t + (0 if c == 'x' else int(c, 16)) + cap) for i, (c, t) in enumerate(zip(s, (40, 45, 50, 55, 59, 64))) if c != 'x']
def dB(x): return 10 ** (x / 20)

# ---- 樂器 ----
LAY = {'gtr': None, 'pno': (r'_vl(\d)_', {'2': .35, '3': .75}), 'upr': (r'_vl(\d)_', {'1': .35, '2': .7, '3': .95}), 'bass': (r'_vl(\d)_', {'1': .35, '2': .6, '3': .85}), 'jgt': (r'_(mf|p)_', {'p': .35, 'mf': .75}), 'tranh': (r'_(mf|f|ff)_', {'mf': .4, 'f': .65, 'ff': .95}),
       'harp': (r'_v(\d)_', {'2': .4, '3': .75}), 'vib': (r'_v(\d)_', {'1': .4, '2': .75}), 'mar': (r'_(soft|med)_', {'soft': .4, 'med': .75}), 'glk': (r'_(soft|medium)_', {'soft': .4, 'medium': .75})}
IDX = defaultdict(list)
for r in json.load(open(M + 'idx.json')): IDX[r['k']].append(r)
WAV = {}
def wav(k, f):
    q = k + '/' + re.sub(r'\.(wav|flac)$', '', f, flags=re.I)
    if q not in WAV: WAV[q] = np.load(M + 'smp/' + q + '.npy', mmap_mode='r')
    return WAV[q]
def f0(y, m): # 在 m 附近正負 60 分內找最合的音高
    n = len(y)
    if n < 2500: return None
    N_ = 1 << 17; X = np.abs(np.fft.rfft(y * np.hanning(n), N_)); df = SR / N_; c = np.arange(-60, 60.5, .5); f = 440 * 2 ** ((m + c / 100 - 69) / 12); H = (1, 2, 3) if m > 52 else (2, 3, 4, 5, 6, 7, 8); s = sum(X[np.minimum(len(X) - 1, np.rint(h * f / df).astype(int))] for h in H); return c[np.argmax(s)]
class Inst:
    def __init__(s, k, art=None, norm=.7, bright=None, src=None):
        s.k = k; s.z = []; s.last = None; s.bright = bright; L = [r for r in IDX[src or k] if not art or re.search(art, r['f'])]; oc = Counter(r['oc'] for r in L if 'oc' in r); s.pitched = bool(oc); s.src = src or k
        o = oc.most_common(1)[0][0] if oc else 0; lay = LAY.get(s.src); med = np.median([r['rms'] for r in L])
        for r in L:
            v = .6
            if lay: m = re.search(lay[0], r['f']); v = lay[1].get(m[1], .6) if m else .6
            ct = r.get('ct', 0); ct = ct if r.get('oc') == o and abs(ct) < 40 else 0; m = r['nm'] + 12 * o + ct / 100 if s.pitched and 'nm' in r else 60
            s.z.append(dict(f=r['f'], m=m, v=v, rms=r['rms'], pk=r['pk'], sec=r['sec'], atk=r['atk']))
        for v in set(z['v'] for z in s.z):
            Z = [z for z in s.z if z['v'] == v]; md = np.median([z['rms'] for z in Z])
            for z in Z: z['g'] = .1 / (z['rms'] ** norm * md ** (1 - norm))
        if s.pitched: # 逐一校音
            for z in s.z:
                y = np.asarray(wav(s.src, z['f'])[int(.06 * SR):int(.75 * SR)], 'float32').mean(1); m0 = int(round(z['m'])); c = f0(y, m0)
                if c is not None and abs(c) < 58: z['m'] = m0 + c / 100
        for z in s.z: # 聽起來「開始了」是在第幾秒：管樂起音慢，要提早吹
            y = np.abs(np.asarray(wav(s.src, z['f'])[:int(.5 * SR)], 'float32')).max(1); e = np.convolve(y, np.ones(260) / 260, 'same'); r = np.median(e[int(.2 * SR):int(.42 * SR)]) if len(e) > .3 * SR and z['atk'] > .02 else e.max(); z['pat'] = float(np.argmax(e > r * .42)) / SR
    def pick(s, m, v, rng, need=0):
        def cost(z): return abs(z['m'] - m) * (1.5 if m > z['m'] else 1) + 3.2 * abs(z['v'] - v) + (1.3 if s.last == z['f'] else 0) + rng.random() * .35 + (3 * max(0, need - z['sec']) if need else 0)
        z = min(s.z, key=cost); s.last = z['f']; return z
def herm(x, p): # 四點內插
    i = np.floor(p).astype(int); t = (p - i)[:, None]; a, b, c, d = x[np.maximum(i - 1, 0)], x[i], x[i + 1], x[i + 2]; return ((((d - a) * .5 + (b - c) * 1.5) * t + (a - b * 2.5 + c * 2 - d * .5)) * t + (c - a) * .5) * t + b
def shelf(f, g, hi=True, q=.707):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / 2 / q; r = 2 * np.sqrt(A) * al; k = 1 if hi else -1
    b = [A * ((A + 1) + k * (A - 1) * c + r), -k * 2 * A * ((A - 1) + k * (A + 1) * c), A * ((A + 1) + k * (A - 1) * c - r)]; a = [(A + 1) - k * (A - 1) * c + r, k * 2 * ((A - 1) - k * (A + 1) * c), (A + 1) - k * (A - 1) * c - r]; return np.array([[b[0] / a[0], b[1] / a[0], b[2] / a[0], 1, a[1] / a[0], a[2] / a[0]]])
def bell(f, g, q=1.):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q; c = np.cos(w); a0 = 1 + al / A; return np.array([[(1 + al * A) / a0, -2 * c / a0, (1 - al * A) / a0, 1, -2 * c / a0, (1 - al / A) / a0]])
def hpf(f, n=2): return butter(n, f, 'high', fs=SR, output='sos')
def lpf(f, n=2): return butter(n, f, 'low', fs=SR, output='sos')
WIN = [float(x) for x in os.environ['WIN'].split(',')] if os.environ.get('WIN') else None
KW = np.vstack([shelf(1681.97, 3.99984, True, .7071752), butter(2, 38.1355, 'high', fs=SR, output='sos')])
def blocks(x, w=.4, h=.1):
    y = sosfilt(KW, x, axis=0) ** 2; c = np.vstack([np.zeros((1, 2)), np.cumsum(y, 0)]); W, H = int(w * SR), int(h * SR); s = np.arange(0, max(1, len(x) - W), H); e = np.minimum(s + W, len(x)); return ((c[e] - c[s]) / W).sum(1)
def lufs(x, gate=-10):
    b = blocks(x); b = b[b > 1e-7]
    if not len(b): return -99
    b2 = b[b > b.mean() * 10 ** (gate / 10)]; return -.691 + 10 * np.log10(b2.mean() if len(b2) else b.mean())

# ---- 空間：早期反射＋依頻率衰減的餘響 ----
def space(rt, pre, seed, early=8, lo=180, bright=1., dens=1.):
    r = np.random.default_rng(seed); n = int((rt * 1.25 + pre) * SR); t = np.arange(n) / SR; o = np.zeros((n, 2)); p = int(pre * SR)
    for lo_, hi_, k in ((lo, 400, 1.08), (400, 1200, 1.), (1200, 3500, .82 * bright), (3500, 9000, .5 * bright)):
        s = butter(2, [lo_, hi_], 'band', fs=SR, output='sos')
        for c in (0, 1): y = r.normal(0, 1, n) * np.exp(-6.91 * t / (rt * k)) * np.minimum(1, t / .025); o[:, c] += sosfilt(s, y) * (1 if k > .6 else .7)
    o = np.vstack([np.zeros((p, 2)), o[:n - p]]); o /= np.sqrt((o ** 2).sum(0)).mean()
    for i in range(early): d = int((.007 + .055 * (i / early) ** 1.3 + r.random() * .004) * SR); g = .5 * .8 ** i * r.choice([-1, 1]); q = r.uniform(-.8, .8); o[d:d + 3, 0] += g * (1 - q) / 3; o[d:d + 3, 1] += g * (1 + q) / 3
    return o.astype('float32')
ROOM, HALL = space(.75, .008, 11, bright=.9), space(2.3, .024, 12, 5, bright=.85)

# 打擊樂的尖峰修圓：鼓棒碰到的那一下不要刺耳
SPIKY = {'hh': 2.6, 'xs': 3.2, 'sn': 3.4, 'rd': 2.6, 'cr': 4., 'shd': 3., 'wb': 3.4, 'cv': 3., 'tb': 3., 'tg': 3.6, 'fc': 4., 'caj': 3.8, 'cng': 4., 'cc': 3.2, 'mar': 5., 'glk': 5., 'tr': 5.5, 'trv': 5.5}
def soft(y, k):
    if k not in SPIKY: return y
    n = int(.012 * SR); m = len(y) // n * n; e = np.sqrt((y[:m] ** 2).mean(1).reshape(-1, n).mean(1)); e = e[e > e.max() * .02]
    if not len(e): return y
    T = SPIKY[k] * np.percentile(e, 92); return T * np.tanh(y / T)
class Song:
    def __init__(s, name, bpm, beats, sec, seed=1, swing=0., loose=.006):
        s.name = name; s.bpm = bpm; s.beats = beats; s.n = int(sec * SR); s.rng = np.random.default_rng(seed); s.sw = swing; s.loose = loose; s.st = {}; s.I = {}; s.log = []; s.map = [(0., 0., bpm)]; s.cfg = {}
    def tempo(s, bar, bpm): # 從第 bar 小節起換速度
        b0, t0, v = s.map[-1]; s.map.append((bar, t0 + (bar - b0) * s.beats * 60 / v, bpm))
    def T(s, bar, e=0.): # e：八分音符位置；搖擺只推遲反拍
        b = bar + e / (s.beats * 2); fl = e % 2; d = 0
        if s.sw and fl > 0: d = s.sw * (fl if fl <= 1 else 2 - fl)
        m = [q for q in s.map if q[0] <= b + 1e-9][-1]; return .15 + m[1] + (b - m[0]) * s.beats * 60 / m[2] + d * 30 / m[2] # 開頭留一點空，第一個音才不會被切掉
    def E(s, bar, e): return 30 / [q for q in s.map if q[0] <= bar + e / (s.beats * 2) + 1e-9][-1][2]
    def inst(s, name, k, art=None, **o):
        s.I[name] = (Inst(k, art, o.pop('norm', .7), src=o.pop('src', None)), o); return s
    def play(s, name, m, t, d, v=.6, **q):
        if WIN and not WIN[0] <= t < WIN[1]: s.log.append((name, float(m), t, d, v)); return
        I, o = s.I[name]; p = {**o, **q}; rng = s.rng; d = min(d, p.get('maxd', 99)); v = float(np.clip(v, .05, 1.05)); tn = t; t = t + rng.normal(0, p.get('loose', s.loose)) + p.get('late', 0); rel = p.get('rel', .12); z = I.pick(m, v, rng, d * .8 if p.get('sus') else 0); x = wav(I.src, z['f']); r = 2 ** ((m - z['m'] + p.get('cents', 0) / 100 + rng.normal(0, p.get('drift', .02))) / 12) if I.pitched else 2 ** (p.get('tune', 0) / 12 + rng.normal(0, .004))
        pa = z['pat']; st0 = p.get('start', 0.)
        if p.get('sus') and not st0: st0 = max(0., pa - .05); t -= min(pa, .05) * .85
        elif not p.get('sus'): t -= p['pre'] if 'pre' in p else min(pa, .03) * .8
        n = int((d + rel) * SR); st = st0 * SR; pos = st + np.arange(n) * r
        if p.get('scoop'): c = p['scoop'] / 1200; tt = np.arange(n) / SR; pos = st + np.cumsum(r * 2 ** (c * np.exp(-tt / p.get('scoopT', .05))))
        pos = pos[pos < len(x) - 3]
        if len(pos) < 40: return
        a0 = int(pos[0]); a1 = int(pos[-1]) + 3; y = herm(np.asarray(x[max(0, a0 - 1):a1 + 1], 'float32'), pos - max(0, a0 - 1)); n = len(y); e = np.ones(n, 'float32'); k = min(n, int(d * SR)); att = p.get('att', 0.)
        if att: a = min(n, int(att * SR)); e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
        if k < n: q_ = np.arange(n - k) / max(1, n - k); e[k:] *= np.cos(q_ * np.pi / 2) ** (2 if p.get('sus') else 3)
        else: a = min(n, int(.03 * SR)); e[-a:] *= np.linspace(1, 0, a)
        if p.get('swell') and k > 2000: u = np.linspace(0, 1, k); sh = 1 - p['swell'] * (1 - np.sin(np.pi * np.clip(u * .92 + .10, 0, 1)) ** .7); e[:k] *= sh; e[k:] *= sh[-1]
        g = z['g'] * dB((v - 1) * p.get('dyn', 22)); y = y * (e * g)[:, None]
        if p.get('lp'): fc = p['lp'] * 2 ** ((v - .6) * 2.4 + rng.normal(0, .05)); a = np.exp(-2 * np.pi * min(fc, 16000) / SR); y = lfilter([1 - a], [1, -a], y, axis=0)
        w = p.get('width', .7); mid, sd = (y[:, :1] + y[:, 1:]) / 2, (y[:, :1] - y[:, 1:]) / 2 * w; pan = float(np.clip(p.get('pan', 0) + p.get('spread', 0) * (m - 64) / 24, -1, 1)); th = (pan + 1) * np.pi / 4; y = np.hstack([(mid + sd) * np.cos(th), (mid - sd) * np.sin(th)]) * 1.414
        B = s.st.setdefault(p.get('bus', name), np.zeros((s.n, 2), 'float32')); i = int(t * SR); j = 0
        if i < 0: j = -i; i = 0
        y = y[j:j + s.n - i]; B[i:i + len(y)] += y.astype('float32'); s.log.append((name, float(m), tn, d, v))
    # 旋律：每小節一串「音名 長度」。連著的音接成連奏，樂句有起伏，換氣前收短
    def sing(s, name, mel, bar, v=.6, tr=0, stac=None, shape=.10, gap=.10, leg=True, orn=None):
        L = []
        for i, b in enumerate(mel.split('|')):
            at = 0; w = b.split()
            for a in range(0, len(w), 2):
                d = float(w[a + 1]); (w[a] not in '-.' and L.append([bar + i, at, d, midi(w[a].strip("~'")) + tr, "'" in w[a], '~' in w[a]])); (w[a] == '.' and L and L[-1].__setitem__(2, L[-1][2] + d)); at += d
        pm = np.mean([x[3] for x in L]); I, o = s.I[name]; sus = o.get('sus'); ph = 0
        for i, (b, at, d, m, ac, tie) in enumerate(L):
            nx = L[i + 1] if i + 1 < len(L) else None; t = s.T(b, at); t1 = s.T(b, at + d) if at + d <= s.beats * 2 else s.T(b + int((at + d) // (s.beats * 2)), (at + d) % (s.beats * 2)); con = nx and abs(s.T(nx[0], nx[1]) - t1) < .02; pv = L[i - 1] if i else None; tp = s.T(pv[0], pv[1] + pv[2]) if pv else -9; join = pv is not None and abs(t - tp) < .02 and leg; ph = 0 if not join else ph + 1
            vv = v + shape * (m - pm) / 9 + (.035 if at % (s.beats * 2) == 0 else 0) + (.07 if ac else 0) - (.05 if not con and d < 3 else 0) + s.rng.normal(0, .012) + min(.03, ph * .008); D = t1 - t
            if sus:
                if stac and d <= 1 and not con and not join: s.play(stac, m, t, min(D, .3), vv + .04); continue
                kw = dict(start=o.get('join', .07), att=.045) if join and pv[3] != m else dict(att=o.get('att', .02)); s.play(name, m, t - (.018 if join else .0), (D + .02 if con else max(.12, D * (1 - gap))), vv, **kw)
            else: s.play(name, m, t, D * (1.02 if con else 1) + o.get('ring', 0), vv)
    def strum(s, name, notes, t, d, v, sp=.012, up=False, tilt=.05, **q):
        L = sorted(notes, reverse=up); sp = sp * s.rng.uniform(.8, 1.25)
        for i, m in enumerate(L): s.play(name, m, t + i * sp, d - i * sp, v + tilt * (i / max(1, len(L) - 1) - .5) + s.rng.normal(0, .015), **q)
    # mix：{匯流排: (目標響度, [等化…], 房間, 大廳)}
    def mix(s, cfg, lead=None, target=-17.5, tail=2.5, comp=1.8, tilt=None, end=None):
        tot = np.zeros((s.n, 2)); r1 = np.zeros((s.n, 2)); r2 = np.zeros((s.n, 2)); rep = []
        for k, B in s.st.items():
            L, eq, a, b = cfg.get(k) or cfg['*']; y = sosfilt(np.vstack(eq), B, axis=0) if eq else B.astype(float); y = soft(y, k); l0 = lufs(y); y = y * dB(L - l0); tot += y; r1 += y * a; r2 += y * b; rep.append(f'{k} {l0:.0f}→{L}')
        for r, ir in ((r1, ROOM), (r2, HALL)):
            if np.abs(r).max() > 0: w = np.stack([fftconvolve(r[:, c], ir[:, c])[:s.n] for c in (0, 1)], 1); tot += sosfilt(hpf(160), w, axis=0)
        tot = sosfilt(np.vstack([hpf(32)] + (tilt or [])), tot, axis=0)
        q = np.clip(10 * np.log10((tot[:, 0] ** 2).mean() / (tot[:, 1] ** 2).mean()), -2.4, 2.4); tot *= [dB(-q / 2), dB(q / 2)] # 左右校平
        # 黏合：慢慢壓一點，再擋住尖峰
        g0 = dB(target - lufs(tot)); tot *= g0; e = np.sqrt(lfilter([1 - np.exp(-1 / (.03 * SR))], [1, -np.exp(-1 / (.03 * SR))], (tot ** 2).mean(1))); th = dB(target + 1); over = np.maximum(0, 20 * np.log10(np.maximum(e, 1e-6) / th)); red = over * (1 - 1 / comp); a = np.exp(-1 / (.18 * SR)); red = lfilter([1 - a], [1, -a], red); tot *= dB(-red)[:, None]
        tot *= dB(target - lufs(tot)); pk = np.abs(tot).max(1); c = dB(-1.6); need = np.minimum(1, c / np.maximum(pk, 1e-9)); w = int(.004 * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d; g = uniform_filter1d(minimum_filter1d(need, 2 * w + 1), 2 * w + 1); tot *= g[:, None]
        E = end or max(t + d for _, _, t, d, _ in s.log) + tail; k = min(s.n, int(E * SR)); f = int(1.6 * SR); tot = tot[int(WIN[0] * SR):int(WIN[1] * SR)] if WIN else tot[:k]; tot[-f:] *= (np.cos(np.linspace(0, np.pi / 2, f)) ** 1.5)[:, None]; s.out = tot; s.rep = rep; return tot
    def save(s, fn, kb=112):
        p = M + 'out/' + fn; sf.write(p + '.wav', s.out.astype('float32'), SR, subtype='PCM_16'); x = s.out; b = -.691 + 10 * np.log10(np.maximum(blocks(x, 3, 1), 1e-9)); print(f'{s.name} {len(x) / SR:.1f}秒 響度 {lufs(x):.1f} 最大 {20 * np.log10(np.abs(x).max()):.1f}dB 起伏 {np.percentile(b, 95) - np.percentile(b, 10):.1f} 音數 {len(s.log)} | ' + ' '.join(s.rep))
