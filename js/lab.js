// 僵尸实验室：夜里的操场（lab-yard.js）、地下实验室（lab-room.js），这里把两边拼起来，再画中间的墙和 LAB 大门
(function () {
  const { Cells, as, canvas, rbox, bar, CUBE, POLE, PETAL, LEAF, FONT } = Worlds.tools;
  const M = Sim.MAPS.lab;
  const NIGHT = '#5a4a9e';   // 天和雾

  // 地上的贴画（字、线、星星、牌子）：每一半自己画一张大图，一次画完。cell 是图上的 [x, y, 宽, 高]（像素）
  function stickers(scene, size, draw) {
    const tex = canvas(size, size, draw), P = [], N = [], U = [], I = [];
    return {
      // dir：up 平放在地上，front 朝南立着。也可以给一个弧度：立着，转这么多（绕竖着的轴）
      add(cell, x, y, z, w, h = w, dir = 'up', turn = 0) {
        const k = P.length / 3, up = dir === 'up', a = typeof dir === 'number' ? dir : 0, c = Math.cos(turn), s = Math.sin(turn);
        for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
          const u = i * w / 2, v = j * h / 2;
          if (up) P.push(x + u * c - v * s, y, z - v * c - u * s); else P.push(x + u * Math.cos(a), y + v, z - u * Math.sin(a));
          N.push(up ? 0 : Math.sin(a), up ? 1 : 0, up ? 0 : Math.cos(a)); U.push((cell[0] + (i + 1) / 2 * cell[2]) / size, 1 - (cell[1] + (1 - j) / 2 * cell[3]) / size);
        }
        I.push(k, k + 2, k + 1, k, k + 3, k + 2);
      },
      done(glow = 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...(glow && { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow }) })); m.receiveShadow = true; scene.add(m); return m;
      }
    };
  }

  // 现在镜头里看得到 (x,y,z) 吗？r 是东西的大小。会动的东西看不见就不用算
  const fr = new THREE.Frustum(), vm = new THREE.Matrix4(), ball = new THREE.Sphere(); let eye = null;
  const seen = (x, y, z, r = 1) => { if (!eye) return true; ball.center.set(x, y, z); ball.radius = r; return fr.intersectsSphere(ball); };

  Worlds.lab = function () {
    const root = new THREE.Group(), b = new Cells(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const kit = { root, b, mat, M, stickers, seen }, ticks = [LabParts.yard(kit), LabParts.room(kit), gate(kit)].filter(Boolean);
    const probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); probe.frustumCulled = false; probe.onBeforeRender = (r, s, cam) => { eye = cam; }; root.add(probe);
    root.add(b.meshes(mat, true, true, Models.SUN));
    return {
      root, sky: NIGHT, fog: [NIGHT, 36, 84], hemi: ['#dcd8ff', '#a596c8', 1.95], sun: ['#f0efff', 2.6],
      tick(t, me) { if (eye) fr.setFromProjectionMatrix(vm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); for (const f of ticks) f(t, me); }
    };
  };

  // ---------- 中间的墙和 LAB 大门 ----------
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const DARK = ['#524f78', '#9592bd'], STEEL = ['#706d99', '#c2c1e2'], DEEP = '#2a2842', AMBER = '#ffc21f', BLUE = '#8fe2ff', LIME = ['#4fae18', '#b4ff3c'], IVY = ['#4f9a3c', '#6dbb45', '#3f8450', '#86cf4e', '#57a866'];
  const SLANT = new THREE.BoxGeometry(1, 1, 1); { const P = SLANT.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + P.getY(i) * 0.35); }   // 斜边的方块，警示条用
  const DROP = new THREE.CylinderGeometry(1, 0.62, 1, 7, 1, true), BEAD = new THREE.SphereGeometry(1, 7, 5);

  // 大门和墙上所有的字、标志、地上的箭头和光，都在一张图上
  const CELL = { lab: [2, 2, 640, 276], flask: [2, 284, 250, 316], spill: [262, 284, 376, 316], arrow: [660, 2, 200, 262], blue: [872, 2, 146, 146], gold: [872, 152, 146, 146], warn: [660, 300, 196, 176], side: [660, 484, 360, 150], exit: [660, 642, 360, 150], tape: [2, 612, 640, 56], dust: [2, 680, 320, 320], goo: [332, 680, 300, 220], green: [872, 304, 146, 146] };
  function paint(g) {
    const on = (c, f) => { g.save(); g.beginPath(); g.rect(...CELL[c]); g.clip(); g.translate(CELL[c][0], CELL[c][1]); g.lineJoin = g.lineCap = 'round'; f(CELL[c][2], CELL[c][3]); g.restore(); };
    const cut = (x, y, w, h, c) => { g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath(); };
    const halo = (w, h, col, a = 0.75) => { const q = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.45, `rgba(${col},${a * 0.3})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); };
    const flask = (x, y, s, col) => {
      g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = 9;
      g.beginPath(); g.moveTo(-14, -46); g.lineTo(-14, -12); g.lineTo(-42, 38); g.quadraticCurveTo(-46, 50, -32, 50); g.lineTo(32, 50); g.quadraticCurveTo(46, 50, 42, 38); g.lineTo(14, -12); g.lineTo(14, -46); g.stroke();
      g.beginPath(); g.moveTo(-22, -48); g.lineTo(22, -48); g.stroke(); g.beginPath(); g.moveTo(-25, 14); g.quadraticCurveTo(-8, 4, 2, 14); g.quadraticCurveTo(14, 22, 25, 14); g.lineTo(36, 42); g.lineTo(-36, 42); g.closePath(); g.fill();
      g.beginPath(); g.arc(3, -8, 5, 0, 7); g.fill(); g.restore();
    };
    const chev = (x, y, s, col) => { g.strokeStyle = col; g.lineWidth = s * 0.42; g.lineJoin = g.lineCap = 'miter'; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x - s * 0.4, y - s * 0.7); g.lineTo(x + s * 0.3, y); g.lineTo(x - s * 0.4, y + s * 0.7); g.stroke(); };
    const word = (t, x, y, px, col, glow) => { g.font = `900 ${px}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.shadowColor = glow; g.shadowBlur = 26; g.fillStyle = col; g.fillText(t, x, y); g.shadowBlur = 0; };
    on('lab', (w, h) => {
      g.fillStyle = '#211d33'; cut(4, 4, w - 8, h - 8, 34); g.fill(); g.shadowColor = '#ff9d1f'; g.shadowBlur = 20; g.strokeStyle = '#ffb52a'; g.lineWidth = 10; cut(20, 20, w - 40, h - 40, 30); g.stroke(); flask(142, h / 2 + 2, 1.55, '#ffc43a'); g.shadowBlur = 0;
      g.font = `900 168px ${FONT}`; const k = Math.min(1, 350 / g.measureText('LAB').width); word('LAB', 246, h / 2 + 8, 168 * k, '#ffd23f', '#ff9a1a');
    });
    on('flask', (w, h) => { g.fillStyle = '#1d3324'; cut(4, 4, w - 8, h - 8, 26); g.fill(); g.shadowColor = '#7dff2a'; g.shadowBlur = 16; g.strokeStyle = '#8ff03a'; g.lineWidth = 11; cut(14, 14, w - 28, h - 28, 22); g.stroke(); flask(w / 2, 122, 1.45, '#a8ff4a'); g.shadowBlur = 0; for (const i of [-1, 0, 1]) chev(w / 2 + i * 56 + 3, 252, 46, '#ffd23f'); });
    on('spill', (w, h) => {   // 边上慢慢变淡。不用 g.filter，有的 Safari 不认
      const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(150,240,255,0)'); q.addColorStop(0.08, 'rgba(150,240,255,.6)'); q.addColorStop(0.45, 'rgba(120,215,255,.26)'); q.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      const m = g.createLinearGradient(0, 0, w, 0); for (const [k, v] of [[0, 0], [0.16, 1], [0.84, 1], [1, 0]]) m.addColorStop(k, `rgba(0,0,0,${v})`); g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, w, h);
    });
    on('arrow', (w, h) => { g.fillStyle = '#ffc928'; g.beginPath(); for (const [x, y] of [[100, 12], [190, 118], [134, 118], [134, 250], [66, 250], [66, 118], [10, 118]]) g.lineTo(x, y); g.fill(); });
    on('blue', (w, h) => halo(w, h, '110,215,255')); on('gold', (w, h) => halo(w, h, '255,190,60')); on('green', (w, h) => halo(w, h, '150,255,70'));
    on('warn', (w, h) => { g.fillStyle = '#ffc928'; g.strokeStyle = '#2a2438'; g.lineWidth = 12; g.beginPath(); g.moveTo(w / 2, 16); g.lineTo(w - 14, h - 16); g.lineTo(14, h - 16); g.closePath(); g.lineWidth = 24; g.strokeStyle = '#ffc928'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#2a2438'; g.stroke(); g.fill(); g.fillStyle = '#2a2438'; g.beginPath(); g.roundRect(w / 2 - 10, 62, 20, 52, 9); g.fill(); g.beginPath(); g.arc(w / 2, 134, 11, 0, 7); g.fill(); });
    on('side', (w, h) => { g.fillStyle = '#211d33'; cut(4, 4, w - 8, h - 8, 22); g.fill(); g.strokeStyle = '#ffb52a'; g.lineWidth = 8; cut(13, 13, w - 26, h - 26, 18); g.stroke(); word('LAB', 34, h / 2 + 5, 82, '#ffd23f', '#ff9a1a'); for (const i of [0, 1]) chev(w - 92 + i * 44, h / 2, 46, '#a8ff4a'); });
    on('exit', (w, h) => {   // 回操场：箭头和小房子，不用认字
      g.fillStyle = '#123a34'; cut(4, 4, w - 8, h - 8, 22); g.fill(); g.strokeStyle = '#5ff0b0'; g.lineWidth = 8; cut(13, 13, w - 26, h - 26, 18); g.stroke(); g.save(); g.translate(w, 0); g.scale(-1, 1); for (const i of [0, 1, 2]) chev(w - 148 + i * 44, h / 2, 46, '#ffd23f'); g.restore();
      g.fillStyle = '#d8fff0'; g.fillRect(220, 72, 92, 52); g.beginPath(); g.moveTo(204, 76); g.lineTo(266, 26); g.lineTo(328, 76); g.fill(); g.fillStyle = '#123a34'; g.fillRect(256, 90, 22, 34);
    });
    on('tape', (w, h) => { g.fillStyle = '#ffc928'; g.fillRect(0, 0, w, h); g.fillStyle = '#2e2a44'; for (let x = -60; x < w; x += 80) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, h); g.lineTo(x + 40 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
    on('dust', (w, h) => { halo(w, h, '40,30,66', 0.6); g.strokeStyle = 'rgba(34,26,58,.75)'; for (let i = 0; i < 9; i++) { let a = i * 0.7, x = w / 2, y = h / 2; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { a += rnd() - 0.5; x += Math.cos(a) * 32; y += Math.sin(a) * 32; g.lineTo(x, y); } g.stroke(); } });
    on('goo', (w, h) => { for (const [col, d, k] of [['#55b81c', 0, 1], ['#93ee34', -5, 0.86], ['#d2ff86', -14, 0.16]]) { g.fillStyle = col; for (const [x, y, r] of [[0, 0, 70], [-62, 12, 46], [66, -8, 50], [20, 42, 40], [-112, 22, 20], [122, 18, 18], [-20, -46, 36]]) { g.beginPath(); g.ellipse(w / 2 + x + (k < 0.5 ? -r * 0.3 : 0), h / 2 + y + d, r * k, r * 0.78 * k, 0, 0, 7); g.fill(); } } });
  }

  function gate({ root, b, seen }) {
    const S = stickers(root, 1024, paint), tips = [], lamps = [], arch = new Models.Batch();   // arch：门框单独一个网格，你走到它后面时会变透明
    const put = (c, ...rest) => S.add(CELL[c], ...rest);
    // 一条往下滴的粘液；tips 记住每条的尖，tick 里让它滴下一滴
    const drip = (x, y, z, len, r, to = b) => {
      to.add(DROP, [LIME[0], LIME[1]], [x, y - len / 2, z], [0, rnd() * 6, 0], [r, len, r], 1.25); to.add(BEAD, LIME[1], [x, y - len, z], [0, 0, 0], [r * 0.82, r * 1.15, r * 0.82], 1.2);
      to.add(BEAD, '#f4ffd8', [x - r * 0.3, y - len + r * 0.3, z + r * 0.62], [0, 0, 0], [r * 0.18, r * 0.34, r * 0.12], 1.5); if (len > 0.9) tips.push([x, y - len - r, z]);
    };
    // 从边上流下来的一摊粘液：at(k) 给出边上的点，n 条长短不一
    const ooze = (at, y, n, len, r = 0.16, to = b) => { for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, [x, z] = at(k); to.add(BEAD, LIME[1], [x, y - 0.05, z], [0, rnd() * 3, 0], [r * 2.1, r * 0.75, r * 2.1], 1.15); drip(x, y - 0.03, z, len * (0.3 + 0.7 * Math.sin(k * 3.14) * (i % 2 ? 0.55 : 1)), r * (0.8 + rnd() * 0.5), to); } };

    // ---------- 墙：西边是长着藤的石头，东边是实验室的铁板和管子，顶上是平的能站 ----------
    const H = 3.4;
    function wall(x, z0, z1) {
      const l = z1 - z0, zm = (z0 + z1) / 2, n = Math.round(l / 1.9), s = l / n;
      b.add(CUBE, ['#2f2c48', '#4a4668'], [x, H / 2 - 0.08, zm], [0, 0, 0], [1.76, H - 0.16, l - 0.1]);
      for (let r = 0; r < 3; r++) for (let i = 0; i < n + r % 2; i++) {   // 石头一层一层错开
        const a = Math.max(0, r % 2 ? i - 0.5 : i) * s, e = Math.min(l, (r % 2 ? i + 0.5 : i + 1) * s), k = pick([['#5b567f', '#8781ae'], ['#66608c', '#948eba'], ['#544f76', '#7b75a2']]);
        b.add(r ? rbox(0.5, 1, 1, 0.07) : CUBE, k, [x - 0.75, 0.52 + r * 1.03, z0 + (a + e) / 2], [0, 0, 0], r ? [1, 1, e - a - 0.05] : [0.5, 1, e - a - 0.07]);
      }
      for (let i = 0; i < n; i++) {
        const z = z0 + (i + 0.5) * s, top = [['#5c577d', '#8580a8'], ['#635e86', '#8f8ab2']][i % 2];
        b.add(rbox(1.06, 0.3, 1, 0.05), top, [x - 0.47, H - 0.15, z], [0, 0, 0], [1, 1, s - 0.05]); b.add(CUBE, ['#3c4a70', i % 2 ? '#6c80ac' : '#7389b6'], [x + 0.53, H - 0.13, z], [0, 0, 0], [0.9, 0.26, s - 0.04]);
        b.add(CUBE, ['#33405f', '#5f7199'], [x + 0.9, 1.5, z], [0, 0, 0], [0.16, 2.5, s - 0.12]); b.add(CUBE, '#2a3350', [x + 0.97, 0.16, z], [0, 0, 0], [0.06, 0.32, s]);
        if (i % 3 === 1) { b.add(CUBE, '#232a44', [x + 1, 1.9, z], [0, 0, 0], [0.1, 0.34, 1.2]); b.add(CUBE, pick(['#7dffb0', '#8fe2ff']), [x + 1.04, 1.9, z], [0, 0, 0], [0.08, 0.18, 1], 1.9); b.add(CUBE, BLUE, [x + 0.53, H - 0.005, z], [0, 0, 0], [0.16, 0.03, 0.7], 1.8); }
        if (i % 3 === 2) for (let k = 0; k < 4; k++) b.add(CUBE, '#232a44', [x + 0.99, 0.9 + k * 0.2, z], [0, 0, 0], [0.04, 0.09, 1]);
      }
      // 高处的两根管子，走路碰不到
      for (const [dy, r, c] of [[2.75, 0.13, ['#5a78b4', '#9ec0f0']], [3.06, 0.09, LIME]]) { b.add(POLE, c, [x + 1.06, dy, zm], [Math.PI / 2, 0, 0], [r, l - 0.5, r], c === LIME ? 1.3 : 1); for (let z = z0 + 1.2; z < z1 - 0.4; z += 3.1) b.add(POLE, '#39456a', [x + 1.06, dy, z], [Math.PI / 2, 0, 0], [r * 1.45, 0.24, r * 1.45]); }
    }
    // 藤：从墙头挂下来，一丛长一丛短
    function ivy(x, z0, z1, thick = 1) {
      for (let z = z0; z < z1; z += 0.19 / thick) {
        const k = 0.5 + 0.5 * Math.sin(z * 1.15 + x) * Math.cos(z * 0.43 + 1), len = k * k * 2.9 + 0.15;
        for (let y = 0; y < len; y += 0.24) if (rnd() > y / len * 0.45) b.add(PETAL, pick(IVY), [x - 1.02 - rnd() * 0.1, H - 0.05 - y, z + (rnd() - 0.5) * 0.35], [rnd() * 0.6 - 0.3, rnd() * 6, 0.9 + rnd() * 0.5], [0.24, 0.1, 0.17]);
        if (k > 0.35) for (let i = 0; i < 2; i++) b.add(PETAL, pick(IVY), [x - 1 + rnd() * rnd() * 0.8, H, z + rnd() * 0.3], [0, rnd() * 6, 0], [0.24, 0.07, 0.17]);
      }
    }
    for (const o of M.OBST) if (o.type === 'wall') { const n = o.x < 10 ? -15 : o.z - o.d / 2; wall(o.x, n, o.z + o.d / 2); as(1, () => ivy(o.x, n + 0.3, o.z + o.d / 2 - 0.5)); }   // 第一段一直接到后面够不着的那块
    for (const [x, z, n, len] of [[13.5, 4.6, 5, 1.9], [13.5, 13.4, 4, 1.4], [13.5, 19.6, 4, 2.1], [13.5, 34, 5, 1.8], [6, -9.6, 3, 1.1]]) ooze(k => [x - 0.04, z + (k - 0.5) * n * 0.36], H, n, len);

    // ---------- 南边的大洞：断口参差不齐，碎石头都是平平的 ----------
    for (const [z, d] of [[22, 1], [29, -1]]) {   // 北边那头镜头看不到，只做上面两层
      for (let i = 0; i < 15; i++) { if (d < 0 && i % 5 < 3) continue; const y = 0.3 + (i % 5) * 0.63, x = 13.85 + Math.floor(i / 5) * 0.65, out = 0.04 + rnd() * (y > 2.2 ? 0.34 : 0.14); b.add(rbox(0.62, 0.58, 0.5, 0.06), pick([['#4b4769', '#6d6890'], ['#a0563c', '#d68255'], ['#5a557a', '#857fa8'], ['#b0633f', '#e0935f']]), [x, y, z + d * (out - 0.25)], [0, (rnd() - 0.5) * 0.24, (rnd() - 0.5) * 0.16]); }
      for (const [dx, y] of [[-0.62, 3.05], [0.5, 3.1]]) { bar(b, [14.5 + dx, y, z], [14.5 + dx, y + 0.06, z + d * 0.55], 0.045, '#d08a4a'); bar(b, [14.5 + dx, y + 0.06, z + d * 0.55], [14.5 + dx + 0.14, y - 0.24, z + d * 0.85], 0.045, '#d08a4a'); }   // 弯掉的钢筋，比头高
      as(1, () => { for (let i = 0; i < 26; i++) { const r = 0.09 + rnd() * 0.17; b.add(LEAF, pick(['#6d6890', '#857fa8', '#c97650', '#565177']), [14.5 + (rnd() - 0.5) * 3.6, 0.03, z + d * (0.15 + rnd() * rnd() * 1.9)], [0, rnd() * 6, 0], [r * 1.3, 0.07, r]); } });
    }
    put('dust', 14.5, 0.045, 23.4, 5.2, 4.4); put('dust', 14.5, 0.045, 27.9, 5.2, 4.4, 'up', 2); put('spill', 12.4, 0.05, 25.5, 6.4, 5.6, 'up', -Math.PI / 2);
    for (const x of [11.9, 14.4, 16.9]) put('arrow', x, 0.06, 25.5, 1.25, 1.64, 'up', -Math.PI / 2);
    for (const x of [13.35, 15.65]) put('tape', x, 0.055, 25.5, 5.6, 0.34, 'up', Math.PI / 2);
    b.add(rbox(1.66, 1.5, 0.1, 0.04), STEEL, [14.5, 1.85, 22.3]); put('gold', 14.5, 1.85, 22.36, 2.6, 2.6, 'front'); put('warn', 14.5, 1.85, 22.37, 1.42, 1.28, 'front');
    { const a = -0.3, x = 12.55, y = 2.95, z = 21.3; bar(b, [13.6, y, 21.5], [x, y, z - 0.06], 0.07, '#565478'); b.add(rbox(2.16, 0.96, 0.14, 0.05), STEEL, [x, y, z], [0, a, 0]); put('side', x + Math.sin(a) * 0.09, y, z + Math.cos(a) * 0.09, 2, 0.83, a); }

    // ---------- LAB 大门。u 沿着门从左到右，y 高，v 朝操场那一面 ----------
    const D = M.GATE, A = Math.atan2(-(D.z1 - D.z0), D.x1 - D.x0), C = Math.cos(A), N = Math.sin(A), cx = (D.x0 + D.x1) / 2, cz = (D.z0 + D.z1) / 2, T = D.top, O = D.clear;
    const at = (u, v) => [cx + u * C + v * N, cz - u * N + v * C], yaw = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, A, 0)), eu = new THREE.Euler();
    const add = (geo, col, [u, y, v], rot = [0, 0, 0], scale, glow) => { const [x, z] = at(u, v), e = eu.setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)).premultiply(yaw)); arch.add(geo, col, [x, y, z], [e.x, e.y, e.z], scale, glow); };
    const sign = (c, u, y, v, w, h) => { const [x, z] = at(u, v); put(c, x, y, z, w, h, A); }, floor = (c, u, v, w, h, y = 0.05, turn = 0) => { const [x, z] = at(u, v); put(c, x, y, z, w, h, 'up', A + turn); };
    const slab = (pts, d, e = 0.1, hole) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); if (hole) s.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1 }); g.translate(0, 0, e - d / 2); return g; };
    const L = 4.9, K = 3.2, low = 2.5, up = 3.05;   // 门洞：竖边在 ±L，从 up 开始斜着收到 ±K
    // 两个脚：就是墙头那一块，方方正正，和碰撞一样大。再往上才是斜着的门框
    for (const [x, z] of [[D.x0, D.z0 - 1], [D.x1, D.z1 + 1]]) { b.add(rbox(2.2, low + 0.5, 2.2, 0.14), DARK, [x, (low + 0.5) / 2, z]); b.add(rbox(2.28, 0.5, 2.28, 0.1), STEEL, [x, 0.25, z]); b.add(rbox(2.3, 0.3, 2.3, 0.1), STEEL, [x, low - 0.05, z]); }
    const OUT = [[-6.35, low], [-6.35, 5.35], [-5.1, T - 0.1], [5.1, T - 0.1], [6.35, 5.35], [6.35, low]], IN = [[L, low], [L, up], [K, O], [-K, O], [-L, up], [-L, low]];
    add(slab([...OUT, ...IN], 2.1, 0.14), DARK, [0, 0, 0], [0, 0, 0], 1, 1.2);
    // 前后两面各有一圈亮一点的厚边
    const off = 0.36, rim = slab([...OUT, [6.35 - off, low], [6.35 - off, 5.35 - off * 0.4], [5.1 - off * 0.4, T - 0.1 - off], [-5.1 + off * 0.4, T - 0.1 - off], [-6.35 + off, 5.35 - off * 0.4], [-6.35 + off, low]], 0.3, 0.08);
    for (const s of [1, -1]) add(rim, STEEL, [0, 0, s * 1.08]);
    add(rbox(10.3, 0.3, 2.5, 0.08), ['#6b6990', '#8f8db4'], [0, T - 0.15, 0]);
    for (let i = 0; i < 5; i++) add(rbox(1.8, 0.08, 1.5, 0.03), i % 2 ? '#7c7aa2' : '#86a0c8', [-4 + i * 2, T - 0.035, -0.1]);
    for (const s of [-1, 1]) { const [x, z] = at(s * 2.55, 1.02); put('tape', x, T + 0.012, z, 5, 0.28, 'up', A); }
    // 门洞边上一段黄一段黑，黄的会亮
    const path = [[-L, 0.55], [-L, up], [-K, O], [K, O], [L, up], [L, 0.55]];
    for (let i = 1; i < 4; i++) {
      const [x0, y0] = path[i], [x1, y1] = path[i + 1], l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.round(l / 0.56), s = l / n;
      for (let k = 0; k < n; k++) { const t = (k + 0.5) * s, o = 0.24; add(SLANT, k % 2 ? DEEP : AMBER, [x0 + Math.cos(a) * t - Math.sin(a) * o, y0 + Math.sin(a) * t + Math.cos(a) * o, 1.1], [0, 0, a], [s * 0.94, 0.38, 0.28], k % 2 ? 1 : 2.5); }
    }
    for (let k = 0; k < 4; k++) {   // 两个脚上接着往下
      const c = k % 2 ? DEEP : AMBER, e = k % 2 ? 1 : 2.3, y = 0.8 + k * 0.48; b.add(SLANT, c, [D.x0 + 0.78, y, D.z0 + 0.1], [0, 0, Math.PI / 2], [0.44, 0.42, 0.12], e); b.add(SLANT, c, [D.x1 - 1.1, y, D.z1 + 0.32], [Math.PI / 2, 0, Math.PI / 2], [0.44, 0.42, 0.12], e);
    }
    b.add(rbox(1.02, 1.3, 0.1, 0.05), STEEL, [D.x0 - 0.2, 1.5, D.z0 + 0.1]); put('warn', D.x0 - 0.2, 1.55, D.z0 + 0.16, 0.86, 0.78, 'front');
    // 蓝色的灯：牌子两边各一个，斜边和脚上也有
    const lamp = (u, y, a, w = 1.15) => { add(rbox(w + 0.24, 0.46, 0.2, 0.08), DEEP, [u, y, 1.16], [0, 0, a]); add(rbox(w, 0.24, 0.2, 0.08), ['#5fd0ff', '#d6f6ff'], [u, y, 1.24], [0, 0, a], 1, 1.8); sign('blue', u, y, 1.36, 2.3, 1.7); };
    const SU = -1.75, SY = 5.66;   // 牌子偏左一点，开局的画面里右上角有按钮
    lamp(1.95, 6.02, 0, 1.3); lamp(-5.55, 4.35, 1.2); lamp(5.55, 4.35, -1.2);
    for (const u of [-4.55, 4.55]) { add(rbox(0.5, 0.9, 0.12, 0.04), STEEL, [u, 5.1, 1.06], [0, 0, u < 0 ? -0.72 : 0.72]); for (let i = 0; i < 3; i++) add(CUBE, DEEP, [u + (i - 1) * 0.02, 5.1 + (i - 1) * 0.22, 1.13], [0, 0, u < 0 ? -0.72 : 0.72], [0.36, 0.07, 0.03]); }
    // 大牌子
    const cutBox = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
    add(slab(cutBox(2.5, 1.14, 0.34), 0.5, 0.1), STEEL, [SU, SY, 1.34]); sign('lab', SU, SY, 1.6, 4.64, 2); sign('gold', SU, SY, 1.63, 6.2, 3.6);
    for (const s of [-1, 1]) for (const t of [-1, 1]) add(BEAD, '#d6d5ee', [SU + s * 2.25, SY + t * 0.88, 1.58], [0, 0, 0], 0.07);
    // 粘液从门顶流下来
    ooze(k => at(3.95 + (k - 0.5) * 1.7, 1.3), T, 5, 2.1, 0.2, arch); ooze(k => at(-4.55 + (k - 0.5) * 0.9, 1.3), T, 3, 1.1, 0.17, arch);
    { const [x, z] = at(4, 0.6); arch.add(BEAD, LIME, [x, T - 0.03, z], [0, A, 0], [1.1, 0.07, 0.75], 1.15); const [p, q] = at(4.15, 1.9); put('goo', p, 0.06, q, 1.6, 1.2); }
    // 左边墙上的绿牌子，挂得比头高
    { const a = -0.42, x = 4.5, y = 3.32, z = -8.1, k = [Math.sin(a), Math.cos(a)]; for (const d of [0.6, -0.6]) bar(b, [6.1, y + d, z - 0.1], [x, y + d, z - 0.06], 0.06, '#565478'); b.add(slab(cutBox(0.88, 1.08, 0.2), 0.2, 0.05), ['#3a7a2a', '#8fe04a'], [x, y, z], [0, a, 0]); put('flask', x + k[0] * 0.12, y, z + k[1] * 0.12, 1.56, 1.96, a); put('green', x + k[0] * 0.14, y, z + k[1] * 0.14, 3, 3.2, a); ooze(t => [x + (t - 0.75) * 0.9 + k[0] * 0.1, z + k[1] * 0.1 - (t - 0.75) * 0.3], y + 1.06, 3, 0.5, 0.09); }
    // 里面那边：回操场的牌子
    { const a = 0.5, x = 16.25, y = 2.75, z = 0.9; bar(b, [15.4, y, 0.4], [x, y, z - 0.06], 0.07, '#565478'); b.add(rbox(2.16, 0.96, 0.14, 0.05), STEEL, [x, y, z], [0, a, 0]); put('exit', x + Math.sin(a) * 0.09, y, z + Math.cos(a) * 0.09, 2, 0.83, a); }
    // 地上：照出来的光、往里走的箭头
    floor('spill', 0, 3.3, 9.6, 6.4); for (const v of [4.3, 1.9, -1.1]) floor('arrow', 0, v, 1.5, 1.97, 0.06);
    floor('tape', -2.1, 0.45, 4.2, 0.36, 0.055); floor('tape', 2.1, 0.45, 4.2, 0.36, 0.055);

    const see = { value: 1 }, steel = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }), frame = new THREE.Mesh(arch.geometry(), steel), signs = S.done(0.85);
    frame.castShadow = frame.receiveShadow = true; frame.renderOrder = -1; signs.renderOrder = 1; root.add(frame);
    signs.material.onBeforeCompile = s => {   // 门上的牌子和灯光跟着一起变透明，地上的不变
      s.uniforms.see = see; s.vertexShader = 'varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUp = step(3.0, position.y) * step(position.z, 1.0);');
      s.fragmentShader = 'uniform float see; varying float vUp;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= mix(1.0, see, vUp);\n#include <opaque_fragment>');
    };
    signs.material.customProgramCacheKey = () => 'labsigns';
    // 从镜头到你的这条线，是不是正好穿过门框上面那一截
    const hides = me => {
      const side = (x, z) => (x - cx) * N + (z - cz) * C - 1, p = side(eye.position.x, eye.position.z), q = side(me.x, me.z); if (p < 0 || q > 0) return false;
      const k = p / (p - q), x = eye.position.x + (me.x - eye.position.x) * k, z = eye.position.z + (me.z - eye.position.z) * k, y = eye.position.y + (me.y + 1.1 - eye.position.y) * k;
      return y > 3.2 && y < T + 0.9 && Math.abs((x - cx) * C - (z - cz) * N) < 6.6;
    };

    // ---------- 会动的：地上两排小灯一个接一个往里亮；粘液往下滴 ----------
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) lamps.push([...at(s * 2.9, 5 - i * 1.15), i]);
    for (const z of [23.1, 27.9]) for (let i = 0; i < 5; i++) lamps.push([11.2 + i * 1.5, z, i]);
    const o = new THREE.Object3D(), col = new THREE.Color(), many = (geo, m, n) => { const q = new THREE.InstancedMesh(geo, m, n); q.frustumCulled = false; root.add(q); return q; };
    const dots = many(new THREE.CylinderGeometry(0.15, 0.2, 0.05, 10), new THREE.MeshBasicMaterial(), lamps.length), drops = many(BEAD, new THREE.MeshLambertMaterial({ color: '#a6f534', emissive: '#4f9a14' }), tips.length);
    lamps.forEach(([x, z], i) => { o.position.set(x, 0.03, z); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); dots.setColorAt(i, col.set('#ffd23f')); });
    let last = 0;
    return (t, me) => {
      see.value += ((me && eye && hides(me) ? 0.2 : 1) - see.value) * Math.min(1, Math.max(0, t - last) * 7); last = t; steel.opacity = see.value; steel.depthWrite = see.value > 0.98;   // 透明的时候不挡后面的贴画和脚下的圈
     
      dots.visible = seen(11, 0, -3, 7) || seen(14, 0, 25.5, 5);
      if (dots.visible) { lamps.forEach(([, , k], i) => { const p = Math.max(0, 1 - ((t * 1.6 - k * 0.22) % 1.6 + 1.6) % 1.6 * 1.3); dots.setColorAt(i, col.setRGB(1 + p * 0.3, 0.5 + p * 0.5, 0.04 + p * 0.7)); }); dots.instanceColor.needsUpdate = true; }
      let n = 0;
      tips.forEach(([x, y, z], i) => {
        const p = (t * 0.45 + i * 0.37) % 1.5; if (!seen(x, y / 2, z, 2)) return;
        const fall = Math.max(0, p - 0.5), h = y - fall * fall * 16, s = Math.min(1, p * 2) * 0.11, flat = h < 0.05;   // 先鼓起来，再掉，落地摊开
        const k = flat ? Math.max(0, 1 - (fall - Math.sqrt(y / 16)) * 3) : 1; if (!k) return;
        o.position.set(x, Math.max(0.05, h), z); o.scale.set(flat ? 0.3 * k : s, flat ? 0.03 : s * 1.4, flat ? 0.3 * k : s); o.updateMatrix(); drops.setMatrixAt(n++, o.matrix);
      });
      drops.count = n; drops.visible = n > 0; drops.instanceMatrix.needsUpdate = true;
    };
  }
})();
