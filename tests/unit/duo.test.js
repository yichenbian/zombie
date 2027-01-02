// 两个人玩：规则对不对，两台设备看到的一不一样。这里不联网，用两份游戏在一起模拟，中间加上延迟
const { test, describe } = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { ROOT, Sim, MAP_IDS, HZ, NO, rng, dist, hide, openSpot, inside, randomInput } = require('../lib/sim.js');
const Sync = require(path.join(ROOT, 'js/sync.js')), { CFG, FIELD, SKY } = Sim;

const two = (map, seed = 1) => { Sim.use(map); return Sim.createGame(rng(seed * 7919), 2); };
function quiet(map, seed) {   // 只有两个玩家，离得远远的
  const G = two(map, seed), s = openSpot(map); G.nextZombie = 1e9; for (const c of G.chars) if (c.kind !== 'player') hide(c);
  Object.assign(G.players[0], { x: s.x, z: s.z }); Object.assign(G.players[1], { x: s.x + (s.x > 0 ? -25 : 25), z: s.z }); return G;
}
const put = (G, kind, x, z, more) => Object.assign(G.chars.find(c => c.kind === 'gone'), { kind, die: 0, x, z, y: 0, vx: 0, vz: 0, stun: 0, fx: null, safe: 0, full: 0, team: false }, more);
function run(G, sec, a = NO, b = NO) { const ev = []; for (let n = Math.round(sec * HZ); n > 0 && !G.over; n--) { G.step(1 / HZ, [typeof a === 'function' ? a() : { ...NO, ...a }, typeof b === 'function' ? b() : { ...NO, ...b }]); ev.push(...G.events.splice(0)); } return ev; }

// 两台设备：host 算规则，guest 照着摆。delay 是消息在路上走多久（秒），jitter 是忽快忽慢
function pair(map, { seed = 1, delay = 0.04, jitter = 0, prepare } = {}) {
  const host = two(map, seed); if (prepare) prepare(host);
  const guest = Sim.createGame(rng(5), 2); guest.me = 1;
  const mir = Sync.mirror(guest), hand = Sync.farHand(), r = rng(99), line = { up: [], down: [] }, sent = [], got = []; let now = 0, a = 0, b = 0, evs = [], shot = false;
  const post = (q, buf) => { const last = q.length ? q[q.length - 1].at : 0; q.push({ at: Math.max(last, now + delay + r() * jitter), buf }); };
  const take = (q, f) => { while (q.length && q[0].at <= now) f(q.shift().buf); };
  post(line.down, Sync.pack(host));
  return {
    host, guest, sent, got, line,
    run(sec, i0 = NO, i1 = NO, each) {
      for (let n = Math.round(sec * HZ); n > 0; n--) {
        const dt = 1 / HZ; now += dt;
        take(line.up, hand.hear); take(line.down, mir.hear);
        if (!host.over) {
          host.step(dt, [typeof i0 === 'function' ? i0() : { ...NO, ...i0 }, hand.get(dt)]); hand.done();
          const e = host.events.splice(0); evs.push(...e); sent.push(...e); a += dt;
          if (a >= 0.05 || host.over) { a = 0; post(line.down, Sync.pack(host, evs)); evs = []; }
        }
        const i = typeof i1 === 'function' ? i1() : { ...NO, ...i1 }; mir.step(dt, i); got.push(...guest.events.splice(0)); shot = shot || i.shoot; b += dt;
        if (b >= 0.033 && mir.ready) { b = 0; post(line.up, Sync.packMe(guest.player, { shoot: shot, gun: i.gun })); shot = false; }
        if (each) each();
      }
    }
  };
}

for (const map of MAP_IDS) describe(map, () => {
  test('一个人玩和以前一样：只有一个玩家', () => { Sim.use(map); const G = Sim.createGame(rng(1)); assert.equal(G.players.length, 1); assert.equal(G.player, G.players[0]); });
  test('两个人各走各的、各飞各的', () => {
    const G = quiet(map), [p, q] = G.players, a = { x: p.x, z: p.z }, y = q.x; run(G, 1, { x: 1 }, { fly: true });
    assert.ok(p.x > a.x + 2 && p.y === 0, '第一个人没走'); assert.ok(q.y > 3 && Math.abs(q.x - y) < 0.1, '第二个人没飞');
  });
  test('谁碰到的，就是谁的帮手，跟着谁', () => {
    const G = quiet(map), [p, q] = G.players; put(G, 'kid', p.x + 0.5, p.z); put(G, 'zombie', q.x + 0.5, q.z); run(G, 0.2);
    assert.deepEqual([p.pals.length, q.pals.length, G.saved], [1, 1, 1]); run(G, 3, { x: 1 }, { x: -1 });
    assert.ok(dist(p, p.pals[0]) < 4 && dist(q, q.pals[0]) < 4, '帮手跟错人了'); assert.deepEqual([p.pals[0].boss, q.pals[0].boss], [0, 1]);
  });
  test('两个人可以用不同的枪，自己的帮手用一样的', () => {
    const G = quiet(map), [p, q] = G.players; put(G, 'kid', q.x + 0.5, q.z); put(G, 'zombie', p.x + 5, p.z, { stun: 999 }); put(G, 'zombie', q.x + 5, q.z, { stun: 999 });
    const ev = run(G, 0.5, { shoot: true, gun: 1 }, { shoot: true, gun: 3 }).filter(e => e.type === 'shoot');
    assert.ok(ev.some(e => e.c === p) && ev.filter(e => e.c === p).every(e => e.how === 'ice')); assert.ok(ev.some(e => e.c === q.pals[0]) && ev.filter(e => e.c !== p).every(e => e.how === 'fire'));
  });
  test('僵尸会去找两个人里近的那个', () => {
    const G = quiet(map), q = G.players[1], z = put(G, 'zombie', q.x + (q.x > 0 ? -6 : 6), q.z), d = dist(z, q); run(G, 1.5); assert.ok(z.target === q && dist(z, q) < d - 1);
  });
  test('新僵尸离两个人都不会太近，两个人身边都会来', () => {
    const near = [0, 0];
    for (let s = 1; s <= 4; s++) { const G = quiet(map, s); G.nextZombie = 1; G.chars.slice(-20).forEach(c => { c.die = 0; }); for (let n = 0; n < 40; n++) for (const e of run(G, 1)) if (e.type === 'spawn') { const d = G.players.map(p => dist(p, e.c)); assert.ok(Math.min(...d) > 8, '太近了 ' + d); near[+(d[1] < d[0])]++; } }
    assert.ok(near[0] > 3 && near[1] > 3, '有一个人身边没有僵尸 ' + near);
  });
  test('一个人走了，帮手都归另一个人，可以接着玩', () => {
    for (const out of [0, 1]) {
      const G = quiet(map), [p, q] = G.players; put(G, 'kid', p.x + 0.5, p.z); put(G, 'kid', q.x + 0.5, q.z); run(G, 0.3); const stay = G.players[1 - out]; G.leave(out);
      assert.ok(G.player === stay && G.team.length === 2 && G.players.length === 1 && !G.chars.includes(out ? q : p)); run(G, 4); assert.ok(G.team.every(c => dist(c, stay) < 5 && c.boss === 0), '帮手没跟过来');
    }
  });
  test('两个人乱按玩到结束：没有坏数字，没人出界', () => {
    for (let s = 1; s <= 2; s++) {
      const G = two(map, s), a = randomInput(s * 17), b = randomInput(s * 23);
      while (!G.over) { G.step(1 / HZ, [a(), b()]); G.events.length = 0; for (const c of G.chars) if (c.kind !== 'gone') assert.ok(Number.isFinite(c.x + c.y + c.z + c.face) && inside(c.kind === 'player' || c.team ? SKY : FIELD, c.x, c.z, c.team ? 6 : 0.02) && c.y >= 0, `${c.kind} ${c.x} ${c.y} ${c.z}`); }
    }
  });

  test('两台设备玩一整局，看到的都一样，一件事也不漏', () => {
    for (const [seed, jitter] of [[1, 0], [2, 0.08]]) {
      const w = pair(map, { seed, jitter }), old = []; let worst = 0, far = 0, n = 0;
      w.run(CFG.time + 2, randomInput(seed * 7), randomInput(seed * 11), () => {
        old.push(w.host.chars.map(c => [c.kind, c.x, c.z, c.team])); if (old.length > 40) old.shift();
        if (w.host.over || w.host.t < 2 || n++ % 10) return;
        // 加入的那台慢一点点：和过去 0.6 秒里的每一刻比，总有一刻是对得上的
        const own = 1; let best = 1e9;
        for (const s of old) { let m = 0; w.guest.chars.forEach((c, i) => { if (i <= own || c.kind !== s[i][0] || c.kind === 'gone' || (c.team && c.boss === 1)) return; m = Math.max(m, Math.hypot(c.x - s[i][1], c.z - s[i][2])); }); best = Math.min(best, m); }
        worst = Math.max(worst, best); far = Math.max(far, dist(w.host.players[1], w.guest.player));
      });
      assert.ok(worst < 1.2, `有人的位置对不上，差 ${worst.toFixed(2)} 米`); assert.ok(far < 2.5, `加入的人在两边差 ${far.toFixed(2)} 米`);
      assert.ok(w.guest.over && w.host.over); assert.deepEqual([w.guest.saved, w.guest.kills, !!w.guest.allSaved], [w.host.saved, w.host.kills, !!w.host.allSaved]);
      const own = new Set(['takeoff', 'land', 'perch', 'bounce']), count = (l, c1) => { const m = {}; for (const e of l) if (!(own.has(e.type) && e.c === c1)) m[e.type] = (m[e.type] || 0) + 1; return m; };
      assert.deepEqual(count(w.got, w.guest.player), count(w.sent, w.host.players[1])); assert.equal(w.got.filter(e => e.type === 'win').length, 1);
    }
  });
  test('加入的人：自己的动作马上有反应，帮手贴着自己', () => {
    const w = pair(map, { delay: 0.1, prepare: G => { const s = openSpot(map); G.nextZombie = 1e9; G.chars.forEach(c => { if (c.kind !== 'player') hide(c); }); Object.assign(G.players[1], { x: s.x, z: s.z }); put(G, 'kid', s.x + 0.5, s.z); put(G, 'zombie', FIELD.x0 + 1, FIELD.z0 + 1, { stun: 999 }); } });
    w.run(1.5); const p = w.guest.player, x = p.x; assert.equal(w.guest.team.length, 1, '没有帮手');
    w.run(0.1, NO, { x: 1 }); assert.ok(p.x > x + 0.2, '按了没有马上动'); w.run(1, NO, { x: 1, fly: true }); assert.ok(p.y > 3);
    const c = w.guest.team[0]; assert.ok(dist(c, p) < 3.5 && Math.abs(c.y - p.y) < 2.5, `帮手落在后面了 ${dist(c, p)}`);
    w.run(2); assert.ok(dist(w.host.players[1], p) < 0.1, '停下来以后，两边的位置应该一样');
  });
  test('球、球瓶、气球：两台看到的一样，加入的人也能玩', () => {
    const T = Sim.MAPS[map].TOYS, w = pair(map, { prepare: G => { G.nextZombie = 1e9; G.chars.forEach(c => { if (c.kind !== 'player') hide(c); }); const [p, q] = G.players; Object.assign(p, { x: T.PINS.x, z: T.PINS.z - 2 }); Object.assign(q, { x: T.PADS[0].x - 4, z: T.PADS[0].z }); Object.assign(G.balls[0], { x: q.x + 0.9, z: q.z }); } });
    w.run(0.3); w.run(0.5, { z: 1 }, { x: 1 }); w.run(1);
    const ball = w.host.balls[0]; assert.ok(ball.by === w.host.players[1] && ball.x > T.PADS[0].x - 2, '加入的人踢不动球');
    assert.ok(w.host.pins.some(p => p.down), '球瓶没倒'); assert.deepEqual(w.guest.pins.map(p => p.down), w.host.pins.map(p => p.down));
    w.guest.balls.forEach((b, i) => assert.ok(Math.hypot(b.x - w.host.balls[i].x, b.z - w.host.balls[i].z) < 1.5, '球的位置对不上'));
    const [x, y, z] = T.AIR[0]; Object.assign(w.guest.player, { x, y: y - 1, z, vx: 0, vy: 0, vz: 0, ground: false }); w.run(0.5);
    assert.ok(w.host.air[0] > 0 && w.guest.air[0] > 0, '气球没破'); for (const t of ['knock', 'burst']) assert.equal(w.got.filter(e => e.type === t).length, w.sent.filter(e => e.type === t).length, t);
    assert.ok(w.got.some(e => e.type === 'burst' && Math.abs(e.x - x) < 0.02 && Math.abs(e.y - y) < 0.02));
  });
  test('加入的人踩到蹦床，马上就弹起来，两边都看得到', () => {
    const q = Sim.MAPS[map].TOYS.PADS[1], w = pair(map, { delay: 0.1, prepare: G => { G.nextZombie = 1e9; G.chars.forEach(c => { if (c.kind !== 'player') hide(c); }); Object.assign(G.players[1], { x: q.x - 2.2, z: q.z }); } });
    w.run(0.5); let t = 0, top = 0; w.run(0.5, NO, { x: 1 }, () => { t += w.guest.player.y > 0.5 ? 1 / HZ : 0; }); assert.ok(t > 0.15, '没有马上弹'); w.run(0.6, NO, NO, () => { top = Math.max(top, w.host.players[1].y); });
    assert.ok(top > 5, '开房间的那台没看到他弹起来'); assert.equal(w.got.filter(e => e.type === 'bounce').length, 1);
  });
  test('加入的人只点一下“打”，也会开枪', () => {
    const w = pair(map), q = w.host.players[1]; w.run(0.5); w.run(1 / HZ, NO, { shoot: true }); w.run(0.3);
    assert.equal(w.sent.filter(e => e.type === 'shoot' && e.c === q && !e.pal).length, 1);
  });
});

test('人最多的时候，一秒要传的也不多', () => {
  const G = two('school'); for (const c of G.chars) if (c.kind === 'gone') { c.kind = 'zombie'; }
  const size = Sync.pack(G).byteLength; assert.ok(size * 20 < 30e3, size + ' 字节');
});
test('乱七八糟的消息不会弄坏游戏', () => {
  const w = pair('school'); w.run(0.5); const h = Sync.farHand(), p = { ...w.guest.player };
  for (const b of [new ArrayBuffer(0), new ArrayBuffer(4), new Int16Array([2, 1]).buffer, new Int16Array([9, 9, 9]).buffer]) { h.hear(b); assert.equal(h.get(0).at, null); assert.equal(Sync.read(b), null); }
  w.run(0.5); assert.ok(Number.isFinite(w.guest.player.x) && p);
});
