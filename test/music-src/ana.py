# 分析每個取樣：起音點、真正音高（比平均律高低幾分）、響度、長度。結果寫 idx.json；去頭後的波形存成 npy（44.1k 雙聲道）
import re, os, json, sys, numpy as np, soundfile as sf
from multiprocessing import Pool
from scipy.signal import resample_poly, butter, sosfilt
from math import gcd
M = __import__('os').path.abspath(__file__ + '/../../../.work') + '/mus/'; R = M + 'raw/'; O = M + 'smp/'; SR = 44100
PC = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11); NOP = {'shk', 'caj', 'wbk', 'clv', 'tri', 'tmb', 'fcy', 'bon', 'gng', 'cym', 'bdr', 'cab', 'kit', 'cng'}; BAR = {'vib', 'mar', 'glk', 'chm'}
hp = butter(2, 28, 'high', fs=SR, output='sos')
def one(a):
    k, f = a; p = R + k + '/' + f
    try: x, sr = sf.read(p, always_2d=True, dtype='float32')
    except Exception as e: return dict(k=k, f=f, bad=str(e)[:80])
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR: g = gcd(SR, sr); x = resample_poly(x, SR // g, sr // g, axis=0).astype('float32')
    m = np.abs(x).max(1); pk = float(m.max()) or 1e-9; blk = 64; e = np.sqrt((x[:len(x) // blk * blk].reshape(-1, blk, 2) ** 2).mean((1, 2))); th = max(e.max() * .02, np.median(e[:20]) * 2.5 if len(e) > 40 and np.median(e[:20]) < e.max() * .05 else 0); on = int(np.argmax(e > th)) * blk; on = max(0, on - int(.003 * SR))
    end = len(e) - int(np.argmax(e[::-1] > e.max() * .0012)); x = x[on:max(on + 2000, end * blk)]; x = sosfilt(hp, x, axis=0).astype('float32'); n = len(x); y = x.mean(1)
    r = dict(k=k, f=f, on=on, sec=round(n / SR, 3), pk=round(float(np.abs(x).max()), 5)); w = y[:int(1.0 * SR)]; r['rms'] = round(float(np.sqrt((w ** 2).mean())), 6); t = np.sqrt((y[:n // 441 * 441].reshape(-1, 441) ** 2).mean(1)); r['atk'] = round(float(np.argmax(t > t.max() * .7)) * .01, 3)
    if k not in NOP:
        g = re.findall(r'(?:^|_)([A-Ga-g])([#b]?)(-?\d)(?=_|\.)', f)
        if g:
            L, a, o = g[0]; mid = PC[L.lower()] + (a == '#') - (a == 'b') + 12 * (int(o) + 1); r['nm'] = mid; s = int(.08 * SR); q = y[s:s + int(1.5 * SR)]; q = q if len(q) > 4000 else y
            N = 1 << 18; X = np.abs(np.fft.rfft(q * np.hanning(len(q)), N)); df = SR / N; H = [(1, 1.)] if k in BAR else [(h, .82 ** (h - 1)) for h in range(1, 9)]
            def sc(fz): return sum(wt * X[min(len(X) - 1, int(round(h * fz / df)))] for h, wt in H)
            best = None
            for oc in range(-2, 4):
                for c in range(-70, 71, 5):
                    fz = 440 * 2 ** ((mid + 12 * oc + c / 100 - 69) / 12)
                    if fz < 25 or fz > 5000: continue
                    v = sc(fz) - (0 if k in BAR else .55 * sc(fz / 2 * 3) * 0)
                    if best is None or v > best[0]: best = (v, oc, c)
            r['oc'] = best[1]; r['X'] = [round(float(max(sc(440 * 2 ** ((mid + 12 * oc + c / 100 - 69) / 12)) for c in range(-50, 51, 5))), 3) for oc in range(-1, 3)]
            v, oc, c = best; r['ct'] = float(max(np.arange(c - 8, c + 8.1, .5), key=lambda cc: sc(440 * 2 ** ((mid + 12 * oc + cc / 100 - 69) / 12))))
    os.makedirs(O + k, exist_ok=True); np.save(O + k + '/' + re.sub(r'\.(wav|flac)$', '', f, flags=re.I) + '.npy', x); return r
if __name__ == '__main__':
    J = [(k, f) for k in sorted(os.listdir(R)) for f in sorted(os.listdir(R + k)) if not (len(sys.argv) > 1 and k not in sys.argv[1].split(','))]
    with Pool(4) as p: L = p.map(one, J, chunksize=8)
    if len(sys.argv) > 1 and os.path.exists(M + 'idx.json'): old = json.load(open(M + 'idx.json')); ks = set(sys.argv[1].split(',')); L = [r for r in old if r['k'] not in ks] + L
    json.dump(L, open(M + 'idx.json', 'w')); print(len(L), 'bad', [r for r in L if 'bad' in r][:4])
