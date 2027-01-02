// 在一种屏幕、一张地图上，从菜单一直玩到结束。每个 step 是一项检查，一项错了后面的照样查
const fs = require('fs'), path = require('path');
const { openSpot } = require('../lib/sim.js'), { keyboard, fingers } = require('./hands.js');
const SCRIPT = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');
const MAX_CALLS = 450, MAX_TRIS = 500e3;   // 再多的话，平板会卡
const HUD = ['.hearts', '.name', '#clock', '#count', '#tools', '#mini', '#how', '#pad', '#guns', '#shoot', '#fly'], MENU = ['#start h1', '#start .rules', '#maps', '#bStart', '#bLang'];

async function play(browser, url, { name, size, map }, { Sim, shots, fail, fonts }) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: !!size.touch, isMobile: !!size.touch });
  const page = await ctx.newPage(), fails = [], errors = [], cost = { calls: 0, tris: 0 }, times = [], lang = map === 'sea' || (map === 'lab' && size.height > size.width) ? 'en' : 'zh';   // 两种语言都要测到：海底、竖着拿的实验室用英文玩
  page.setDefaultTimeout(30000);   // 电脑忙的时候会很慢，等久一点；平时用不到
  page.on('pageerror', e => errors.push(e.stack)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(SCRIPT);
  if (!fonts) await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));   // 不上网，结果才稳定

  const file = n => path.join(shots || fail, `${name}-${n}.png`.replace(/ /g, '-'));
  let count = 0, hands;
  async function step(what, f) {
    count++; const t = Date.now();
    try { await f(); if (shots) await page.screenshot({ path: file(String(count).padStart(2, '0') + '-' + what) }); } catch (e) {
      fails.push(`${what}：${e.message.split('\n')[0]}`);
      await page.screenshot({ path: file('错-' + what) }).catch(() => {});
    }
    if (hands) await hands.release().catch(() => {});
    times.push([what, Date.now() - t]);
  }
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const info = () => page.evaluate(() => T.info), run = (f, a) => page.evaluate(f, a);
  // 等到条件成立（看条件，不猜时间）
  const when = (f, why, a) => page.waitForFunction(f, a, { polling: 30 }).catch(() => { throw new Error('等不到：' + why); });
  const speed = n => run(n => { T.speed = n; }, n), playing = () => when(() => zombieTag.state === 'play', '开始玩');
  const layout = async (names, must) => { const r = await run(n => T.layout(n), names); need(!r.bad.length, r.bad.join('；')); for (const m of must) need(r.seen.includes(m), m + ' 看不见'); };
  // 卡片不用滚动就看得完，去别的地图的按钮都在
  const fits = async s => { const r = await run(s => { const c = document.querySelector(s + ' .card'); return [c.scrollHeight <= c.clientHeight + 2 && c.scrollWidth <= c.clientWidth + 2, [...c.querySelectorAll('.other')].map(e => e.dataset.map).join()]; }, s); need(r[0], s + ' 放不下，要滚动才看得完'); need(r[1] === others.join(), '去别的地图的按钮不对：' + r[1]); const all = others.map(m => `${s} .other[data-map=${m}]`); await layout(all, all); };
  const open = async () => { await page.goto(url); await when(() => window.zombieTag, '游戏打开'); };
  const spot = openSpot(map), others = Object.keys(Sim.MAPS).filter(m => m !== map), MAPS = Object.keys(Sim.MAPS).map(m => `#maps [data-map=${m}]`);
  const alone = (x = spot.x, z = spot.z) => run(([x, z]) => T.alone(x, z), [x, z]);

  try {
    await open(); hands = size.touch ? await fingers(page) : keyboard(page);

    await step('菜单', async () => {
      need((await info()).map === 'school', '第一次打开应该是学校');
      await layout(MENU, MENU); await layout(MAPS, MAPS);
      const t = (await info()).t; await when(t => T.g.t > t, '菜单后面的演示在动', t);
    });
    await step('选地图', async () => {
      await hands.press(`#maps [data-map=${map}]`); await when(m => zombieTag.map === m && document.querySelector('#moving').hidden, '换到 ' + map, map);
      need(await run(m => document.querySelector(`#maps [data-map=${m}]`).classList.contains('on'), map), '按钮没有亮');
      await layout(MENU, MENU);
    });
    await step('换语言', async () => {
      const title = () => run(() => document.querySelector('#start h1').textContent), zh = await title();
      await hands.press('#bLang'); need(await title() !== zh, '标题没有变'); await layout(MENU, MENU); await layout(MAPS, MAPS);
      if (lang === 'zh') { await hands.press('#bLang'); need(await title() === zh, '换不回来'); }
    });
    await step('开始', async () => {
      await hands.press('#bStart'); await when(() => T.info.state !== 'menu', '离开菜单');
      await speed(3); await playing(); await speed(1);
      need(await run(() => document.body.classList.contains('touch')) === !!size.touch, '触屏和键盘的样子弄反了');
      await layout(HUD, HUD.filter(n => n !== '#how'));
    });

    await step('四个方向走', async () => {
      for (const keys of size.touch ? [0] : [0, 1]) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        await alone(); await hands.walk(x, z, keys);
        const r = await run(([x, z]) => T.walk1(x, z), [x, z]); await hands.walk(0, 0, keys);
        need(r, `往 ${x},${z} 走不动`); need(r.side < 0.3 && r.y === 0, `往 ${x},${z} 走歪了 ${r.side}`);
      }
    });
    await step('按住飞，松手落下', async () => {
      await alone(); await speed(2); await hands.fly(true); await when(() => T.info.y > 5, '飞起来');
      await hands.fly(false); const y = (await info()).y; await when(y => T.info.y < y - 1, '往下落', y);
      await when(() => T.info.ground && T.info.y === 0, '落到地上'); await speed(1);
    });
    await step('停在高处', async () => {
      const q = Sim.MAPS[map].PERCH.reduce((a, b) => b.top > a.top ? b : a);   // 最高的那个
      await alone(); await run(q => T.move(q.x, q.top + 1.5, q.z), q);
      await when(() => T.info.ground, '停在 ' + q.name); await run(() => T.frames(20));
      const p = await info(); need(p.ground && Math.abs(p.y - q.top) < 0.3, `应该停在 ${q.top}，现在 ${p.y}`);
    });
    for (const [i, g] of Sim.GUNS.entries()) await step('枪-' + g.id, async () => {
      await alone(); await hands.gun(i); need(await run(i => document.querySelectorAll('#guns button')[i].classList.contains('on'), i), '没有选中');
      const k = (await info()).kills; await run(() => { T.target = T.put('zombie', T.g.player.x + 4, T.g.player.z); });
      await speed(3); await hands.shoot(true); await when(k => T.info.kills > k, '打倒僵尸', k); await speed(1);
      need(await run(() => T.g.gun) === i, '用的不是这把枪');
    });
    await step('一边走一边飞一边打', async () => {
      await alone(); await hands.gun(0); const a = await info();
      await hands.walk(1, 0); await hands.fly(true); await hands.shoot(true);
      await when(x => T.info.x > x + 2 && T.info.y > 2 && T.info.shots > 0, '三样一起', a.x);
      await hands.fly(false); const y = (await info()).y, x = (await info()).x; await when(([x, y]) => T.info.x > x + 1 && T.info.y < y, '松开飞，还在走', [x, y]);
    });

    const D = Sim.MAPS[map].TOYS; await run(() => { T.g.time = 180; });   // 检查很多，别玩到一半时间到了
    await step('踩蹦床会弹起来', async () => {
      const q = D.PADS[0]; await alone(q.x - q.r - 0.8, q.z); await hands.walk(1, 0); await when(() => T.info.y > 3, '弹起来'); await hands.walk(0, 0);
      await when(() => T.info.y > 6, '弹得够高'); await alone();
    });
    await step('把球踢进球门', async () => {
      const g = D.GOALS[0]; await alone(g.x + g.nx * 4.2, g.z + g.nz * 4.2);
      await run(g => Object.assign(T.g.balls[0], { x: g.x + g.nx * 3.3, z: g.z + g.nz * 3.3, y: 0, vx: 0, vy: 0, vz: 0, rest: 0, throwT: 0, wait: 0 }), g);
      await run(() => { T.said = []; }); await hands.walk(-g.nx, -g.nz); await when(m => T.said.includes(T.goal(m)), '庆祝进球', map); await hands.walk(0, 0);
    });
    await step('大球撞倒球瓶', async () => {
      const q = D.PINS; await alone(q.x, q.z - 4.5);
      await run(q => Object.assign(T.g.balls[3], { x: q.x, z: q.z - 2.7, y: 0, vx: 0, vy: 0, vz: 0, wait: 0 }), q);
      await hands.walk(0, 1); await when(() => T.g.pins.filter(p => p.down).length >= 6, '球瓶倒下'); await hands.walk(0, 0);
    });
    await step('飞过去碰破气球', async () => {
      const [x, y, z] = D.AIR[0]; await alone(x, z); await run(([x, y, z]) => T.move(x, y - 2.5, z), [x, y, z]); await hands.fly(true); await when(() => T.g.air[0] > 0, '气球破了'); await hands.fly(false);
    });

    if (map === 'lab') await step('走进 LAB 大门', async () => {
      // 从门外 5 米，穿过门中间，走到门里 5 米。side：在门的哪一边，里面是正的
      const g = Sim.MAPS.lab.GATE, l = Math.hypot(g.x1 - g.x0, g.z1 - g.z0), nx = (g.z1 - g.z0) / l, nz = (g.x0 - g.x1) / l, x = (g.x0 + g.x1) / 2, z = (g.z0 + g.z1) / 2;
      await alone(x - nx * 5, z - nz * 5); await run(() => { T.high = 0; const f = () => { T.high = Math.max(T.high, T.g.player.y); requestAnimationFrame(f); }; f(); });
      await hands.walk(Math.sign(nx), Math.sign(nz)); await when(([x, z, nx, nz]) => (T.info.x - x) * nx + (T.info.z - z) * nz > 3, '走到门里面', [x, z, nx, nz]); await hands.walk(0, 0);
      need(await run(() => T.high) === 0, '应该是走进去的，不是飞进去的');
    });

    await step('暂停和继续', async () => {
      await alone(); await hands.press('#bPause'); need((await info()).state === 'pause', '没有停');
      await layout(['#paused .card'], ['#paused .card']); await fits('#paused');
      const t = (await info()).t; await run(() => T.frames(10)); need((await info()).t === t, '暂停了时间还在走');
      await hands.press('#bResume'); await when(t => T.info.state === 'play' && T.info.t > t, '继续', t);
    });

    await step('问号打开、收起说明牌', async () => {
      await run(() => { T.g.t = 20; return T.frames(3); });   // 玩一会儿说明牌会自己收起来，先让它收好
      const shown = () => run(() => !!T.box('#how')), was = await shown();
      need(!was, '玩了 20 秒还没收起来');
      await hands.press('#bHelp'); need(await shown(), '按了没有打开'); const r = await run(() => T.layout(['#how']));
      await hands.press('#bHelp'); need(!await shown(), '再按没有收起来'); need(!r.bad.length, r.bad.join('；'));
    });

    // 四个角每种屏幕都查；整个场地只在两种屏幕上查，省时间
    await step('走到哪都看得见自己', async () => {
      const F = Sim.FIELD, X = (size.grid ? [0, 0.25, 0.5, 0.75, 1] : [0, 1]).map(k => F.x0 + (F.x1 - F.x0) * k), Z = (size.grid ? [0, 0.5, 1] : [0, 1]).map(k => F.z0 + (F.z1 - F.z0) * k), bad = [];
      await speed(3);
      for (const z of Z) for (const x0 of X) {
        const x = D.PADS.some(q => Math.hypot(q.x - x0, q.z - z) < q.r + 0.5) ? x0 + 3 : x0;   // 正好是蹦床就往旁边挪，不然一直弹，镜头停不下来
        await alone(x, z); await run(() => T.still());   // 等镜头跟过来
        const p = await run(() => T.player()), at = `(${x | 0}, ${z | 0})`, out = q => q[0] < 8 || q[0] > p.w - 8 || q[1] < 8 || q[1] > p.h - 4;
        if (out(p.feet) || out(p.head)) bad.push(at + ' 跑出屏幕'); else if (p.hidden) bad.push(at + ' 被东西挡住'); else if (p.under.length) bad.push(at + ' 被 ' + p.under + ' 盖住');
      }
      await speed(1); need(!bad.length, bad.join('；'));
    });
    if (size.width > 800 && size.height > 700) await step('人最多的时候不会太卡', async () => {
      const F = Sim.FIELD;
      await run(() => { T.g.time = 180; }); await speed(3);
      for (const [x, z, y] of [[F.x0, F.z0, 0], [F.x1, F.z0, 0], [0, F.z0 + 4, 0], [0, (F.z0 + F.z1) / 2, 0], [0, F.z1, 0], [0, F.z1, Sim.CFG.flyHeight], [F.x0, F.z1, Sim.CFG.flyHeight]]) {
        await run(([x, y, z]) => { T.move(x, y, z); T.crowd(); }, [x, y, z]); await hands.fly(y > 0); await run(() => T.still());
        const c = await run(() => T.cost()); cost.calls = Math.max(cost.calls, c.calls); cost.tris = Math.max(cost.tris, c.tris);
      }
      await speed(1);
      need(cost.calls <= MAX_CALLS && cost.tris <= MAX_TRIS, `${cost.calls} 次绘制（最多 ${MAX_CALLS}），${cost.tris} 个三角形（最多 ${MAX_TRIS}）`);
    });
    await step('数字很大时，界面也不叠在一起', async () => {
      await run(() => { T.g.time = 180; T.g.kills = 128; T.g.saved = 38; T.crowd(); }); await when(() => !document.querySelector('#tm').hidden && +document.querySelector('#kn').textContent >= 128, '数字更新');
      need(+(await page.textContent('#tmn')) === (await info()).team, '帮手的数字不对'); await layout(HUD, HUD.filter(n => n !== '#how'));
    });

    await step('时间到，结束画面，再玩一次', async () => {
      await run(() => { T.old = T.g; T.g.time = 0.1; }); await speed(3); await when(() => !document.querySelector('#end').hidden, '结束画面');
      await layout(['#end .card'], ['#end .card']); await fits('#end'); need(/\d/.test(await page.textContent('#endText')), '没有写成绩');
      await hands.press('#bAgain'); await playing(); await speed(1);
      const p = await info(); need(await run(() => T.g !== T.old) && p.kills < 5 && p.team < 5 && p.map === map && await run(() => +document.querySelector('#kn').textContent) < 5, '没有重新开始：' + JSON.stringify(p));
    });
    await step('暂停里换地图', async () => {
      for (const m of others) {
        await run(() => { T.old = T.g; }); await hands.press('#bPause'); await hands.press(`#paused .other[data-map=${m}]`); await speed(3);
        await when(m => zombieTag.map === m && zombieTag.state === 'play', '去 ' + m, m); await speed(1);
        need(await run(() => T.g !== T.old), '没有重新开始');
      }
    });
    await step('重新打开，还记得地图和语言', async () => {
      await open(); need((await info()).map === others.at(-1), '忘了地图'); need(await run(() => document.documentElement.lang.slice(0, 2)) === lang, '忘了语言');
    });
  } catch (e) { fails.push('测试停下来了：' + e.message); await page.screenshot({ path: file('错-停下') }).catch(() => {}); }
  await step('网页没有报错', async () => need(!errors.length, [...new Set(errors)].slice(0, 3).join(' | ').replace(/\n/g, ' ')));
  await ctx.close();
  return { fails, count, cost, times };
}
module.exports = { play };
