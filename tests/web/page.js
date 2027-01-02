// 这一段会先放进网页里：给测试用的小工具，都在 window.T 里
(() => {
  // 时间可以调快，等倒数、等镜头的时候用
  const raf = window.requestAnimationFrame.bind(window); let last = 0, now = 0;
  window.requestAnimationFrame = f => raf(t => { if (t !== last) { now += last ? (t - last) * T.speed : t; last = t; } f(now); });
  const nextFrame = () => new Promise(r => raf(() => raf(r)));
  let cam;

  const T = window.T = {
    speed: 1,
    get g() { return zombieTag.game; },
    get info() { const p = T.g.player; return { state: zombieTag.state, map: zombieTag.map, t: T.g.t, x: p.x, y: p.y, z: p.z, ground: p.ground, kills: T.g.kills, saved: T.g.saved, team: T.g.team.length, shots: T.g.shots.length }; },

    // 场上只留玩家，和远处角落里一个不动的僵尸（一个都没有的话，马上会来新的）
    alone(x, z) {
      const g = T.g, F = Sim.FIELD; g.nextZombie = 1e9; for (const p of g.players) p.pals.length = 0; g.shots.length = 0;
      for (const c of g.chars) if (c.kind !== 'player') Object.assign(c, { kind: 'gone', die: 0, team: false, fx: null });
      T.put('zombie', x > 0 ? F.x0 + 1 : F.x1 - 1, z > (F.z0 + F.z1) / 2 ? F.z0 + 1 : F.z1 - 1);
      T.move(x, 0, z);
    },
    move(x, y, z) { Object.assign(T.g.player, { x, y, z, vx: 0, vy: 0, vz: 0, boost: 0, ground: y === 0 }); },
    put(kind, x, z) { const c = T.g.chars.find(c => c.kind === 'gone'); return Object.assign(c, { kind, die: 0, x, z, y: 0, vx: 0, vz: 0, fx: null, fxT: 0, team: false, safe: 0, full: 0, hunt: false, alarm: 0, stun: kind === 'zombie' ? 1e9 : 0 }); },
    // 所有人都出来，围着玩家：每 every 个里有一个站着的僵尸，其他都是帮手。画面最忙的时候
    crowd(every = 3) {
      const g = T.g, p = g.player, n = g.chars.length - 1;
      g.chars.filter(c => c.kind !== 'player').forEach((c, i) => {
        if (i % every) { if (!c.team) g.team.push(c); Object.assign(c, { kind: 'kid', team: true, fx: null, die: 0, x: p.x, z: p.z }); }
        else { const a = i / n * 6.283, r = 6 + i % 3 * 2, F = Sim.FIELD; Object.assign(c, { kind: 'zombie', team: false, die: 0, fx: null, stun: 1e9, y: 0, x: Math.max(F.x0, Math.min(F.x1, p.x + Math.sin(a) * r)), z: Math.max(F.z0, Math.min(F.z1, p.z + Math.cos(a) * r)) }); }
      });
      g.nextZombie = 1e9;
    },

    // 看得见的东西在屏幕的哪里
    box(s) { const e = typeof s === 'string' ? document.querySelector(s) : s, r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; },
    // 有没有跑出屏幕的，有没有叠在一起的
    layout(names) {
      const bad = [], all = names.map(n => [n, T.box(n)]).filter(q => q[1]);
      for (const [n, b] of all) if (b.l < -1 || b.t < -1 || b.r > innerWidth + 1 || b.b > innerHeight + 1) bad.push(n + ' 跑出屏幕了 ' + JSON.stringify(b));
      all.forEach(([n, a], i) => all.slice(i + 1).forEach(([m, b]) => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 4 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 4) bad.push(n + ' 和 ' + m + ' 叠在一起'); }));
      return { bad, seen: all.map(q => q[0]) };
    },
    // 玩家在屏幕的哪里，有没有被房子、树挡住，有没有被按钮盖住
    player() {
      const p = T.g.player, at = y => { const v = new THREE.Vector3(p.x, p.y + y, p.z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
      const solid = []; zombieTag.world.root.traverseVisible(o => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.material.depthWrite !== false) solid.push(o); });   // 会动的动物（一次画很多个的）挡在前面时，游戏会让它们自己消失，不算
      // 站在矮东西正后面，挪一步就出来了，没关系；左右两米半也都看不见，才算被挡住
      const hidden = [-2.5, 0, 2.5].every(x => [0.5, 1.1, 1.8].every(y => {
        const d = new THREE.Vector3(p.x + x, p.y + y, p.z).sub(cam.position);
        return new THREE.Raycaster(cam.position, d.clone().normalize(), 0, d.length() - 0.7).intersectObjects(solid, false).length > 0;
      }));
      const mid = at(1), under = ['#fly', '#shoot', '#guns', '#pad', '#me', '#count', '#clock', '#tools', '#mini'].filter(s => { const b = T.box(s); return b && mid[0] > b.l && mid[0] < b.r && mid[1] > b.t && mid[1] < b.b; });
      return { feet: at(0), head: at(2.1), hidden, under, w: innerWidth, h: innerHeight };
    },
    // 往 (x,z) 走满 1 米，看歪了多少；走不动就返回 null
    async walk1(x, z) {
      const p = T.g.player, x0 = p.x, z0 = p.z, end = performance.now() + 15000;
      while (performance.now() < end) { await nextFrame(); if ((p.x - x0) * x + (p.z - z0) * z > 1) return { side: Math.abs((p.x - x0) * z) + Math.abs((p.z - z0) * x), y: p.y }; }
      return null;
    },
    // 等 n 帧；等镜头停下来
    async frames(n) { while (n-- > 0) await nextFrame(); },
    async still() { for (let same = 0, at = new THREE.Vector3(); same < 4;) { await nextFrame(); same = at.distanceTo(cam.position) < 0.01 ? same + 1 : 0; at.copy(cam.position); } },
    async cost() { await nextFrame(); const r = zombieTag.info.render; return { calls: r.calls, tris: r.triangles }; }
  };

  // 进球时中间写什么
  T.goal = m => document.documentElement.lang === 'en' ? (m === 'sea' ? 'It’s in!' : 'Goal!') : m === 'sea' ? '进啦！' : '进球啦！';
  // 中间大字出现过什么，都记下来：字很快就消失，电脑忙的时候等着看会错过
  T.said = [];
  addEventListener('load', () => { const b = document.querySelector('#banner'); new MutationObserver(() => { if (b.classList.contains('on')) T.said.push(b.textContent); }).observe(b, { attributes: true, childList: true }); });
  // 记住游戏的镜头（它没有放到 window 上）
  addEventListener('load', () => {
    if (!window.THREE) return;
    const old = THREE.Camera.prototype.updateMatrixWorld;
    THREE.Camera.prototype.updateMatrixWorld = function (...a) { if (this.isPerspectiveCamera) cam = this; return old.apply(this, a); };
  });
})();
