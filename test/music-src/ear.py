# 用開源的音訊美感模型當耳朵：python ear.py a.wav b.mp3 … → 每首的 好聽 CE、好用 CU、豐富 PC、製作品質 PQ（1–10）
import sys, json, numpy as np, torch, soundfile as sf
from scipy.signal import resample_poly
from math import gcd
E = __import__('os').path.abspath(__file__ + '/../../../.work') + '/mus/ear/'; sys.path.insert(0, E + 'aes')
from audiobox_aesthetics.model.aes import AesMultiOutput
from safetensors.torch import load_file
torch.set_num_threads(4); cfg = json.load(open(E + 'w/config.json')); M = AesMultiOutput(**cfg); st = load_file(E + 'w/model.safetensors'); r = M.load_state_dict(st, strict=False); assert not r.missing_keys, r.missing_keys[:5]; M.eval()
AX = ['CE', 'CU', 'PC', 'PQ']; T = cfg['target_transform']
def score(p, detail=False):
    x, sr = sf.read(p, always_2d=True, dtype='float32'); x = x.mean(1); g = gcd(16000, sr); x = resample_poly(x, 16000 // g, sr // g).astype('float32'); W = 160000; L = [x[i:i + W] for i in range(0, len(x), W)]; L = [l for l in L if len(l) > 32000]; o = []
    with torch.inference_mode():
        for l in L: w = torch.zeros(1, 1, W); w[0, 0, :len(l)] = torch.from_numpy(l); m = torch.zeros(1, 1, W, dtype=torch.bool); m[0, 0, :len(l)] = True; q = M({'wav': w, 'mask': m}); o.append([float(q[a]) * T[a]['std'] + T[a]['mean'] for a in AX])
    o = np.array(o); return o.mean(0), o
if __name__ == '__main__':
    for p in sys.argv[1:]:
        m, o = score(p); print(p.split('/')[-1][:40].ljust(40), ' '.join(f'{a} {v:.2f}' for a, v in zip(AX, m)), '| 每段 CE', ' '.join(f'{v:.1f}' for v in o[:, 0]))
