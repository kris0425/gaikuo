# 驗收：每個主奏音實際量到的音高（和譜上差幾分）、實際聽到的起音時間（和拍點差幾毫秒）；另畫頻譜圖
import sys, importlib, numpy as np
from eng import *
def run(mod, names):
    s = importlib.import_module(mod).make()
    for nm in names:
        o = s.I[nm][1]; B = s.st.get(o.get('bus', nm)); L = sorted([x for x in s.log if x[0] == nm], key=lambda x: x[2]); C = []; D = []; O = []; pe = -9
        for _, m, t, d, v in L:
            i = int((t + .06) * SR); y = B[i:int((t + min(d, .7)) * SR)].mean(1); c = f0(y, m); c is not None and (C.append(c), abs(c) > 14 and O.append((round(m), float(c), round(d, 2))))
            if t - pe > .12: # 前面有空檔的音才量起音
                a = max(0, int((t - .05) * SR)); z = np.abs(B[a:a + int(.45 * SR)]).max(1); e = np.convolve(z, np.ones(220) / 220, 'same'); r = np.median(e[int(.2 * SR):int(.4 * SR)]) if d > .35 else e.max(); q = np.argmax(e > r * .4) / SR - .05; D.append(q * 1000)
            pe = t + d
        O and print('   偏離', nm, sorted(set(O))[:14])
        C = np.array(C); print(f'{nm:5} 音數 {len(L):4} 音準 中位 {np.median(C):+.1f} 分，九成在 ±{np.percentile(np.abs(C), 90):.0f} 分內，最差 {C[np.argmax(np.abs(C))]:+.0f}；起音 中位 {np.median(D) if D else 0:+.0f} 毫秒（{np.percentile(D, 10) if D else 0:+.0f}～{np.percentile(D, 90) if D else 0:+.0f}）')
    return s
if __name__ == '__main__': run(sys.argv[1], sys.argv[2].split(','))
