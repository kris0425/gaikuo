// 會動的大型建設共用：時間表，和「停用、沒水沒電就停」。
// 不引用別的檔，測試可以直接在 Node 裡跑。
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const PI = Math.PI, TAU = PI * 2, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
export const stop = r => !r.b.on || (r.b.flags & 449) > 0;

// ==== 時間表：一段一段接起來，問第 t 秒在哪裡、朝哪邊 ====
export class Track {
  constructor() { this.s = []; this.t = 0 }
  add(x, y, z, yaw, pitch) { const q = this.s[this.s.length - 1]; if (q) { while (yaw - q[4] > PI) yaw -= TAU; while (yaw - q[4] < -PI) yaw += TAU } this.s.push([this.t, x, y, z, yaw, pitch]) }
  hold(dt) { const q = this.s[this.s.length - 1]; this.t += dt; this.s.push([this.t, q[1], q[2], q[3], q[4], 0]); return this }
  turn(dt, by) { const q = this.s[this.s.length - 1], t0 = this.t; for (let i = 1; i <= 24; i++) { this.t = t0 + dt * i / 24; this.s.push([this.t, q[1], q[2], q[3], q[4] + by * ease(i / 24), 0]) } return this }
  // 平滑地經過每個點，速度從 v0 均勻變到 v1；back＝倒著走
  run(P, v0, v1, back) {
    const n = P.length, L = P.slice(1).map((b, i) => Math.hypot(b[0] - P[i][0], b[1] - P[i][1], b[2] - P[i][2]) || .01), M = P.map((p, i) => [0, 1, 2].map(k => { const a = i && (p[k] - P[i - 1][k]) / L[i - 1], b = i < n - 1 && (P[i + 1][k] - p[k]) / L[i]; return !i ? b : i == n - 1 ? a : (a * L[i] + b * L[i - 1]) / (L[i] + L[i - 1]) })), D = [P[0]];
    for (let i = 0; i + 1 < n; i++) { const m = clamp(Math.ceil(L[i] / 3), 2, 60); for (let j = 1; j <= m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * L[i], c = 3 * t2 - 2 * t3, d = (t3 - t2) * L[i]; D.push([0, 1, 2].map(k => a * P[i][k] + b * M[i][k] + c * P[i + 1][k] + d * M[i + 1][k])) } }
    const C = [0]; for (let i = 1; i < D.length; i++) C.push(C[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1], D[i][2] - D[i - 1][2])); const len = C[C.length - 1] || 1, v = s => Math.sqrt(Math.max(.2, v0 * v0 + (v1 * v1 - v0 * v0) * s / len));
    for (let i = 0; i < D.length; i++) { const a = D[Math.min(i, D.length - 2)], b = D[Math.min(i, D.length - 2) + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; if (i) this.t += (C[i] - C[i - 1]) / ((v(C[i]) + v(C[i - 1])) / 2); this.add(D[i][0], D[i][1], D[i][2], Math.atan2(dx, dz) + (back ? PI : 0), Math.atan2(dy, Math.hypot(dx, dz))) } return this }
  fit(t) { const k = t / this.t; for (const q of this.s) q[0] *= k; this.t = t; return this }
  at(t, o) { const L = this.s; let a = 0, b = L.length - 1; t = clamp(t, 0, this.t); while (b - a > 1) { const m = a + b >> 1; if (L[m][0] <= t) a = m; else b = m } const p = L[a], q = L[b], k = q[0] > p[0] ? (t - p[0]) / (q[0] - p[0]) : 0; o.x = lerp(p[1], q[1], k); o.y = lerp(p[2], q[2], k); o.z = lerp(p[3], q[3], k); o.yaw = lerp(p[4], q[4], k); o.pitch = lerp(p[5], q[5], k); o.v = Math.hypot(q[1] - p[1], q[3] - p[3]) / (q[0] - p[0] || 1); return o }
}
