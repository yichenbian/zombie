// 规则测试共用的小工具：固定的随机数、空场地、摆角色、快进时间
const path = require('path');
const ROOT = process.env.ROOT ? path.resolve(process.env.ROOT) : path.join(__dirname, '../..');   // ROOT=别的文件夹，可以测另一份游戏
const Sim = require(path.join(ROOT, 'js/sim.js'));
const MAP_IDS = Object.keys(Sim.MAPS), HZ = 60;
const NO = { x: 0, z: 0, fly: false, shoot: false, gun: 0 };   // 什么都不按

// 固定种子的随机数：同一个种子每次结果都一样，出错了能重现
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// 一局正常的游戏
function game(map, seed = 1) { Sim.use(map); return Sim.createGame(rng(seed * 7919)); }
// 一局只有玩家的游戏：别人都先藏起来，也不来新僵尸
function empty(map, seed) {
  const G = game(map, seed);
  G.nextZombie = 1e9;
  for (const c of G.chars) if (c.kind !== 'player') hide(c);
  return G;
}
function hide(c) { Object.assign(c, { kind: 'gone', die: 1e9, x: 0, z: -40, vx: 0, vz: 0 }); }
// 从藏着的人里拿一个出来，放到 (x,z)。
function put(G, kind, x, z, more) {
  const c = G.chars.find(c => c.kind === 'gone');
  return Object.assign(c, { kind, die: 0, x, z, y: 0, vx: 0, vz: 0, stun: 0, fx: null, fxT: 0, safe: 0, full: 0, hunt: false, team: false }, more);
}
// 快进 sec 秒。input 是按键，也可以是函数（每一步算一次按键）；each 每一步之后调用。返回这段时间的所有事件
function run(G, sec, input = NO, each) {
  const ev = [];
  for (let k = Math.round(sec * HZ); k > 0 && !G.over; k--) {
    G.step(1 / HZ, typeof input === 'function' ? input(G) : { ...NO, ...input });
    ev.push(...G.events.splice(0));
    if (each) each(G);
  }
  return ev;
}
// 快进到条件成立，返回用了几秒；等不到就是 Infinity
function until(G, ok, max, input) {
  let t = 0;
  while (!ok(G)) { if (t >= max || G.over) return Infinity; run(G, 1 / HZ, input); t += 1 / HZ; }
  return t;
}

// (x,z) 离障碍物表面多远，在里面就是负数。这里自己算，不用 sim.js 里的，才能查出它的错
function gap(o, x, z) {
  if (!o.w) return Math.hypot(x - o.x, z - o.z) - o.r;
  const dx = Math.abs(x - o.x) - o.w / 2, dz = Math.abs(z - o.z) - o.d / 2;
  return dx < 0 && dz < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(0, dx), Math.max(0, dz));
}
const nearest = (list, x, z) => list.reduce((m, o) => Math.min(m, gap(o, x, z)), Infinity);
const inside = (b, x, z, e = 0) => x >= b.x0 - e && x <= b.x1 + e && z >= b.z0 - e && z <= b.z1 + e;
// 停靠点在 x 处的高度（斜屋顶越往边上越低）
const topAt = (q, x) => q.top - (q.slope || 0) * Math.abs(x - q.x);
const covers = (q, x, z, e = 0.2) => Math.abs(x - q.x) <= q.w / 2 + e && Math.abs(z - q.z) <= q.d / 2 + e;

// 场地上最空旷的地方：打枪、走路的测试在这里做，地图怎么改都不会撞到东西
const open = {};
function openSpot(map, more = [], key = map) {
  if (open[key]) return open[key];
  const F = Sim.FIELD; let best = { r: 0 };
  for (let x = F.x0 + 1; x < F.x1; x += 0.5) for (let z = F.z0 + 1; z < F.z1; z += 0.5) {
    const r = Math.min(nearest([...Sim.MAPS[map].OBST, ...more], x, z), x - F.x0, F.x1 - x, z - F.z0, F.z1 - z);
    if (r > best.r) best = { x, z, r };
  }
  return open[key] = best;
}
// 头顶上也空的地方：飞上去再松手，一定落在地上，不会停在云上、房顶上
const clearSpot = map => openSpot(map, [...Sim.MAPS[map].PERCH, ...Sim.MAPS[map].TOYS.PADS].map(q => ({ x: q.x, z: q.z, w: q.w, d: q.d, r: q.r })), map + ' 头顶');
// 玩家站在最空旷的地方，别的都没有
function arena(map, seed) { const G = empty(map, seed), s = openSpot(map); Object.assign(G.player, { x: s.x, z: s.z }); return G; }
// 玩家身边已经有 n 个帮手
function withTeam(map, n, seed) {
  const G = arena(map, seed), p = G.player;
  for (let i = 0; i < n; i++) put(G, 'kid', p.x + 0.3, p.z + 0.3);
  run(G, 0.1);
  return G;
}
// 小孩乱按：每 0.7 秒换一次方向和按键
function randomInput(seed) {
  const r = rng(seed); let n = 0, i = NO;
  return () => {
    if (n++ % 40 === 0) { const a = r() * 6.283; i = { x: Math.cos(a), z: Math.sin(a), fly: r() < 0.5, shoot: r() < 0.3, gun: Math.floor(r() * 4) }; }
    return i;
  };
}
// 自动驾驶：飞到 (x,z)，停在 top 这么高的地方。场地外面太低会被送回来，所以要飞高一点
function pilot(x, z, top) {
  const low = Math.max(top + 1.3, inside(Sim.FIELD, x, z) ? 0 : 5.6); let there = false;
  return G => {
    const p = G.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), high = d > 3 ? Math.max(low, 5) : low;   // 还远的时候飞高一点，不会撞到路上的东西
    there = d < (there ? 1 : 0.4);
    const m = d < 0.3 || (p.y < high - 0.7 && d > 1) ? 0 : Math.min(1, d / 1.5) / d;   // 先升高，再飞过去，到了松手
    return { ...NO, x: dx * m, z: dz * m, fly: !there && p.y < high };
  };
}

module.exports = { ROOT, Sim, MAP_IDS, HZ, NO, rng, dist, game, empty, arena, hide, put, run, until, gap, nearest, inside, topAt, covers, openSpot, clearSpot, withTeam, randomInput, pilot };
