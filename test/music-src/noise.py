# 整首檢查：爆音（相鄰取樣跳太大）、最安靜處的高頻底噪、左右平衡、低頻過多、單聲道相容
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
for p in sys.argv[1:]:
    x, sr = sf.read(p, always_2d=True); m = x.mean(1); d = np.abs(np.diff(m)); hp = sosfilt(butter(4, 9000, 'high', fs=sr, output='sos'), m); n = sr // 4; e = np.sqrt([np.mean(hp[i:i + n] ** 2) for i in range(0, len(hp) - n, n)]); a = np.sqrt([np.mean(m[i:i + n] ** 2) for i in range(0, len(m) - n, n)]); L, R = np.sqrt((x ** 2).mean(0)); s = sosfilt(butter(4, 60, 'low', fs=sr, output='sos'), m); side = (x[:, 0] - x[:, 1]) / 2
    k = np.argsort(d)[-1]; print(p.split('/')[-1], f'最大跳動 {d.max():.3f}@{k / sr:.1f}s（中位 {np.median(d):.4f}）高頻底噪 {20 * np.log10(np.percentile(e, 5) + 1e-9):.0f}dB 平均高頻 {20 * np.log10(e.mean()):.0f}dB 最靜 {20 * np.log10(np.percentile(a[:-8], 2)):.0f}dB 左右差 {20 * np.log10(L / R):+.1f}dB 60Hz下佔 {(s ** 2).mean() / (m ** 2).mean() * 100:.0f}% 立體 {20 * np.log10(np.sqrt((side ** 2).mean()) / np.sqrt((m ** 2).mean())):.0f}dB')
