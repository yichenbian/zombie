// 网页和文字：不用浏览器就能查的错
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, MAP_IDS } = require('../lib/sim.js'), { version, assets } = require('../stamp.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), html = read('index.html'), main = read('js/main.js');
const files = assets(html), scripts = files.map(a => a.file).filter(f => f.endsWith('.js'));

// 从 main.js 里把 TEXT 那一段取出来
function texts() {
  const a = main.indexOf('const TEXT = {'), b = main.indexOf('\n  };', a);
  assert.ok(a > 0 && b > a, 'main.js 里找不到 const TEXT = { … };');
  return vm.runInNewContext('(' + main.slice(a + 'const TEXT = '.length, b) + '\n})');
}
const TEXT = texts(), LANGS = Object.keys(TEXT);

test('中文和英文的文字一样多，没有空的', () => {
  assert.deepEqual(LANGS.sort(), ['en', 'zh']);
  for (const [a, b] of [['zh', 'en'], ['en', 'zh']]) {
    const miss = Object.keys(TEXT[a]).filter(k => !(k in TEXT[b]));
    assert.ok(!miss.length, `${b} 少了这些文字：${miss}`);
  }
  for (const l of LANGS) for (const k in TEXT[l]) {
    assert.equal(typeof TEXT[l][k], typeof TEXT.zh[k], k + ' 两种语言写法不一样');
    const s = typeof TEXT[l][k] === 'function' ? [[0, 0, 0], [1, 1, 1], [5, 9, 12]].map(n => TEXT[l][k](...n)).join(' ') : TEXT[l][k];
    assert.ok(s.trim() && !/undefined|NaN/.test(s), `${l}.${k} 不对：${s}`);
    if (l === 'en' && k !== 'lang') assert.ok(!/[\u4e00-\u9fff]/.test(s), 'en.' + k + ' 里有中文');
  }
});

test('用到的文字都写了，每张地图都有名字', () => {
  const used = [...html.matchAll(/data-[tl]="([^"]+)"/g), ...main.matchAll(/\bT\('(\w+)'\)/g)].map(m => m[1]);
  assert.ok(used.length > 15);
  for (const k of new Set([...used, ...MAP_IDS, ...MAP_IDS.flatMap(m => ['goTo_' + m, 'load_' + m])])) assert.ok(k in TEXT.zh, '没有写这个文字：' + k);
});

test('开始画面和两个人的房间里，每张地图都有按钮', () => {
  for (const m of MAP_IDS) assert.equal(html.split(`<button data-map="${m}">`).length - 1, 2, m + ' 的按钮不对');
  assert.equal(html.split('class="others"').length - 1, 2, '暂停和结束画面里要能去别的地图');
  for (const m of MAP_IDS) assert.match(main, new RegExp(`^    ${m}: \\{ icon: '(${[...html.matchAll(/symbol id="([^"]+)"/g)].map(a => a[1]).join('|')})'`, 'm'), 'main.js 的 PLACE 里没有写 ' + m);
});

test('网页里用到的文件都在，js 文件夹里的都用上了', () => {
  for (const { file } of files) assert.ok(fs.existsSync(path.join(ROOT, file)), '找不到 ' + file);
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) assert.ok(scripts.includes('js/' + f), `js/${f} 没有写进 index.html`);
  assert.ok(files.some(a => a.file === 'style.css'));
  assert.ok(!/<script[^>]+type="module"/.test(html), '双击打开网页时不能用 module');
});

test('js 的先后顺序对：按顺序装一遍，不报错', () => {
  assert.equal(scripts.at(-1), 'js/main.js', 'main.js 要放在最后');
  const noop = () => {}, ctx2d = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop, set: () => true });
  const w = { console, performance, setTimeout, clearTimeout, document: { createElement: () => ({ style: {}, getContext: () => ctx2d }), createElementNS: () => ({ style: {} }) }, navigator: {} };
  w.window = w.self = w; vm.createContext(w);
  for (const f of scripts.slice(0, -1)) assert.doesNotThrow(() => vm.runInContext(read(f), w, { filename: f }), f + ' 装不上，是不是顺序不对？');
  for (const k of ['THREE', 'Sim', 'Models', 'Worlds']) assert.ok(vm.runInContext(`typeof ${k} !== 'undefined'`, w), '没有 ' + k);
  const made = vm.runInContext('Object.keys(Sim.MAPS).map(m => [m, typeof Worlds[m]])', w);
  for (const [m, t] of made) assert.equal(t, 'function', `地图 ${m} 没有画面`);
});

test('版本号是最新的（平板才不会拿旧文件）', () => {
  const v = version(ROOT), old = files.filter(a => a.v !== v);
  assert.ok(!old.length, `\n  改了 js 或 css，还没换版本号。请运行：npm run stamp\n  现在应该是 ?v=${v}，这些还是旧的：${old.map(a => `${a.file}?v=${a.v}`).join('，')}\n`);
});

test('main.js 里的函数名没有盖住浏览器自带的东西', () => {
  const own = ['screen', 'open', 'close', 'stop', 'focus', 'blur', 'print', 'find', 'scroll', 'history', 'location', 'name', 'status', 'top', 'self', 'parent', 'length', 'event', 'origin', 'fetch', 'alert', 'confirm', 'performance', 'crypto', 'navigator'];
  const bad = [...main.matchAll(/^ {2}(?:async )?function (\w+)\(/gm)].map(m => m[1]).filter(n => own.includes(n));
  assert.ok(!bad.length, '这些名字会盖住浏览器自带的：' + bad);
});
