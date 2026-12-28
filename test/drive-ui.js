// 逛街時附身路上的車：node test/drive-ui.js 寬 高 touch|desk light|dark 存檔.json　檢查的內容在 drive-page.js（也可以直接在瀏覽器主控台跑）
const { open } = require('./ui-lib.js'), fs = require('fs'), [W, H, tk = 'touch', th = 'light', city] = process.argv.slice(2), touch = tk == 'touch';
(async () => {
  setTimeout(() => { console.log('STOP 太久'); process.exit(1) }, 172e3); const o = await open({ w: +W, h: +H, touch, dark: th == 'dark', s: 1, q: `hold=1&new=1&map=river&q=${process.env.QUAL || 'low'}&lux=0` });
  const r = await o.p.evaluate(async j => { const D = await import('/test/drive-page.js'); await D.setup('', j); return D.run() }, fs.readFileSync(city, 'utf8')); console.log(r.out.join('\n')); if (o.errs.length) { r.bad++; console.log('✗ 有錯誤', o.errs.slice(0, 3)) }
  console.log(r.bad ? `✗ ${r.bad} 項不對` : '✓ 全部通過'); await o.done(); process.exit(r.bad ? 1 : 0) })().catch(e => { console.log('STOP', e.message.slice(0, 900)); process.exit(1) });
