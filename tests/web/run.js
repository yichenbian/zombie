// 网页测试：用真的 Chrome 打开游戏，按键盘、点屏幕，看画面对不对
// npm run test:web -- [--size=ipad] [--map=sea] [--shots] [--fonts]
const fs = require('fs'), path = require('path');
const { ROOT, MAP_IDS, Sim } = require('../lib/sim.js'), { serve } = require('../lib/server.js'), { play } = require('./play.js'), { duo } = require('./duo.js');

const SIZES = {
  desktop: { width: 1366, height: 768, grid: true },
  ipad: { width: 1180, height: 820, touch: true },
  'ipad-tall': { width: 820, height: 1180, touch: true, grid: true },
  phone: { width: 844, height: 390, touch: true },
  'phone-tall': { width: 390, height: 844, touch: true }
};
const args = process.argv.slice(2), opt = k => (args.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const size = opt('size'), only = opt('map'), OUT = path.join(__dirname, '../out/web');
function stop(msg) { console.error(msg); process.exit(1); }
if (args.some(a => !/^--((size|map|pages)=.+|shots|fonts|times|duo)$/.test(a))) stop('可以用：--size=' + Object.keys(SIZES).join('|') + '  --map=' + MAP_IDS.join('|') + '  --duo（只测两个人玩）  --shots（每一步都截图）  --fonts（用网上的字体）  --pages=1（电脑忙时，一次只开一个网页）  --times（每一步几秒）');
if (size && !SIZES[size]) stop('没有这个大小，可以选：' + Object.keys(SIZES).join(' '));
if (only && !MAP_IDS.includes(only)) stop('没有这张地图，可以选：' + MAP_IDS.join(' '));

let chromium;
try { ({ chromium } = require('playwright-core')); } catch (e) { stop('还没装测试工具。先运行一次：npm install'); }

(async () => {
  const t0 = Date.now(), server = await serve(ROOT);
  let browser;
  try { browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); } catch (e) { server.close(); stop('打不开 Chrome。这台电脑装了 Google Chrome 吗？\n' + e.message.split('\n')[0]); }
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

  const jobs = []; for (const s of Object.keys(SIZES)) for (const map of MAP_IDS) if ((!size || s === size) && (!only || map === only)) jobs.push({ name: s + ' ' + map, size: SIZES[s], map });
  // 两个人玩：[开房间的屏幕, 加入的屏幕, 地图, 走中转]
  for (const [a, b, map, relay] of [['desktop', 'ipad', 'school'], ['phone', 'ipad-tall', 'sea'], ['phone-tall', 'desktop', 'school'], ['ipad', 'desktop', 'sea', true], ['ipad-tall', 'ipad', 'school', true]]) if ((!size || size === a || size === b) && (!only || only === map)) jobs.push({ name: `两人 ${a}+${b}${relay ? ' 中转' : ''}`, a: SIZES[a], b: SIZES[b], map, relay, duo: true });
  const todo = args.includes('--duo') ? jobs.filter(j => j.duo) : [...jobs]; let bad = 0, n = 0;
  // 最多同时开三个网页，再多电脑会太忙
  await Promise.all(Array.from({ length: Math.min(3, +opt('pages') || 3) }, async () => {
    for (let j; (j = todo.shift());) {
      const t = Date.now(), r = await (j.duo ? duo : play)(browser, server.url, j, { Sim, shots: args.includes('--shots') && OUT, fail: OUT, fonts: args.includes('--fonts') });
      bad += r.fails.length; n += r.count;
      console.log(`${r.fails.length ? 'FAIL' : 'PASS'} ${j.name.padEnd(16)} ${r.count - r.fails.length}/${r.count} 项  ${((Date.now() - t) / 1000).toFixed(0)} 秒${r.cost.calls ? `  最忙时 ${r.cost.calls} 次绘制、${Math.round(r.cost.tris / 1000)}k 三角形` : ''}`);
      if (args.includes('--times')) console.log('     ' + r.times.map(([n, t]) => `${n} ${(t / 1000).toFixed(1)}`).join('，'));
      for (const f of r.fails) console.log('     ✖ ' + f);
    }
  }));
  await browser.close(); server.close();
  console.log(`\n${bad ? bad + ' 项没通过，截图在 ' + OUT : '全部通过'}（${n} 项，${((Date.now() - t0) / 1000).toFixed(0)} 秒）`);
  process.exit(bad ? 1 : 0);
})().catch(e => stop(e.stack));
