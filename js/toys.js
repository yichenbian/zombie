// 能玩的东西长什么样：球、蹦床、球瓶、气球（海底是泡泡）。规则在 sim.js 的“玩具”那一段，摆在哪里在 map-*.js 的 TOYS
// 一样的东西一次画很多个，镜头外面的不画
(function () {
  const { Batch, G, rbox, rimMat, bubbleMat } = Models, { canvas } = Worlds.tools;
  const lam = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const stripes = list => canvas(256, 128, (g, w, h) => {
    list.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / list.length, 0, w / list.length + 1, h); });
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
  });
  const SKIN = {
    football: () => canvas(256, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3040';
      for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i + (r % 2) / 2) * w / 5 + 12, 16 + r * 32, 9, 0, 7); g.fill(); }
    }),
    basket: () => canvas(256, 128, (g, w, h) => {
      g.fillStyle = '#f5832e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5a2a14'; g.lineWidth = 5;
      for (const x of [0, 0.25, 0.5, 0.75, 1]) { g.beginPath(); g.moveTo(x * w, 0); g.lineTo(x * w, h); g.stroke(); }
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
      for (const x of [0.125, 0.625]) { g.beginPath(); g.ellipse(x * w, h / 2, w * 0.07, h * 0.36, 0, 0, 7); g.stroke(); }
    }),
    beach: () => stripes(['#ff5a6e', '#ffffff', '#ffd93c', '#ffffff', '#4ac0ff', '#ffffff']),
    party: () => stripes(['#ff5a6e', '#ffb02e', '#ffe84a', '#5fd65a', '#3fa9ff', '#a56bff']),
    // 南瓜：一瓣一瓣的，前后各一张笑脸，滚到哪都看得见
    pumpkin: () => canvas(512, 256, (g, w, h) => {
      for (let i = 0; i < 10; i++) { const q = g.createLinearGradient(i * w / 10, 0, (i + 1) * w / 10, 0); q.addColorStop(0, '#d9620f'); q.addColorStop(0.5, '#ff9a2e'); q.addColorStop(1, '#d9620f'); g.fillStyle = q; g.fillRect(i * w / 10, 0, w / 10 + 1, h); }
      g.fillStyle = '#5a9a2e'; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(i * w / 10, 0); g.lineTo((i + 1) * w / 10, 0); g.lineTo((i + 0.5) * w / 10, 46); g.fill(); } g.fillRect(0, 0, w, 22);
      for (const x of [w * 0.25, w * 0.75]) {
        g.fillStyle = '#fff06a'; g.strokeStyle = '#8a3a08'; g.lineWidth = 5; g.lineJoin = 'round';
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 12, 112); g.lineTo(x + s * 46, 112); g.lineTo(x + s * 30, 76); g.closePath(); g.stroke(); g.fill(); }
        g.beginPath(); g.moveTo(x - 7, 130); g.lineTo(x + 7, 130); g.lineTo(x, 118); g.closePath(); g.stroke(); g.fill();
        g.beginPath(); g.moveTo(x - 54, 138); g.quadraticCurveTo(x, 212, x + 54, 138); g.quadraticCurveTo(x, 166, x - 54, 138); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = '#e8741a'; g.fillRect(x - 22, 148, 13, 13); g.fillRect(x + 9, 149, 13, 13); g.fillRect(x - 6, 172, 13, 12);
      }
    }),
    candy: () => stripes(['#ff8fc4', '#ffffff', '#7fe8e0', '#ffffff', '#c79bff', '#ffffff'])
  };
  const WEAR = {
    school: { soccer: 'football', hoop: 'basket', big: 'party', pin: ['#ffffff', '#ef3b4a'], mat: ['#274b92', '#3f7be0'], rim: ['#ffd23c', '#ff6a4c'], star: '#ffe45a' },
    sea: { soccer: 'beach', hoop: null, big: 'candy', pin: ['#fff3d6', '#9a5cf0'], mat: ['#d8489a', '#ff9ad0'], rim: ['#ffe28a', '#4fd6c4'], star: '#fff3a0' },
    lab: { soccer: 'football', hoop: 'basket', big: 'pumpkin', pin: ['#e9fff0', '#8f4ae8'], mat: ['#3c9a1c', '#9df03a'], rim: ['#6fd424', '#b4ff4a'], star: null }
  };
  const GHOST = ['#ffffff', '#c9ffb8', '#dcc8ff'];   // 实验室的气球是小幽灵
  const PARTY = ['#ff4f6d', '#ffb02e', '#3fa9ff', '#5fce5a', '#b06bff', '#ff86c0', '#ffe23d'];

  function make(map) {
    const D = Sim.MAPS[map].TOYS, W = WEAR[map], sea = map === 'sea', lab = map === 'lab', root = new THREE.Group(), o = new THREE.Object3D(), axis = new THREE.Vector3();
    const many = (geo, mat, n, shadow) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!shadow; m.count = 1; root.add(m); return m; };   // 先画一个，开始前编译好，玩的时候不卡
    const done = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; };

    const balls = D.BALLS.map(b => {
      const big = b.kind === 'big', skin = W[b.kind], mat = skin ? new THREE.MeshLambertMaterial({ map: SKIN[skin]() }) : rimMat('#ffc4ec', 0.9);
      const geo = skin ? new THREE.SphereGeometry(b.r, big ? 22 : 16, big ? 15 : 11) : new Batch().add(G.sph, ['#e9d8ff', '#ffffff'], [0, 0, 0], [0, 0, 0], b.r, 1.1).geometry();   // 珍珠
      if (lab && big) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 - 0.07 * Math.pow(Math.abs(Math.cos(Math.atan2(P.getZ(i), P.getX(i)) * 5)), 3) * Math.hypot(P.getX(i), P.getZ(i)) / b.r; P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k); } geo.computeVertexNormals(); Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: mat.map, emissiveIntensity: 0.3 }); }
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; root.add(m); return m;
    });

    // 蹦床：中间的布会被踩下去再弹起来，边上一圈不动
    const frame = new Batch(), mat = new Batch();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283, s = Math.sin(a) * 1.5, c = Math.cos(a) * 1.5;
      if (lab) frame.add(G.sphS, W.rim[i % 2], [s * (1 + i % 3 * 0.03), 0.1, c * (1 + i % 3 * 0.03)], [0, a, 0], [0.46, 0.2 + i % 3 * 0.03, 0.3 + i % 2 * 0.06], 1.15);   // 一圈鼓鼓的粘液
      else if (sea) frame.add(G.sphS, W.rim[i % 2], [s, 0.12, c], [0, 0, 0], [0.3, 0.26, 0.3]); else frame.add(rbox(0.72, 0.2, 0.34, 0.08), W.rim[i % 2], [s, 0.13, c], [0, a, 0]);
    }
    mat.add(new THREE.CylinderGeometry(1, 1, 1, 24), W.mat, [0, 0, 0], [0, 0, 0], [1.38, 0.1, 1.38]);
    if (lab) {   // 果冻上的笑脸
      const flat = [-Math.PI / 2, 0, 0], ink = '#1f4a1a';
      mat.add(new THREE.CircleGeometry(1.14, 24), '#c2ff62', [0, 0.056, 0], flat, 1, 1.1);
      for (const s of [-1, 1]) { mat.add(new THREE.CircleGeometry(0.17, 12), ink, [s * 0.4, 0.062, -0.24], flat, [1, 1.3, 1]); mat.add(new THREE.CircleGeometry(0.06, 8), '#ffffff', [s * 0.4 - 0.05, 0.066, -0.33], flat); mat.add(new THREE.CircleGeometry(0.13, 10), '#ff9fc0', [s * 0.72, 0.062, 0.08], flat, [1, 0.7, 1]); }
      mat.add(new THREE.RingGeometry(0.34, 0.44, 14, 1, Math.PI * 1.12, Math.PI * 0.76), ink, [0, 0.062, -0.02], flat);
      for (const [x, z, r] of [[-0.75, -0.6, 0.11], [0.62, -0.78, 0.15], [0.3, 0.86, 0.09], [-0.5, 0.78, 0.13]]) mat.add(G.sphS, '#eaffb0', [x, 0.05, z], [0, 0, 0], [r, r * 0.5, r], 1.15);
    } else mat.add(new THREE.RingGeometry(0.85, 1.02, 24), '#ffffff', [0, 0.06, 0], [-Math.PI / 2, 0, 0]);
    if (!lab) for (let i = 0; i < 2; i++) mat.add(new THREE.CircleGeometry(0.62, 3), W.star, [0, 0.062 + i * 0.004, 0], [-Math.PI / 2, 0, Math.PI / 2 + i * Math.PI]);   // 两个三角形拼的星星
    const frames = many(frame.geometry(), lam(), D.PADS.length), mats = many(mat.geometry(), lam(), D.PADS.length), dip = D.PADS.map(() => 0), sink = D.PADS.map(() => 0);

    // 球瓶
    const V2 = p => new THREE.Vector2(...p), DOT = new THREE.SphereGeometry(1, 7, 5), pin = new Batch();
    if (lab) {   // 试管：下面是绿药水，上面是紫盖子，中间一张小脸
      pin.add(new THREE.LatheGeometry([[0, 0], [0.13, 0.02], [0.2, 0.16], [0.2, 0.5]].map(V2), 10), ['#4fc21c', '#a8f53c'], [0, 0, 0], [0, 0, 0], 1, 1.15);
      pin.add(new THREE.LatheGeometry([[0.2, 0.5], [0.2, 0.84], [0.235, 0.86], [0.235, 0.91], [0, 0.91]].map(V2), 10), ['#cdeee6', W.pin[0]]); pin.add(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 9), [W.pin[1], '#b98aff'], [0, 0.98, 0]);
      for (const s of [-1, 1]) { pin.add(DOT, '#20304a', [s * 0.075, 0.64, 0.185], [0, 0, 0], [0.036, 0.055, 0.02]); pin.add(DOT, '#ff9fc0', [s * 0.135, 0.56, 0.145], [0, s * 0.7, 0], [0.034, 0.022, 0.015]); }
      pin.add(new THREE.TorusGeometry(0.04, 0.012, 3, 6, Math.PI), '#20304a', [0, 0.57, 0.2], [0, 0, Math.PI]); pin.add(DOT, '#ffffff', [-0.13, 0.4, 0.15], [0, 0, 0], [0.022, 0.1, 0.016], 1.3);
    } else {
    pin.add(new THREE.LatheGeometry([[0, 0], [0.13, 0.01], [0.2, 0.28], [0.17, 0.5], [0.085, 0.72]].map(V2), 9), W.pin[0]);
    pin.add(new THREE.LatheGeometry([[0.085, 0.72], [0.1, 0.8]].map(V2), 9), W.pin[1]); pin.add(new THREE.LatheGeometry([[0.1, 0.8], [0.125, 0.92], [0.08, 1.03], [0, 1.06]].map(V2), 9), W.pin[0]);
    pin.add(new THREE.CylinderGeometry(0.205, 0.215, 0.1, 9, 1, true), W.pin[1], [0, 0.33, 0]);
    }
    const pins = many(pin.geometry(), lam(), 10, true), tip = Array.from({ length: 10 }, () => ({ k: 0, v: 0, a: 0, down: false }));

    // 气球；海底是里面有星星的大泡泡；实验室是小幽灵
    const skinB = new Batch(), inside = new Batch();
    if (sea) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; inside.add(G.cone, ['#ffffff', '#ffffff'], [Math.sin(a) * 0.23, Math.cos(a) * 0.23, 0], [0, 0, -a], [0.18, 0.46, 0.11]); }
    else if (lab) {
      const body = new THREE.LatheGeometry([[0, -0.36], [0.4, -0.42], [0.55, -0.66], [0.52, -0.2], [0.5, 0.12], [0.43, 0.38], [0.27, 0.58], [0, 0.66]].map(V2), 20), P = body.attributes.position;
      for (let i = 0; i < P.count; i++) if (P.getY(i) < -0.6) P.setY(i, -0.6 + 0.11 * Math.cos(Math.atan2(P.getX(i), P.getZ(i)) * 5));   // 波浪裙边
      body.computeVertexNormals(); inside.add(body, ['#cfcbe6', '#ffffff'], [0, 0, 0], [0, 0, 0], 1, 1.12);
      for (const s of [-1, 1]) {
        inside.add(DOT, '#2a2444', [s * 0.17, 0.2, 0.44], [0, 0, 0], [0.075, 0.115, 0.05]); inside.add(DOT, '#ffffff', [s * 0.17 - 0.025, 0.25, 0.485], [0, 0, 0], 0.028, 1.4); inside.add(DOT, '#ff9ec4', [s * 0.31, 0.05, 0.4], [0, s * 0.6, 0], [0.07, 0.045, 0.03]);
        inside.add(DOT, '#f4f2ff', [s * 0.56, -0.02, 0.1], [0, 0, -s * 0.7], [0.1, 0.19, 0.1], 1.1);
      }
      inside.add(DOT, '#6a3a6a', [0, 0.03, 0.47], [0, 0, 0], [0.055, 0.07, 0.03]);
    } else {
      inside.add(new THREE.SphereGeometry(1, 12, 9), ['#d8d8d8', '#ffffff'], [0, 0, 0], [0, 0, 0], [0.52, 0.64, 0.52]); inside.add(G.cone, '#d0d0d0', [0, -0.68, 0], [0, 0, 0], [0.1, 0.12, 0.1]);
      inside.add(new THREE.CylinderGeometry(1, 1, 1, 3, 1, true), '#ffffff', [0, -1.3, 0], [0, 0, 0.04], [0.012, 1.2, 0.012]); inside.add(G.sphS, '#ffffff', [-0.2, 0.28, 0.4], [0, 0, 0], [0.09, 0.13, 0.05], 1.6);
    }
    const air = many(inside.geometry(), lab ? rimMat('#b9a8ff', 0.55) : rimMat('#ffffff', 0.35), D.AIR.length, true), shell = sea ? many(new THREE.SphereGeometry(0.72, 14, 9), bubbleMat(), D.AIR.length) : null, grow = D.AIR.map(() => 1);
    for (let i = 0; i < D.AIR.length; i++) air.setColorAt(i, new THREE.Color(PARTY[i % PARTY.length]));
    const tints = (lab ? GHOST : PARTY).map(c => new THREE.Color(sea ? '#ffd83c' : c));

    return {
      root,
      // 僵尸和小朋友走过蹦床：一蹦一蹦的。只是样子，规则里他们还在地上
      hop(c, t) {
        for (const p of D.PADS) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < p.r) return Math.abs(Math.sin(t * 5 + c.look)) * 1.1 * Math.min(1, (p.r - d) * 2); }
        return 0;
      },
      draw(game, t, dt, inView) {
        game.balls.forEach((b, i) => {
          const m = balls[i], sp = Math.hypot(b.vx, b.vz); m.visible = inView(b.x, b.y + b.r, b.z, b.r + 0.8);
          m.position.set(b.x, b.y + b.r, b.z); if (sp > 0.02) m.rotateOnWorldAxis(axis.set(b.vz / sp, 0, -b.vx / sp), sp * dt / b.r);
        });

        let n = 0;
        D.PADS.forEach((p, i) => {
          let on = false; for (const c of game.chars) if (c.kind !== 'gone' && c.y < 0.9 && Math.abs(c.x - p.x) < p.r && Math.abs(c.z - p.z) < p.r) { on = true; break; }
          sink[i] += ((on ? -0.07 : 0) - dip[i]) * 260 * dt - sink[i] * Math.min(1, 7 * dt); dip[i] = Math.max(-0.09, Math.min(0.12, dip[i] + sink[i] * dt));
          if (!inView(p.x, 0.2, p.z, 2)) return;
          o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.position.set(p.x, 0, p.z); o.updateMatrix(); frames.setMatrixAt(n, o.matrix);
          o.position.y = 0.13 + dip[i]; o.updateMatrix(); mats.setMatrixAt(n++, o.matrix);
        });
        done(frames, n); done(mats, n); n = 0;

        game.pins.forEach((p, i) => {
          const q = tip[i];
          if (p.down && !q.down) {   // 往远离碰它的人（或球）的方向倒
            let d = 1e9; for (const c of [...game.chars, ...game.balls]) { if (c.kind === 'gone' || c.y > 1) continue; const e = Math.hypot(c.x - p.x, c.z - p.z); if (e < d) { d = e; q.a = Math.atan2(p.x - c.x, p.z - c.z); } }
            q.v = 3;
          }
          q.down = p.down;
          if (p.down) { q.v += 16 * dt; q.k += q.v * dt; if (q.k > 1.48) { q.k = 1.48; q.v *= -0.3; } } else { q.k *= Math.exp(-7 * dt); q.v = 0; }
          if (!inView(p.x, 0.5, p.z, 1.5)) return;
          const l = Math.min(1, q.k / 1.48); o.rotation.set(q.k, q.a, 0, 'YXZ'); o.scale.setScalar(1); if (lab) o.rotateY(-q.a); o.position.set(p.x + Math.sin(q.a) * l * 0.25, l * 0.17, p.z + Math.cos(q.a) * l * 0.25); o.updateMatrix(); pins.setMatrixAt(n++, o.matrix);
        });
        o.rotation.order = 'XYZ'; done(pins, n); n = 0;

        D.AIR.forEach(([x, y, z], i) => {
          grow[i] = game.air[i] > 0 ? 0 : Math.min(1, grow[i] + dt * 1.5);
          if (!grow[i] || !inView(x, y, z, 1.6)) return;
          o.position.set(x + Math.sin(t * 0.7 + i * 2) * 0.15, y + Math.sin(t * 1.3 + i) * 0.18, z); o.scale.setScalar(grow[i] * (1.05 + Math.sin(grow[i] * 3.14) * 0.2));
          if (shell) { o.rotation.set(0, 0, 0); o.updateMatrix(); shell.setMatrixAt(n, o.matrix); o.rotation.set(0, Math.sin(t + i) * 0.8, 0); } else o.rotation.set(0, 0, Math.sin(t * 1.1 + i) * 0.08);
          o.updateMatrix(); air.setMatrixAt(n, o.matrix); air.setColorAt(n++, tints[i % tints.length]);
        });
        done(air, n); air.instanceColor.needsUpdate = true; if (shell) done(shell, n);
      }
    };
  }
  window.Toys = { make };
})();
