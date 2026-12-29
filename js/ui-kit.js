// 介面共用工具：建立元素、數字格式、設定、縮圖佇列
import { fireThumb } from './world-fire.js';
import * as models from './models.js';
import { CAT, ZKEY } from './data.js';
import { ico, CATICO, ZICO } from './ui-icons.js';

// el('button.big#ok', {onclick, 'aria-label':…}, 子元素或文字…)。文字一律走 text node，存檔裡的名字不會變成標記
export function el(sel, at, ...kids) {
  const tag = /^[a-z0-9]*/.exec(sel)[0] || 'div', e = document.createElement(tag); for (const m of sel.slice(/^[a-z0-9]*/.exec(sel)[0].length).match(/[#.][\w-]+/g) || []) m[0] == '#' ? e.id = m.slice(1) : e.classList.add(m.slice(1)); if (tag == 'button') e.type = 'button';
  for (const k in at || {}) { const v = at[k]; if (v == null || v === false) continue; if (k == 'ico') e.insertAdjacentHTML('afterbegin', ico(v)); else if (k == 'html') e.insertAdjacentHTML('beforeend', v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k == 'style') e.style.cssText = v; else if (k in e && typeof v != 'string' && k != 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v) }
  add(e, kids); return e }
export function add(e, kids) { for (const k of kids.flat(3)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k)); return e }
export const svg = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild };
// 值有變才碰 DOM
export const txt = (e, v) => { v = String(v); if (e._t !== v) { e._t = v; e.textContent = v } };
export const cls = (e, c, on) => { const k = '_c' + c; on = !!on; if (e[k] !== on) { e[k] = on; e.classList.toggle(c, on) } };
export const css = (e, p, v) => { const k = '_s' + p; if (e[k] !== v) { e[k] = v; e.style.setProperty(p, v) } };
export const attr = (e, a, v) => { const k = '_a' + a; if (e[k] !== v) { e[k] = v; v == null ? e.removeAttribute(a) : e.setAttribute(a, v) } };

const NF = new Intl.NumberFormat('en-US');
export function num(v) { v = Math.round(+v || 0); const a = Math.abs(v), s = v < 0 ? '−' : ''; if (a >= 1e8) return s + (a / 1e8).toFixed(a >= 1e9 ? 1 : 2) + ' 億'; if (a >= 1e5) return s + (a / 1e4).toFixed(a >= 1e6 ? 0 : 1).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' 萬'; return s + NF.format(a) }
export const cash = v => (v = Math.round(+v || 0), (v < 0 ? '−$' : '$') + num(Math.abs(v)));
// 市庫的餘額：一百萬以下寫到個位數，不然開局 15 萬時修一條路，數字看起來沒動
export const purse = v => { const a = Math.abs(v = Math.round(+v || 0)); return (v < 0 ? '−$' : '$') + (a < 1e6 ? NF.format(a) : a < 1e7 ? (a / 1e4).toFixed(1) + ' 萬' : num(a)) };
export const plus = v => (Math.round(v) > 0 ? '+' : '') + num(v);
export const pct = v => Math.round((v || 0) * 100) + '%';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const ymd = d => { d = Math.max(0, Math.floor(d || 0)); return [Math.floor(d / 360) + 1, Math.floor(d % 360 / 30) + 1, d % 30 + 1] };
export const dateText = d => { const [y, m, k] = ymd(d); return `第 ${y} 年 ${m} 月 ${k} 日` };
export const KINDS = { phone: '手機', pad: '平板', pc: '電腦' };
export function ago(t) { const s = (Date.now() - t) / 1000; if (!(s >= 0)) return ''; if (s < 60) return '剛剛'; if (s < 3600) return Math.floor(s / 60) + ' 分鐘前'; if (s < 86400) return Math.floor(s / 3600) + ' 小時前'; if (s < 86400 * 30) return Math.floor(s / 86400) + ' 天前'; const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}` }

const KEY = 'jiekuo.ui.v1';
export const settings = Object.assign({ quality: '', tilt: true, time: 'auto', pace: 'mid', deco: 'auto', vol: .6, music: .6, amb: 1, mute: false, sky: 'auto', coach: 0, map: true, scale: '', edge: true, todo: true, lux: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } })());
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { } }
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// 縮圖：先放自己畫的方塊圖，模型組有圖就換上。每次更新最多做一張，不卡畫面
const cache = new Map, queue = [], NIGHT = '<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="10" fill="#141d42"/></svg>';
export function thumb(key, size = 128, art) {
  const box = el('span.thumb', { html: art || (key.startsWith('f:') ? NIGHT : blockArt(key)) }), have = cache.get(key + size);
  if (key.startsWith('i:')) use(box, `./img/${key.slice(2)}.png`); /* 畫好的小圖 */ else if (have) use(box, have); else if (have !== null) queue.push([box, key, size]); return box }
function use(box, src) { const im = el('img', { alt: '', draggable: false, src }); im.decoding = 'async'; box.replaceChildren(im) }
export function thumbTick(ms = 5) {
  const t = performance.now(); let skip = 0;
  while (queue.length && performance.now() - t < ms && skip < 40) {
    const [box, key, size] = queue.shift(); if (!box.isConnected) { skip++; if (box._w !== 1) { box._w = 1; queue.push([box, key, size]) } continue }
    const id = key + size; let u = cache.get(id); if (u === undefined) { try { u = (key.startsWith('f:') ? fireThumb(key.slice(2), size) : models.getThumb?.(key, size)) || null; if (u && typeof u != 'string') u = u.toDataURL('image/png') } catch (e) { console.error('縮圖畫不出來', key, e); u = null } cache.set(id, u) } if (u) use(box, u) } }

// 備用插圖：一塊方格基地上的等角方塊，加上類別圖示
export function blockArt(key) {
  const [k, lv] = String(key).split(':'), c = CAT[k], z = ZKEY[k], w = c ? c.w : 2, d = c ? c.d : 2, col = z ? z.color : c ? CATCOL[c.cat] : '#6d7f92', h = z ? 14 + (+lv || 1) * (z.key == 'rh' || z.key == 'of' || z.key == 'ch' ? 9 : 4) : key == 'cloud' ? 60 : 12 + (w + d) * 2.5;
  if (k == 'v') return `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="70" rx="34" ry="8" opacity=".12"/><g transform="translate(20 20) scale(2.500)" fill="none" stroke="#5a6b7d" stroke-width="1.500" stroke-linejoin="round"><path d="M2.500 6h11v11h-11zM13.500 10h4.500l3.500 3.500V17h-8z" fill="#fff"/><circle cx="7" cy="18" r="2" fill="#fff"/><circle cx="17.500" cy="18" r="2" fill="#fff"/></g></svg>`;
  if (/^road:[567]$/.test(key)) { const c = ['#d7282f', '#e8762c', '#0a6ebd'][key.slice(5) - 5]; return `<svg viewBox="0 0 100 100"><path d="M4 62h92v9H4z" fill="#c3c0b7"/><path d="M4 65h92" stroke="${c}" stroke-width="2.500"/><path d="M22 71h8v19h-8zM70 71h8v19h-8z" fill="#aba89f"/><path d="M14 40h64q12 0 14 18H14z" fill="#f2f4f5"/><path d="M20 45h50v7H20z" fill="#26323a"/><path d="M14 54h77" stroke="${c}" stroke-width="3"/>${key == 'road:7' ? '<path d="M8 30q42-16 84 0v4H8z" fill="#8fb4c4"/>' : ''}</svg>` }
  if (key == 'road:4') return '<svg viewBox="0 0 100 100"><path d="M4 66h92v14H4z" fill="#8b949d"/><path d="M4 73h92" stroke="#fff" stroke-width="2" stroke-dasharray="8 7"/><path d="M30 60h8v28h-8zM62 40h7v28h-7z" fill="#b9b3a6"/><path d="M14 72 60 16h20L44 76z" fill="#59636e"/><path d="M14 72v7l30 4v-7zM44 76v7L80 22v-6z" fill="#d6d1c5"/><path d="M29 73 70 17" stroke="#ffd23f" stroke-width="2.500"/></svg>'; if (k == 'road') { const n = +lv || 1, W = [0, 13, 20, 26][n]; return `<svg viewBox="0 0 100 100"><path d="M${50 - W} 88 42 22h16L${50 + W} 88z" fill="#59636e"/><path d="M50 26v6M50 40v9M50 58v11M50 78v10" stroke="#fff" stroke-width="2.500"/>${n > 1 ? `<path d="M${50 - W + 3} 88 43.500 22M${50 + W - 3} 88 56.500 22" stroke="${n > 2 ? '#ffd23f' : '#fff'}" stroke-width="1.500" fill="none"/>` : ''}${n == 2 ? '<g fill="#3f9b57"><circle cx="24" cy="62" r="7"/><circle cx="76" cy="62" r="7"/><circle cx="31" cy="42" r="5"/><circle cx="69" cy="42" r="5"/></g>' : ''}</svg>` }
  const s = Math.min(10, 52 / (w + d)), ax = 50, ay = 86, p = (x, z, y = 0) => `${(ax + (x - z) * s * .87).toFixed(1)} ${(ay - (x + z) * s * .5 - y).toFixed(1)}`, m = .12;
  const face = (pts, f, o = 1) => `<path d="M${pts.join('L')}z" fill="${f}" opacity="${o}"/>`, a = m, b = w - m, e = m, f = d - m;
  return `<svg viewBox="0 0 100 100">${face([p(0, 0), p(w, 0), p(w, d), p(0, d)], '#c9d2da')}${face([p(a, e), p(b, e), p(b, e, h), p(a, e, h)], shade(col, .82))}${face([p(a, e), p(a, f), p(a, f, h), p(a, e, h)], shade(col, 1.04))}${face([p(a, e, h), p(b, e, h), p(b, f, h), p(a, f, h)], shade(col, 1.2))}</svg>` }
export const CATCOL = { power: '#e2a92b', water: '#3b8fd4', garbage: '#8d9a4a', health: '#e0e6ea', fire: '#cf4a35', police: '#3e62b8', edu: '#c98b3c', park: '#57a35c', transit: '#2f9d8c', farm: '#8fae3c', land: '#9a86b8' };
function shade(c, k) { const n = parseInt(c.slice(1), 16), f = v => clamp(Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k), 0, 255); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})` }
export const catIcon = c => CATICO[c] || 'info', zoneIcon = k => ZICO[k] || 'zone';
