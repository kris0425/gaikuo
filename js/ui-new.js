// 新城市：選地形、換一張、選難度。地圖是俯瞰的立體陰影圖，跟遊戲裡是同一份地形。
import { N, T, LEVELS, ix } from './data.js';
import { MAPS, makeMap, seedOf } from './map.js';
import { el, txt, cls } from './ui-kit.js';
import { ico } from './ui-icons.js';

const lerp = (a, b, t) => a + (b - a) * t, cl = v => v < 0 ? 0 : v > 1 ? 1 : v, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ran = i => { i = Math.imul(i ^ i >>> 15, 0x2c1b3c6d); i = Math.imul(i ^ i >>> 12, 0x297a2d39); return ((i ^ i >>> 15) >>> 0) / 4294967296 };
const DEEP = [42, 118, 172], SHOAL = [120, 200, 212], POND = [150, 190, 150], LAKE = [84, 138, 112], SAND = [234, 217, 170], GRASS = [184, 208, 128], WOOD = [112, 156, 86], HILL = [122, 158, 94], TOP = [150, 160, 132];
// 每格的水深與山高，畫圖時在格子之間內插
function fields(m) { const W = new Float32Array(N * N), H = new Float32Array(N * N), F = new Float32Array(N * N), K = new Float32Array(N * N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = ix(x, z); W[i] = m.water(x + .5, z + .5); K[i] = m.salt(x + .5, z + .5); H[i] = m.terrain[i] == T.HILL ? m.hill(x + .5, z + .5) : 0; F[i] = m.trees[i] > 1 ? 1 : m.trees[i] * .4 } return { W, H, F, K } }
export function relief(c, m, px) {
  const { W, H, F, K } = m._f ||= fields(m), S = Math.round(N * px); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  const at = (A, u, v) => { u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u; v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v; const i = u | 0, j = v | 0, s = u - i, t = v - j, k = j * N + i; return (A[k] * (1 - s) + A[k + 1] * s) * (1 - t) + (A[k + N] * (1 - s) + A[k + N + 1] * s) * t };
  for (let q = 0; q < S; q++) for (let p = 0; p < S; p++) {
    const u = (p + .5) / px - .5, v = (q + .5) / px - .5, w = at(W, u, v), n = ran(q * S + p), b = ran((q / 3 | 0) * 991 + (p / 3 | 0) + 77); let c3;
    if (w > 0) { const e = cl(w / 3.4) ** .7; c3 = mix(mix(POND, LAKE, e), mix(SHOAL, DEEP, e), at(K, u, v)); if (w < .3) c3 = mix([246, 250, 246], c3, .35 + w * 2) }
    else { const h = at(H, u, v), t = at(F, u, v); c3 = mix(GRASS, WOOD, cl((t - .42 + (b - .5) * .7) * 3)); if (w > -1.5) c3 = mix(c3, SAND, cl((w + 1.5) * 1.6) * .9); if (h > .5) c3 = mix(c3, mix(HILL, TOP, cl((h - 60) / 150)), cl(h / 8)); const k = 1 + cl(h / 5) * Math.max(-.42, Math.min(.3, ((at(H, u + .7, v) - at(H, u - .7, v)) + (at(H, u, v + .7) - at(H, u, v - .7))) * .021)) + (n - .5) * .05 + (h > 3 ? (b - .5) * .12 : 0); c3 = [c3[0] * k, c3[1] * k, c3[2] * k] }
    if (u < 31.5 || u > 95.5 || v < 31.5 || v > 95.5) c3 = mix(c3, [150, 164, 160], .22); const i = (q * S + p) * 4; d[i] = c3[0]; d[i + 1] = c3[1]; d[i + 2] = c3[2]; d[i + 3] = 255 }
  g.putImageData(im, 0, 0); g.lineCap = 'butt'; const r = m.roads, x0 = r[0].x == 0 ? 0 : N, x1 = 64.5, y = (r[0].z + .5) * px; for (const [w, k] of [[3, '#f7f4ea'], [1.7, '#4b5663']]) { g.strokeStyle = k; g.lineWidth = w * Math.max(1, px * .55); g.beginPath(); g.moveTo(x0 * px, y); g.lineTo(x1 * px, y); g.stroke() }
  if (px > 2) { g.lineWidth = 1.1 * px * .55; g.setLineDash([3 * px, 2 * px]); g.strokeStyle = '#0006'; g.strokeRect(32 * px + 1, 32 * px + 1, 64 * px, 64 * px); g.strokeStyle = '#fff'; g.strokeRect(32 * px, 32 * px, 64 * px, 64 * px); g.setLineDash([]) } }

// 替城市取個名字：照地形挑字
const HEAD = '大新石竹松梅鹿鳳白清長安和光青月星雲春秋福永德高古'.split(''), TAIL = { river: '溪埔港洲橋田', bay: '灣港澳汐磯', basin: '湖坪寮埔谷', valley: '谷溪坪林原', delta: '洲塭港汊埕', isle: '嶼澳礁灣崎' };
const named = kind => HEAD[Math.random() * HEAD.length | 0] + [...TAIL[kind]][Math.random() * TAIL[kind].length | 0];
const pick = () => 1 + (Math.random() * 99999 | 0), last = { map: 'river', lv: 'normal', own: true };

export function newCity(U, { api, audio, btn, sim, S }) {
  let no = pick(), run = 0, hint = named(last.map), t0 = 0; const box = {}, tick = () => audio.play('tick'), icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' });
  const big = el('canvas#new-big', { width: 8, height: 8, 'aria-hidden': 'true' }), desc = el('p.note', { 'aria-live': 'polite' }), name = el('input#new-name', { type: 'text', maxlength: 24, autocomplete: 'off', placeholder: hint });
  const num = el('input#new-no', { type: 'text', inputmode: 'numeric', maxlength: 5, autocomplete: 'off', value: String(no) }), roll = el('button.btn#new-roll', { onclick: () => { tick(); no = pick(); num.value = no; fresh(true) } }, icon('rotate'), '換一張');
  const kinds = el('div.kinds', { role: 'radiogroup', 'aria-label': '地形' }, Object.entries(MAPS).map(([k, m]) => { box[k] = el('canvas', { 'aria-hidden': 'true' }); return el('button', { id: 'map-' + k, role: 'radio', onclick: () => { last.map = k; tick(); hint = named(k); name.placeholder = hint; mark(); show() } }, box[k], el('b', 0, m.name)) }));
  const LV = { ...LEVELS, sandbox: { name: '沙盒', desc: '錢用不完，所有項目一開始就能蓋。' } }, lv = el('div.seg#new-level', { role: 'radiogroup', 'aria-label': '難度' }, Object.entries(LV).map(([k, l]) => el('button', { id: 'lv-' + k, role: 'radio', onclick: () => { last.lv = k; tick(); mark() } }, l.name))), lvd = el('p.note', { 'aria-live': 'polite' });
  const own = el('button.sw#new-own', { role: 'switch', onclick: () => { last.own = !last.own; tick(); mark() } }, el('span', 0, '電線和水管自己拉', el('small', 0, '關掉的話，道路會自動送水送電')), el('i'));
  const mark = () => { for (const b of kinds.children) b.setAttribute('aria-checked', String(b.id == 'map-' + last.map)); for (const b of lv.children) b.setAttribute('aria-checked', String(b.id == 'lv-' + last.lv)); own.setAttribute('aria-checked', String(last.own)); txt(desc, MAPS[last.map].desc); txt(lvd, LV[last.lv].desc) };
  // 一張一張算：先算選到的那張，畫面不會停住
  let maps = {}; const get = k => maps[k] ||= makeMap(k, seedOf(no)), dpr = Math.min(2, devicePixelRatio || 1), show = () => { if (big.isConnected || !big.width) relief(big, get(last.map), Math.max(2.5, Math.min(5, (big.clientWidth || 200) * dpr / N))); cls(big, 'wait', false) };
  const fresh = first => { maps = {}; const me = ++run, todo = [last.map, ...Object.keys(MAPS).filter(k => k != last.map)]; cls(big, 'wait', true); let i = -1; const step = () => { if (me != run || !big.isConnected) return; if (i < 0) show(); else if (i < todo.length) relief(box[todo[i]], get(todo[i]), 1.5); if (++i < todo.length) setTimeout(step, 12) }; setTimeout(step, first ? 20 : 60) };
  num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, ''); clearTimeout(t0); t0 = setTimeout(() => { const v = +num.value; if (v && v != no) { no = v; fresh(true) } }, 450) }); num.addEventListener('blur', () => { if (!+num.value) num.value = no });
  const start = () => { const v = +num.value; if (v) no = v; d.close(); audio.play('fanfare'); api.newGame({ map: last.map, mapNo: no, level: last.lv == 'sandbox' ? 'normal' : last.lv, sandbox: last.lv == 'sandbox', name: name.value.trim() || hint, own: last.own }) };
  const d = U.dialog({ title: '新城市', width: 880, body: [U.quests && el('button.nc-q#new-quest', { onclick: () => { tick(); d.close(); U.quests() } }, icon('medal'), el('span', 0, el('b', 0, '挑戰'), el('small', 0, '接手有難題的城市，看你多久能解決')), icon('next', 20)), el('div.newc', 0, el('div.nc-map', 0, big, el('div.nc-no', 0, el('div.field', 0, el('label', { for: 'new-no' }, '地圖編號'), num), roll, el('p.note.nc-tip', 0, '同一個編號永遠是同一張，可以分享給朋友'))), el('div.nc-set', 0, el('div.field', 0, el('label', { for: 'new-name' }, '城市名稱'), name), el('h3', 0, '地形'), kinds, desc, el('h3', 0, '難度'), lv, lvd, own))], foot: [!S.away && sim().stats.pop > 0 && !api.isDemo && el('p.note', { style: 'flex:1;align-self:center' }, '目前的城市請先存檔。'), btn('.main#new-start', '開始', null, start)] });
  for (const i of [name, num]) i.addEventListener('keydown', e => { if (e.key == 'Enter' && !e.isComposing) { e.preventDefault(); start() } }); mark(); fresh() }
