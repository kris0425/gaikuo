# 賽車和重型機車的原始檔（glb、usdz 解開後的 usdc）→ app/vehicles.mjs 讀得懂的三角形：python3 app/racecars.py <原始檔> <輸出.json> <色數> <安全帽 y,z> [放 pxr 的資料夾]
# 塗裝在貼圖上：每個三角形取樣貼圖的顏色，再歸成幾種。贊助商貼紙、儀表、座艙小東西不要；沒有車手的補一頂安全帽
import sys, struct, json, io, os, re, base64
import numpy as np
from PIL import Image
# 機車：<安全帽> 的位置寫 duc 或 mc（騎士由遊戲另外放），烤漆標成可以換色
src, out, K, BIKE = sys.argv[1], sys.argv[2], int(sys.argv[3]), re.fullmatch('duc|mc', sys.argv[4]) and sys.argv[4]; head = None if BIKE else [float(v) for v in sys.argv[4].split(',')]
if len(sys.argv) > 5: sys.path.insert(0, sys.argv[5])
SKIP = re.compile(r'decal|number|lcd|LCD|led|LED|DIGI|SPEEDBK|LAPSBK|GEARSBK|RPMBAR|indicator|revs|kers|whitelight|stopwatch|Plaque|Belt|belt|cinture|INFOPOD|plank|text__|lens|MIRROR_PL', 0)
TIRE = re.compile(r'tire|tread|Tyre|TYRES', 0); RIM = re.compile(r'^rim|wheel_003|wheel_hub|CA_RIMS|brake__|caliper|goldhat|copper|discs', 0); GLASS = re.compile(r'glass|GLASS|mirror|MIRRORS', 0)
PAINT = re.compile(r'^Material_001|CARBODY|WCEXTRA2|^body_|^sauber_paint')
def img(b): return np.asarray(Image.open(io.BytesIO(b)).convert('RGBA')).astype(float) / 255
G = []  # (名稱, 位置 n,3,3  法線  uv  貼圖)
if src.endswith('.glb'):
    b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; IM = {}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = np.dtype(t).itemsize * c; s = v.get('byteStride', w)
        if s == w: return np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
        return np.stack([np.frombuffer(B, t, c, o + k * s) for k in range(a['count'])])
    for x in j['nodes']:
        assert not x.get('scale') and not x.get('rotation')
        if 'mesh' not in x: continue
        for p in j['meshes'][x['mesh']]['primitives']:
            m = j['materials'][p['material']]; I = acc(p['indices']).ravel().astype(int); at = p['attributes']; t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture'); T = None; uv = np.zeros((len(I), 2))
            if t:
                k = j['textures'][t['index']]['source']; v = j['bufferViews'][j['images'][k]['bufferView']]
                if k not in IM: IM[k] = img(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
                T = IM[k]; uv = acc(at['TEXCOORD_%d' % t.get('texCoord', 0)])[I]
                e = t.get('extensions', {}).get('KHR_texture_transform')
                if e: uv = uv * np.array(e.get('scale', [1, 1])) + np.array(e.get('offset', [0, 0]))
            P = acc(at['POSITION'])[I] + np.array(x.get('translation', [0, 0, 0])); G.append((m['name'], P.reshape(-1, 3, 3), acc(at['NORMAL'])[I].reshape(-1, 3, 3), uv.reshape(-1, 3, 2), T if T is None or m.get('alphaMode') else np.concatenate([T[:, :, :3], np.ones_like(T[:, :, 3:])], 2)))
else:
    from pxr import Usd, UsdGeom, UsdShade
    st = Usd.Stage.Open(src); S = UsdGeom.GetStageMetersPerUnit(st); IM = {}; XC = UsdGeom.XformCache()
    for p in st.Traverse():
        if not p.IsA(UsdGeom.Mesh): continue
        m = UsdGeom.Mesh(p); I = np.array(m.GetFaceVertexIndicesAttr().Get()); assert set(m.GetFaceVertexCountsAttr().Get()) == {3}
        M = np.array(XC.GetLocalToWorldTransform(p)); P = np.array(m.GetPointsAttr().Get()); P = (P @ M[:3, :3] + M[3, :3]) * S; Q = np.array(m.GetNormalsAttr().Get()) @ M[:3, :3]; Q /= np.linalg.norm(Q, axis=1, keepdims=True) + 1e-9
        mt = UsdShade.MaterialBindingAPI(p).ComputeBoundMaterial()[0].GetPrim(); f = None
        for c in Usd.PrimRange(mt):
            if c.IsA(UsdShade.Shader) and UsdShade.Shader(c).GetInput('file'):
                a = str(UsdShade.Shader(c).GetInput('file').Get().path)
                if 'baseColor' in a: f = a; break
        pv = UsdGeom.PrimvarsAPI(p).GetPrimvar('st0'); uv = np.zeros((len(P), 2)); T = None
        if pv and f:
            uv = np.array(pv.ComputeFlattened()); q = os.path.join(os.path.dirname(src), f)
            if q not in IM: IM[q] = img(open(q, 'rb').read())
            T = IM[q]; uv = uv * [1, -1] + [0, 1]
            if len(uv) != len(P): uv = uv  # 一角一個
        uv = uv[I] if len(uv) == len(P) else uv; nm = mt.GetName()
        if BIKE:
            nm = p.GetName() + '/' + nm; q = P[I]; c = (q.min(0) + q.max(0)) / 2; e = np.ptp(q, axis=0)
            if BIKE == 'mc' and 'Reifen' not in nm and any(np.hypot(c[1] - a, c[2] - b) < .02 for a, b in [(.29, .739), (.309, -.702)]) and e[1] > .19 and abs(e[1] - e[2]) < .02: nm = 'rim/' + nm
            if T is None:
                for s in Usd.PrimRange(mt):
                    d = UsdShade.Shader(s).GetInput('diffuseColor') if s.IsA(UsdShade.Shader) else None
                    if d and d.Get() is not None: v = np.array(d.Get()); T = np.ones((1, 1, 4)); T[0, 0, :3] = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); break
        G.append((nm, P[I].reshape(-1, 3, 3), Q[I].reshape(-1, 3, 3), uv.reshape(-1, 3, 2), T))
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def bike(name, P, c, uv):  # 機車每個三角形是什麼：P 烤漆 l 頭燈 z 尾燈 t 輪胎 r 輪圈 g 玻璃 b 其他 x 不要
    n = len(P); L = c[:, :3].max(1); z = P[:, :, 2].mean(1)
    if BIKE == 'mc' and 'Schraube' in name: return ['x'] * n  # 一顆顆螺絲：看不到，不要
    if BIKE == 'mc': return [('t' if 'Reifen' in name else 'r' if name.startswith('rim/') else 'P' if 'Lack_S' in name else 'l' if 'material_23' in name else 'z' if 'Ruecklicht' in name else 'x' if 'Klarglas' in name or name.endswith('/Display') else 'g' if re.search('glas|Scheibe', name) and 'Brems' not in name and 'Spiegel' not in name and 'Blinker' not in name else 'b')] * n
    if name.startswith('Wheel'): return [('t' if 'tires' in name else 'r')] * n
    if name.startswith('lights'): return ['z' if 'brakes' in name and l > .3 else 'x' for l in L]
    if 'licenseplate' in name: return ['x'] * n
    if name.startswith('glass') or 'glass_glass' in name: return ['g'] * n
    m = uv.mean(1) % 1; q = c[:, :3].min(1); u, v = m[:, 0], m[:, 1]; box = (u < .66) & (v > .3) & (v < .67) | (u < .37) & (v > .67) & (v < .9)
    lamp = (u > .06) & (u < .3) & (v > .16) & (v < .31)
    return ['l' if 'Material_001' in name and h and l > .55 else 'P' if 'Material_001' in name and a and l > .4 and l - k < .08 else 'b' for a, h, l, k in zip(box, lamp, L, q)]
O = []; print([(g[0], len(g[1])) for g in G if SKIP.search(g[0])])
for name, P, Q, uv, T in G:
    if SKIP.search(name): continue
    kind = 't' if TIRE.search(name) else 'r' if RIM.search(name) else 'g' if GLASS.search(name) else 'b'; c = np.full((len(P), 4), .3); c[:, 3] = 1
    if T is not None:
        h, w = T.shape[:2]; c = np.zeros((len(P), 4))
        for q in [(1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4)]:
            z = sum(uv[:, i] * q[i] for i in range(3)) / sum(q); c += T[(np.floor((z[:, 1] % 1) * h).astype(int)) % h, np.floor((z[:, 0] % 1) * w).astype(int) % w] / 4
    ok = c[:, 3] > .4
    if BIKE:
        k = np.array(bike(name, P, c, uv))
        for q in 'btrgPlz':
            w = (k == q) & ((c[:, 3] > .4) | (q in 'lz'))
            if w.any(): O.append((name, q, P[w], Q[w], c[w, :3]))
        continue
    O.append((name, kind, P[ok], Q[ok], c[ok, :3]))
body = np.concatenate([o[4] for o in O if o[1] == 'b']); ar = np.concatenate([np.linalg.norm(np.cross(o[2][:, 1] - o[2][:, 0], o[2][:, 2] - o[2][:, 0]), axis=1) * (6 if PAINT.search(o[0]) else 1) for o in O if o[1] == 'b'])
# 依面積歸成 K 色：先挑彼此最遠的，再來回平均幾次
r = np.random.default_rng(1); C = [np.average(body, axis=0, weights=ar)]
for _ in range(K - 1): d = np.min([((body - c) ** 2).sum(1) for c in C], axis=0); C.append(body[np.argmax(d * np.sqrt(ar))])
C = np.array(C)
for _ in range(25):
    l = np.argmin(((body[:, None] - C[None]) ** 2).sum(2), axis=1)
    for k in range(K):
        if (l == k).any(): C[k] = np.average(body[l == k], axis=0, weights=ar[l == k] + 1e-9)
print('顏色', [('#%02x%02x%02x' % tuple(int(v * 255) for v in c), round(float(ar[l == k].sum() / ar.sum()), 3)) for k, c in enumerate(C)])
R = {'p': [], 'n': [], 'k': [], 'c': []}
for name, kind, P, Q, c in O:
    c = C[np.argmin(((c[:, None] - C[None]) ** 2).sum(2), axis=1)] if kind == 'b' else np.tile(np.median(c, axis=0) if len(c) else [.3] * 3, (len(P), 1)); R['p'].append(P); R['n'].append(Q); R['k'] += [kind] * len(P); R['c'].append(lin(c))
def ball(cy, cz, rx, ry, rz, col, x0=0):
    n, m = 14, 9; V = lambda i, j: np.array([np.sin(np.pi * j / m) * np.cos(2 * np.pi * i / n), np.cos(np.pi * j / m), np.sin(np.pi * j / m) * np.sin(2 * np.pi * i / n)]); s = np.array([rx, ry, rz])
    for i in range(n):
        for j in range(m):
            q = [V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]
            for t in ((0, 1, 2), (0, 2, 3)):
                N = np.array([q[k] for k in t]); W = N * s + [x0, cy, cz]
                if np.linalg.norm(np.cross(W[1] - W[0], W[2] - W[0])) < 1e-7: continue
                if np.dot(np.cross(W[1] - W[0], W[2] - W[0]), N.mean(0)) < 0: W, N = W[::-1], N[::-1]
                a = N.mean(0); cc = [.02, .025, .03] if col == 'h' and -.05 < a[1] < .42 and a[2] > .5 else [.8, .8, .78] if col == 'h' and abs(a[0]) < .2 else [.75, .25, .02] if col == 'h' else [.03, .03, .035]
                R['p'].append(W[None]); R['n'].append(N[None]); R['k'].append('d'); R['c'].append(np.array([cc]))
if head: ball(head[0], head[1], .125, .14, .15, 'h'), ball(head[0] - .23, head[1] + .04, .2, .12, .13, 's')
f = lambda a: base64.b64encode(np.concatenate(a).astype('<f4').tobytes()).decode()
json.dump({'n': len(R['k']), 'p': f(R['p']), 'N': f(R['n']), 'c': f(R['c']), 'k': ''.join(R['k'])}, open(out, 'w')); print(out, len(R['k']))
