// 在 iPad 的网页里跑。?id=名字 只报告现在的情况，等别人来点；再加 &auto=1 就自己从头检查一遍
(() => {
  const Q = new URLSearchParams(location.search), id = Q.get('id') || 'x', $ = s => document.querySelector(s);
  window.ZT_PEER = { host: '127.0.0.1', port: +location.port, path: '/', secure: false, config: { iceServers: [], iceTransportPolicy: id === 'duo-host' ? 'relay' : 'all' } }; window.ZT_RELAY = 'ws://127.0.0.1:' + location.port;   // 两个人玩：用自己电脑上的服务器。iPad 开房间那一次挡住直连，只能走中转
  let chain = Promise.resolve(); const last = [];   // last：最近收到的触摸，漏点时好查原因
  const log = (...a) => { const t = id + ' ' + a.map(v => typeof v === 'string' ? v : JSON.stringify(v)).join(' '); return chain = chain.then(() => fetch('/log', { method: 'POST', body: t }).catch(() => {})); };
  addEventListener('error', e => log('ERROR', e.message || '打不开 ' + (e.target.src || e.target.href)), true);
  addEventListener('unhandledrejection', e => log('ERROR', String(e.reason)));
  const old = console.error; console.error = (...a) => { log('ERROR', a.map(String).join(' ').slice(0, 400)); old.apply(console, a); };

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms = 15000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await wait(40); } return true; };
  const ok = (c, name, x = '') => log(c ? 'PASS' : 'FAIL', name, c && x === '' ? '' : x);
  const mid = s => { const b = T.box(s); return b && [(b.l + b.r) / 2, (b.t + b.b) / 2]; };
  const point = (s, type, n = 7, dx = 0) => { const [x, y] = mid(s); $(s).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: n, pointerType: 'touch', clientX: x + dx, clientY: y })); };
  const press = s => { const e = $(s), hit = document.elementFromPoint(...mid(s)); if (!e.contains(hit)) log('FAIL', s + ' 点不到，被挡住了', hit && (hit.id || hit.className)); point(s, 'pointerdown'); point(s, 'pointerup'); e.click(); };
  const fps = ms => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; const d = performance.now() - t; if (d < ms) setTimeout(() => requestAnimationFrame(f)); else r(Math.round(n / d * 1000)); }; requestAnimationFrame(f); });

  // 按钮在整个屏幕的哪里（0 到 1），要算上 Safari 上面那一条
  function report() {
    const H = innerWidth > innerHeight ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height), at = {};
    for (const [k, s] of Object.entries({ sea: '#maps [data-map=sea]', start: '#bStart', fly: '#fly', shoot: '#shoot', ice: '#guns button:nth-child(2)', pad: '#pad', pause: '#bPause', other: '#paused .other', duo: '#bDuo', open: '#bOpen', go: '#bGo', resume: '#bResume' })) { const p = mid(s); if (p) at[k] = [p[0] / innerWidth, (p[1] + H - innerHeight) / H]; }
    return fetch('/state?id=' + id, { method: 'POST', body: JSON.stringify({ ...T.info, gun: T.g.gun, top: T.top, shotsFired: T.fired, finished: !!T.done, last: last.join('；'), code: zombieTag.duo ? zombieTag.duo.code : '', up: !!(zombieTag.duo && zombieTag.duo.up), players: T.g.players.length, friendTop: T.friendTop, wide: innerWidth > innerHeight, at }) }).catch(() => {});
  }

  async function auto() {
    const z = zombieTag, gl = $('#view').getContext('webgl2') || $('#view').getContext('webgl'), lay = (what, names) => { const r = T.layout(names); return ok(!r.bad.length, what + '：没有跑出屏幕、没有重叠', r.bad.join('；')); };
    const HUD = ['.hearts', '.name', '#clock', '#count', '#tools', '#mini', '#how', '#pad', '#guns', '#shoot', '#fly'];
    log('屏幕', { w: innerWidth, h: innerHeight, dpr: devicePixelRatio }, gl.getParameter(gl.VERSION));
    lay('菜单', ['#start h1', '#start .rules', '#maps', '#bStart']);
    const go = async m => { const t = performance.now(); press(`#maps [data-map=${m}]`); await ok(await until(() => z.map === m && $('#moving').hidden, 40000), '换到 ' + m, Math.round(performance.now() - t) + ' 毫秒'); };
    for (const m of [...Object.keys(Sim.MAPS).filter(m => m !== z.map), z.map]) await go(m);   // 每张地图都去一次，最后回来
    for (const m of Object.keys(Sim.MAPS)) {
      const s = SPOTS[m];
      if (z.state === 'menu') { if (z.map !== m) await go(m); press('#bStart'); } else { press('#bPause'); await ok(z.state === 'pause', '暂停'); press('#paused .other'); }
      await ok(await until(() => z.map === m && z.state === 'play', 40000), m + ' 开始玩');
      lay(m, HUD);
      T.alone(s.x, s.z); point('#fly', 'pointerdown', 11); await ok(await until(() => T.info.y > 8), m + ' 按住能升高', T.info.y.toFixed(1)); point('#fly', 'pointerup', 11); await ok(await until(() => T.info.ground), m + ' 松手能落下');
      const D = Sim.MAPS[m].TOYS, g = D.GOALS[0], q = D.PADS[0], a = D.AIR[0];
      T.alone(q.x, q.z); await ok(await until(() => T.info.y > 6), m + ' 蹦床能弹起来', T.info.y.toFixed(1));
      T.alone(s.x, s.z); T.move(g.x + g.nx * 5, 0, g.z + g.nz * 5); Object.assign(T.g.balls[0], { x: g.x + g.nx * 3, z: g.z + g.nz * 3, y: 0, vx: -g.nx * 10, vy: 0, vz: -g.nz * 10, rest: 0, throwT: 0, wait: 0, hot: 3, by: T.g.player });
      await ok(await until(() => $('#banner').classList.contains('on') && $('#banner').textContent === (document.documentElement.lang === 'en' ? { school: 'Goal!', sea: 'It’s in!' } : { school: '进球啦！', sea: '进啦！' })[m]), m + ' 进球会庆祝', $('#banner').textContent);
      T.move(a[0], a[1] - 1, a[2]); await ok(await until(() => T.g.air[0] > 0), m + ' 气球会破');
      for (let i = 0; i < 4; i++) {
        T.alone(s.x, s.z); T.put('zombie', s.x + 4, s.z); const k = T.g.kills;
        point(`#guns button:nth-child(${i + 1})`, 'pointerdown', 13); point('#shoot', 'pointerdown', 14); await ok(await until(() => T.g.kills > k), m + ' 枪 ' + Sim.GUNS[i].id); point('#shoot', 'pointerup', 14);
      }
      T.alone(s.x, s.z); await wait(600); const calm = await fps(1500); T.crowd(25); await wait(1000); const c = await T.cost(), many = await fps(2500);
      point('#shoot', 'pointerdown', 14); const busy = await fps(2500); point('#shoot', 'pointerup', 14);
      log(m, `每秒画面：人少 ${calm}，${T.g.team.length} 个帮手 ${many}，一起开枪 ${busy}（${c.calls} 次绘制，${Math.round(c.tris / 1000)}k 三角形）。模拟器和真平板不一样，只用来前后比较`);
      T.crowd();
      lay(m + ' 人最多', HUD);
    }
    T.g.time = 0.1; await ok(await until(() => !$('#end').hidden), '结束画面'); press('#bAgain'); await ok(await until(() => z.state === 'play'), '再玩一次');
    await ok(!gl.isContextLost() && !gl.getError(), '3D 画面没有坏');
  }

  addEventListener('load', async () => {
    if (!window.zombieTag) { await log('FAIL 游戏没有打开'); return log('DONE'); }
    T.top = 0; T.fired = 0; T.friendTop = 0;
    (function watch() { const f = T.g.players.find(p => p !== T.g.player); if (f) T.friendTop = Math.max(T.friendTop, f.y); T.top = Math.max(T.top, T.g.player.y); if (T.g.cool > 0) T.fired++; requestAnimationFrame(watch); })();
    setInterval(report, 250);
    for (const t of ['pointerdown', 'pointercancel', 'click']) addEventListener(t, e => { const b = e.target.closest && e.target.closest('button'); last.push(`${t} ${(b && (b.id || b.dataset.map)) || e.target.id || e.target.tagName} ${Math.round(e.clientX)},${Math.round(e.clientY)} ${Math.round(performance.now())}毫秒`); last.splice(0, last.length - 6); }, true);
    if (id.startsWith('duo')) until(() => T.g.players.length === 2 && zombieTag.state === 'play' && T.g.t > 1, 60000).then(async on => { if (!on) return; const via = zombieTag.duo.link.via; ok(via === (id === 'duo-host' ? 'relay' : 'direct'), '两个人玩，走对了路', via); log('每秒画面：两个人玩', await fps(3000)); });
    if (!Q.get('auto')) return;
    try { await wait(500); await auto(); } catch (e) { await log('FAIL 测试停下来了', e.stack || String(e)); }
    await log('DONE'); T.done = true;
  });
})();
