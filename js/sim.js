// 游戏规则：谁追谁、谁变僵尸、怎么飞。这里不碰画面，方便单独调难度。
(function (root) {
  const CFG = {
    time: 150,            // 一局多少秒
    kids: 28,             // 小朋友人数
    extra: 22,            // 场上最多再多几个外来的僵尸（含第一个）
    playerSpeed: 5.2,
    flySpeed: 7,
    flyHeight: 18,        // 最高能飞多高
    reach: 1.3,           // 僵尸伸手能碰到多高
    safe: 4,              // 刚变回来的小朋友，几秒内不会又被抓
    shotRange: 17,
    zombieSlow: 1.75,     // 僵尸少的时候：慢慢走
    zombieFast: 3.2,      // 僵尸很多以后
    kidRun: 3.2,
    kidTired: 1.0,
    kidSee: 3.8,          // 僵尸多近小朋友才发现
    kidBreath: 1.1,       // 一口气能跑多久（秒，另加随机）
    fan: 0.8,             // 越小，僵尸越爱追玩家
    horde: 12,            // 这么多僵尸时，提醒“僵尸大军”
    touch: 1.0,
    palSpeed: 11,         // 帮手跟上你的最快速度
    palRange: 10          // 帮手能打多远（比你近，留一些给你打）
  };
  // 帮手围在你身边的位置：左、右、后面，一圈一圈往外站。正前面空着，镜头才看得到你
  const RING = [];
  for (const [r, n, half] of [[1.4, 5, 105], [2.5, 8, 118], [3.7, 12, 124]]) {
    const q = [];
    for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * half * Math.PI / 180; q.push([Math.sin(a) * r, -Math.cos(a) * r, Math.abs(a)]); }
    RING.push(...q.sort((a, b) => b[2] - a[2]));
  }
  // 四种枪。gap 是两枪之间隔多久（秒）
  const GUNS = [
    { id: 'star', gap: 0.28 },                              // 普通：一枪就消失
    { id: 'ice', gap: 0.4, hold: 5, area: 1.7 },            // 冰：冻住 hold 秒，旁边的一起冻；再打一枪就碎
    { id: 'bolt', gap: 0.55, hold: 0.75, jump: 5.5, more: 3 }, // 闪电：马上打中，再跳到旁边 more 个
    { id: 'fire', gap: 0.38, hold: 1.7, area: 1.25 }        // 火：烧 hold 秒，碰到别的僵尸会传过去
  ];
  const FIELD = { x0: -43, x1: 43, z0: -11, z1: 37.4 };   // 能走的范围
  const SKY = { x0: -50, x1: 50, z0: -23.4, z1: 38.2 };    // 飞起来以后能到的范围

  // 每张地图的数据在 map-*.js 里
  const MAPS = typeof module !== 'undefined' ? { school: require('./map-school.js'), sea: require('./map-sea.js') } : root.MapData;

  // 现在用哪张地图
  let MAP, OBST, PERCH, SOLID;
  function use(id) { MAP = MAPS[id]; ({ OBST, PERCH, SOLID } = MAP); }
  use('school');

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hyp = Math.hypot;

  // 从障碍物表面指向 (x,z) 的向量和距离
  function awayFrom(o, x, z) {
    let px = o.x, pz = o.z, r = o.r || 0;
    if (o.w) { px = clamp(x, o.x - o.w / 2, o.x + o.w / 2); pz = clamp(z, o.z - o.d / 2, o.z + o.d / 2); }
    let dx = x - px, dz = z - pz, d = hyp(dx, dz);
    if (d < 1e-4) { dx = x - o.x || 0.01; dz = z - o.z || 0.01; d = hyp(dx, dz); return { nx: dx / d, nz: dz / d, d: -0.5 }; }
    return { nx: dx / d, nz: dz / d, d: d - r };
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

  function createGame(rand = Math.random) {
    const G = {
      time: CFG.time, t: 0, saved: 0, kills: 0, shots: [], cool: 0, gun: 0, nextZombie: 7,
      over: null, horde: false, events: [], chars: [], player: null, team: [],
      ball: { x: 11, z: 1.5, vx: 0, vz: 0 }
    };
    const emit = (type, data) => G.events.push(Object.assign({ type }, data));

    const free = (x, z, gap) =>
      OBST.every(o => awayFrom(o, x, z).d > 0.8) && G.chars.every(c => hyp(c.x - x, c.z - z) > gap);
    const add = (kind, look, x, z) => {
      const c = { kind, look, x, z, y: 0, vx: 0, vz: 0, vy: 0, face: 0, turn: 0, stun: 0, alarm: 0,
        breath: 0.6 + rand() * 1.8, tired: 0, wx: x, wz: z, wt: 0, target: null, think: rand() * 0.4, fan: false, ground: true, airT: 0, aim: 0, aimY: 0, die: 0, safe: 0, fx: null, fxT: 0, run: 0, team: false, fire: 0, side: rand() < 0.5 ? -1 : 1 };
      G.chars.push(c);
      return c;
    };
    G.player = add('player', -1, 0, 4);
    const first = add('zombie', CFG.kids, -9, -6);
    first.fan = true;
    for (let i = 0; i < CFG.kids; i++) {
      let x, z, n = 0;
      do {
        x = FIELD.x0 + 1.5 + rand() * (FIELD.x1 - FIELD.x0 - 3);
        z = FIELD.z0 + 1.5 + rand() * (FIELD.z1 - FIELD.z0 - 3);
      } while ((!free(x, z, 2.6) || hyp(x - first.x, z - first.z) < 7) && ++n < 200);
      add('kid', i, x, z).face = rand() * 6.28;
    }

    // 等着上场的僵尸
    for (let i = 1; i < CFG.extra; i++) add('gone', CFG.kids + i, 0, -40);

    const count = k => G.chars.reduce((n, c) => n + (c.kind === k), 0);
    G.zombies = 1;
    G.kidsLeft = CFG.kids;

    function walk(c, dx, dz, speed, dt, grip = 8) {
      const l = hyp(dx, dz);
      if (l > 1e-3) { dx /= l; dz /= l; } else { dx = dz = 0; }
      // 快撞上障碍物时，沿着边绕过去
      if (l > 1e-3 && c.kind !== 'player') {
        for (const o of OBST) {
          const a = awayFrom(o, c.x, c.z);
          if (a.d < 1.3 && a.nx * dx + a.nz * dz < -0.2) {
            const side = Math.sign(-a.nz * dx + a.nx * dz) || c.side;
            dx += (-a.nz * side + a.nx * 0.4) * 1.4; dz += (a.nx * side + a.nz * 0.4) * 1.4;
          }
        }
        const m = hyp(dx, dz) || 1; dx /= m; dz /= m;
      }
      const k = 1 - Math.exp(-grip * dt);
      c.vx += (dx * speed - c.vx) * k;
      c.vz += (dz * speed - c.vz) * k;
      c.x += c.vx * dt; c.z += c.vz * dt;
      for (const o of OBST) {
        if (c.y >= o.h - 0.02) continue;
        const a = awayFrom(o, c.x, c.z);
        if (a.d < 0.45) { c.x += a.nx * (0.45 - a.d); c.z += a.nz * (0.45 - a.d); }
      }
      const lim = c.kind === 'player' && (c.y > 0 || !inField(c.x - c.vx * dt, c.z - c.vz * dt)) ? SKY : FIELD;
      if (lim === SKY) for (const o of SOLID) {
        if (c.y >= o.h - 0.02) continue;
        const a = awayFrom(o, c.x, c.z);
        if (a.d < 0) {   // 已经在楼里面：从最近的一边出来
          const ox = o.w / 2 + 0.45 - Math.abs(c.x - o.x), oz = o.d / 2 + 0.45 - Math.abs(c.z - o.z);
          if (ox < oz) c.x += Math.sign(c.x - o.x) * ox; else c.z += Math.sign(c.z - o.z) * oz;
        } else if (a.d < 0.45) { c.x += a.nx * (0.45 - a.d); c.z += a.nz * (0.45 - a.d); }
      }
      c.x = clamp(c.x, lim.x0, lim.x1); c.z = clamp(c.z, lim.z0, lim.z1);
      if (hyp(c.vx, c.vz) > 0.25 && c.aim <= 0) {
        const want = Math.atan2(c.vx, c.vz);
        const diff = Math.atan2(Math.sin(want - c.face), Math.cos(want - c.face));
        c.face += diff * (1 - Math.exp(-11 * dt));
      }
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

      let y = p.y + p.vy * dt;
      let s = supportAt(p.x, p.z, y0);
      if (!input.fly && !p.ground) {
        // 快落到能停的地方时，轻轻帮忙对准
        let near = null;
        if (m < 0.3) for (const q of PERCH) {
          const t = topAt(q, p.x);
          if (p.y < t || p.y > t + 3.5) continue;
          const hx = Math.max(0, q.w / 2 - 0.3), hz = Math.max(0, q.d / 2 - 0.3);
          const dx = clamp(p.x, q.x - hx, q.x + hx) - p.x, dz = clamp(p.z, q.z - hz, q.z + hz) - p.z, d = hyp(dx, dz);
          if (d < 1.5 && (!near || d < near.d)) near = { dx, dz, d };   // 只对准最近的那个
        }
        if (near && near.d > 0.01) { const g = Math.min(near.d, 3.5 * dt) / near.d; p.x += near.dx * g; p.z += near.dz * g; }
        // 落到操场外面了：送回操场
        if (s !== null) p.lift = false;
        else if (p.y < 5 && [...SOLID, ...OBST].some(o => p.y < o.h && awayFrom(o, p.x, p.z).d < 0.5)) p.lift = true;   // 被楼挡住了：升高一点翻过去
        if (s === null && (p.y < 5 || p.lift)) {
          const dx = clamp(p.x, FIELD.x0, FIELD.x1) - p.x, dz = clamp(p.z, FIELD.z0, FIELD.z1) - p.z, d = hyp(dx, dz) || 1, g = Math.min(d, 10 * dt);
          p.x += dx / d * g; p.z += dz / d * g;
          y = p.lift ? p.y + 6 * dt : Math.max(y, 0.5);
          if (p.lift) p.vy = 0;
        }
        s = supportAt(p.x, p.z, y0);
      }
      if (!input.fly && s !== null && y <= s + (p.ground ? 0.1 : 0)) {
        p.y = s; p.vy = 0;
        if (!p.ground) { emit(s > 0.1 ? 'perch' : 'land', { c: p }); p.ground = true; }
      } else { p.y = Math.max(0, y); p.ground = false; }
      p.airT = p.ground ? 0 : p.airT + dt;
      G.perched = p.ground && p.y > 0.1;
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
      emit('bolt', { pts });
    }

    // 开枪：自动瞄准最近的僵尸，优先打面朝的方向
    // pal 是帮手：打得近一点，尽量不和别人打同一个
    let claimed = new Set();
    function shoot(p, zs, pal) {
      const g = GUNS[G.gun], range = pal ? CFG.palRange : CFG.shotRange;
      if (!pal) claimed = new Set();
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
      if (!pal) { G.cool = g.gap; G.team.forEach((c, i) => { c.fire = 0.04 + (i % 7) * 0.03; }); }   // 你一开枪，帮手们跟着“哒哒哒”
      emit('shoot', { c: p, how: g.id, pal: !!pal });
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

    // 冻住、触电、着火的僵尸
    function updateFx(c, zs, dt) {
      c.fxT -= dt;
      if (c.fx === 'fire') {
        const cx = -c.x / 20, cz = -c.z / 10;   // 着火了到处乱跑，但别跑出操场
        walk(c, Math.sin(c.run + Math.sin(c.fxT * 5)) + cx, Math.cos(c.run + Math.sin(c.fxT * 5)) + cz, 3.4, dt, 6);
        for (const o of zs) if (o.kind === 'zombie' && !o.fx && hyp(o.x - c.x, o.z - c.z) < GUNS[3].area) affect(o, GUNS[3]);
      } else walk(c, 0, 0, 0, dt, 12);
      if (c.fxT > 0) return;
      if (c.fx === 'ice') { c.fx = null; c.think = 0; emit('thaw', { c }); } else finish(c, c.fx);
    }

    // 时间越久，从操场边上冒出来的新僵尸越多
    function reinforce(alive, dt) {
      G.nextZombie -= dt;
      if (alive === 0) G.nextZombie = Math.min(G.nextZombie, 2);
      if (G.nextZombie > 0 || alive >= 3 + G.t / 14 + G.team.length * 0.3) return;   // 帮手越多，来的僵尸也越多
      const slots = G.chars.filter(c => c.kind === 'gone' && c.die <= 0);
      if (!slots.length) return;
      const c = slots[Math.floor(rand() * slots.length)], p = G.player;
      let x, z, n = 0;
      do {
        const e = rand() * 3;
        x = e < 1 ? FIELD.x0 + 0.5 : e < 2 ? FIELD.x1 - 0.5 : FIELD.x0 + 2 + rand() * 39;
        z = e < 2 ? -9 + rand() * 20 : FIELD.z1 - 0.4;
      } while (hyp(x - p.x, z - p.z) < 8 && ++n < 30);
      Object.assign(c, { kind: 'zombie', x, z, y: 0, vx: 0, vz: 0, stun: 0.7, target: null, think: 0, reach: false, alarm: 0, fx: null, fan: rand() < 0.4 });
      G.nextZombie = Math.max(1.3, 4.5 - G.t / 40) / (1 + G.team.length * 0.07);
      emit('spawn', { c });
    }

    // 碰到你的小朋友（或刚变回来的僵尸）成为帮手
    function join(c) {
      Object.assign(c, { team: true, alarm: 0, fire: 0, ground: true, airT: 0 });
      G.team.push(c);
    }
    // 帮手跟着你：你走他走，你飞他飞，你停在高处他也停在旁边。被东西挡住就飞过去，不会卡住
    function updatePal(c, i, zs, dt) {
      const p = G.player, slot = RING[i % RING.length], low = p.y < 0.1;
      let tx = p.x + slot[0], tz = p.z + slot[1];
      if (low && inField(p.x, p.z)) { tx = clamp(tx, FIELD.x0, FIELD.x1); tz = clamp(tz, FIELD.z0, FIELD.z1); }
      // 位置在墙里或树里就往你身边收一点
      for (const o of [...OBST, ...SOLID]) for (let n = 0; n < 4 && o.h > p.y + 0.3 && awayFrom(o, tx, tz).d < 0.5; n++) { tx += (p.x - tx) * 0.4; tz += (p.z - tz) * 0.4; }
      const dx = tx - c.x, dz = tz - c.z, d = hyp(dx, dz), sp = d < 0.15 ? 0 : Math.min(CFG.palSpeed, d * 5), k = 1 - Math.exp(-10 * dt);
      c.vx += (dx / (d || 1) * sp - c.vx) * k; c.vz += (dz / (d || 1) * sp - c.vz) * k;
      c.x += c.vx * dt; c.z += c.vz * dt;
      // 比你高很多的云、屋檐不算，不然他会停在你头顶上不下来
      let floor = supportAt(c.x, c.z, Math.min(c.y, p.y + 1.2)) || 0, block = false;
      for (const o of [...OBST, ...SOLID]) {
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
      if (c.fire > 0) { c.fire -= dt; if (c.fire <= 0) shoot(c, zs, true); }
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
        const push = (v, a, b) => (v - a < 2.5 ? (2.5 - (v - a)) / 2.5 : 0) - (b - v < 2.5 ? (2.5 - (b - v)) / 2.5 : 0);
        ax += push(c.x, FIELD.x0, FIELD.x1) * 0.9; az += push(c.z, FIELD.z0, FIELD.z1) * 0.9;
        if (c.tired > 0) { c.tired -= dt; if (c.tired <= 0) c.breath = CFG.kidBreath + rand() * 1.4; }
        else { c.breath -= dt; if (c.breath <= 0) c.tired = 1.8 + rand() * 1.5; }
        walk(c, ax, az, c.tired > 0 ? CFG.kidTired : CFG.kidRun, dt);
      } else {
        c.tired = 0; c.breath = Math.min(CFG.kidBreath + 1.4, c.breath + dt * 0.4);
        c.wt -= dt;
        if (c.wt <= 0 || hyp(c.wx - c.x, c.wz - c.z) < 0.6) {
          c.wt = 2 + rand() * 4;
          c.wx = clamp(c.x + (rand() - 0.5) * 14, FIELD.x0 + 1, FIELD.x1 - 1);
          c.wz = clamp(c.z + (rand() - 0.5) * 12, FIELD.z0 + 1, FIELD.z1 - 1);
          c.idle = rand() < 0.3;
        }
        walk(c, c.wx - c.x, c.wz - c.z, c.idle ? 0 : 1.9, dt);
      }
    }

    function updateZombie(c, kids, zs, speed, dt) {
      if (c.stun > 0) { c.stun -= dt; walk(c, 0, 0, 0, dt, 5); return; }
      const p = G.player;
      c.think -= dt;
      if (c.think <= 0 || !c.target || c.target.kind === 'zombie' || c.target.kind === 'gone') {
        c.think = 0.4 + rand() * 0.3;
        let best = p, bd = hyp(p.x - c.x, p.z - c.z) * (c.fan ? CFG.fan : 1.25);
        for (const k of kids) {
          const d = hyp(k.x - c.x, k.z - c.z);
          if (k.safe <= 0 && d < bd) { bd = d; best = k; }
        }
        c.target = best;
      }
      let tx = c.target.x, tz = c.target.z;
      // 僵尸大军：一部分会提前堵到你前面
      if (c.target === p && !p.ground && c.side > 0) { tx += p.vx * 0.9; tz += p.vz * 0.9; }
      let dx = tx - c.x, dz = tz - c.z;
      const d = hyp(dx, dz) || 1;
      c.reach = c.target === p && p.y > 1 && d < 4;
      dx /= d; dz /= d;
      for (const o of zs) {
        if (o === c) continue;
        const ex = c.x - o.x, ez = c.z - o.z, e = hyp(ex, ez);
        if (e < 1.5 && e > 1e-3) { dx += ex / e * (1.5 - e) * 1.1; dz += ez / e * (1.5 - e) * 1.1; }
      }
      walk(c, dx, dz, d < 0.75 ? 0 : speed, dt, 5);
    }

    G.step = function (dt, input) {
      if (G.over) return;
      if (GUNS[input.gun]) G.gun = input.gun;
      G.t += dt;
      G.time = Math.max(0, G.time - dt);
      const p = G.player;
      const kids = G.chars.filter(c => c.kind === 'kid' && !c.team);   // 帮手不怕僵尸，僵尸也不追
      const zs = G.chars.filter(c => c.kind === 'zombie');
      const f = Math.min(1, (zs.length - 1) / 14);
      const speed = CFG.zombieSlow + (CFG.zombieFast - CFG.zombieSlow) * f * f;

      updatePlayer(p, input, dt);
      G.cool -= dt;
      if (input.shoot && G.cool <= 0) shoot(p, zs);
      G.team.forEach((c, i) => updatePal(c, i, zs, dt));
      updateShots(zs, dt);
      const awake = zs.filter(z => z.kind === 'zombie' && !z.fx);   // 冻住、着火的不会抓人，小朋友也不用躲
      for (const c of kids) updateKid(c, awake, dt);
      for (const c of zs) if (c.kind === 'zombie') { if (c.fx) updateFx(c, zs, dt); else updateZombie(c, kids, zs, speed, dt); }

      reinforce(zs.filter(z => z.kind === 'zombie').length, dt);
      for (const c of G.chars) {
        c.safe = Math.max(0, c.safe - dt);
        if (c.kind === 'gone' && c.die > 0) { c.die -= dt; c.x += c.vx * dt; c.z += c.vz * dt; }
        if (c.kind !== 'turning') continue;
        c.vx *= 0.9; c.vz *= 0.9;
        c.turn -= dt;
        if (c.turn <= 0) {
          c.kind = 'zombie'; c.stun = 0.6; c.think = 0; c.alarm = 0;
          c.fan = count('zombie') % 3 === 0;
          emit('turned', { c });
        }
      }

      for (const z of zs) {
        if (z.kind !== 'zombie' || z.stun > 0) continue;
        if (!z.fx) for (const k of kids) {
          if (z.kind === 'zombie' && k.kind === 'kid' && k.safe <= 0 && hyp(k.x - z.x, k.z - z.z) < CFG.touch) {
            k.kind = 'turning'; k.turn = 1.3; z.stun = 1.3;
            emit('tag', { c: k });
            break;
          }
        }
        // 僵尸碰到玩家：僵尸变回小朋友，玩家永远不会被感染
        if (p.y < CFG.reach && hyp(p.x - z.x, p.z - z.z) < CFG.touch) {
          Object.assign(z, { kind: 'kid', fx: null, safe: CFG.safe, alarm: 0, tired: 0, breath: 2, wt: 0, reach: false, target: null });
          G.saved++; join(z);
          emit('cure', { c: z });
        }
      }
      // 小朋友碰到你：变成帮手
      for (const k of kids) if (k.kind === 'kid' && !k.team && p.y < CFG.reach && hyp(p.x - k.x, p.z - k.z) < CFG.touch) { join(k); emit('join', { c: k }); }

      const b = G.ball;
      for (const c of G.chars) {
        const ex = b.x - c.x, ez = b.z - c.z, e = hyp(ex, ez) || 1;
        if (c.kind !== 'gone' && c.y < 0.6 && e < 0.75) {
          const kick = 3 + hyp(c.vx, c.vz) * 1.5;
          b.vx = ex / e * kick; b.vz = ez / e * kick;
          b.x = c.x + ex / e * 0.76; b.z = c.z + ez / e * 0.76;
          if (c === p) emit('kick', {});
        }
      }
      for (const o of OBST) {
        const a = awayFrom(o, b.x, b.z), into = b.vx * a.nx + b.vz * a.nz;
        if (a.d < 0.32) { b.x += a.nx * (0.32 - a.d); b.z += a.nz * (0.32 - a.d); if (into < 0) { b.vx -= 1.7 * into * a.nx; b.vz -= 1.7 * into * a.nz; } }
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      const drag = Math.exp(-0.9 * dt); b.vx *= drag; b.vz *= drag;
      if (b.x < FIELD.x0 || b.x > FIELD.x1) { b.vx *= -0.7; b.x = clamp(b.x, FIELD.x0, FIELD.x1); }
      if (b.z < FIELD.z0 || b.z > FIELD.z1) { b.vz *= -0.7; b.z = clamp(b.z, FIELD.z0, FIELD.z1); }

      G.zombies = count('zombie');
      G.kidsLeft = count('kid') + count('turning');
      if (!G.horde && G.zombies >= CFG.horde) { G.horde = true; emit('horde', {}); }
      // 场上没有僵尸，也没有僵尸会再来：大家都得救了
      G.allSaved = G.chars.every(c => c.kind === 'kid' || c.kind === 'player');
      if (G.time <= 0 || G.allSaved) { G.over = 'win'; emit('win', {}); }
    };
    return G;
  }

  // 自动玩家：开始画面的演示和测试都用它。在几个能停的地方之间飞，看到僵尸就打
  function bot(G) {
    const p = G.player, STOPS = MAP.STOPS;
    const [x, z, h] = STOPS[Math.floor(G.t / 6) % STOPS.length], dx = x - p.x, dz = z - p.z, d = hyp(dx, dz);
    const m = d > 0.5 ? Math.min(1, d / 2) / d : 0, need = d > 2 ? h + 1.6 : h + 0.4;
    const landed = p.ground && d < 1.5 && Math.abs(p.y - h) < 0.6;
    const close = G.chars.some(c => c.kind === 'zombie' && hyp(c.x - p.x, c.z - p.z) < 11);
    return { x: dx * m, z: dz * m, fly: !landed && h > 0 && p.y < need, shoot: close && Math.sin(G.t * 1.3) > 0.2, gun: (Math.floor(G.t / 5) + 1) % 4 };
  }

  const api = { CFG, GUNS, FIELD, SKY, MAPS, use, supportAt, createGame, bot };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
