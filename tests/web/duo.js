// 两个人玩：开两个网页，真的连起来，从开房间一直玩到一个人离开
const fs = require('fs'), path = require('path');
const { openSpot } = require('../lib/sim.js'), { keyboard, fingers } = require('./hands.js');
const SCRIPT = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');
const HUD = ['.hearts', '.name', '#clock', '#count', '#tools', '#mini', '#pad', '#guns', '#shoot', '#fly'];

// relay：直连不通，只能走中转（学校的 Wi-Fi 就是这样）
async function duo(browser, url, { name, a, b, map, relay }, { Sim, shots, fail, fonts }) {
  const errors = [], fails = [], times = [], port = +new URL(url).port; let count = 0;
  async function open(size, go = url) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: !!size.touch, isMobile: !!size.touch }), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.stack)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    await page.addInitScript(SCRIPT);
    await page.addInitScript(([port, relay]) => {   // 不用网上的服务器
      window.ZT_PEER = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [], iceTransportPolicy: relay ? 'relay' : 'all' } }; window.ZT_RELAY = 'ws://127.0.0.1:' + port;
    }, [port, relay]);
    if (!fonts) await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto(go); const p = {
      page, size, run: (f, x) => page.evaluate(f, x), close: () => ctx.close(),
      when: (f, why, x, ms) => page.waitForFunction(f, x, { polling: 30, ...(ms && { timeout: ms }) }).catch(() => { throw new Error('等不到：' + why); }),
      async layout(names) { const r = await page.evaluate(n => T.layout(n), names); need(!r.bad.length, r.bad.join('；')); for (const n of names) need(r.seen.includes(n), n + ' 看不见'); },
      // 卡片里的东西都要在屏幕里，不用滚动
      async card() { await p.layout(['#duo .card']); need(await page.evaluate(() => { const c = document.querySelector('#duo .card'); return c.scrollHeight <= c.clientHeight + 2 && c.scrollWidth <= c.clientWidth + 2; }), '卡片放不下，要滚动才看得完'); }
    };
    await p.when(() => window.zombieTag, '游戏打开'); p.hands = size.touch ? await fingers(page) : keyboard(page); return p;
  }
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const all = []; let A, B, code;
  const file = (who, n) => path.join(shots || fail, `${name}-${n}-${who}.png`.replace(/[ +]/g, '-'));
  async function step(what, f) {
    count++; const t = Date.now(), snap = n => Promise.all(all.map((p, i) => p.page.screenshot({ path: file('AB'[i], n) }).catch(() => {})));
    try { await f(); if (shots) await snap(String(count).padStart(2, '0') + '-' + what); } catch (e) { fails.push(`${what}：${e.message.split('\n')[0]}`); await snap('错-' + what); }
    for (const p of all) await p.hands.release().catch(() => {});
    times.push([what, Date.now() - t]);
  }
  const both = (f, why, x) => Promise.all(all.map(p => p.when(f, why, x)));
  const playing = () => both(() => zombieTag.state === 'play' && zombieTag.game.players.length === 2, '两边都开始玩');
  const fast = n => Promise.all(all.map(p => p.run(n => { T.speed = n; }, n)));
  const spot = openSpot(map), others = Object.keys(Sim.MAPS).filter(m => m !== map);
  const joined = () => both(() => zombieTag.duo && zombieTag.duo.up, '连上');
  // 场上只留两个人，都站在空地上
  const alone = async () => { await A.run(([x, z]) => { T.alone(x, z); }, [spot.x, spot.z]); await B.run(([x, z]) => T.move(x, 0, z), [spot.x + 2, spot.z]); await A.when(x => Math.abs(T.g.players[1].x - x) < 0.3, '对方站好', spot.x + 2); };

  try {
    [A, B] = await Promise.all([open(a), open(b)]); all.push(A, B);
    if (map === 'sea') for (const p of all) await p.hands.press('#bLang');   // 英文也要测到
    await step('没有的房间', async () => {
      await B.hands.press('#bDuo'); await B.card(); await B.hands.press('#bJoin'); await B.card();
      for (const k of '0000') await B.hands.press(`#nums [data-n="${k}"]`);   // 号码从 1000 开始，所以不会真有
      await B.when(() => document.querySelector('#duo').dataset.at === 'pick' && document.querySelector('#duoMsg').classList.contains('bad'), '提示没有这个房间'); await B.card();
    });
    await step('开房间，用号码加入', async () => {
      await A.hands.press('#bDuo'); await A.hands.press('#bOpen'); await A.when(() => /^\d{4}$/.test(document.querySelector('#roomCode').textContent), '房间号码'); await A.card();
      code = await A.page.textContent('#roomCode'); await B.hands.press('#bJoin');
      if (B.size.touch) for (const k of code) await B.hands.press(`#nums [data-n="${k}"]`); else await B.page.keyboard.type(code);
      await joined(); for (const p of all) { await p.when(() => document.querySelector('#bGo').offsetWidth > 0, '开始按钮'); await p.card(); }
      const via = await both(() => zombieTag.duo.link.via, '哪条路').then(() => Promise.all(all.map(p => p.run(() => zombieTag.duo.link.via)))); need(via.every(v => v === (relay ? 'relay' : 'direct')), '走错了路 ' + via);
    });
    await step('第三个人进不来', async () => {
      const C = await open(a, url + '?room=' + code);
      try { await C.when(() => document.querySelector('#duoMsg').classList.contains('bad'), '提示满了'); need(!await C.run(() => zombieTag.duo), '进来了'); } finally { await C.close(); }
      need(await A.run(() => zombieTag.duo.up) && await B.run(() => zombieTag.duo.up), '把原来的人挤掉了');
    });
    await step('一个男孩一个女孩，两边都能换、都能选地图', async () => {
      const who = p => p.run(() => [document.querySelector('#p1').className, document.querySelector('#p2').className].join());
      need(await who(A) === 'boy,girl' && await who(B) === 'girl,boy', '一开始不对');
      await B.hands.press('#bSwap'); await B.when(() => document.querySelector('#p1').className === 'boy', '换'); need(await who(A) === 'girl,boy', '另一边没换');
      await A.hands.press('#bSwap'); await B.when(() => document.querySelector('#p1').className === 'girl', '换回来');
      await B.hands.press(`#duo [data-map=${map}]`); await both(m => zombieTag.duo.map === m, '选地图', map);
    });
    await step('加入的人按开始，两边一起开始', async () => {
      await B.hands.press('#bGo'); await playing(); for (const p of all) { need(await p.run(m => zombieTag.map === m, map), '地图不一样'); await p.run(() => { document.body.classList.add('nohow'); document.body.classList.remove('help'); }); await p.layout(HUD); }
      need(await A.run(() => T.g.player === T.g.players[0]) && await B.run(() => T.g.player === T.g.players[1]), '谁是谁弄反了');
      // 场景拿到的也要是这台屏幕自己的人（LAB 大门挡住他时会变透明）
      const mine = p => p.run(() => new Promise(ok => { const w = zombieTag.world, old = w.tick; w.tick = (t, me) => { w.tick = old; old(t, me); ok(T.g.players.indexOf(me)); }; }));
      need(await mine(A) === 0 && await mine(B) === 1, '场景里跟着的人弄反了');
    });
    await step('走和飞，对方看得到', async () => {
      await alone();
      for (const [p, q, i] of [[A, B, 0], [B, A, 1]]) {
        const x = (await p.run(() => T.info)).x; await p.hands.walk(-1, 0); await p.hands.fly(true);
        await q.when(([i, x]) => { const c = T.g.players[i]; return c.x < x - 1 && c.y > 2; }, '对方看到 ' + 'AB'[i], [i, x]); await p.hands.release();
      }
      await both(() => T.g.players.every(p => p.ground), '都落地'); await A.run(() => T.frames(30));
      const at = p => p.run(() => T.g.players.map(p => [p.x, p.z])), [m, n] = [await at(A), await at(B)]; need(m.every((q, i) => Math.hypot(q[0] - n[i][0], q[1] - n[i][1]) < 0.3), '两边位置不一样 ' + JSON.stringify([m, n]));
    });
    await step('加入的人用冰枪打，两边都算', async () => {
      await alone(); const k = (await A.run(() => T.info)).kills; await A.run(([x, z]) => { T.put('zombie', x + 5, z); }, [spot.x, spot.z]);
      await B.hands.gun(1); await B.hands.shoot(true); await both(k => T.info.kills > k, '打倒', k); need(await A.run(() => T.g.players[1].gun === 1 && T.g.players[0].gun === 0), '枪弄混了');
    });
    await step('加入的人碰到小朋友，是他的帮手', async () => {
      await alone(); await A.run(() => { const q = T.g.players[1]; T.put('kid', q.x + 0.4, q.z); });
      await both(() => T.g.players[1].pals.length === 1 && !T.g.players[0].pals.length, '变成帮手'); await B.when(() => document.querySelector('#tmn').textContent === '1', '数字');
    });
    await step('一边暂停，两边都停；另一边也能继续', async () => {
      for (const [p, q] of [[A, B], [B, A]]) { await p.hands.press('#bPause'); await both(() => T.info.state === 'pause', '都停'); await q.layout(['#paused .card']); await q.hands.press('#bResume'); await both(() => T.info.state === 'play', '都继续'); }
      const t = (await B.run(() => T.info)).t; await B.when(t => T.info.t > t + 0.3, '时间在走', t);
    });
    await step('断线了会停下来等，自己连回来接着玩', async () => {
      await alone(); const k = (await A.run(() => T.info)).kills;
      await B.page.reload(); await B.when(() => window.zombieTag, '重新打开');   // 平板有时会自己刷新网页
      await playing(); need((await B.run(() => T.info)).kills === k, '不是原来那一局'); need(await A.run(() => document.querySelector('#off').hidden && document.querySelector('#paused').hidden), '还挡着');
      const x = (await B.run(() => T.info)).x; need(Math.abs(x - spot.x - 2) < 1, '没有回到原来的地方 ' + x);
    });
    await step('对方突然关掉网页，再点发来的网址回来', async () => {
      await B.close(); all.length = 1; await A.when(() => document.querySelector('#off').dataset.why === 'lost' && !document.querySelector('#off').hidden, '提示掉线', null, 15000);   // 游戏要 7 到 8 秒没听到声音才算掉线
      await A.layout(['#off .card']);
      const t = (await A.run(() => T.info)).t; await A.run(() => T.frames(10)); need((await A.run(() => T.info)).t === t, '没有停下来等');
      all.push(B = await open(b, url + '?room=' + code)); await playing(); need(await A.run(() => document.querySelector('#off').hidden), '提示没有收起来');
    });
    await step('时间到，两边都结束，再玩一次', async () => {
      await A.run(() => { T.old = T.g; T.g.time = 0.1; }); await fast(3); await both(() => !document.querySelector('#end').hidden, '结束画面');
      for (const p of all) await p.layout(['#end .card']); const nums = async p => (await p.page.textContent('#endText')).match(/\d+/g).join(); need(await nums(A) === await nums(B), '成绩不一样');
      await B.hands.press('#bAgain'); await A.when(() => T.g !== T.old, '新的一局'); await playing();
    });
    await step('暂停里一起换地图', async () => {
      for (const [i, m] of others.entries()) {   // 两个人轮流选
        await B.hands.press('#bPause'); await A.when(() => T.info.state === 'pause', '停'); await all[i % 2].hands.press(`#paused .other[data-map=${m}]`); await both(m => zombieTag.map === m && zombieTag.state === 'play', '去 ' + m, m);
      }
      await fast(1);
    });
    await step('加入的人走了，开房间的自己接着玩', async () => {
      await B.hands.press('#bPause'); await B.hands.press('#paused .home'); await B.when(() => T.info.state === 'menu' && !zombieTag.duo, '回到开头'); await B.layout(['#start h1', '#bStart', '#bDuo', '#bLang']);
      await A.when(() => !document.querySelector('#off').hidden, '提示小伙伴走了'); await A.layout(['#off .card']); await A.hands.press('#bAlone');
      const t = (await A.run(() => T.info)).t; await A.when(t => T.info.state === 'play' && T.g.players.length === 1 && T.info.t > t + 0.3, '接着玩', t); need(!await A.run(() => zombieTag.duo), '还在两人模式');
    });
    await step('走了的人可以自己玩', async () => { await B.hands.press('#bStart'); await B.when(() => T.g.players.length === 1 && T.info.state !== 'menu', '一个人开始'); });
  } catch (e) { fails.push('测试停下来了：' + e.message); }
  await step('网页没有报错', async () => need(!errors.length, [...new Set(errors)].slice(0, 3).join(' | ').replace(/\n/g, ' ')));
  for (const p of all) await p.close();
  return { fails, count, cost: {}, times };
}
module.exports = { duo };
