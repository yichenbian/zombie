// 两个人一起玩：两台设备之间传什么。这里不管怎么连上（见 link.js），也不碰画面，所以能用 Node 测试
// 开房间的那台算所有规则，每秒把全场情况发出来 20 次；加入的那台只算自己走到哪，发回去，其他人照着摆
(function (root) {
  const Sim = typeof module !== 'undefined' ? require('./sim.js') : root.Sim;
  const KIND = ['gone', 'kid', 'zombie', 'turning', 'player'], FX = [null, 'ice', 'bolt', 'fire'], HOW = [null, 'star', 'ice', 'bolt', 'fire'];
  const EVENT = ['takeoff', 'land', 'perch', 'shoot', 'bolt', 'hit', 'pop', 'thaw', 'spawn', 'tag', 'turned', 'cure', 'join', 'horde', 'kick', 'win', 'bounce', 'goal', 'strike', 'knock', 'burst'], AT = ['goal', 'strike', 'knock', 'burst'];   // AT：要带上在哪里
  const WORLD = 1, ME = 2, HEAD = 10, LAG = 0.1;   // LAG：别人的动作晚 0.1 秒播，网络抖一下也不会一卡一卡
  const cm = v => Math.round(Math.max(-320, Math.min(320, v)) * 100), mil = v => Math.round(Math.max(-32, Math.min(32, v)) * 1000), turn = a => mil(Math.atan2(Math.sin(a), Math.cos(a)));
  const lerp = (a, b, k) => a + (b - a) * k, spin = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  // ---------- 开房间的：把全场写成一串整数 ----------
  function packEvents(G, evs, out) {
    for (const e of evs) {
      const t = EVENT.indexOf(e.type); if (t < 0) continue;
      out.push(t, e.c ? G.chars.indexOf(e.c) : -1, Math.max(0, HOW.indexOf(e.how || null)));
      if (e.type === 'shoot') out.push(+e.pal, mil(e.dx), mil(e.dy), mil(e.dz));
      if (AT.includes(e.type)) out.push(cm(e.x), cm(e.y), cm(e.z));
      if (e.type === 'bolt') { out.push(e.pts.length); for (const p of e.pts) out.push(cm(p[0]), cm(p[1]), cm(p[2])); }
    }
  }
  function pack(G, evs = []) {
    const bits = (l, on) => l.reduce((n, v, i) => n + (on(v) ? 1 << i : 0), 0);   // 球瓶倒没倒、气球破没破，一个占一位（最多 15 个）
    const o = [WORLD, Math.round(G.t * 100), Math.round(G.time * 100), G.saved, G.kills, +!!G.over + +!!G.allSaved * 2, bits(G.pins, p => p.down), bits(G.air, t => t > 0), G.balls.length, G.chars.length];
    for (const b of G.balls) o.push(cm(b.x), cm(b.y), cm(b.z));
    for (const c of G.chars) {
      const dead = c.kind === 'gone', fx = Math.max(0, FX.indexOf(c.fx));
      if (dead && c.die <= 0) { o.push(0); continue; }
      o.push(KIND.indexOf(c.kind) + 8 * (1 + !!c.team * 2 + (c.boss || 0) * 4 + !!c.ground * 8 + !!c.reach * 16 + fx * 32 + (c.aim > 0) * 128),
        cm(c.x), cm(c.y), cm(c.z), cm(c.vx), cm(c.vz), turn(c.face), mil(dead ? c.die : c.kind === 'turning' ? c.turn : c.fxT || 0), mil(c.alarm), mil(c.aimY));
    }
    packEvents(G, evs, o);
    return new Int16Array(o).buffer;
  }
  function read(buf) {
    const a = new Int16Array(buf);
    if (a[0] !== WORLD) return null;
    const s = { t: a[1] / 100, time: a[2] / 100, saved: a[3], kills: a[4], over: a[5] & 1, all: a[5] & 2, pins: a[6], air: a[7], balls: [], chars: [], events: [] };
    let i = HEAD;
    for (let n = 0; n < a[8]; n++, i += 3) s.balls.push({ x: a[i] / 100, y: a[i + 1] / 100, z: a[i + 2] / 100 });
    for (let n = 0; n < a[9]; n++) {
      const f = a[i++]; if (!f) { s.chars.push(null); continue; }
      const q = f >> 3;
      s.chars.push({ kind: KIND[f & 7], team: !!(q & 2), boss: q >> 2 & 1, ground: !!(q & 8), reach: !!(q & 16), fx: FX[q >> 5 & 3], aim: !!(q & 128),
        x: a[i] / 100, y: a[i + 1] / 100, z: a[i + 2] / 100, vx: a[i + 3] / 100, vz: a[i + 4] / 100, face: a[i + 5] / 1000, left: a[i + 6] / 1000, alarm: a[i + 7] / 1000, aimY: a[i + 8] / 1000 });
      i += 9;
    }
    while (i < a.length) {
      const e = { type: EVENT[a[i]], i: a[i + 1], how: HOW[a[i + 2]] || undefined }; i += 3;
      if (e.type === 'shoot') { e.pal = !!a[i]; e.dx = a[i + 1] / 1000; e.dy = a[i + 2] / 1000; e.dz = a[i + 3] / 1000; i += 4; }
      if (AT.includes(e.type)) { e.x = a[i] / 100; e.y = a[i + 1] / 100; e.z = a[i + 2] / 100; i += 3; }
      if (e.type === 'bolt') { e.pts = []; for (let n = a[i++]; n > 0; n--, i += 3) e.pts.push([a[i] / 100, a[i + 1] / 100, a[i + 2] / 100]); }
      s.events.push(e);
    }
    return s;
  }

  // ---------- 加入的：把自己写成一串整数；开房间的读出来，交给 Sim 的 step ----------
  const packMe = (p, i) => new Int16Array([ME, cm(p.x), cm(p.y), cm(p.z), cm(p.vx), cm(p.vy), cm(p.vz), turn(p.face), +!!p.ground, +!!i.shoot, i.gun | 0]).buffer;
  // 对方最近一次说的话。shoot 按一下就松开也不会漏掉
  function farHand() {
    const h = { x: 0, z: 0, fly: false, shoot: false, gun: 0, at: null }; let held = false;
    return {
      hear(buf) {
        const a = new Int16Array(buf); if (a[0] !== ME || a.length < 11) return;
        h.at = { x: a[1] / 100, y: a[2] / 100, z: a[3] / 100, vx: a[4] / 100, vy: a[5] / 100, vz: a[6] / 100, face: a[7] / 1000, ground: !!a[8], age: 0 };
        held = !!a[9]; h.shoot = h.shoot || held; h.gun = a[10];
      },
      // 每一步用之前 get，用完 done
      get(dt) { if (h.at) h.at.age += dt; return h; },
      done() { h.shoot = held; }
    };
  }

  // ---------- 加入的：G 是自己这边的一局，照着收到的情况摆 ----------
  function mirror(G) {
    const q = []; let clock = null, placed = false;
    const me = () => G.player;
    const bosses = () => { for (const p of G.players) p.pals.length = 0; for (const c of G.chars) if (c.team && c.kind === 'kid') G.players[c.boss].pals.push(c); };
    function hear(buf) {
      const s = read(buf); if (!s || s.chars.length !== G.chars.length || s.balls.length !== G.balls.length) return;
      q.push(s);
      if (!placed) {   // 第一次：自己也站到对方说的位置（中途断了再连回来，就接着原来的地方）
        placed = true; clock = s.t; const a = s.chars[G.chars.indexOf(me())];
        Object.assign(me(), { x: a.x, y: a.y, z: a.z, face: a.face, ground: a.ground, vx: 0, vy: 0, vz: 0 }); show(s, s, 0, true);
      }
    }
    function fire(s) {
      for (const e of s.events.splice(0)) {   // 每件事只演一次
        const c = G.chars[e.i], own = c === me();
        if (own && (e.type === 'takeoff' || e.type === 'land' || e.type === 'perch' || e.type === 'bounce')) continue;   // 自己的已经当场演过了
        if (e.type === 'shoot' && c) {
          if (e.how !== 'bolt') G.shots.push({ g: Sim.GUNS.find(g => g.id === e.how), x: c.x + e.dx * 0.5, y: c.y + 0.95, z: c.z + e.dz * 0.5, dx: e.dx, dy: e.dy, dz: e.dz, life: 1.1 });
          if (own) Object.assign(c, { aim: 0.4, aimY: Math.asin(Math.max(-1, Math.min(1, e.dy))), face: Math.hypot(e.dx, e.dz) > 0.05 ? Math.atan2(e.dx, e.dz) : c.face });
        }
        if (e.type === 'bolt' && own) e.pts[0] = [c.x + Math.sin(c.face) * 0.9, c.y + 0.95, c.z + Math.cos(c.face) * 0.9];
        G.events.push(Object.assign(e, { c }));
      }
    }
    // 画面放在 a 和 b 两次情况中间，k 是 0~1
    function show(a, b, k) {
      const m = G.chars.indexOf(me()), ma = a.chars[m], mb = b.chars[m], p = me();
      // 我的帮手：对方看到的我比现在的我晚一点，差多少就往前挪多少，这样他们一直贴着我
      const ox = p.x - lerp(ma.x, mb.x, k), oy = p.y - lerp(ma.y, mb.y, k), oz = p.z - lerp(ma.z, mb.z, k), close = Math.hypot(ox, oz) < 6;
      G.chars.forEach((c, i) => {
        if (i === m) return;
        const u = a.chars[i], v = b.chars[i];
        if (!v || !u || (u.kind === 'gone' && v.kind !== 'gone')) {   // 还没出来，或者已经不见了
          const w = k < 1 ? u : v;
          if (!w) { c.kind = 'gone'; c.die = 0; c.team = false; c.fx = null; return; }
          put(c, w, w, 0);
        } else put(c, u, v, Math.hypot(v.x - u.x, v.z - u.z) > 5 ? Math.round(k) : k);
        if (c.team && c.boss === G.me && close) { c.x += ox; c.y = Math.max(0, c.y + oy); c.z += oz; }
      });
      const gap = Math.max(0.01, b.t - a.t);
      G.balls.forEach((q, i) => {
        const u = a.balls[i], v = b.balls[i], jump = Math.hypot(v.x - u.x, v.z - u.z) > 3, h = jump ? Math.round(k) : k;   // 球回到原来的地方：直接跳过去
        q.x = lerp(u.x, v.x, h); q.y = lerp(u.y, v.y, h); q.z = lerp(u.z, v.z, h); q.vx = a === b || jump ? 0 : (v.x - u.x) / gap; q.vz = a === b || jump ? 0 : (v.z - u.z) / gap;
      });
      const now = k < 1 ? a : b; G.pins.forEach((p, i) => { p.down = !!(now.pins >> i & 1); }); G.air.forEach((_, i) => { G.air[i] = now.air >> i & 1; });
      const s = k < 1 ? a : b; G.saved = s.saved; G.kills = s.kills; G.t = lerp(a.t, b.t, k); G.time = lerp(a.time, b.time, k);
      bosses(); G.zombies = 0; G.kidsLeft = 0;
      for (const c of G.chars) { G.zombies += c.kind === 'zombie'; G.kidsLeft += c.kind === 'kid' || c.kind === 'turning'; }
    }
    function put(c, u, v, k) {
      const s = k < 1 ? u : v;   // 人、僵尸、冻住这些，到了时间才变
      c.kind = s.kind; c.team = s.team; c.boss = s.boss; c.ground = s.ground; c.reach = s.reach; c.fx = s.fx; c.aim = s.aim ? 1 : 0; c.aimY = s.aimY;
      c.x = lerp(u.x, v.x, k); c.y = lerp(u.y, v.y, k); c.z = lerp(u.z, v.z, k); c.vx = lerp(u.vx, v.vx, k); c.vz = lerp(u.vz, v.vz, k); c.face = spin(u.face, v.face, k); c.alarm = lerp(u.alarm, v.alarm, k);
      const left = u.kind === v.kind && u.fx === v.fx && u.left >= v.left ? lerp(u.left, v.left, k) : s.left;
      c.die = s.kind === 'gone' ? left : 0; if (s.kind === 'turning') c.turn = left; c.fxT = left;
    }
    function fly(dt) {
      for (const b of G.shots) {
        b.life -= dt; b.x += b.dx * 26 * dt; b.y += b.dy * 26 * dt; b.z += b.dz * 26 * dt;
        if (b.y < 0 || (b.y < 2.4 && G.chars.some(z => z.kind === 'zombie' && z.fx !== 'fire' && z.fx !== 'bolt' && Math.hypot(b.x - z.x, b.z - z.z) < 0.85))) b.life = 0;   // 打中没打中由开房间的说了算，这里只是让子弹消失
      }
      G.shots = G.shots.filter(b => b.life > 0);
    }
    return {
      hear,
      get ready() { return placed; },
      step(dt, input) {
        if (!placed || G.over) return;
        if (Sim.GUNS[input.gun]) me().gun = input.gun;
        G.move(dt, input); fly(dt);
        const last = q[q.length - 1];
        if (last) {
          clock += dt; const off = last.t - LAG - clock;   // 播得太快或太慢，就慢慢调回来；差太多直接跳过去
          clock += Math.abs(off) > 0.6 ? off : off * Math.min(1, dt * 3); clock = Math.min(clock, last.t);
          if (last.over) clock = last.t;
          fire(q[0]); while (q.length > 1 && q[1].t <= clock) { q.shift(); fire(q[0]); }
          const a = q[0], b = q[1] || a; show(a, b, b === a ? 1 : Math.max(0, Math.min(1, (clock - a.t) / Math.max(0.001, b.t - a.t))));
          if (a.over) { G.allSaved = !!a.all; G.over = 'win'; }
        }
      }
    };
  }

  const api = { pack, read, packMe, farHand, mirror, LAG };
  if (typeof module !== 'undefined') module.exports = api; else root.Sync = api;
})(this);
