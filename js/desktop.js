// 裝成電腦程式：Claude 桌面程式可以把遊戲裝成有自己視窗與圖示的程式（Mac、Windows、Linux）。
// 一般瀏覽器沒有這個功能，state 會停在 unavailable，介面就不顯示任何相關按鈕。只用不需要許可的功能，不碰使用者的檔案
let d = null, state = 'unavailable', acts = null, can = () => true; const ears = [];
const tell = () => { for (const f of ears) try { f(state) } catch (e) { console.error(e) } };
export const app = {
  get state() { return state }, get inside() { return !!d?.window }, get canOpen() { return !!d?.install?.open }, on(f) { ears.push(f); f(state) },
  async install() { try { const r = await d.install.request(); if (r == 'installed') { state = 'installed'; tell() } return r } catch (e) { console.warn('安裝沒有完成', e?.message); return 'failed' } },
  async open() { try { return await d.install.open() } catch (e) { console.warn('打不開程式', e?.message); return 'failed' } },
  menu(a, ok) { acts = a; can = ok; bar() } };

// 視窗設定永遠給同一組值：值不同時平台會重建視窗並重新載入頁面
const WIN = { width: 1440, height: 900, minWidth: 1000, minHeight: 620, backgroundColor: '#9cc6dd' };
(async () => {
  try { d = await window.claude?.use?.('desktop') || null } catch { } if (!d) return;
  if (d.window) { d.app?.dock?.setIcon(drawIcon()).catch(e => console.debug('圖示', e.message)); d.window.setOptions(WIN).catch(e => console.debug('視窗', e.message)); bar() }
  try { state = await d.install?.state() || state } catch { } tell() })();

// Mac 上方的選單列（Windows 沒有，會自動略過）
function bar() {
  if (!d?.window || !d.Menu || !acts) return; const M = (label, k, accelerator, any) => ({ label, ...(accelerator ? { accelerator } : {}), click: () => { d.window.show().catch(() => { }); if (any || can()) acts[k]() } }), line = { type: 'separator' };
  d.Menu.setApplicationMenu([
    { label: '遊戲', submenu: [M('新城市', 'fresh', 'CmdOrCtrl+N', 1), line, M('存檔', 'save', 'CmdOrCtrl+S'), M('存檔與讀檔', 'saves', 'CmdOrCtrl+O'), line, M('設定', 'set')] },
    { role: 'editMenu' }, { label: '檢視', submenu: [M('全螢幕', 'full', '', 1), M('藏起介面', 'bare', 'CmdOrCtrl+Shift+H'), M('拍照', 'photo', 'CmdOrCtrl+Shift+P'), M('逛街', 'walk')] },
    { label: '說明', submenu: [M('操作說明', 'help', '', 1), M('建築圖鑑', 'deck'), M('設定集', 'book', '', 1)] }]).catch(e => console.debug('選單', e.message)) }

// 程式圖示：路牌藍底白框，裡面一排街屋和一條路
export function drawIcon(S = 256) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), R = (f, a, b, w, h, r = 0) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill() }; x.scale(S / 256, S / 256);
  x.save(); x.shadowColor = '#0006'; x.shadowBlur = 9; x.shadowOffsetY = 4; R('#0b4a9c', 20, 18, 216, 216, 48); x.restore(); const g = x.createLinearGradient(0, 18, 0, 234); g.addColorStop(0, '#1762c4'); g.addColorStop(1, '#0a3f86'); R(g, 20, 18, 216, 216, 48); x.lineWidth = 7; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(31.5, 29.5, 193, 193, 37); x.stroke();
  x.beginPath(); x.roundRect(36, 34, 184, 184, 32); x.clip(); const s = x.createLinearGradient(0, 34, 0, 190); s.addColorStop(0, '#5fb0e6'); s.addColorStop(1, '#ffe9bf'); R(s, 36, 34, 184, 184); R('#fff6d8', 164, 52, 30, 30, 15);
  const win = (a, b, n, m, w, h, dx, dy, f) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) R(typeof f == 'function' ? f(i, j) : f, a + i * dx, b + j * dy, w, h, 1) };
  R('#7fa3bd', 118, 70, 34, 130); win(124, 78, 2, 7, 8, 9, 14, 15, (i, j) => (i + j) % 3 ? '#cfe3f0' : '#ffe08a'); R('#0b142022', 146, 70, 6, 130);
  R('#f3ead9', 50, 104, 54, 100); R('#d8402a', 46, 96, 62, 12, 3); win(58, 118, 2, 3, 15, 13, 24, 21, (i, j) => (i + j) % 2 ? '#ffd66e' : '#46637a'); R('#0b14201f', 95, 108, 9, 96);
  R('#b9553c', 104, 124, 48, 80); R('#8f3f2b', 104, 118, 48, 7); win(111, 132, 2, 2, 13, 14, 21, 22, (i, j) => i == j ? '#ffd66e' : '#33495e'); R('#0b14201f', 144, 124, 8, 80);
  R('#dfe6ea', 152, 110, 52, 94); x.fillStyle = '#2f8a5d'; x.beginPath(); x.moveTo(146, 112); x.lineTo(158, 94); x.lineTo(198, 94); x.lineTo(210, 112); x.fill(); win(160, 121, 2, 2, 15, 14, 22, 23, (i, j) => i != j ? '#ffd66e' : '#46637a'); R('#1c5fb0', 192, 122, 13, 48, 2); R('#fff', 196, 129, 5, 5, 1); R('#fff', 196, 140, 5, 5, 1); R('#fff', 196, 151, 5, 5, 1);
  R('#f2b81f', 52, 168, 50, 12, 2); R('#c8352b', 106, 168, 44, 12, 2); R('#2f8a4a', 154, 176, 36, 10, 2); R('#24323f', 56, 180, 42, 24); R('#24323f', 110, 180, 36, 24); R('#24323f', 158, 186, 40, 18);
  R('#5a6570', 36, 192, 184, 30); R('#dfe4e8', 36, 190, 184, 5); for (let i = 0; i < 5; i++) R('#ffd23f', 46 + i * 36, 205, 21, 5, 1); return c.toDataURL('image/png') }
