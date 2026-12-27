// 主畫面版的外殼：把檔案存到手機、下載整個遊戲讓它離線也能玩、教人加到主畫面。
// 遊戲本體和網頁版是同一份，這支只在自己架的網址上載入（app/build.mjs 會放進去）。
(() => {
  'use strict';
  const N = navigator, UA = N.userAgent, ios = /iPhone|iPad|iPod/.test(UA) || N.platform == 'MacIntel' && N.maxTouchPoints > 1, alone = N.standalone === true || matchMedia('(display-mode: standalone)').matches, finger = matchMedia('(pointer: coarse)').matches;
  const inapp = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|Threads/i.test(UA); // 聊天軟體裡的瀏覽器：不能加到主畫面
  const ICO = {
    share: '<path d="M12 15V3M7.5 7 12 2.5 16.5 7M7 10.5H5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8.500a1 1 0 0 0-1-1h-2"/>', add: '<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>', dots: '<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>',
    check: '<path d="m4.500 12.500 5 5 10-11"/>', down: '<path d="M12 3v11M7.500 10 12 14.500 16.500 10M4 16v3.500a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V16"/>', off: '<path d="M2 8.500a15 15 0 0 1 20 0M5.500 12.500a10 10 0 0 1 13 0M9 16.300a5 5 0 0 1 6 0M12 20h.01M3 3l18 18"/>' };
  const ico = k => `<svg class="i" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
  const el = (tag, cls, html, on) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (on) e.addEventListener('click', on); if (tag == 'button') e.type = 'button'; return e }; // html 都是寫死的字，沒有使用者打的字

  /* ---- 存照片與存檔：手機用分享選單（可以存到「照片」或「檔案」），電腦直接下載 ---- */
  async function save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data]), file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    if (finger && N.canShare?.({ files: [file] })) try { return await N.share({ files: [file] }) } catch (e) { if (e.name == 'AbortError') throw Object.assign(new Error('取消'), { code: 'declined' }); if (e.name != 'NotAllowedError') console.debug('分享', e.name) }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000) }
  window.claude = { use: async k => k == 'downloads' ? { save } : null }; // 遊戲只認得這個介面
  window.cityApp = { alone, ios, get state() { return { ...st } } };

  /* ---- 離線：把每個檔案存進手機，全部到齊才切換成新的一版（見 sw.js） ---- */
  const st = { k: 'idle', got: 0, all: 0, fresh: false }, P = { t: 0 }; let run = null;
  const set = o => { Object.assign(st, o); draw() }, wait = ms => new Promise(r => setTimeout(r, ms));
  async function pull() {
    if (!('serviceWorker' in N) || !window.caches || !window.Worker || !window.isSecureContext || ios && !alone) return set({ k: 'none' }); // iPhone 的 Safari 分頁和主畫面各存各的，在分頁裡先下載沒有用
    await N.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(e => console.debug('離線', e.message));
    await new Promise((done, no) => { const w = new Worker('./get.js'); w.onerror = e => { w.terminate(); no(Error(e.message || '背景下載開不起來')) }; w.onmessage = ({ data: { end, news, ...o } }) => { set(o); if (!end) return; w.terminate(); if (news) { N.storage?.persist?.().catch(() => { }); tell(news > 1 ? '新版本下載好了，下次打開就會換上' : '下載完成，之後沒有網路也能玩') } done() } }) }
  const sync = () => run ||= pull().catch(e => { console.debug('離線', e.message); set({ k: 'fail' }) }).finally(() => { run = null; P.t = Date.now() });
  const tell = text => { try { if (!window.city.ui.S.away) window.city.ui.toast({ level: 'info', text }) } catch { } };
  addEventListener('online', () => st.k == 'fail' && sync()); document.addEventListener('visibilitychange', () => { if (!document.hidden && P.t && (st.k == 'fail' || Date.now() - P.t > 36e5)) sync() }); setInterval(() => { if (st.k == 'fail' && !document.hidden && N.onLine) sync() }, 30000);

  /* ---- 開始畫面上的那一行：下載進度、有新版本、加到主畫面 ---- */
  let line = null, ask = null; const mb = v => (v / 1048576).toFixed(v < 1e7 ? 1 : 0);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; draw() }); addEventListener('appinstalled', () => { ask = null; draw() });
  function draw() {
    const nav = document.querySelector('.start nav'); if (!nav) return line = null; if (!line || line.parentNode != nav) nav.append(line = el('div', 'app-note'));
    const k = alone ? st.k : inapp ? 'inapp' : ios ? 'add' : ask ? 'ask' : st.k, K = k + (st.fresh ? '+' : ''); if (line.k != K) { line.k = K; line.replaceChildren(...({
      load: () => [el('p', '', ico('down') + '<span>正在下載到手機，之後沒有網路也能玩<b></b></span>'), el('i')], more: () => [el('p', '', ico('down') + '<span>正在下載新版本<b></b></span>'), el('i')], fail: () => [el('p', '', ico('off') + '<span>還沒下載完，連上網路會自己接著抓</span>')],
      done: () => st.fresh ? [el('button', '', ico('down') + '<span>換成新版本<small>已經下載好了</small></span>', () => location.reload())] : [el('p', '', ico('check') + '<span>已下載到這台裝置，沒有網路也能玩</span>')],
      ask: () => [el('button', '', ico('add') + '<span>安裝成 App<small>從桌面打開，沒有網路也能玩</small></span>', async () => { const a = ask; ask = null; try { await a.prompt() } catch { } draw() })],
      add: () => [el('button', '', ico('add') + '<span>加到主畫面<small>像 App 一樣打開，沒有網路也能玩</small></span>', how)], inapp: () => [el('button', '', ico('share') + '<span>用瀏覽器打開<small>才能加到主畫面</small></span>', out)] }[k] || (() => []))()) }
    const b = line.querySelector('b'); if (b) { b.textContent = `${mb(st.got)} / ${mb(st.all)} MB`; line.style.setProperty('--p', (st.all ? st.got / st.all * 100 : 0) + '%') } }
  const dialog = (title, html) => { const U = window.city?.ui?.U; if (!U) return; const d = U.dialog({ title, width: 480, body: el('div', 'app-how', html), foot: [el('button', 'btn main', '知道了', () => d.close())] }) };
  const how = () => dialog('加到主畫面', `<ol><li><span>按瀏覽器的「分享」${ico('share')}</span><small>沒看到的話，先按「⋯」${ico('dots')}</small></li><li><span>往下找「加入主畫面」${ico('add')}</span><small>按下去，再按右上角的「加入」</small></li><li><span>以後從主畫面的「街廓」打開</span><small>第一次打開要有網路，下載完就能離線玩，大小約 ${window.cityApp.size || 26} MB</small></li></ol><p>已經有城市了？在「存檔與讀檔」匯出成檔案，再到主畫面版裡讀入，就能接著玩。</p>`);
  function out() { if (/\bLine\//.test(UA)) return location.href = location.pathname + '?openExternalBrowser=1'; dialog('用瀏覽器打開', `<ol><li><span>按這個畫面角落的選單 ${ico('dots')}</span></li><li><span>選「用 Safari 開啟」或「在瀏覽器開啟」</span><small>再從那裡加到主畫面</small></li></ol>`) }

  // 有些版本的 iPhone 一打開少算狀態列的高度，底下會空一條：量到不夠高才把頁面撐開
  if (alone && /iPhone/.test(UA)) { const fit = () => { const a = Math.max(screen.width, screen.height), b = Math.min(screen.width, screen.height); if (innerHeight < (innerHeight > innerWidth ? a : b) - 2) document.documentElement.classList.add('tall') }; addEventListener('load', fit); addEventListener('resize', () => setTimeout(fit, 400)) }
  addEventListener('DOMContentLoaded', () => { const ui = document.getElementById('ui'); new MutationObserver(draw).observe(ui, { childList: true }); draw() });
  (async () => { for (let i = 0; i < 400 && !window.city?.ready; i++) await wait(150); await wait(1500); sync() })() // 先讓遊戲開好，再慢慢下載
})();
