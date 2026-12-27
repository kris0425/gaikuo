# 只查撞音，不算聲音
import sys, importlib, eng, numpy as np
def fake(s, name, m, t, d, v=.6, **q): s.log.append((name, float(m), t, d, v))
eng.Song.play = fake; eng.Song.mix = lambda s, *a, **k: None
for x in sys.argv[1:]: s = importlib.import_module(x).make(); print(x, s.name, '音數', len(s.log), '長', round(max(t + d for _, _, t, d, _ in s.log), 1))
