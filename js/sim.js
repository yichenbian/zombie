// 游戏规则：谁追谁、谁变僵尸、怎么飞。这里不碰画面，方便单独调难度。
(function (root) {
  const CFG = {
    time: 180,            // 一局多少秒
    kids: 28,             // 小朋友人数
    extra: 22,            // 场上最多再多几个外来的僵尸（含第一个）
    playerSpeed: 6,
    flySpeed: 8.6,
    flyHeight: 18,        // 最高能飞多高
    reach: 1.3,           // 僵尸伸手能碰到多高
    safe: 4,              // 刚变回来的小朋友，几秒内不会又被抓
    shotRange: 17,
    zombieSlow: 1.75,     // 僵尸少的时候：慢慢走
    zombieFast: 2.8,      // 僵尸很多以后
    kidRun: 3.2,
    kidTired: 1.3,
    kidSee: 4,          // 僵尸多近小朋友才发现
    kidBreath: 1.7,       // 一口气能跑多久（秒，另加随机）
    fan: 0.45,            // 越小，僵尸越爱追玩家
    full: 8,              // 抓到一个小朋友后，几秒内不抓别人（僵尸越多歇得越久）
    most: 26,             // 僵尸有这么多时，先不抓小朋友，只来找你
    horde: 14,            // 这么多僵尸时，提醒“僵尸大军”
    touch: 1.0,
    palSpeed: 14,         // 帮手跟上你的最快速度
    palRange: 10,         // 帮手能打多远（比你近，留一些给你打）
    palGuns: 24,          // 你开一枪，最多几个帮手跟着打（大家轮流）
    bounce: 14,           // 蹦床往上弹多快、弹多久（秒）
    bounceT: 0.45,
    bowl: 4.5,            // 你踢出去的球有这么快，就能撞倒僵尸
    hoop: 11,             // 离篮筐（大贝壳）多近，碰一下球就会投
    pinsUp: 5,            // 球瓶倒了几秒后自己站起来
    airUp: 10             // 气球破了几秒后再长出来
  };
  // 帮手围在你身边的位置，一圈一圈往外站，好位置排在前面。正前面空着，镜头才看得到你
  // 位置比帮手多：有的在墙里、在操场外面，就换一个
  const RING = [];
  for (let i = 0; i < 11; i++) {
    const r = 1.4 + i, n = Math.floor(Math.PI * 2 * r / 1.1);
    for (let k = 0; k < n; k++) {
      const a = (k + (i % 2) / 2) / n * Math.PI * 2, x = Math.sin(a) * r, z = -Math.cos(a) * r;
      if (z < 0.2 || Math.abs(x) > 1.6) RING.push({ x, z, cost: r + Math.max(0, z) * 1.2 });
    }
  }
  RING.sort((a, b) => a.cost - b.cost);
  // 四种枪。gap 是两枪之间隔多久（秒）
  const GUNS = [
    { id: 'star', gap: 0.28 },                              // 普通：一枪就消失
    { id: 'ice', gap: 0.4, hold: 5, area: 1.7 },            // 冰：冻住 hold 秒，旁边的一起冻；再打一枪就碎
    { id: 'bolt', gap: 0.55, hold: 0.75, jump: 5.5, more: 3 }, // 闪电：马上打中，再跳到旁边 more 个
    { id: 'fire', gap: 0.38, hold: 1.7, area: 1.25 }        // 火：烧 hold 秒，碰到别的僵尸会传过去
  ];
  // 三种球。base、kick：踢出去多快（不动也有 base，跑得越快踢得越远）；lift：往上飞多少；drag：滚着滚着慢下来
  const BALL = { soccer: { base: 3, kick: 1.5, lift: 0.28, drag: 0.9 }, big: { base: 2, kick: 1, lift: 0.3, drag: 0.5 }, hoop: { base: 2, kick: 0.9, lift: 0.3, drag: 1 } };
  // 十个球瓶摆成三角形
  const RACK = [];
  for (let i = 0; i < 4; i++) for (let k = 0; k <= i; k++) RACK.push([(k - i / 2) * 0.8, i * 0.7]);
  const FIELD = { x0: -43, x1: 43, z0: -11, z1: 37.4 };   // 能走的范围
  const SKY = { x0: -50, x1: 50, z0: -23.4, z1: 38.2 };    // 飞起来以后能到的范围

  // 每张地图的数据在 map-*.js 里
  const MAPS = typeof module !== 'undefined' ? { school: require('./map-school.js'), sea: require('./map-sea.js'), lab: require('./map-lab.js') } : root.MapData;

  // 现在用哪张地图
  let MAP, PERCH, BLOCK;
  function use(id) {
    MAP = MAPS[id]; PERCH = MAP.PERCH;
    // 所有挡路的东西放在一起；hx、hz 是半宽，离得远的一下就能跳过
    BLOCK = [...MAP.OBST, ...MAP.SOLID].map((o, i) => ({ x: o.x, z: o.z, w: o.w || 0, d: o.d || 0, r: o.w ? 0 : o.r, h: o.h, hx: o.w ? o.w / 2 : o.r, hz: o.w ? o.d / 2 : o.r, solid: i >= MAP.OBST.length }));
  }
  use('school');

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hyp = (a, b) => Math.sqrt(a * a + b * b);   // 每帧要算几千次，比 Math.hypot 快很多
  const near = (o, x, z, m) => Math.abs(x - o.x) < o.hx + m && Math.abs(z - o.z) < o.hz + m;

  // 从障碍物表面指向 (x,z) 的方向和距离，在里面时距离是负的。结果放在同一个 A 里，用完再算下一个
  const A = { nx: 0, nz: 0, d: 0 };
  function awayFrom(o, x, z) {
    let dx = x - o.x, dz = z - o.z;
    if (o.w) {
      const ox = Math.abs(dx) - o.hx, oz = Math.abs(dz) - o.hz, sx = dx < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
      if (ox <= 0 || oz <= 0) {   // 正对着一面，或者在里面：找最近的那面
        const side = ox > oz;
        A.nx = side ? sx : 0; A.nz = side ? 0 : sz; A.d = side ? ox : oz;
        return A;
      }
      dx = ox * sx; dz = oz * sz;
    }
    const d = hyp(dx, dz);
    if (d < 1e-4) { A.nx = 1; A.nz = 0; } else { A.nx = dx / d; A.nz = dz / d; }
    A.d = d - o.r;
    return A;
  }
  // 从 (x,z) 沿着 (dx,dz) 往前走，多远会撞上它。不会撞上就是很大的数
  function ahead(o, x, z, dx, dz) {
    const m = 0.42, px = x - o.x, pz = z - o.z;
    if (!o.w) {
      const b = px * dx + pz * dz, c = px * px + pz * pz - (o.r + m) * (o.r + m), q = b * b - c;
      return b >= 0 || q <= 0 ? 1e9 : Math.max(0, -b - Math.sqrt(q));
    }
    const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9), ax = (o.hx + m) * Math.abs(ix), az = (o.hz + m) * Math.abs(iz);
    const t0 = Math.max(-px * ix - ax, -pz * iz - az), t1 = Math.min(-px * ix + ax, -pz * iz + az);
    return t1 <= 0 || t0 > t1 ? 1e9 : Math.max(0, t0);
  }

  const inField = (x, z) => x >= FIELD.x0 - 0.01 && x <= FIELD.x1 + 0.01 && z >= FIELD.z0 - 0.01 && z <= FIELD.z1 + 0.01;
  const topAt = (q, x) => q.top - (q.slope || 0) * Math.abs(x - q.x);
  // (x,z) 正下方能站的高度；底下没有能站的地方就是 null
  function supportAt(x, z, y) {
    let best = inField(x, z) ? 0 : null;
    for (const q of PERCH) {
      if (Math.abs(x - q.x) > q.w / 2 + 0.2 || Math.abs(z - q.z) > q.d / 2 + 0.2) continue;
      const t = topAt(q, x);
      if (t <= y + 0.12 && (best === null || t > best)) best = t;
    }
    return best;
  }

  // n 是几个人玩。两个人时：players[0] 是开房间的，players[1] 是加入的；me 是“这台电脑上的我”
  function createGame(rand = Math.random, n = 1) {
    const G = {
      time: CFG.time, t: 0, saved: 0, kills: 0, shots: [], nextZombie: 2.5,
      over: null, horde: false, events: [], chars: [], players: [], me: 0,
      balls: MAP.TOYS.BALLS.map(b => ({ kind: b.kind, r: b.r, home: b, x: b.x, y: 0, z: b.z, vx: 0, vy: 0, vz: 0, by: null, hot: 0, wait: 0, rest: 0, throwT: 0, good: false, idle: 0 })),
      pins: RACK.map(([x, z]) => ({ x: MAP.TOYS.PINS.x + x, z: MAP.TOYS.PINS.z + z, down: false, t: 0, dx: 0, dz: 0 })),   // t：旁边的瓶子倒过来，再过多久轮到它倒
      air: MAP.TOYS.AIR.map(() => 0),   // 每个气球：0 在，大于 0 是破了，还要几秒长出来
      get player() { return this.players[this.me]; }, get team() { return this.player.pals; }, get gun() { return this.player.gun; }, get cool() { return this.player.cool; }
    };
    const emit = (type, data) => G.events.push(Object.assign({ type }, data));

    const open = (x, z, m) => !BLOCK.some(o => near(o, x, z, m) && awayFrom(o, x, z).d < m);
    const free = (x, z, gap) =>
      open(x, z, 0.8) && G.chars.every(c => hyp(c.x - x, c.z - z) > gap);
    const add = (kind, look, x, z) => {
      const c = { kind, look, x, z, y: 0, vx: 0, vz: 0, vy: 0, face: 0, turn: 0, stun: 0, alarm: 0,
        breath: 0.6 + rand() * 1.8, tired: 0, wx: x, wz: z, wt: 0, target: null, think: rand() * 0.4, fan: false, ground: true, airT: 0, aim: 0, aimY: 0, die: 0, safe: 0, fx: null, fxT: 0, run: 0, team: false, fire: 0, side: rand() < 0.5 ? -1 : 1,
        full: 0, boost: 0, hunt: false, slot: -1, hand: 1, hug: 0, px: x, pz: z, pt: rand() };   // hand、hug：绕障碍物时往哪边、还要绕多久
      G.chars.push(c);
      return c;
    };
    for (let i = 0; i < n; i++) G.players.push(Object.assign(add('player', -1 - i, n > 1 ? i * 3 - 1.5 : 0, 4),
      { pals: [], gun: 0, cool: 0, volley: 0, claimed: new Set(), spot: new Uint8Array(RING.length), used: new Uint8Array(RING.length) }));   // spot：每个位置现在能不能站，0 还没算，1 能，2 不能；used：有没有帮手占着
    // 离 c 最近的玩家，和离他多远
    let nearD = 0;
    function nearest(c) { let b = null; nearD = 1e9; for (const p of G.players) { const d = hyp(p.x - c.x, p.z - c.z); if (d < nearD) { nearD = d; b = p; } } return b; }
    const first = add('zombie', CFG.kids, -9, -6);
    for (let n = 0; n < 50 && !open(first.x, first.z, 0.6); n++) { first.x = -14 + rand() * 10; first.z = FIELD.z0 + 1 + rand() * 6; }
    first.fan = true;
    for (let i = 0; i < CFG.kids; i++) {
      let x, z, n = 0;
      do {
        x = FIELD.x0 + 1.5 + rand() * (FIELD.x1 - FIELD.x0 - 3);
        z = FIELD.z0 + 1.5 + rand() * (FIELD.z1 - FIELD.z0 - 3);
        // 操场很大，前几个小朋友站在你附近，一开始就看得到人
      } while ((!free(x, z, 2.6) || (i < 8 && n < 150 && hyp(x, z - 4) > 15) || hyp(x - first.x, z - first.z) < 7) && ++n < 200);
      add('kid', i, x, z).face = rand() * 6.28;
    }

    // 等着上场的僵尸
    for (let i = 1; i < CFG.extra; i++) add('gone', CFG.kids + i, 0, -40);

    const count = k => G.chars.reduce((n, c) => n + (c.kind === k), 0);
    G.zombies = 1;
    G.kidsLeft = CFG.kids;

    // 障碍物往 (tx,tz) 那一边，和操场的边之间过得去吗
    const gapAt = (o, tx, tz) => Math.abs(tx) > Math.abs(tz)
      ? (tx > 0 ? o.x + o.hx + 0.5 < FIELD.x1 : o.x - o.hx - 0.5 > FIELD.x0)
      : (tz > 0 ? o.z + o.hz + 0.5 < FIELD.z1 : o.z - o.hz - 0.5 > FIELD.z0);
    // 前面有东西挡着就沿着边绕过去：挑近的一边，绕的时候不换边，才不会来回晃
    function detour(c, dx, dz, goal, dt) {
      c.hug -= dt; c.pt -= dt;
      if (c.pt <= 0) {   // 走了一会儿还在原地：换一边试试
        if (hyp(c.x - c.px, c.z - c.pz) < 0.3 && c.hug > 0) { c.hand = -c.hand; c.hug = 2; }
        c.px = c.x; c.pz = c.z; c.pt = 1;
      }
      for (let n = 0, hit = true; hit && n < 3; n++) {
        hit = false;
        for (const o of BLOCK) {
          if (!near(o, c.x, c.z, 1.4)) continue;
          const t = ahead(o, c.x, c.z, dx, dz);
          if (t > 1.4 || t > goal) continue;
          const a = awayFrom(o, c.x, c.z);
          if (c.hug <= 0) {
            const k = (o.x - c.x) * dx + (o.z - c.z) * dz, off = -a.nz * (o.x - c.x - dx * k) + a.nx * (o.z - c.z - dz * k);
            c.hand = Math.abs(off) < 0.05 ? c.side : off > 0 ? -1 : 1;
            if (!gapAt(o, -a.nz * c.hand, a.nx * c.hand)) c.hand = -c.hand;
          }
          c.hug = Math.max(c.hug, 0.6);
          const out = clamp((0.6 - a.d) * 1.5, -0.4, 0.4);
          dx = -a.nz * c.hand + a.nx * out; dz = a.nx * c.hand + a.nz * out;
          const m = hyp(dx, dz); dx /= m; dz /= m; hit = true;
        }
      }
      A.nx = dx; A.nz = dz;
    }
    // goal：目标有多远。比目标还远的东西不算挡路
    function walk(c, dx, dz, speed, dt, grip = 8, goal = 1e9) {
      const l = hyp(dx, dz);
      if (l > 1e-3) { dx /= l; dz /= l; } else { dx = dz = 0; }
      if (l > 1e-3 && speed > 0 && c.kind !== 'player') { detour(c, dx, dz, goal, dt); dx = A.nx; dz = A.nz; }
      const k = 1 - Math.exp(-grip * dt);
      c.vx += (dx * speed - c.vx) * k;
      c.vz += (dz * speed - c.vz) * k;
      const lim = c.kind === 'player' && (c.y > 0 || !inField(c.x, c.z)) ? SKY : FIELD;
      c.x += c.vx * dt; c.z += c.vz * dt;
      for (const o of BLOCK) {
        if (c.y >= o.h - 0.02 || !near(o, c.x, c.z, 0.45)) continue;
        const a = awayFrom(o, c.x, c.z);
        // 从上面掉进来的：往最近的一边滑下去，不是一下子跳开
        if (a.d < 0.45) { const g = a.d < 0 && !o.solid ? Math.min(0.45 - a.d, 12 * dt) : 0.45 - a.d; c.x += a.nx * g; c.z += a.nz * g; }
      }
      c.x = clamp(c.x, lim.x0, lim.x1); c.z = clamp(c.z, lim.z0, lim.z1);
      if (hyp(c.vx, c.vz) > 0.25 && c.aim <= 0) {
        const want = Math.atan2(c.vx, c.vz);
        const diff = Math.atan2(Math.sin(want - c.face), Math.cos(want - c.face));
        c.face += diff * (1 - Math.exp(-11 * dt));
      }
    }

    // 踩到蹦床：不用按飞，也会弹得高高的
    function spring(p) {
      if (!MAP.TOYS.PADS.some(q => hyp(p.x - q.x, p.z - q.z) < q.r)) return false;
      p.boost = CFG.bounceT; p.vy = CFG.bounce; p.y = 0.01; p.ground = false; p.airT = 0;
      emit('bounce', { c: p });
      return true;
    }

    function updatePlayer(p, input, dt) {
      if (input.fly || p.ground) p.lift = false;
      const m = Math.min(1, hyp(input.x, input.z)), y0 = p.y;
      const air = !p.ground;
      p.aim = Math.max(0, p.aim - dt);
      walk(p, input.x, input.z, (air ? CFG.flySpeed : CFG.playerSpeed) * m, dt, air ? 5 : 12);

      if (input.fly) {
        if (p.ground) { emit('takeoff', { c: p }); p.airT = 0; }
        p.ground = false;
        p.vy += (Math.min(MAP.rise, (CFG.flyHeight - p.y) * 3) - p.vy) * (1 - Math.exp(-9 * dt));
      } else p.vy += (-MAP.fall - p.vy) * (1 - Math.exp(-4 * dt));
      if (p.boost > 0) { p.boost -= dt; p.vy = Math.min(CFG.bounce, (CFG.flyHeight - p.y) * 3); }

      let y = p.y + p.vy * dt;
      let s = supportAt(p.x, p.z, y0);
      if (!input.fly && !p.ground) {
        // 快落到能停的地方时，轻轻帮忙对准
        let aim = null;
        for (const q of PERCH) {
          const t = topAt(q, p.x);
          if (p.y < t) continue;
          const hx = Math.max(0, q.w / 2 - 0.3), hz = Math.max(0, q.d / 2 - 0.3);
          const dx = clamp(p.x, q.x - hx, q.x + hx) - p.x, dz = clamp(p.z, q.z - hz, q.z + hz) - p.z, d = hyp(dx, dz);
          if (d > 0 && p.y > t + 3.5) continue;   // 已经在它正上方的，多高都算，免得被旁边的拉走
          if (d < 1.5 && (!aim || d < aim.d)) aim = { dx, dz, d };   // 只对准最近的那个
        }
        if (m < 0.3 && aim && aim.d > 0.01) { const g = Math.min(aim.d, 3.5 * dt) / aim.d; p.x += aim.dx * g; p.z += aim.dz * g; }
        // 落到操场外面了：送回操场
        if (s !== null) p.lift = false;
        else if (p.y < 5 && BLOCK.some(o => p.y < o.h && near(o, p.x, p.z, 0.5) && awayFrom(o, p.x, p.z).d < 0.5)) p.lift = true;   // 被楼挡住了：升高一点翻过去
        if (s === null && (p.lift || (p.y < 5 && !aim))) {   // 旁边就有能停的地方时不送，让你落上去
          const dx = clamp(p.x, FIELD.x0, FIELD.x1) - p.x, dz = clamp(p.z, FIELD.z0, FIELD.z1) - p.z, d = hyp(dx, dz) || 1, g = Math.min(d, 10 * dt);
          p.x += dx / d * g; p.z += dz / d * g;
          y = p.lift ? p.y + 6 * dt : Math.max(y, 0.5);
          if (p.lift) p.vy = 0;
        }
        s = supportAt(p.x, p.z, y0);
      }
      if (!input.fly && s !== null && y <= s + (p.ground ? 0.1 : 0)) {
        p.y = s; p.vy = 0;
        if (s === 0 && spring(p)) return;
        if (!p.ground) { emit(s > 0.1 ? 'perch' : 'land', { c: p }); p.ground = true; }
      } else { p.y = Math.max(0, y); p.ground = false; }
      p.airT = p.ground ? 0 : p.airT + dt;
    }

    // 另一台设备上的玩家：他自己算自己走到哪，这里照着摆，中间的空当按速度往前推一点
    function updateFar(p, at, dt) {
      const ahead = Math.min(0.15, at.age || 0), x = at.x + at.vx * ahead, y = Math.max(0, at.y + at.vy * ahead), z = at.z + at.vz * ahead;
      const k = hyp(x - p.x, z - p.z) > 5 ? 1 : 1 - Math.exp(-18 * dt), was = p.ground;
      p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k;
      p.vx = at.vx; p.vy = at.vy; p.vz = at.vz; p.ground = at.ground;
      if (at.ground && Math.abs(at.y - p.y) < 0.05) p.y = at.y;
      p.aim = Math.max(0, p.aim - dt);
      if (p.aim <= 0) p.face += Math.atan2(Math.sin(at.face - p.face), Math.cos(at.face - p.face)) * k;
      if (was && !p.ground) emit('takeoff', { c: p });
      if (!was && p.ground) emit(at.y > 0.1 ? 'perch' : 'land', { c: p });
      p.airT = p.ground ? 0 : p.airT + dt;
    }

    // 僵尸被打没了
    function finish(z, how) {
      Object.assign(z, { kind: 'gone', die: how === 'ice' ? 0.06 : 0.4, fx: null });
      G.kills++;
      emit('pop', { c: z, how });
    }
    const doomed = z => z.fx === 'fire' || z.fx === 'bolt';
    function affect(z, g) {
      Object.assign(z, { fx: g.id, fxT: g.hold, stun: 0, reach: false, run: rand() * 6.28 });
      emit('hit', { c: z, how: g.id });
    }
    function hit(z, g, zs) {
      if (g.id === 'star' || (g.id === 'ice' && z.fx === 'ice')) return finish(z, z.fx === 'ice' ? 'ice' : 'star');
      affect(z, g);
      if (g.id === 'ice') for (const o of zs) if (o.kind === 'zombie' && !o.fx && hyp(o.x - z.x, o.z - z.z) < g.area) affect(o, g);
    }
    // 闪电从枪口打到第一个，再一个一个跳过去
    function lightning(p, a, first, g, zs, more) {
      const pts = [[p.x + a.dx * 0.9, p.y + 0.95 + a.dy * 0.9, p.z + a.dz * 0.9]];
      if (!first) pts.push([p.x + a.dx * 7, Math.max(0.1, p.y + 0.95), p.z + a.dz * 7]);
      for (let z = first, n = 0; z; n++) {
        pts.push([z.x, 1.1, z.z]); hit(z, g, zs);
        let next = null, nd = g.jump;
        if (n < more) for (const o of zs) {
          const d = hyp(o.x - z.x, o.z - z.z);
          if (o.kind === 'zombie' && !doomed(o) && d < nd) { nd = d; next = o; }
        }
        z = next;
      }
      emit('bolt', { c: p, pts });
    }

    // 开枪：自动瞄准最近的僵尸，优先打面朝的方向
    // pal 是帮手：打得近一点，尽量不和别人打同一个。boss 是带着他的玩家，用一样的枪
    function shoot(p, zs, boss) {
      const pal = !!boss, own = boss || p, g = GUNS[own.gun], range = pal ? CFG.palRange : CFG.shotRange;
      if (!pal) p.claimed.clear();
      const claimed = own.claimed;
      const hx = Math.sin(p.face), hz = Math.cos(p.face);
      let best = null, bs = 1e9;
      for (const z of zs) {
        if (doomed(z)) continue;
        const dx = z.x - p.x, dz = z.z - p.z, dy = 1 - (p.y + 0.95), flat = hyp(dx, dz) || 0.01, d = hyp(flat, dy);
        if (flat > range || d > range + 8) continue;
        const score = d * (1.4 - 0.4 * (dx * hx + dz * hz) / flat) * (g.id === 'ice' && z.fx ? 4 : 1) * (pal && claimed.has(z) ? 3 : 1);   // 冰枪先冻还没冻住的
        if (score < bs) { bs = score; best = { dx: dx / d, dy: dy / d, dz: dz / d, flat, z }; }
      }
      if (best) claimed.add(best.z);
      const a = best || { dx: hx, dy: 0, dz: hz };
      if (best && best.flat > 0.2) p.face = Math.atan2(a.dx, a.dz);
      p.aim = 0.4; p.aimY = Math.asin(a.dy);
      if (g.id === 'bolt') lightning(p, a, best && best.z, g, zs, pal ? 0 : g.more);
      else G.shots.push({ g, x: p.x + a.dx * 0.5, y: p.y + 0.95, z: p.z + a.dz * 0.5, dx: a.dx, dy: a.dy, dz: a.dz, life: 1.1 });
      if (!pal) { p.cool = g.gap; const n = p.pals.length, m = Math.min(n, CFG.palGuns); for (let i = 0; i < m; i++) p.pals[(p.volley + i) % n].fire = 0.04 + (i % 7) * 0.03; p.volley += m; }   // 你一开枪，帮手们跟着“哒哒哒”
      emit('shoot', { c: p, how: g.id, pal, dx: a.dx, dy: a.dy, dz: a.dz });
    }

    function updateShots(zs, dt) {
      for (const b of G.shots) {
        b.life -= dt;
        for (let i = 0; i < 2 && b.life > 0; i++) {   // 分两小步，免得穿过去
          b.x += b.dx * 13 * dt; b.y += b.dy * 13 * dt; b.z += b.dz * 13 * dt;
          if (b.y < 0) b.life = 0;
          for (const z of zs) {
            if (z.kind !== 'zombie' || doomed(z) || hyp(b.x - z.x, b.z - z.z) > 0.85 || b.y > 2.4) continue;
            if (b.g.id === 'star') { z.vx = b.dx * 4; z.vz = b.dz * 4; }
            b.life = 0; hit(z, b.g, zs);
            break;
          }
        }
      }
      G.shots = G.shots.filter(b => b.life > 0);
    }

    // 快到操场边了，往回推一点
    const push = (v, a, b) => (v - a < 2.5 ? (2.5 - (v - a)) / 2.5 : 0) - (b - v < 2.5 ? (2.5 - (b - v)) / 2.5 : 0);
    // 冻住、触电、着火的僵尸
    function updateFx(c, zs, dt) {
      c.fxT -= dt;
      if (c.fx === 'fire') {
        const a = c.run + Math.sin(c.fxT * 5);   // 着火了到处乱跑，但别跑出操场
        walk(c, Math.sin(a) + push(c.x, FIELD.x0, FIELD.x1) * 1.5, Math.cos(a) + push(c.z, FIELD.z0, FIELD.z1) * 1.5, 3.4, dt, 6);
        for (const o of zs) if (o.kind === 'zombie' && !o.fx && hyp(o.x - c.x, o.z - c.z) < GUNS[3].area) affect(o, GUNS[3]);
      } else walk(c, 0, 0, 0, dt, 12);
      if (c.fxT > 0) return;
      if (c.fx === 'ice') { c.fx = null; c.think = 0; emit('thaw', { c }); } else finish(c, c.fx);
    }

    // 找一个空地：离 (x,z) r0~r1 米，离你至少 12 米（不会一冒出来就碰到你）
    function place(c, x, z, r0, r1) {
      for (let n = 0; n < 200; n++) {
        const a = rand() * 6.28, r = r0 + rand() * (r1 - r0), far = n > 60;   // 旁边实在没空地，就满场找
        const cx = far ? FIELD.x0 + 1 + rand() * (FIELD.x1 - FIELD.x0 - 2) : x + Math.sin(a) * r, cz = far ? FIELD.z0 + 1 + rand() * (FIELD.z1 - FIELD.z0 - 2) : z + Math.cos(a) * r;
        if (cx < FIELD.x0 + 0.5 || cx > FIELD.x1 - 0.5 || cz < FIELD.z0 + 0.5 || cz > FIELD.z1 - 0.5 || G.players.some(p => hyp(cx - p.x, cz - p.z) < 12) || !open(cx, cz, 0.8)) continue;
        c.x = cx; c.z = cz; return true;
      }
      return false;
    }
    // 时间越久，冒出来的新僵尸越多。大多数在你附近，你去哪儿都有得打；也有一些去追远处的小朋友
    function reinforce(zs, kids, dt) {
      let p = null, alive = 0, close = 1e9, spare = 0, pals = 0;
      for (const z of zs) alive += z.kind === 'zombie';
      for (const q of G.players) {   // 两个人玩：先照顾身边僵尸少的那个
        let k = 0; pals += q.pals.length;
        for (const z of zs) if (z.kind === 'zombie' && hyp(z.x - q.x, z.z - q.z) < 20) k++;
        if (k < close) { close = k; p = q; }
      }
      G.nextZombie -= dt;
      if (close === 0) G.nextZombie = Math.min(G.nextZombie, 1.5);
      if (G.nextZombie > 0) return;
      const few = close < 2 + G.t / 40;
      if (!few && alive >= 4 + G.t / 14 + pals * 0.25 + (G.players.length - 1) * 3) return;   // 帮手越多，来的僵尸也越多
      for (const c of G.chars) spare += c.kind === 'gone' && c.die <= 0;
      if (!spare || CFG.extra - spare >= 4 + G.t / 5.3) return;   // 慢慢放出来，不会一下子就全救完
      let pick = Math.floor(rand() * spare), c;
      for (c of G.chars) if (c.kind === 'gone' && c.die <= 0 && pick-- === 0) break;
      const k = !few && kids.length && rand() < 0.5 ? kids[Math.floor(rand() * kids.length)] : null;
      if (!(k ? place(c, k.x, k.z, 5, 9) : place(c, p.x, p.z, 12, 20))) return;
      Object.assign(c, { kind: 'zombie', y: 0, vx: 0, vz: 0, stun: 0.7, target: null, think: 0, reach: false, alarm: 0, fx: null, full: 0, hug: 0, fan: few || rand() < (k ? 0.3 : 0.6), hunt: !k && (close === 0 || G.t < 12) });   // hunt：直直地来找你
      G.nextZombie = Math.max(1.3, 4 - G.t / 40) / (1 + pals * 0.05);
      emit('spawn', { c });
    }

    // 碰到你的小朋友（或刚变回来的僵尸）成为帮手
    function join(c, p) {
      Object.assign(c, { team: true, boss: G.players.indexOf(p), alarm: 0, fire: 0, ground: true, airT: 0, slot: -1, think: rand() * 0.4 });
      p.pals.push(c);
    }
    // 这个位置能不能站（不在墙里、不在操场外面）
    function spotOk(p, i) {
      const spot = p.spot;
      if (!spot[i]) {
        const x = p.x + RING[i].x, z = p.z + RING[i].z;
        let ok = p.y > 2.5 || !inField(p.x, p.z) || inField(x, z);
        for (let n = 0; ok && n < BLOCK.length; n++) { const o = BLOCK[n]; ok = o.h <= p.y + 0.3 || !near(o, x, z, 0.6) || awayFrom(o, x, z).d >= 0.6; }
        spot[i] = ok ? 1 : 2;
      }
      return spot[i] === 1;
    }
    // 一人一个位置。自己的不能站了，或者里面空出更好的，就换
    function takeSpot(c, p, dt) {
      const used = p.used, bad = c.slot < 0 || !spotOk(p, c.slot);
      c.think -= dt;
      if (!bad && c.think > 0) return;
      c.think = 0.4 + rand() * 0.3;
      const max = bad ? 1e9 : RING[c.slot].cost - 0.8;
      let best = -1, bd = 1e9, top = max;
      for (let i = 0; i < RING.length && RING[i].cost < top; i++) {
        if (used[i] || !spotOk(p, i)) continue;
        if (best < 0) top = Math.min(max, RING[i].cost + 0.7);   // 差不多好的里面挑最近的
        const d = hyp(p.x + RING[i].x - c.x, p.z + RING[i].z - c.z);
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return;
      if (c.slot >= 0) used[c.slot] = 0;
      used[c.slot = best] = 1;
    }
    // 帮手跟着你：你走他走，你飞他飞，你停在高处他也停在旁边。被东西挡住就飞过去，不会卡住
    function updatePal(c, i, p, zs, dt) {
      takeSpot(c, p, dt);
      const slot = RING[Math.max(0, c.slot)], dx = p.x + slot.x - c.x, dz = p.z + slot.z - c.z, d = hyp(dx, dz), k = 1 - Math.exp(-10 * dt);
      let vx = d < 0.1 ? 0 : dx * 5, vz = d < 0.1 ? 0 : dz * 5;
      vx += p.vx * 0.6; vz += p.vz * 0.6;   // 你在动就一起动，不会落后太多挡住你
      const l = hyp(vx, vz), g = l > CFG.palSpeed ? CFG.palSpeed / l : 1;
      c.vx += (vx * g - c.vx) * k; c.vz += (vz * g - c.vz) * k;
      c.x += c.vx * dt; c.z += c.vz * dt;
      // 换位置时别从别人身上穿过去
      for (let j = 0; j < i; j++) {
        const o = p.pals[j], ex = c.x - o.x, ez = c.z - o.z;
        if (ex > 0.7 || ex < -0.7 || ez > 0.7 || ez < -0.7 || Math.abs(c.y - o.y) > 1.2) continue;
        const e = hyp(ex, ez);
        if (e >= 0.7) continue;
        const q = (0.7 - e) * 0.3, nx = e > 1e-3 ? ex / e : Math.sin(i), nz = e > 1e-3 ? ez / e : Math.cos(i);
        c.x += nx * q; c.z += nz * q; o.x -= nx * q; o.z -= nz * q;
      }
      // 比你高很多的云、屋檐不算，不然他会停在你头顶上不下来
      let floor = supportAt(c.x, c.z, Math.min(c.y, p.y + 1.2)) || 0, block = false;
      for (const o of BLOCK) {
        if (!near(o, c.x, c.z, 0.45)) continue;
        const a = awayFrom(o, c.x, c.z);
        if (a.d >= 0.45) continue;
        if (c.y >= o.h - 0.05) { floor = Math.max(floor, o.h); continue; }
        block = true; c.x += a.nx * (0.45 - a.d); c.z += a.nz * (0.45 - a.d);
      }
      let y;
      if (block && d > 1.2) { y = c.y + 8 * dt; c.vy = 0; }
      else {
        // 脚下有和你差不多高的地方、或者你站得不高，就站着；不然就飘在你旁边
        const stand = p.ground && (p.y < 2 || floor > p.y - 0.8), ty = stand ? floor : p.y + Math.sin(G.t * 2.4 + i * 1.7) * 0.16;
        c.vy += (clamp((ty - c.y) * 7, -9, 10) - c.vy) * (1 - Math.exp(-12 * dt));
        y = c.y + c.vy * dt;
        if (stand && Math.abs(ty - y) < 0.05) { y = ty; c.vy = 0; }
      }
      c.y = Math.max(floor, y); c.ground = c.y <= floor + 0.03 && p.ground;
      c.airT = c.ground ? 0 : c.airT + dt;
      c.aim = Math.max(0, c.aim - dt);
      if (c.fire > 0) { c.fire -= dt; if (c.fire <= 0) shoot(c, zs, p); }
      if (c.aim <= 0) {
        const want = hyp(c.vx, c.vz) > 0.6 ? Math.atan2(c.vx, c.vz) : p.face;
        c.face += Math.atan2(Math.sin(want - c.face), Math.cos(want - c.face)) * (1 - Math.exp(-9 * dt));
      }
    }

    function updateKid(c, zs, dt) {
      let ax = 0, az = 0, near = 99;
      for (const z of zs) {
        const dx = c.x - z.x, dz = c.z - z.z, d = hyp(dx, dz);
        near = Math.min(near, d);
        if (d < 6.5) { ax += dx / (d * d * d + 0.1); az += dz / (d * d * d + 0.1); }
      }
      const scared = near < CFG.kidSee;
      c.alarm = scared ? Math.min(1, c.alarm + dt * 4) : Math.max(0, c.alarm - dt * 1.5);
      if (scared) {
        const l = hyp(ax, az) || 1; ax /= l; az /= l;
        ax += push(c.x, FIELD.x0, FIELD.x1) * 0.9; az += push(c.z, FIELD.z0, FIELD.z1) * 0.9;
        if (c.tired > 0) { c.tired -= dt; if (c.tired <= 0) c.breath = CFG.kidBreath + rand() * 1.4; }
        else { c.breath -= dt; if (c.breath <= 0) c.tired = 1.8 + rand() * 1.5; }
        walk(c, ax, az, c.tired > 0 ? CFG.kidTired : CFG.kidRun, dt);
      } else {
        c.tired = 0; c.breath = Math.min(CFG.kidBreath + 1.4, c.breath + dt * 0.4);
        c.wt -= dt;
        if (c.wt <= 0 || hyp(c.wx - c.x, c.wz - c.z) < 0.6) {
          c.wt = 3 + rand() * 5;
          for (let n = 0; n < 5; n++) {
            c.wx = clamp(c.x + (rand() - 0.5) * 20, FIELD.x0 + 1, FIELD.x1 - 1);
            c.wz = clamp(c.z + (rand() - 0.5) * 18, FIELD.z0 + 1, FIELD.z1 - 1);
            if (open(c.wx, c.wz, 0.6)) break;
          }
          c.idle = rand() < 0.3;
        }
        walk(c, c.wx - c.x, c.wz - c.z, c.idle ? 0 : 1.9, dt, 8, hyp(c.wx - c.x, c.wz - c.z));
      }
    }

    function updateZombie(c, kids, zs, speed, dt) {
      if (c.stun > 0) { c.stun -= dt; walk(c, 0, 0, 0, dt, 5); return; }
      c.think -= dt; c.full -= dt;
      if (c.think <= 0 || !c.target || c.target.kind === 'zombie' || c.target.kind === 'gone') {
        c.think = 0.4 + rand() * 0.3;
        let best = nearest(c), bd = nearD * (c.hunt ? 0.25 : c.fan ? CFG.fan : 1.25);
        if (c.full <= 0 && zs.length < CFG.most) for (const k of kids) {
          const d = hyp(k.x - c.x, k.z - c.z);
          if (k.safe <= 0 && d < bd) { bd = d; best = k; }
        }
        c.target = best;
      }
      let tx = c.target.x, tz = c.target.z;
      // 僵尸大军：一部分会提前堵到你前面
      const p = c.target, you = p.kind === 'player';
      if (you && !p.ground && c.side > 0) { tx += p.vx * 0.9; tz += p.vz * 0.9; }
      tx = clamp(tx, FIELD.x0, FIELD.x1); tz = clamp(tz, FIELD.z0, FIELD.z1);   // 你飞到场地外面时，走到离你最近的边上，不会顶在边上的东西后面
      let dx = tx - c.x, dz = tz - c.z;
      const d = hyp(dx, dz) || 1;
      c.reach = you && p.y > 1 && d < 4;
      dx /= d; dz /= d;
      for (const o of zs) {
        if (o === c) continue;
        const ex = c.x - o.x, ez = c.z - o.z;
        if (ex > 1.5 || ex < -1.5 || ez > 1.5 || ez < -1.5) continue;
        const e = hyp(ex, ez);
        if (e < 1.5 && e > 1e-3) { dx += ex / e * (1.5 - e) * 1.1; dz += ez / e * (1.5 - e) * 1.1; }
      }
      walk(c, dx, dz, d < 0.75 ? 0 : speed, dt, 5, d);
    }

    // ---------- 玩具：球、球瓶、气球（蹦床在上面的 spring） ----------
    const owner = c => c.kind === 'player' ? c : c.team ? G.players[c.boss] : null;   // 这一下算谁的：帮手算在你头上，别人不算
    const who = p => p && G.players.includes(p) ? p : undefined;
    function goHome(b) { Object.assign(b, { x: b.home.x, y: 3, z: b.home.z, vx: 0, vy: 0, vz: 0, by: null, hot: 0, wait: 0.3, rest: 0, throwT: 0, idle: 0 }); }
    // 篮球、珍珠：离得够近，碰一下就自己往筐里飞。越远越容易投不准
    function toss(b, p) {
      const a = MAP.TOYS.AIM, d = hyp(a.x - b.x, a.z - b.z);
      if (d > CFG.hoop) return false;
      b.good = rand() < 1.25 - d * 0.075; const k = rand() * 6.28, off = b.good ? 0 : a.keep ? 2.1 : 0.7, T = 0.95 + d * 0.04, g = MAP.TOYS.g;
      b.vx = (a.x + Math.sin(k) * off - b.x) / T; b.vz = (a.z + Math.abs(Math.cos(k)) * off - b.z) / T; b.vy = (a.y - b.y) / T + g * T / 2;
      b.throwT = T; b.by = p; b.idle = 0;
      return true;
    }
    function kick(b, c, ex, ez, e) {
      const B = BALL[b.kind], p = owner(c), far = b.r + 0.44, nx = ex / e, nz = ez / e;
      b.idle = 0;
      if (p) { b.by = p; b.hot = 4; }
      if (c.kind === 'player') { emit('kick', { c }); if (b.kind === 'hoop' && toss(b, c)) return; }
      const v = Math.min(14, B.base + hyp(c.vx, c.vz) * B.kick);
      b.vx = nx * v; b.vz = nz * v; b.x = c.x + nx * (far + 0.01); b.z = c.z + nz * (far + 0.01);
      if (v > 5 && b.y < 0.1) b.vy = v * B.lift;
    }
    function goal(b, g) {
      emit('goal', { c: b.hot > 0 ? who(b.by) : undefined, x: b.x, y: b.y + b.r, z: b.z });
      if (g.net) { b.x -= g.nx * 0.7; b.z -= g.nz * 0.7; b.vx = b.vz = 0; b.rest = 1.6; } else b.wait = 0.3;
    }
    function updateBalls(dt) {
      for (const b of G.balls) {
        const X0 = FIELD.x0 + b.r * 0.6, X1 = FIELD.x1 - b.r * 0.6, Z0 = FIELD.z0 + b.r * 0.6, Z1 = FIELD.z1 - b.r * 0.6, g = MAP.TOYS.g;
        b.hot = Math.max(0, b.hot - dt); b.wait = Math.max(0, b.wait - dt);
        if (b.rest > 0) {   // 在网里、在贝壳里：歇一会儿，再从原来的地方掉下来
          b.rest -= dt; b.vy -= g * dt; b.y = Math.max(b.home.kind === 'hoop' ? MAP.TOYS.AIM.y : 0, b.y + b.vy * dt);
          if (b.rest <= 0) goHome(b);
          continue;
        }
        // 球滚远了又没人玩：自己回原来的地方，下次还找得到
        b.idle += dt;
        if (b.idle > 30) { b.idle = 20; if (hyp(b.x - b.home.x, b.z - b.home.z) > 8 && G.players.every(p => hyp(p.x - b.x, p.z - b.z) > 14)) { goHome(b); continue; } }
        if (b.throwT > 0) {   // 正往筐里飞，路上谁也不碰
          b.throwT -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(0, b.y + b.vy * dt - g * dt * dt / 2); b.vy -= g * dt;
          if (b.throwT > 0) continue;
          const a = MAP.TOYS.AIM; b.wait = 0.8;
          if (b.good) { b.x = a.x; b.z = a.z; b.y = a.y; b.hot = 1; goal(b, { net: false }); b.vx = 0; b.vz = 1.3; b.vy = 0; if (a.keep) b.rest = 1.8; }
          else { b.vx = (b.x - a.x) * 3; b.vz = 2.5; b.vy = 3; }
          b.x = clamp(b.x, X0, X1); b.z = clamp(b.z, Z0, Z1);
          continue;
        }
        const far = b.r + 0.43;
        if (b.wait <= 0) for (const c of G.chars) {
          const ex = b.x - c.x, ez = b.z - c.z;
          if (ex > far || ex < -far || ez > far || ez < -far || c.kind === 'gone' || c.y > b.y + b.r * 2 - 0.04 || b.y > c.y + 1.9) continue;
          const e = hyp(ex, ez) || 1;
          if (e >= far) continue;
          if (c.kind === 'zombie' && b.hot > 0 && !doomed(c) && hyp(b.vx, b.vz) > CFG.bowl) { c.vx = b.vx * 0.5; c.vz = b.vz * 0.5; finish(c, 'star'); b.vx *= 0.8; b.vz *= 0.8; continue; }   // 你踢的球把僵尸撞倒了
          kick(b, c, ex, ez, e);
          if (b.throwT > 0) break;
        }
        if (b.throwT > 0) continue;
        for (const o of BLOCK) {
          if (b.y >= o.h || !near(o, b.x, b.z, b.r)) continue;
          const a = awayFrom(o, b.x, b.z);
          if (a.d >= b.r) continue;
          if (a.d < 0.1 && b.y > o.h - 0.4) { b.y = o.h; b.vy = Math.abs(b.vy) * 0.5; b.vx += a.nx * 0.6; b.vz += a.nz * 0.6; continue; }   // 掉在东西上面：弹一下，往边上滚下来
          const into = b.vx * a.nx + b.vz * a.nz, q = a.d < 0 && !o.solid ? Math.min(b.r - a.d, 12 * dt) : b.r - a.d;
          b.x += a.nx * q; b.z += a.nz * q; if (into < 0) { b.vx -= 1.7 * into * a.nx; b.vz -= 1.7 * into * a.nz; }
        }
        const x = b.x, z = b.z;
        b.x += b.vx * dt; b.z += b.vz * dt; b.vy -= g * dt; b.y += b.vy * dt;
        if (b.y <= 0) { b.y = 0; b.vy = b.vy < -1.5 ? -b.vy * 0.6 : 0; }
        const drag = Math.exp(-(b.y > 0.05 ? 0.15 : BALL[b.kind].drag) * dt); b.vx *= drag; b.vz *= drag;
        if (b.x < X0 || b.x > X1) { b.vx *= -0.7; b.x = clamp(b.x, X0, X1); }
        if (b.z < Z0 || b.z > Z1) { b.vz *= -0.7; b.z = clamp(b.z, Z0, Z1); }
        if (b.kind === 'soccer' && b.wait <= 0) for (const q of MAP.TOYS.GOALS) {
          const s0 = (x - q.x) * q.nx + (z - q.z) * q.nz, s = (b.x - q.x) * q.nx + (b.z - q.z) * q.nz, side = Math.abs((b.x - q.x) * q.nz + (b.z - q.z) * q.nx);
          if (side > q.w / 2 - b.r * 0.5 || b.y > q.h - b.r) continue;
          if (q.net ? s < b.r + 0.05 && s > -0.5 && s < s0 : Math.abs(s) < 1 && s0 * s < 0) { goal(b, q); break; }
        }
      }
      // 球碰球
      for (let i = 0; i < G.balls.length; i++) for (let j = 0; j < i; j++) {
        const a = G.balls[i], b = G.balls[j], ex = a.x - b.x, ez = a.z - b.z, m = a.r + b.r;
        if (ex > m || ex < -m || ez > m || ez < -m || a.rest > 0 || b.rest > 0 || a.throwT > 0 || b.throwT > 0 || Math.abs(a.y + a.r - b.y - b.r) > m) continue;
        const e = hyp(ex, ez) || 1, nx = ex / e, nz = ez / e, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (e >= m) continue;
        const wa = b.r / m, wb = a.r / m;   // 大球重一点，小球弹得远
        a.x = clamp(a.x + nx * (m - e) * wa, FIELD.x0, FIELD.x1); a.z = clamp(a.z + nz * (m - e) * wa, FIELD.z0, FIELD.z1); b.x = clamp(b.x - nx * (m - e) * wb, FIELD.x0, FIELD.x1); b.z = clamp(b.z - nz * (m - e) * wb, FIELD.z0, FIELD.z1);
        if (v < 0) { a.vx -= 1.7 * v * nx * wa; a.vz -= 1.7 * v * nz * wa; b.vx += 1.7 * v * nx * wb; b.vz += 1.7 * v * nz * wb; }
      }
    }

    // 球瓶：人和球碰到就倒，还会带倒后面的。全倒了庆祝一下，过几秒自己站起来
    let pinBy = null, pinT = 0;
    function fell(p, dx, dz) {
      const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
      p.down = true; p.t = 0; pinT = CFG.pinsUp;
      emit('knock', { x: p.x, y: 0.5, z: p.z });
      for (const o of G.pins) {
        const ex = o.x - p.x, ez = o.z - p.z, e = hyp(ex, ez);
        if (!o.down && !o.t && e > 0 && e < 1 && ex * dx + ez * dz > e * 0.75) { o.t = 0.1; o.dx = dx * 0.6 + ex / e * 0.4; o.dz = dz * 0.6 + ez / e * 0.4; }   // 只带倒正后面的
      }
      if (G.pins.every(o => o.down)) { const c = who(pinBy); pinT = 3; if (c) emit('strike', { c, x: MAP.TOYS.PINS.x, y: 1, z: MAP.TOYS.PINS.z + 1 }); }
    }
    function updatePins(dt) {
      const P = MAP.TOYS.PINS, by = (o, m) => o.x > P.x - 1.3 - m && o.x < P.x + 1.3 + m && o.z > P.z - m && o.z < P.z + 2.1 + m;
      let busy = false;
      const touch = (o, r, p, slow) => {
        if (!by(o, r + 0.4)) return;
        busy = true;
        if (slow) return;
        for (const q of G.pins) if (!q.down && hyp(q.x - o.x, q.z - o.z) < r) { if (p) pinBy = p; fell(q, q.x - o.x + o.vx * 0.3, q.z - o.z + o.vz * 0.3); }
      };
      for (const c of G.chars) if (c.kind !== 'gone' && c.y < 0.8) touch(c, 0.5, owner(c), false);
      for (const b of G.balls) if (b.y < 0.8) touch(b, b.r + 0.15, b.hot > 0 ? b.by : null, hyp(b.vx, b.vz) < 0.8);
      for (const q of G.pins) if (q.t > 0 && !q.down) { q.t -= dt; if (q.t <= 0) fell(q, q.dx, q.dz); }
      if (pinT > 0) { pinT -= dt; if (pinT <= 0) { if (busy) pinT = 0.3; else { pinBy = null; for (const q of G.pins) { q.down = false; q.t = 0; } } } }
    }

    // 气球：你、帮手、子弹碰到就破
    function updateAir(dt) {
      MAP.TOYS.AIR.forEach(([x, y, z], i) => {
        if (G.air[i] > 0) { G.air[i] -= dt; if (G.air[i] <= 0) G.air[i] = G.players.some(p => hyp(p.x - x, p.z - z) < 3) ? 0.5 : 0; return; }
        let c = null;
        for (const p of G.players) {
          const hit = q => q.y > 0.5 && Math.abs(q.x - x) < 1.1 && Math.abs(q.z - z) < 1.1 && Math.abs(q.y + 1 - y) < 1.6;
          if (hit(p) || p.pals.some(hit)) { c = p; break; }
        }
        if (!c && !G.shots.some(s => Math.abs(s.x - x) < 0.8 && Math.abs(s.z - z) < 0.8 && Math.abs(s.y - y) < 0.9)) return;
        G.air[i] = CFG.airUp; emit('burst', { x, y, z });
      });
    }

    const kids = [], zs = [], awake = [];
    // input：按键；两个人玩时是 [我的按键, 对方的]，对方的里面有 at（他走到哪了），见 updateFar
    G.step = function (dt, input) {
      if (G.over) return;
      const ins = Array.isArray(input) ? input : [input];
      G.t += dt;
      G.time = Math.max(0, G.time - dt);
      kids.length = zs.length = awake.length = 0;
      for (const c of G.chars) if (c.kind === 'zombie') zs.push(c); else if (c.kind === 'kid' && !c.team) kids.push(c);   // 帮手不怕僵尸，僵尸也不追
      const f = Math.min(1, Math.max(0, zs.length - 1) / 24);
      const speed = CFG.zombieSlow + (CFG.zombieFast - CFG.zombieSlow) * f * f;

      G.players.forEach((p, n) => {
        const i = ins[n] || IDLE;
        if (GUNS[i.gun]) p.gun = i.gun;
        if (i.at) updateFar(p, i.at, dt); else updatePlayer(p, i, dt);
        p.cool -= dt;
        if (i.shoot && p.cool <= 0) shoot(p, zs);
      });
      for (const p of G.players) {
        const used = p.used; p.spot.fill(0); used.fill(0);
        for (const c of p.pals) { if (c.slot >= 0 && used[c.slot]) c.slot = -1; if (c.slot >= 0) used[c.slot] = 1; }
        for (let i = 0; i < p.pals.length; i++) updatePal(p.pals[i], i, p, zs, dt);
      }
      updateShots(zs, dt);
      for (const z of zs) if (z.kind === 'zombie' && !z.fx) awake.push(z);   // 冻住、着火的不会抓人，小朋友也不用躲
      for (const c of kids) updateKid(c, awake, dt);
      for (const c of zs) if (c.kind === 'zombie') { if (c.fx) updateFx(c, zs, dt); else updateZombie(c, kids, zs, speed, dt); }

      reinforce(zs, kids, dt);
      for (const c of G.chars) {
        c.safe = Math.max(0, c.safe - dt);
        if (c.kind === 'gone' && c.die > 0) { c.die -= dt; c.x += c.vx * dt; c.z += c.vz * dt; }
        if (c.kind !== 'turning') continue;
        c.vx *= 0.9; c.vz *= 0.9;
        c.turn -= dt;
        if (c.turn <= 0) {
          c.kind = 'zombie'; c.stun = 0.6; c.think = 0; c.alarm = 0; c.hunt = false; c.full = CFG.full / 2;
          c.fan = count('zombie') % 3 === 0;
          emit('turned', { c });
        }
      }

      for (const z of zs) {
        if (z.kind !== 'zombie' || z.stun > 0) continue;
        if (!z.fx && z.full <= 0 && zs.length < CFG.most) for (const k of kids) {
          if (z.kind === 'zombie' && k.kind === 'kid' && k.safe <= 0 && hyp(k.x - z.x, k.z - z.z) < CFG.touch) {
            k.kind = 'turning'; k.turn = 1.3; z.stun = 1.3; z.full = CFG.full + Math.max(0, zs.length - 10);
            emit('tag', { c: k });
            break;
          }
        }
        // 僵尸碰到玩家：僵尸变回小朋友，玩家永远不会被感染
        const p = G.players.find(p => p.y < CFG.reach && hyp(p.x - z.x, p.z - z.z) < CFG.touch);
        if (p) {
          Object.assign(z, { kind: 'kid', fx: null, safe: CFG.safe, alarm: 0, tired: 0, breath: 2, wt: 0, reach: false, target: null });
          G.saved++; join(z, p);
          emit('cure', { c: z });
        }
      }
      // 小朋友碰到你：变成帮手
      for (const p of G.players) if (p.y < CFG.reach) for (const k of kids) if (k.kind === 'kid' && !k.team && hyp(p.x - k.x, p.z - k.z) < CFG.touch) { join(k, p); emit('join', { c: k }); }

      updateBalls(dt); updatePins(dt); updateAir(dt);

      G.zombies = count('zombie');
      G.kidsLeft = count('kid') + count('turning');
      if (!G.horde && G.zombies >= CFG.horde) { G.horde = true; emit('horde', {}); }
      // 场上没有僵尸，也没有僵尸会再来：大家都得救了
      G.allSaved = G.chars.every(c => c.kind === 'kid' || c.kind === 'player');
      if (G.time <= 0 || G.allSaved) { G.over = 'win'; emit('win', {}); }
    };
    // 加入的那台设备只算自己怎么走，别的都听开房间的（见 sync.js）
    G.move = (dt, input) => updatePlayer(G.player, input, dt);
    // 有人不玩了：他的帮手跟着剩下的那个人
    G.leave = function (i) {
      const p = G.players[i], q = G.players[1 - i];
      if (!p || !q) return;
      G.players = [q]; G.me = 0; G.chars.splice(G.chars.indexOf(p), 1);
      for (const c of p.pals) { c.slot = -1; q.pals.push(c); }
      for (const c of G.chars) { if (c.team) c.boss = 0; if (c.target === p) c.target = null; }
    };
    return G;
  }
  const IDLE = { x: 0, z: 0, fly: false, shoot: false };

  // 自动玩家：开始画面的演示和测试都用它。在几个能停的地方之间飞，看到僵尸就打
  function bot(G) {
    const p = G.player, STOPS = MAP.STOPS;
    const [x, z, h] = STOPS[Math.floor(G.t / 8) % STOPS.length], dx = x - p.x, dz = z - p.z, d = hyp(dx, dz);
    // 地图大，远的地方飞过去；前面有东西挡着也飞过去
    const wall = d > 0.5 && BLOCK.some(o => p.y < o.h + 0.3 && near(o, p.x, p.z, 1.6) && ahead(o, p.x, p.z, dx / d, dz / d) < Math.min(d, 1.6));
    const m = d > 0.5 ? Math.min(1, d / 2) / d : 0, need = wall ? 20 : d > 7 ? Math.max(4, h + 1.6) : d > 2 ? h + 1.6 : h + 0.4;
    const landed = (p.ground && d < 1.5 && Math.abs(p.y - h) < 0.6) || (d < 0.8 && p.y > h - 0.05);   // 到了正上方就松手，落下来歇一会儿
    const close = G.chars.some(c => c.kind === 'zombie' && hyp(c.x - p.x, c.z - p.z) < 11);
    return { x: dx * m, z: dz * m, fly: !landed && (h > 0 || d > 7 || wall) && p.y < need, shoot: close && Math.sin(G.t * 1.3) > 0.2, gun: (Math.floor(G.t / 5) + 1) % 4 };
  }

  const api = { CFG, GUNS, FIELD, SKY, MAPS, use, supportAt, createGame, bot };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
