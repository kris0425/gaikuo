# 把 CC0 錄音剪成遊戲音效（只有剪、疊、調音量，沒有合成）。python -I test/sfx-build.py <素材夾> <輸出夾>
import sys, os, subprocess, numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]; SR = 44100; cache = {}
BB, SM, PP, WD, BR, HH, RP, OG = 'raw/bb - Books, Paper, Writing (Jan 2021)/', 'raw/bb - Smol Mechanisms (May 2021)/', 'raw/Micro Pack - Organic Wooshes/', 'raw/100-CC0-wood-metal-SFX/', 'raw/75-cc0-breaking-falling-hit-sfx/bfh1_', 'raw/100-CC0-SFX/', 'raw/kenney_rpgaudio/', 'raw/oga/'
P, GL, MA = 'vs/Percussion__', 'vs/Percussion__Glock__glock_medium_', 'vs/Percussion__Marimba__Marimba_hit_Outrigger_'
TS, TU, TB = 'vs/Brass__Trumpet__stac__Sum_SHTrumpet_stac_', 'vs/Brass__Trumpet__sus__Sum_SHTrumpet_sus_', 'vs/Brass__Tenor Trombone__sus__tenortbn_sus_'
def find(p):
    if p in cache: return cache[p]
    base = os.path.join(SRC, p); d, n = os.path.split(base); m = [os.path.join(q, f) for q, _, fs in os.walk(d) for f in fs if f.rsplit('.', 1)[0] == n]; assert len(m) == 1, (p, m)
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', m[0], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, '<f4').astype(float); cache[p] = x; return x
def clip(p, a=0, dur=None, fade=.03, rate=1, onset=False, inn=.002):
    x = find(p)[int(a * SR):]
    if onset: k = np.where(abs(x) > abs(x).max() * onset)[0][0]; x = x[max(0, k - 60):]
    if dur: x = x[:int(dur * rate * SR)]
    if rate != 1: x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = x - x.mean() if len(x) > 4000 else x.copy(); x /= abs(x).max(); i, f = max(1, int(inn * SR)), min(len(x), int(fade * SR)); x[:i] *= np.linspace(0, 1, i); x[-f:] *= np.linspace(1, 0, f) ** 1.5; return x
def mix(L, pan=False):  # [(時間, 音量 dB, 片段[, 左右])]
    n = max(int(l[0] * SR) + len(l[2]) for l in L); y = np.zeros((n, 2))
    for l in L: p = l[3] if len(l) > 3 else 0; o = int(l[0] * SR); y[o:o + len(l[2])] += l[2][:, None] * 10 ** (l[1] / 20) * np.array([min(1, 1 - p), min(1, 1 + p)])
    return y if pan else y.mean(1)
def loud(x, w=.1):  # A 加權、最大聲的 0.1 秒
    x = x if x.ndim == 1 else x.mean(1); n = len(x); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR) + 1e-9; f2 = f * f; A = 1.2589 * 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); y = np.fft.irfft(X * A, n) ** 2; k = int(w * SR); y = np.pad(y, (0, k)); c = np.cumsum(y); return 10 * np.log10((c[k:] - c[:-k]).max() / k + 1e-12)
def hp(x, f): X = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / np.sqrt(1 + (f / np.maximum(q, 1)) ** 6); return np.fft.irfft(X * (g if x.ndim == 1 else g[:, None]), len(x), axis=0)
def save(name, x, db, cut=70):
    x = hp(x, cut); g = 10 ** ((db - loud(x)) / 20); pk = abs(x).max() * g; g *= min(1, .89 / pk); x = x * g; ch = 1 if x.ndim == 1 else 2; f = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '3', f], input=x.astype('<f4').tobytes(), check=True); print(f'{name:10s} {len(x) / SR:.2f}s 響度 {loud(x):.1f} 峰值 {abs(x).max():.2f} {os.path.getsize(f) / 1024:.0f}KB')

for i in (1, 2, 3, 4):  # 按鈕開關：按下＝開，放開＝關
    b = SM + f'Click Button {i}'; save(f'tick-{i}', clip(b, 0, .085), -29); save(f'tock-{i}', clip(b, .11, .1, onset=.25), -29)
save('open-1', mix([(0, 0, clip(RP + 'bookPlace1', .02)), (.0, -9, clip(RP + 'bookFlip3'))]), -20); save('open-2', mix([(0, 0, clip(RP + 'bookPlace3')), (.01, -10, clip(RP + 'bookFlip2', 0, .24))]), -20)
save('page-1', clip(OG + 'page_turn-1', 0, .5, .1), -20); save('page-2', clip(OG + 'page_turn-2', .04, .5, .12), -20); save('page-3', clip(RP + 'bookFlip1', .05, .33, .08), -20)
save('whoosh', clip(PP + 'Gentle Swish', 0, .46, .2, inn=.02), -25, 160)
for i, (a, b) in enumerate([('wooden_03', 'wooden_03'), ('wooden_02', 'wooden_02')], 1): save(f'no-{i}', mix([(0, 0, clip(HH + a, onset=.2)), (.115, -2, clip(HH + b, onset=.2, rate=.9))]), -17)
save('ask', mix([(0, 0, clip(MA + 'C4_loud_01', 0, .7, .4, onset=.1)), (.12, -1, clip(MA + 'G4_loud_01', 0, .8, .5, onset=.1))]), -18)
save('undo-1', clip(HH + 'paper_01', .05, .34, .1), -21, 150); save('undo-2', clip(HH + 'paper_03', .02, .36, .12), -21, 150)  # 揉紙
for i, (r, at) in enumerate([('09', .17), ('02', .16), ('08', .18)], 1): save(f'road-{i}', mix([(0, 0, clip(OG + 'dig-1', 0, .17, .05, rate=[1, .94, 1.06][i - 1])), (at, -5, clip(OG + 'dig-1', .5, .24, .08, onset=.1)), (at + .02, -7, clip(BR + 'rock_falling_' + r, 0, .42, .15, onset=.1))]), -18, 130)
save('zone-1', clip(BB + 'Thicc Tip Lines 1', 0, .27, .05), -21, 150); save('zone-2', clip(BB + 'Thicc Tip Lines 1', .35, .22, .05, inn=.01), -21, 150); save('zone-3', clip(BB + 'Thicc Tip Lines 2', .73, .36, .06, inn=.01), -21, 150)
def knock(t, h, w, g=0, r=1): return [(t, g, clip(WD + f'wood_hammer_0{w}', rate=r)), (t, g - 8, clip(WD + f'hammer_0{h}', rate=r))]
end = lambda t: [(t, 1, clip(WD + 'wood_hit_04', rate=.85)), (t, -7, clip(WD + 'hammer_04', rate=.9))]
save('build-1', mix(knock(0, 1, 1, -3) + knock(.17, 2, 1, -1, 1.03) + end(.35)), -20.5); save('build-2', mix(knock(0, 3, 2, -2, .97) + end(.19)), -20.5); save('build-3', mix(knock(0, 2, 1, -4, 1.05) + knock(.14, 4, 1, -2) + knock(.28, 3, 2, 0, .96)), -20.5)
save('doze-1', mix([(0, 0, clip(BR + 'wood_breaking_03')), (.04, 0, clip(BR + 'rock_breaking_02', rate=.85)), (.3, -4, clip(BR + 'rock_falling_03', rate=.8, onset=.1))]), -18.8, 50)
save('doze-2', mix([(0, 0, clip(BR + 'rock_breaking_01', rate=.8, onset=.1)), (.06, -2, clip(BR + 'wood_falling_01', rate=.85)), (.28, -3, clip(BR + 'rock_falling_09', rate=.75, onset=.1))]), -18.8, 50)
save('doze-3', mix([(0, 0, clip(BR + 'wood_falling_02', rate=.8)), (.05, -1, clip(BR + 'rock_breaking_03', rate=.75)), (.32, -3, clip(BR + 'rock_falling_01', rate=.8, onset=.1))]), -18.8, 50)
save('coin-1', clip(RP + 'handleCoins', .048, .5, .15), -22, 200); save('coin-2', clip(RP + 'handleCoins2', .045, .3, .06), -22, 200)
bell = P + 'TB_hit_C5_v4_rr1'; save('alert', mix([(0, 0, clip(bell, 0, .5, .3, onset=.1)), (.24, 0, clip(bell, 0, 1.4, 1.1, onset=.1))]), -17)
save('done', mix([(0, -2, clip(GL + 'G4', 0, .8, .6, onset=.1)), (.1, -1, clip(GL + 'C5', 0, .9, .7, onset=.1)), (.2, 0, clip(GL + 'G5', 0, 1.3, 1.1, onset=.1))]), -18)

# 升級號角：真的小號、長號、小鼓、定音鼓、銅鈸、鑼，加上現場掌聲。降 B 大調
c = lambda cents: 2 ** (-cents / 1200); st = lambda n, ct, d, k='rr2': clip(TS + f'{n}_v3_{k}', 0, d, .07, c(ct), onset=.08); su = lambda n, ct, d: clip(TU + f'{n}_v3_rr1', 0, d, .28, c(ct), onset=.08); tb = lambda n, d: clip(TB + n, 0, d, .3, onset=.1)
timp = lambda d: clip(P + 'Timpani__Timpani2_Hit_v4_rr1_Sum', 0, d, .5, .955); A, B = .48, 1.14
roll = clip(P + 'Snare2-rollSN_v5_rr1_Sum', 1, B + .02, .02); roll *= np.linspace(.15, 1, len(roll)) ** 1.6; M = 'vs/VSCO 1 Percussion__varMetal__'
clap = clip(OG + 'applause-1', 2, 3.9, 1.9, inn=.7)
save('fanfare', mix([(0, -2, st('F3', 0, .17), -.2), (.16, -2, st('A#3', 13, .17), -.2), (.32, -2, st('D4', 1, .17), -.2), (A, 0, su('F4', 0, .5), -.2), (A, -5, su('A#3', -4, .5), .25), (.98, -2, st('D4', 1, .17), -.2), (B, 0, su('F4', 0, 1.35), -.2), (B, -4, su('D4', 5, 1.35), .25), (B, -6, su('A#3', -4, 1.35), .1),
  *[(t, g, tb(n, d), p) for t, d in ((A, .5), (B, 1.35)) for n, g, p in (('A#1_v3_1', -5, .3), ('F2_v3_1', -8, .35), ('F3_v3_1', -9, .2))], (A, -6, timp(.8)), (B, -3, timp(1.6)), (0, -11, roll, .1), (B, -9, clip(M + 'Cymbals__clash__crash_hit_mp_loose', 0, 2.4, 1.8, onset=.2), -.1), (B, -10, clip(M + 'Gong__gong_hit_mf', 0, 2.8, 2, onset=.2), .1), (B - .15, -13, clap, 0)], True), -12, 45)
