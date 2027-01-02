// 僵尸实验室的西半边：夜里的操场、旧游乐场、小墓园、南瓜地，还有北边的破学校、绿月亮
(function () {
  const { Batch, G } = Models, { canvas, decal, box, bar, veil, clouds, as, CUBE, ROD, POLE, TUBE, DRUM, TIP, HOOP, GABLE, PETAL, BALL, BALL1, LEAF, FONT } = Worlds.tools;
  const MINE = o => o.x < 14, V2 = p => new THREE.Vector2(...p);
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];

  const SLIME = ['#5fc414', '#c2ff3e'], WOOD = ['#6b4450', '#a8735f'], BARK = ['#3f2c4c', '#77587a'], STONE = ['#7d7498', '#bdb4d2'], PUMP = ['#c9491a', '#ff9a34'];
  const DARK = [['#1f4246', '#4a8a52'], ['#3c7f4e', '#579a4e', '#2f6c52', '#86bd4c']], PURPLE = [['#3a2a6a', '#7a56ac'], ['#8a62c0', '#5f4498', '#a57fd6', '#704fae']];

  // ---------- 小零件 ----------
  // 小东西用面数少的形状，平板才跑得动
  const thin = {}, rbox = (w, h, d, r) => r > 0.04 ? Worlds.tools.rbox(w, h, d, r) : thin[[w, h, d]] || (thin[[w, h, d]] = new THREE.BoxGeometry(w, h, d));   // 薄板子不用圆角
  const DOT = new THREE.SphereGeometry(1, 7, 5), CAP = new THREE.SphereGeometry(1, 10, 4, 0, 6.2832, 0, Math.PI * 0.53);
  const PICKET = new THREE.BoxGeometry(1, 1, 1); { const P = PICKET.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0 && P.getX(i) < 0) P.setY(i, 0.38); }   // 一根木桩，上面斜斜地断掉
  // 从 a 到 c 一头粗一头细的棍子，树枝用
  const UP = new THREE.Vector3(0, 1, 0);
  function limb(b, a, c, r0, r1, col, n = 5) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A), l = d.length(), m = A.addScaledVector(d, 0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    b.add(new THREE.CylinderGeometry(r1, r0, l, n, 1, true), col, [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }
  function foliage(b, x, y, z, r, n = 20, tone = DARK, core = BALL1) {
    b.add(core, tone[0], [x, y, z], [0, rnd() * 6, 0], [r, r * 0.88, r]);
    const k = Math.max(1, r / 1.5);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, u = rnd() * 1.7 - 0.7, s = Math.sqrt(Math.max(0, 1 - u * u));
      b.add(PETAL, pick(tone[1]), [x + Math.sin(a) * s * r, y + u * r * 0.88, z + Math.cos(a) * s * r], [rnd() * 1.6 - 0.8 + 0.7 * s * Math.cos(a), rnd() * 6, rnd() * 1.6 - 0.8 - 0.7 * s * Math.sin(a)], [0.24 * k, 0.1 * k, 0.16 * k]);
    }
  }
  const bush = (b, x, z, r, n = 18, tone = DARK) => { foliage(b, x, r * 0.62, z, r, n, tone); foliage(b, x + r * 0.78, r * 0.44, z + 0.1, r * 0.7, n >> 1, tone); foliage(b, x - r * 0.74, r * 0.4, z + 0.15, r * 0.64, n >> 1, tone); };
  // 一丛尖尖的长叶子
  function fern(b, x, z, s, col = ['#1f4a50', '#4f9a60']) {
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd() * 0.4; b.add(PETAL, col, [x + Math.sin(a) * 0.16 * s, 0, z + Math.cos(a) * 0.16 * s], [Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55], [0.15 * s, (0.75 + rnd() * 0.35) * s, 0.15 * s]); }
  }
  function shroom(b, x, z, s, col = ['#6a2fc0', '#c78aff']) {
    as(1, () => { b.add(TUBE, '#e8dcff', [x, 0.14 * s, z], [0, 0, 0], [0.06 * s, 0.28 * s, 0.06 * s]); b.add(CAP, col, [x, 0.25 * s, z], [0, 0, 0], [0.2 * s, 0.17 * s, 0.2 * s], 1.35); });
  }
  // 往下滴的粘液：上面一滩，下面几条长短不一的
  function drip(b, x, y, z, w, l = 1, d = 0.16) {
    as(1, () => {
      const n = Math.max(2, Math.round(w / 0.36));
      b.add(BALL1, SLIME, [x, y, z], [0, 0, 0], [w * 0.56, 0.13, d + 0.06], 1.15);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * 2 - 1, h = (0.12 + rnd() ** 1.6) * l * (1.05 - Math.abs(u) * 0.4), r = 0.07 + rnd() * 0.09, px = x + u * w * 0.46;
        b.add(ROD, SLIME, [px, y - h / 2, z + d * 0.6], [0, 0, 0], [r, h, r], 1.15); b.add(DOT, SLIME, [px, y - h, z + d * 0.6], [0, 0, 0], [r * 1.25, r * 1.6, r * 1.25], 1.2);
      }
    });
  }
  // 爬山虎：从上面垂下来
  function ivy(b, x, y, z, w, l, n) {
    as(1, () => { for (let i = 0; i < n; i++) { const u = rnd(), px = x + (rnd() - 0.5) * w * (1 - u * 0.5) + Math.sin(u * 7) * 0.12; b.add(PETAL, pick(DARK[1]), [px, y - u * l, z + rnd() * 0.06], [1.2 + rnd() * 0.5, 0, rnd() * 6], [0.17, 0.08, 0.13]); } });
  }
  function crow(b, x, y, z, a, s = 1) {
    const k = Math.sin(a), c = Math.cos(a), C = ['#1d1a38', '#4a4680'];
    as(1, () => {
      b.add(BALL1, C, [x, y + 0.3 * s, z], [-0.5, a, 0], [0.2 * s, 0.19 * s, 0.34 * s]); b.add(BALL1, C, [x + k * 0.22 * s, y + 0.58 * s, z + c * 0.22 * s], [0, 0, 0], 0.17 * s);
      b.add(TIP, ['#ff9a2e', '#ffd05a'], [x + k * 0.47 * s, y + 0.56 * s, z + c * 0.47 * s], [1.65 * c, 0, -1.65 * k], [0.07 * s, 0.24 * s, 0.07 * s]); b.add(PETAL, C[0], [x - k * 0.36 * s, y + 0.16 * s, z - c * 0.36 * s], [0.5 * c, a, 0], [0.13 * s, 0.07 * s, 0.3 * s]);
      for (const q of [-1, 1]) { b.add(DOT, '#ffffff', [x + k * 0.33 * s + c * q * 0.1 * s, y + 0.64 * s, z + c * 0.33 * s - k * q * 0.1 * s], [0, 0, 0], 0.05 * s, 1.5); b.add(ROD, '#ffb03a', [x + c * q * 0.07 * s, y + 0.07 * s, z - k * q * 0.07 * s], [0, 0, 0], [0.018 * s, 0.16 * s, 0.018 * s]); }
    });
  }

  // 南瓜：一瓣一瓣的。at 算表面上的一点，脸也贴在同一个面上，才不会陷进去
  const RIBS = 9;
  const at = (a, q) => {   // a 绕竖轴的角度（0 朝南），q 从 -1（底）到 1（顶）
    const r = Math.sqrt(Math.max(0, 1 - q * q)) ** 0.8, w = r * (0.86 + 0.14 * Math.sqrt(Math.abs(Math.cos(a * RIBS / 2))));
    return [Math.sin(a) * w, Math.sign(q) * Math.abs(q) ** 0.9 - (q > 0 ? 0.16 * Math.exp(-r * r * 9) : 0), Math.cos(a) * w];
  };
  const gourd = (na, nq) => {
    const P = [], I = [];
    for (let j = 0; j <= nq; j++) for (let i = 0; i <= na; i++) P.push(...at(Math.PI + i / na * 6.2832, -Math.cos(j / nq * Math.PI)));
    for (let j = 0; j < nq; j++) for (let i = 0; i < na; i++) { const k = j * (na + 1) + i; I.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const BIG = gourd(54, 14), GOURD = gourd(45, 10), GOURD1 = gourd(27, 7), GOURD2 = gourd(18, 5);
  function pumpkin(b, glow, x, y, z, r, h, face, turn = 0, small) {
    b.add(small ? (r < 0.3 ? GOURD2 : GOURD1) : r > 1.4 ? BIG : GOURD, PUMP, [x, y + h / 2, z], [0, turn, 0], [r, h / 2, r]);
    b.add(TUBE, ['#3f6a2e', '#9ac24a'], [x, y + h * 0.99, z - r * 0.16], [-0.35, 0, 0.25], [r * 0.12, h * 0.26, r * 0.12]);
    if (!small) { b.add(PETAL, '#579a4e', [x + r * 0.34, y + h * 0.95, z - r * 0.2], [0, 0.5, -0.25], [r * 0.45, 0.08, r * 0.3]); }
    if (face) glow.grid(face, small ? 7 : 14, small ? 5 : 9, (u, v) => { const p = at((u - 0.5) * 1.75, v * 1.3 - 0.72), c = Math.cos(turn), s = Math.sin(turn), k = 1.018; return [x + (p[0] * c + p[2] * s) * r * k, y + h / 2 + p[1] * h / 2, z + (p[2] * c - p[0] * s) * r * k]; });
  }

  // 自己发光的贴画：南瓜脸、亮着的窗、骷髅。一张图一次画完，可以贴在弯的面上
  function lamps(scene, size, draw) {
    const P = [], U = [], I = [], tex = canvas(size, size, draw);
    const grid = (c, nu, nv, f) => {
      const k = P.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); U.push((c[0] + i / nu * c[2]) / size, 1 - (c[1] + (1 - j / nv) * c[3]) / size); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = k + j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    };
    return {
      grid, flat: (c, x, y, z, w, h = w) => grid(c, 1, 1, (u, v) => [x + (u - 0.5) * w, y + (v - 0.5) * h, z]),
      tube: (c, x, y, z, r, w, h) => grid(c, 8, 1, (u, v) => { const a = (u - 0.5) * w / r; return [x + Math.sin(a) * r, y + (v - 0.5) * h, z + Math.cos(a) * r]; }),   // 贴在桶上
      done() {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
        scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })));
      }
    };
  }

  // ---------- 贴画 ----------
  const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const poly = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.closePath(); g.fill(); };
  function skull(g, x, y, r, c, hole) {
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y - r * 0.14, r * 0.88, r * 0.76, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - r * 0.5, y + r * 0.25, r, r * 0.62, r * 0.16); g.fill();
    g.fillStyle = hole; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.36, y - r * 0.06, r * 0.25, r * 0.28, 0, 0, 7); g.fill(); g.fillRect(x + s * r * 0.17 - r * 0.035, y + r * 0.58, r * 0.07, r * 0.3); }
    poly(g, [[x, y + r * 0.18], [x - r * 0.11, y + r * 0.37], [x + r * 0.11, y + r * 0.37]], hole);
  }
  const C = { star: [0, 0, 256, 256], clock: [256, 0, 256, 256], flag: [512, 0, 256, 384], tape: [0, 704, 1024, 96], school: [0, 256, 512, 160], bus: [0, 416, 512, 112], t0: [512, 384, 170, 170], t1: [682, 384, 170, 170], t2: [852, 384, 170, 170], sign: [768, 0, 256, 256], eye: [768, 256, 128, 128] };
  function paper(g) {
    disc(g, 128, 128, 122, '#ffffffcc'); disc(g, 128, 128, 106, '#6a3fc0');
    poly(g, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? 38 : 88; return [128 + Math.sin(a) * q, 128 - Math.cos(a) * q]; }), '#ffe45a');
    g.save(); g.translate(384, 128); g.lineCap = 'round'; disc(g, 0, 0, 126, '#8a4f4a'); disc(g, 0, 0, 106, '#fff8ea'); g.strokeStyle = '#3b2c44';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 6 : 13; g.beginPath(); g.moveTo(Math.sin(a) * 80, -Math.cos(a) * 80); g.lineTo(Math.sin(a) * 93, -Math.cos(a) * 93); g.stroke(); }
    g.lineWidth = 14; g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, -46); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(2, -74); g.stroke(); disc(g, 0, 0, 11, '#c0405a');
    g.strokeStyle = '#3b2c4488'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, 88); g.lineTo(38, 52); g.lineTo(52, 34); g.lineTo(30, 14); g.stroke(); g.restore();
    // 骷髅旗，下面是撕破的
    g.save(); g.translate(512, 0); poly(g, [[14, 0], [242, 0], [238, 320], [196, 290], [170, 372], [128, 322], [84, 378], [60, 296], [20, 330]], '#4b2a92'); poly(g, [[26, 0], [230, 0], [226, 296], [194, 266], [168, 346], [128, 298], [86, 352], [60, 272], [32, 304]], '#7d4fd0');
    g.fillStyle = '#9a70ea'; g.fillRect(26, 0, 22, 280); skull(g, 128, 142, 84, '#f4efff', '#3d2378'); g.restore();
    // 学校的名字，有一个字歪了
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `900 108px ${FONT}`;
    [...'SCHOOL'].forEach((t, i) => { g.save(); g.translate(50 + i * 82, 338 + (i === 4 ? 14 : 0)); g.rotate(i === 4 ? 0.3 : (i % 2 - 0.5) * 0.05); g.lineWidth = 16; g.strokeStyle = '#f6e3cf'; g.strokeText(t, 0, 0); g.fillStyle = '#a8324c'; g.fillText(t, 0, 0); g.restore(); });
    g.font = `900 78px ${FONT}`; g.fillStyle = '#3b2c44'; g.fillText('SCHOOL BUS', 256, 476);
    for (let i = -1; i < 12; i++) { poly(g, [[i * 96 + 48, 704], [i * 96 + 96, 704], [i * 96 + 48, 800], [i * 96, 800]], '#2c2440'); poly(g, [[i * 96 + 96, 704], [i * 96 + 144, 704], [i * 96 + 96, 800], [i * 96 + 48, 800]], '#ffc62e'); }
    // 墓碑上的图案：小幽灵、Zzz、骨头
    const ink = '#5d5480'; g.save(); g.translate(597, 469); g.fillStyle = '#f2eeff'; g.beginPath(); g.arc(0, -12, 46, Math.PI, 0); for (let i = 0; i < 4; i++) g.quadraticCurveTo(46 - i * 23 - 5, 66, 46 - i * 23 - 23, 46); g.closePath(); g.fill();
    for (const s of [-1, 1]) { disc(g, s * 17, -12, 8, '#3d2a66'); disc(g, s * 29, 5, 7, '#ffb0cc'); } disc(g, 0, 8, 7, '#3d2a66'); g.restore();
    g.fillStyle = ink; g.font = `900 92px ${FONT}`; g.fillText('Z', 735, 492); g.font = `900 62px ${FONT}`; g.fillText('z', 785, 458); g.font = `900 44px ${FONT}`; g.fillText('z', 818, 424);
    g.save(); g.translate(937, 469); g.rotate(-0.6); g.fillStyle = '#f2eeff'; g.beginPath(); g.roundRect(-44, -12, 88, 24, 10); g.fill(); for (const s of [-1, 1]) for (const k of [-1, 1]) disc(g, s * 47, k * 13, 17, '#f2eeff'); g.restore();
    g.save(); g.translate(768, 0); poly(g, [[16, 30], [120, 12], [240, 34], [228, 110], [246, 196], [130, 236], [18, 210], [32, 120]], '#8a5a50'); poly(g, [[28, 42], [120, 26], [226, 46], [214, 110], [230, 186], [130, 220], [32, 198], [46, 120]], '#d8a878'); skull(g, 128, 122, 66, '#4a2c44', '#d8a878'); g.restore();
  }
  const L = { jack: [0, 0, 512, 384], cute: [512, 0, 256, 192], grin: [768, 0, 256, 192], wa: [0, 384, 256, 256], wb: [256, 384, 256, 256], wc: [512, 384, 256, 256], skull: [768, 384, 256, 256], door: [0, 640, 256, 320], ghost: [256, 640, 128, 128], dim: [384, 640, 128, 128], wow: [512, 192, 256, 192], eyes: [768, 192, 256, 192] };
  function light(g) {
    // 南瓜脸：先画深色的边，再画里面的光，像刻出来的
    const cut = (x, y, w, h, shapes) => {
      g.save(); g.translate(x, y); g.scale(w, h); g.lineJoin = 'round';
      const path = s => { g.beginPath(); s.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); };
      for (const s of shapes) { path(s); g.strokeStyle = '#7a2408'; g.lineWidth = 0.055; g.stroke(); }
      const f = g.createLinearGradient(0, 0.1, 0, 0.95); f.addColorStop(0, '#ffb52a'); f.addColorStop(0.5, '#fff27a'); f.addColorStop(1, '#ffc22e');
      for (const s of shapes) { path(s); g.fillStyle = f; g.fill(); }
      g.restore();
    };
    const arc = (x, y, r, k = 1, n = 14) => Array.from({ length: n }, (_, i) => [x + Math.sin(i / n * 6.283) * r, y + Math.cos(i / n * 6.283) * r * k]);
    cut(0, 0, 512, 384, [[[0.1, 0.12], [0.42, 0.4], [0.24, 0.47], [0.13, 0.4]], [[0.9, 0.12], [0.58, 0.4], [0.76, 0.47], [0.87, 0.4]], [[0.5, 0.44], [0.55, 0.55], [0.45, 0.55]],
      [[0.06, 0.55], [0.2, 0.67], [0.25, 0.6], [0.34, 0.72], [0.42, 0.66], [0.5, 0.75], [0.58, 0.66], [0.66, 0.72], [0.75, 0.6], [0.8, 0.67], [0.94, 0.55], [0.84, 0.82], [0.72, 0.92], [0.67, 0.84], [0.58, 0.96], [0.5, 0.87], [0.42, 0.96], [0.33, 0.84], [0.28, 0.92], [0.16, 0.82]]]);
    cut(512, 0, 256, 192, [arc(0.28, 0.34, 0.1, 1.6), arc(0.72, 0.34, 0.1, 1.6), [[0.5, 0.46], [0.56, 0.58], [0.44, 0.58]], [[0.16, 0.62], [0.36, 0.72], [0.42, 0.7], [0.42, 0.8], [0.54, 0.8], [0.54, 0.72], [0.66, 0.72], [0.84, 0.62], [0.74, 0.86], [0.5, 0.96], [0.26, 0.86]]]);
    cut(768, 0, 256, 192, [[[0.16, 0.44], [0.28, 0.14], [0.42, 0.44]], [[0.58, 0.44], [0.72, 0.14], [0.84, 0.44]], [[0.1, 0.6], [0.3, 0.72], [0.36, 0.66], [0.42, 0.75], [0.5, 0.68], [0.58, 0.75], [0.64, 0.66], [0.7, 0.72], [0.9, 0.6], [0.72, 0.9], [0.5, 0.96], [0.28, 0.9]]]);
    cut(512, 192, 256, 192, [arc(0.3, 0.36, 0.11, 1.4), arc(0.7, 0.36, 0.11, 1.4), arc(0.5, 0.76, 0.12, 1.3)]);
    for (const s of [0.3, 0.7]) { g.save(); g.translate(768 + s * 256, 192 + 90); g.fillStyle = '#2c5f12'; g.beginPath(); g.ellipse(0, 0, 50, 62, 0, 0, 7); g.fill(); g.fillStyle = '#eaff7a'; g.beginPath(); g.ellipse(0, 0, 41, 53, 0, 0, 7); g.fill(); disc(g, s < 0.5 ? 9 : -9, 8, 19, '#3a2468'); disc(g, s < 0.5 ? 2 : -16, 0, 7, '#ffffff'); g.restore(); }
    // 亮着绿光的窗：里面有一池粘液。第三扇有一双眼睛
    for (let k = 0; k < 3; k++) {
      const x = k * 256, y = 384, f = g.createLinearGradient(0, y, 0, y + 256); f.addColorStop(0, '#244a66'); f.addColorStop(0.5, '#2f8a5a'); f.addColorStop(1, '#8fe62e'); g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.fillStyle = f; g.fillRect(x, y, 256, 256);
      const top = y + [150, 120, 176][k]; g.fillStyle = '#a8f53a'; g.beginPath(); g.moveTo(x, y + 256); for (let i = 0; i <= 16; i++) g.lineTo(x + i * 16, top + Math.sin(i * 0.9 + k * 2) * 16 + Math.sin(i * 2.1) * 7); g.lineTo(x + 256, y + 256); g.fill();
      g.fillStyle = '#dcff7a'; for (let i = 0; i < 9; i++) { const q = 4 + rnd() * 11; g.beginPath(); g.arc(x + rnd() * 256, top + 26 + rnd() * 90, q, 0, 7); g.fill(); }
      poly(g, [[x + 30, y], [x + 76, y], [x + 6, y + 120], [x, y + 120], [x, y + 54]], '#ffffff22');
      if (k === 2) for (const s of [-1, 1]) { disc(g, x + 128 + s * 34, y + 96, 20, '#f6ff9a'); disc(g, x + 128 + s * 34 + 5, y + 100, 9, '#24304a'); }
      g.restore();
    }
    skull(g, 896, 512, 104, '#a6f53a', '#2c2450');
    { const f = g.createLinearGradient(0, 640, 0, 960); f.addColorStop(0, '#2a3a4a'); f.addColorStop(1, '#9af03a'); g.fillStyle = f; g.beginPath(); g.roundRect(4, 644, 248, 330, [124, 124, 0, 0]); g.fill(); for (const s of [-1, 1]) { disc(g, 128 + s * 36, 770, 22, '#f2ff8a'); disc(g, 128 + s * 36, 775, 10, '#24304a'); } }
    g.fillStyle = '#3f9a6a'; g.fillRect(256, 640, 128, 128); g.fillStyle = '#f2fff0'; g.beginPath(); g.arc(320, 708, 40, Math.PI, 0); g.lineTo(360, 768); g.lineTo(280, 768); g.fill(); for (const s of [-1, 1]) disc(g, 320 + s * 15, 706, 8, '#2a2450'); disc(g, 320, 728, 8, '#2a2450');
    { const f = g.createLinearGradient(0, 640, 0, 768); f.addColorStop(0, '#2c5f6e'); f.addColorStop(1, '#7ad83a'); g.fillStyle = f; g.fillRect(384, 640, 128, 128); poly(g, [[400, 640], [440, 640], [392, 740], [384, 740], [384, 672]], '#ffffff33'); }
  }

  // ---------- 地面 ----------
  const rr = (g, x0, z0, x1, z1, r) => { g.beginPath(); g.roundRect(x0, z0, x1 - x0, z1 - z0, r); };
  // 边上弯弯曲曲的一片，用来画泥地和粘液
  function blob(g, x, z, rx, rz, col, k = 0, n = 64, wob = 0.1) {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 1 + wob * (Math.sin(a * 3 + k) + 0.7 * Math.sin(a * 5 + k * 2.3) + 0.3 * Math.sin(a * 8 + k * 1.7)); g.lineTo(x + Math.sin(a) * rx * w, z + Math.cos(a) * rz * w); }
    g.closePath(); g.fill();
  }
  function puddle(g, x, z, r, k) {
    blob(g, x, z + 0.06, r * 1.35, r * 0.85, '#4f9a1e', k, 120, 0.13); blob(g, x, z, r * 1.3, r * 0.8, '#8fe62e', k, 120, 0.13); blob(g, x - r * 0.06, z - r * 0.06, r * 1.02, r * 0.58, '#a9f542', k, 120, 0.13);
    for (const [dx, dz, q] of [[1.55, 0.5, 0.16], [-1.5, 0.62, 0.11], [1.2, -0.85, 0.1]]) { disc(g, x + dx * r, z + dz * r + 0.03, q * r + 0.03, '#4f9a1e'); disc(g, x + dx * r, z + dz * r, q * r, '#9cf03a'); }
    g.strokeStyle = '#efffb0'; g.lineWidth = r * 0.09; g.beginPath(); g.ellipse(x, z, r * 0.9, r * 0.5, 0, 3.5, 4.5); g.stroke(); disc(g, x + r * 0.45, z + r * 0.16, r * 0.1, '#e6ff9a'); disc(g, x + r * 0.22, z + r * 0.3, r * 0.06, '#e6ff9a');
  }
  function crack(g, x, z, l, a) { g.strokeStyle = '#554a72'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(x, z); for (let i = 0; i < 6; i++) { a += rnd() - 0.5; x += Math.sin(a) * l / 6; z += Math.cos(a) * l / 6; g.lineTo(x, z); if (i === 2) { g.lineTo(x + Math.cos(a) * l * 0.2, z - Math.sin(a) * l * 0.2); g.moveTo(x, z); } } g.stroke(); }
  const litter = (g, x0, z0, x1, z1, n, cols) => { for (let i = 0; i < n; i++) { g.save(); g.translate(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)); g.rotate(rnd() * 6); g.fillStyle = pick(cols); g.beginPath(); g.ellipse(0, 0, 0.16, 0.07, 0, 0, 7); g.fill(); g.restore(); } };
  const tufts = (g, x0, z0, x1, z1, n, cols) => { g.lineWidth = 0.045; for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); g.strokeStyle = pick(cols); g.beginPath(); for (const d of [-0.09, 0, 0.09]) { g.moveTo(x, z); g.lineTo(x + d, z - 0.16 - rnd() * 0.1); } g.stroke(); } };
  // 石板小路：先画底，再一块一块摆石头
  function trail(g, pts, w) {
    g.strokeStyle = '#6a5f88'; g.lineWidth = w; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke();
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), rows = Math.round(w / 0.85);
      for (let s = 0.1; s < l; s += 0.95) for (let r = 0; r < rows; r++) { g.save(); g.translate(x0 + (x1 - x0) * s / l, z0 + (z1 - z0) * s / l); g.rotate(a); g.fillStyle = `hsl(${262 + rnd() * 26} ${12 + rnd() * 8}% ${67 + rnd() * 9}%)`; g.beginPath(); g.roundRect((r % 2) * 0.4 - 0.1, -w / 2 + 0.08 + r * (w - 0.16) / rows, 0.84, (w - 0.16) / rows - 0.1, 0.17); g.fill(); g.restore(); }
    }
  }
  function ground(scene, M) {
    const flat = (pts, y, tex, m) => {
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => V2([p[0], -p[1]])))); g.rotateX(-Math.PI / 2);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / m, 1 / m);
      const q = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex })); q.position.y = y; q.receiveShadow = true; scene.add(q);
    };
    // 外面的草地
    flat([[-95, -37], [70, -37], [70, -18], [7, -18], [7, -7], [14.5, -1], [14.5, 70], [-95, 70]], -0.06, canvas(512, 512, (g, w) => {
      g.fillStyle = '#4f8480'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * w, r = 30 + rnd() * 50; for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { g.fillStyle = i % 2 ? '#58908233' : '#477a8044'; g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.7, 0, 0, 7); g.fill(); } }
      for (let i = 0; i < 1000; i++) { g.strokeStyle = pick(['#437470', '#629c80', '#588f7c', '#74ae7c']); g.lineWidth = 2; const x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 6 - 3, y - 6 - rnd() * 8); g.stroke(); }
    }), 7);
    // 操场的石板，和 LAB 大门的斜线对齐
    const yard = [[-24, -12.9], [7, -12.9], [7, -7], [14.5, -1], [14.5, 14.6], [-24, 14.6]];
    flat(yard, 0, canvas(1024, 1024, (g, w) => {
      g.fillStyle = '#7c7090'; g.fillRect(0, 0, w, w);
      for (let y = 0; y < 8; y++) {
        let x = rnd() * 60; const end = x + w, h = w / 8;
        while (x < end - 2) {
          let l = 110 + rnd() * 80; if (end - x - l < 100) l = end - x;
          const col = `hsl(${262 + rnd() * 26} ${10 + rnd() * 8}% ${67 + rnd() * 7}%)`, mark = rnd();
          for (const o of [0, -w]) {
            g.fillStyle = '#d2c9de'; g.beginPath(); g.roundRect(x + o + 3, y * h + 3, l - 6, h - 6, 10); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(x + o + 3, y * h + 6, l - 6, h - 9, 10); g.fill();
            if (mark < 0.14) { g.strokeStyle = '#5f5480'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + o + l * 0.3, y * h + 6); g.lineTo(x + o + l * 0.42, y * h + h * 0.4); g.lineTo(x + o + l * 0.34, y * h + h * 0.6); g.lineTo(x + o + l * 0.5, y * h + h - 6); g.stroke(); }
          }
          x += l;
        }
      }
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,40,100' : '240,235,255'},${rnd() * 0.1})`; const r = rnd() * 3.5; g.fillRect(rnd() * w, rnd() * w, r, r); }
    }), 9);

    const zone = (x0, z0, x1, z1, px, draw) => scene.add(decal(canvas(Math.round((x1 - x0) * px), Math.round((z1 - z0) * px), g => { g.scale(px, px); g.translate(-x0, -z0); g.lineCap = g.lineJoin = 'round'; draw(g); }), x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2));
    zone(-24, -12.9, 14.5, 14.6, 50, g => {
      g.beginPath(); yard.forEach(p => g.lineTo(...p)); g.closePath(); g.clip();
      // 红色篮球场
      const X = 1, Z = -9.4, R = 6.3, half = (r, z1 = -12) => { g.beginPath(); g.moveTo(X - r, z1); g.lineTo(X - r, Z); g.arc(X, Z, r, Math.PI, 0, true); g.lineTo(X + r, z1); };
      half(R + 0.16); g.fillStyle = '#f3e6f2'; g.fill(); half(R); g.fillStyle = '#b84f66'; g.fill();
      g.save(); half(R); g.clip(); g.fillStyle = '#cf6a74'; g.fillRect(X - 1.9, -12, 3.8, 6.9);
      for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#a33f5a55', '#d77c8255']); g.fillRect(X - R + rnd() * R * 2, -12 + rnd() * 10, 0.1, 0.1); }
      for (let i = 0; i < 5; i++) blob(g, X - 5 + i * 2.6, -4.5 - (i % 2) * 3, 0.9, 0.5, '#a5465e66', i); g.restore();
      g.strokeStyle = '#f7ecf4'; g.lineWidth = 0.15; g.strokeRect(X - 1.9, -13, 3.8, 7.9); g.beginPath(); g.arc(X, -5.1, 1.9, 0, Math.PI); g.stroke();
      g.strokeStyle = '#ffd36b'; g.lineWidth = 0.13; half(4.9); g.stroke();
      // 跳房子
      g.save(); g.translate(0.6, 11); g.rotate(0.62); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 0.8px ' + FONT; g.lineWidth = 0.12;
      [[0, 0, 1], [0, 1, 2], [-0.5, 2, 3], [0.5, 2, 4], [0, 3, 5], [-0.5, 4, 6], [0.5, 4, 7], [0, 5, 8]].forEach(([x, y, n], i) => { g.strokeStyle = g.fillStyle = ['#ffffff', '#ffe27a', '#8ff0d8', '#ffb0d8'][i % 4]; g.strokeRect((x - 0.5) * 1.28, -(y + 1) * 1.28, 1.2, 1.2); g.fillText(n, x * 1.28 - 0.04, -(y + 0.5) * 1.28); }); g.restore();
      // 球门前面的线
      g.strokeStyle = '#ffffffcc'; g.lineWidth = 0.14; g.strokeRect(-25, -7.4, 6.4, 10.8); g.strokeRect(-25, -5.6, 3, 7.2); g.beginPath(); g.arc(-18.6, -2, 1.7, -1.57, 1.57); g.stroke(); disc(g, -20.4, -2, 0.13, '#ffffff');
      for (const [x, z, l, a] of [[-10, -4, 3, 1], [-17, 11, 2.6, 2], [-3, 2.5, 2.4, 0.4], [6, 3, 2.2, 2.4], [-21, 6, 2.4, 1.2], [-8, 12, 2, 4], [11.5, 10.6, 2.2, 1]]) crack(g, x, z, l, a);
      for (const [x, z, r, k] of [[-3.6, 11.4, 1.45, 1], [-17.6, 6.4, 0.95, 3], [-10.6, -8, 1.05, 2], [-12.2, 11.9, 0.9, 6], [-20.8, -10.4, 0.8, 7], [11.6, 12.6, 0.8, 8]]) puddle(g, x, z, r, k);
      litter(g, -23.5, -11, 14, 14, 90, ['#8fbf3f', '#e0a83a', '#b0682e', '#c9d84a', '#7a56ac']);
    });
    // 旧游乐场：褪色的软垫
    zone(-44, -12.4, -23.6, 14.4, 46, g => {
      for (const [x, z, a, c, k] of [[-34, 1, 10.1, 13, 1], [-27.5, 1.5, 4.2, 9, 2]]) { blob(g, x, z, a, c, '#75607c', k, 80, 0.035); blob(g, x, z, a - 0.25, c - 0.25, '#bb9fa6', k, 80, 0.035); }
      for (let i = 0; i < 1500; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); g.fillStyle = pick(['#a88c98', '#cdb4b6', '#9a8092']); g.fillRect(-34 + Math.sin(a) * r * 9, 1 + Math.cos(a) * r * 11.5, 0.1, 0.1); }
      const ring = (x, z, r, c) => { disc(g, x, z, r + 0.16, '#d9d2f2'); disc(g, x, z, r, c); };
      ring(-36, -6.3, 3.9, '#b77fc0'); ring(-37.5, 3, 4.5, '#d08a5a'); ring(-30.5, -0.5, 2.7, '#58a39a'); ring(-30, 8, 3.2, '#5b4c96');
      // 攀爬架下面的蜘蛛网
      g.strokeStyle = '#cfc4f5'; g.lineWidth = 0.07; for (let i = 0; i < 10; i++) { const a = i * 0.6283; g.beginPath(); g.moveTo(-30, 8); g.lineTo(-30 + Math.sin(a) * 3.15, 8 + Math.cos(a) * 3.15); g.stroke(); }
      for (const r of [1.1, 1.9, 2.5, 3.1]) for (let i = 0; i < 10; i++) { const a = i * 0.6283, e = a + 0.6283, m = a + 0.314; g.beginPath(); g.moveTo(-30 + Math.sin(a) * r, 8 + Math.cos(a) * r); g.quadraticCurveTo(-30 + Math.sin(m) * r * 0.8, 8 + Math.cos(m) * r * 0.8, -30 + Math.sin(e) * r, 8 + Math.cos(e) * r); g.stroke(); }
      for (const [x, z, k] of [[-40.5, 9.6, 1], [-26.5, -7.5, 4], [-36.8, 9.4, 6]]) blob(g, x, z, 1.3, 0.9, '#a0869a', k);
      trail(g, [[-22, 4.6], [-26, 4.4], [-33, 5.6], [-34.6, 9], [-35, 15]], 1.9);
      for (const [x, z, l, a] of [[-39, -2, 2.4, 1], [-28, 3.5, 2, 4], [-33, -9.6, 2, 1]]) crack(g, x, z, l, a);
      puddle(g, -40.4, -2.2, 0.75, 3); puddle(g, -26.6, 10.9, 0.9, 5); puddle(g, -25.9, -8.2, 0.7, 2); litter(g, -43, -11, -24, 13, 50, ['#8fbf3f', '#e0a83a', '#b0682e', '#c9d84a']);
    });
    // 小墓园：月光下的草地，石板路绕着墓碑
    zone(-44, 13, -23.4, 38.4, 44, g => {
      blob(g, -33.8, 26, 10, 12.3, '#4d7f80', 2, 80, 0.03); blob(g, -33.8, 26, 9.7, 12, '#64a096', 2, 80, 0.03); tufts(g, -42.5, 15, -25, 37.5, 620, ['#4f8a86', '#7fb8a0', '#8fc79a', '#568f88']);
      trail(g, [[-35, 12], [-37, 15], [-37, 24.4], [-36.6, 29]], 1.8); trail(g, [[-22.5, 26.5], [-27, 26.5], [-31.5, 28.3], [-36.6, 29]], 2.1); disc(g, -36.5, 32, 0.1, '#64a096');
      rr(g, -39.6, 30, -33.4, 34.3, 0.6); g.fillStyle = '#857a9f'; g.fill(); rr(g, -39.4, 30.2, -33.6, 34.1, 0.5); g.fillStyle = '#a79dc0'; g.fill();
      for (const o of M.OBST) if (o.type === 'tomb') { blob(g, o.x, o.z + 1.25, 0.72, 1.1, '#6a4f62', o.x, 30, 0.05); blob(g, o.x, o.z + 1.2, 0.6, 0.95, '#8d6a78', o.x, 30, 0.05); }
      puddle(g, -41, 33.6, 0.8, 1); puddle(g, -29.6, 35, 0.95, 4); litter(g, -42, 15, -25, 37, 40, ['#e0a83a', '#b0682e', '#c9d84a']);
    });
    // 南瓜地：一垄一垄的土，中间一圈空地放大锅
    zone(-25, 14.2, 14.5, 38.4, 42, g => {
      for (const [x0, z0, x1, z1] of [[-23.4, 15.2, -8, 22.4], [-23.4, 28.8, -7.6, 37.6], [-2, 15.6, 13.4, 21.4], [-5, 30.4, 13.4, 37.6]]) {
        rr(g, x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, 1.4); g.fillStyle = '#5f4260'; g.fill(); rr(g, x0, z0, x1, z1, 1.2); g.fillStyle = '#8a6274'; g.fill(); g.save(); g.clip();
        for (let z = z0 + 0.5; z < z1; z += 1.35) { g.strokeStyle = '#a57a84'; g.lineWidth = 0.55; g.beginPath(); for (let x = x0; x <= x1; x += 0.6) g.lineTo(x, z + Math.sin(x * 1.3 + z) * 0.07); g.stroke(); }
        for (let i = 0; i < (x1 - x0) * 9; i++) { g.fillStyle = pick(['#6f4c62', '#bd939a', '#7a566a']); g.fillRect(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), 0.11, 0.08); } g.restore();
      }
      trail(g, [[-26, 26.5], [-12, 25.4], [-9, 25]], 2.3); trail(g, [[-5, 13], [-5, 21]], 2.3); trail(g, [[-1, 25], [4, 25.4], [16, 25.5]], 2.5); trail(g, [[-5, 28], [-5.6, 33], [-6.3, 39]], 1.8);
      blob(g, -5, 24.6, 6.6, 5.4, '#6a5f88', 2, 70, 0.02); blob(g, -5, 24.6, 6.35, 5.15, '#a79cc4', 2, 70, 0.02); for (let i = 0; i < 300; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); g.fillStyle = pick(['#9389b4', '#b9afd3']); disc(g, -5 + Math.sin(a) * 6 * r, 24.6 + Math.cos(a) * 4.8 * r, 0.05 + rnd() * 0.05, g.fillStyle); }
      blob(g, -5, 24, 2.3, 2.2, '#5a4a6e', 4);
      // 瓜藤
      g.strokeStyle = '#4f8a4a'; g.lineWidth = 0.13; for (const o of M.OBST) if (o.type === 'pumpkin') for (let i = 0; i < 4; i++) { const a = i * 1.6 + o.x; let x = o.x, z = o.z; g.beginPath(); g.moveTo(x, z); for (let k = 1; k < 9; k++) { x += Math.sin(a + Math.sin(k) * 0.9) * 0.36; z += Math.cos(a + Math.sin(k) * 0.9) * 0.36; g.lineTo(x, z); } g.stroke(); for (let k = 0; k < 4; k++) blob(g, x - Math.sin(a) * k * 0.5, z - Math.cos(a) * k * 0.5, 0.24, 0.18, pick(['#5f9e4c', '#7ab84c']), k); }
      puddle(g, -1.4, 28.4, 0.9, 2); puddle(g, -21.6, 23.8, 0.8, 3); litter(g, -23, 15, 13, 37, 60, ['#8fbf3f', '#e0a83a', '#b0682e', '#c9d84a']);
    });
  }

  // ---------- 天：画好的一张紫色夜空，绿色的大月亮。镜头总是往下看，所以月亮要放得低 ----------
  function sky(scene) {
    const W = 2048, H = 1152, S = 448;
    const tex = canvas(W, H, g => {
      const f = g.createLinearGradient(0, 0, 0, S); f.addColorStop(0, '#4a3aa0'); f.addColorStop(0.45, '#5b62c4'); f.addColorStop(0.72, '#6f8ad0'); f.addColorStop(1, '#5a4a9e'); g.fillStyle = f; g.fillRect(0, 0, W, S);
      for (let i = 0; i < 90; i++) disc(g, rnd() * W, rnd() * S * 0.6, 1 + rnd() * 2, '#e8f0ff');
      const puff = (x, y, s, c, hi) => { for (const [col, d] of [[c, 0], [hi, -s * 0.13]]) { for (const [dx, dy, r] of [[0, 0, 1], [1, 0.22, 0.75], [-1, 0.2, 0.8], [1.8, 0.45, 0.5], [-1.85, 0.42, 0.55], [0.5, -0.4, 0.7], [-0.55, -0.3, 0.68]]) disc(g, x + dx * s, y + dy * s + (d ? s * 0.13 : 0), (d ? 0.84 : 1) * r * s, col); } };
      for (let i = 0; i < 12; i++) puff(i * 180 + rnd() * 60, 90 + rnd() * 150, 34 + rnd() * 26, '#7f74dc', '#6a5cc4');
      for (let i = 0; i < 9; i++) puff(i * 240 + rnd() * 80, 230 + rnd() * 50, 46 + rnd() * 24, '#8d86e6', '#7468cc');
      // 远处一层一层的山和树林
      for (const [y, c, a] of [[300, '#4f4aa6', 26], [335, '#3f3c8c', 18]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, S); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * 0.006 + y) * a + Math.sin(x * 0.017 + y * 2) * a * 0.5 + (y > 320 ? -Math.abs(Math.sin(x * 0.09)) * 14 : 0)); g.lineTo(W, S); g.fill(); }
      // 月亮
      g.save(); g.translate(352, S + 352); const h = g.createRadialGradient(0, 0, 200, 0, 0, 350); h.addColorStop(0, '#b6ff6acc'); h.addColorStop(0.35, '#8fe87a66'); h.addColorStop(1, '#8fe87a00'); g.fillStyle = h; g.fillRect(-352, -352, 704, 704);
      disc(g, 0, 0, 226, '#a9f06a'); g.beginPath(); g.arc(0, 0, 226, 0, 7); g.clip(); disc(g, -22, -20, 222, '#c4fb86'); disc(g, -50, -46, 180, '#d4ff9c'); for (const [x, y, r] of [[70, -60, 46], [-90, 40, 36], [30, 90, 54], [-40, -110, 26], [130, 50, 26], [-130, -50, 20]]) { disc(g, x, y, r, '#a4ea68'); disc(g, x + r * 0.14, y + r * 0.14, r * 0.8, '#b4f278'); } g.restore();
    });
    const P = [], U = [], I = [], quad = (x0, y0, x1, y1, z, u0, v0, u1, v1) => { const k = P.length / 3; P.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); U.push(u0, v1, u1, v1, u1, v0, u0, v0); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, e = 1 - S / H + 0.002;
    quad(-88, -9, 2, 14, -46, 0, 1, 1, e); quad(2, -9, 92, 14, -46, 1, 1, 0, e);   // 右半边是左半边的镜像，接缝对得上
    quad(-7, -4.6, 11, 13.4, 0, 0, 1 - S / H - 0.004, 704 / W, 1 - (S + 704) / H); for (let k = 8; k < 12; k++) { const d = P[k * 3 + 1] - 4.4; P[k * 3 + 1] = 4.4 + d * 0.89; P[k * 3 + 2] = -46 - d * 0.45; }   // 往后仰，正对着镜头，才是圆的
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    // 天很远，平常的雾会把它全盖住：快到看不见的地方才淡掉
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogFar * 0.8, fogFar * 0.98, vFogDepth));'); };
    const m = new THREE.Mesh(g, mat); m.renderOrder = -2; scene.add(m);
  }

  // ---------- 破学校 ----------
  function plank(b, x, y, z, l, a, col = WOOD) { b.add(rbox(l, 0.34, 0.09, 0.03), col, [x, y, z], [0, 0, a]); for (const s of [-1, 1]) b.add(DOT, '#4a3448', [x + Math.cos(a) * s * (l / 2 - 0.16), y + Math.sin(a) * s * (l / 2 - 0.16), z + 0.06], [0, 0, 0], 0.045); }
  function school(b, st, glow) {
    const X = -12, Z = -17.4, WALL = ['#a88c92', '#f0d6b8'], TRIM = ['#a99cbc', '#ded3e6'], TILE = ['#6b4488', '#7d52a0', '#5d3a78', '#8a5cab'];
    b.add(CUBE, WALL, [X, 2.6, Z - 3], [0, 0, 0], [36, 5.2, 6]); b.add(CUBE, ['#6d6288', '#8d82a6'], [X, 0.5, Z - 3], [0, 0, 0], [36.3, 1, 6.3]);
    b.add(rbox(36.6, 0.42, 0.7, 0.1), TRIM, [X, 5.1, Z + 0.02]); b.add(rbox(36.6, 0.42, 0.7, 0.1), TRIM, [X, 5.1, Z - 6]);
    // 屋檐上面的瓦：有几块掉了，露出黑黑的底。顶是平的，能站
    b.add(CUBE, '#3a2a56', [X, 6.2, Z - 3.05], [0, 0, 0], [36, 2, 5.4]); b.add(CUBE, ['#6a4a8a', '#7d5c9e'], [X, 7.16, Z - 3], [0, 0, 0], [36.4, 0.18, 6.1]);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 46; i++) { if (rnd() < 0.07) continue; const x = X - 17.9 + (i + (j % 2) / 2) * 0.79; b.add(CUBE, [pick(TILE), '#9a6cb8'], [x, 5.5 + j * 0.47, Z + 0.12 - j * 0.13], [-0.34, 0, (rnd() - 0.5) * 0.08], [0.74, 0.56, 0.1]); }
    for (let i = 0; i < 30; i++) b.add(CUBE, pick(TILE), [X - 17.4 + rnd() * 34.8, 7.255, Z - 0.5 - rnd() * 5], [0, 0, 0], [0.7 + rnd() * 0.9, 0.02, 0.5]);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.add(rbox(1.56, 0.24, 0.4, 0.08), ['#8a3f68', '#c05a80'], [X + s * (7.4 + i * 1.66), 7.24 + (i === 3 ? 0.05 : 0), Z - 0.12], [0, 0, i === 3 ? 0.06 : 0]);
    b.add(rbox(1.5, 1.5, 1.1, 0.08), ['#7d7094', '#b5a9c6'], [X - 13, 7.9, Z - 5.3]); b.add(rbox(1.7, 0.2, 1.3, 0.05), '#cfc4dc', [X - 13, 8.7, Z - 5.3]);
    // 窗：绿光，有的钉了木板
    [-15.7, -11.9, -8.1, 8.1, 11.9, 15.7].forEach((dx, i) => {
      const x = X + dx, y = 2.75, w = 2.7, h = 2.5;
      b.add(rbox(w + 0.36, h + 0.36, 0.2, 0.05), ['#6a5f86', '#b9aecb'], [x, y, Z + 0.06]); glow.flat([L.wa, L.wb, L.wc, L.wb, L.wa, L.wb][i], x, y, Z + 0.17, w, h);
      for (const k of [-1, 1]) b.add(CUBE, '#57507a', [x + k * w / 6, y, Z + 0.2], [0, 0, 0], [0.09, h, 0.07]); for (const k of [-0.3, 0.45]) b.add(CUBE, '#57507a', [x, y + k, Z + 0.2], [0, 0, 0], [w, 0.09, 0.07]);
      b.add(rbox(w + 0.6, 0.18, 0.42, 0.05), TRIM, [x, y - h / 2 - 0.2, Z + 0.14]);
      if (i === 1) { plank(b, x - 0.1, y - 0.5, Z + 0.33, 3.1, 0.2); plank(b, x + 0.3, y + 0.75, Z + 0.33, 2.6, -0.1); } if (i === 4) { plank(b, x, y, Z + 0.32, 3.3, 0.62); plank(b, x, y, Z + 0.4, 3.3, -0.62); } if (i === 0) plank(b, x, y - 0.75, Z + 0.33, 3.1, -0.16);
    });
    for (const dx of [-17.7, -13.8, -10, 10, 13.8, 17.7]) b.add(rbox(0.5, 4.9, 0.3, 0.06), ['#9a8a9c', '#e6d3c8'], [X + dx, 2.5, Z + 0.08]);
    // 中间的大门
    b.add(CUBE, ['#bd9a8c', '#ffe6bc'], [X, 4.1, Z + 0.6], [0, 0, 0], [12, 8.2, 2.4]); b.add(CUBE, ['#6d6288', '#8d82a6'], [X, 0.45, Z + 0.6], [0, 0, 0], [12.2, 0.9, 2.6]);
    b.add(GABLE, ['#ffe6bc', '#ecc8a8'], [X, 8.95, Z + 0.6], [0, 0, Math.PI], [7.1, 1.7, 2.3]);
    for (const s of [-1, 1]) {
      b.add(rbox(7.6, 0.35, 3.1, 0.08), ['#8a3550', '#c94a66'], [X + s * 3.35, 9.35, Z + 0.6], [0, 0, -s * 0.385]);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { if (rnd() < 0.08) continue; const u = 0.75 + i * 1.2; b.add(CUBE, [pick(TILE), '#9a6cb8'], [X + s * (u * 0.927), 10.76 - u * 0.375 + 0.035, Z - 0.55 + j * 0.72], [0, 0, -s * 0.385], [1.14, 0.09, 0.66]); }
      b.add(rbox(1.3, 6.4, 0.5, 0.06), ['#c8a496', '#fff0cc'], [X + s * 5.4, 3.2, Z + 1.8]); b.add(rbox(1.75, 0.5, 0.8, 0.1), TRIM, [X + s * 5.4, 6.55, Z + 1.8]); b.add(rbox(1.5, 0.8, 0.62, 0.06), STONE, [X + s * 5.4, 0.4, Z + 1.84]);
      b.add(rbox(1.5, 3.1, 0.16, 0.04), ['#4f2c46', '#8a5058'], [X + s * 0.79, 2.1, Z + 1.88]); for (const k of [-1, 1]) for (const y of [2.1, 3.02]) b.add(CUBE, ['#3a5c6a', '#67a79a'], [X + s * 0.79 + k * 0.3, y, Z + 1.96], [0, 0, 0], [0.48, 0.74, 0.06]); b.add(CUBE, '#6b3d4c', [X + s * 0.79, 1.1, Z + 1.96], [0, 0, 0], [1.1, 0.7, 0.05]);
      b.add(DOT, '#ffd65a', [X + s * 0.2, 1.75, Z + 2.02], [0, 0, 0], 0.09);
      // 骷髅旗
      b.add(rbox(1.9, 0.14, 0.14, 0.05), WOOD, [X + s * 4.45, 4.5, Z + 2.16]); for (const k of [-1, 1]) b.add(BALL1, '#ffb84a', [X + s * 4.45 + k * 0.97, 4.5, Z + 2.16], [0, 0, 0], 0.13); st.add(C.flag, X + s * 4.45, 3.35, Z + 2.2, 1.55, 2.3, 'front');
    }
    b.add(rbox(3.6, 3.5, 0.2, 0.05), TRIM, [X, 2.15, Z + 1.76]);
    b.add(rbox(7.6, 0.4, 1.7, 0.08), ['#6b3a62', '#a2557e'], [X, 4.15, Z + 2.5]); b.add(rbox(7.8, 0.16, 0.2, 0.05), '#d06a88', [X, 4.27, Z + 3.34]);
    b.add(rbox(0.9, 0.2, 0.3, 0.06), '#f4ffd0', [X, 3.86, Z + 2.5], [0, 0, 0.08], 1, 1.6);
    for (let i = 0; i < 4; i++) b.add(rbox(8.6 + i * 0.7, 0.16, 1.5 + i * 0.8, 0.04), i % 2 ? '#a89ebb' : '#bfb5d0', [X, 0.55 - i * 0.15, Z + 2.5 + i * 0.35]);
    st.add(C.clock, X, 7.55, Z + 1.84, 2.3, 2.3, 'front'); st.add(C.school, X, 5.45, Z + 1.84, 5.6, 1.75, 'front');
    b.add(HOOP, '#a85a50', [X, 7.55, Z + 1.84], [0, 0, 0], [1.1, 1.1, 0.8]);
    // 粘液和爬山虎
    for (const [x, y, z, w, l] of [[-26.6, 5.3, 0.4, 2, 1.6], [-20.8, 5.3, 0.4, 1.4, 1.1], [0.9, 5.3, 0.4, 1.7, 1.5], [4.6, 5.3, 0.4, 1.1, 0.9], [-14.4, 4.37, 3.3, 1.6, 0.8], [-6.5, 6.8, 2.1, 1.3, 1.2], [-9.3, 4.37, 3.3, 0.8, 0.5]]) drip(b, x, y, Z + z, w, l);
    for (const [x, y, z, w, l, n] of [[-29.4, 5.4, 0.4, 1.3, 4.2, 46], [-23.6, 5.2, 0.4, 1.2, 2.2, 22], [-17.6, 6.9, 2.15, 1.2, 4.8, 46], [-5.9, 4.4, 2.15, 0.9, 3.9, 30], [-15.6, 8.6, 1.9, 1, 1.7, 20], [3, 5.2, 0.4, 1.1, 2.3, 20], [5.6, 5.5, 0.4, 1, 4.4, 40]]) ivy(b, x, y, Z + z, w, l, n);
    st.add(C.star, X - 10, 7.285, Z - 3, 1.9); st.add(C.star, X + 11, 7.285, Z - 3, 1.9); st.add(C.star, X, 4.375, Z + 2.55, 1.1);
  }

  // ---------- 枯树：树杈上有平平的鸟窝，能停 ----------
  function tree(b, x, z, s, i) {
    const q = (dx, y, dz) => [x + dx * s, y * s, z + dz * s], a0 = i * 1.9, T = [q(0, 0, 0), q(0.18, 1.2, 0), q(-0.12, 2.5, 0.05), q(0.06, 3.7, 0)];
    for (let k = 0; k < 3; k++) { limb(b, T[k], T[k + 1], [0.46, 0.34, 0.28][k] * s, [0.34, 0.28, 0.22][k] * s, BARK, 8); b.add(DOT, BARK[1], T[k + 1], [0, 0, 0], [0.33, 0.28, 0.22][k] * s); }
    for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257; limb(b, q(Math.sin(a) * 0.95, -0.05, Math.cos(a) * 0.95), q(Math.sin(a) * 0.16, 0.75, Math.cos(a) * 0.16), 0.08 * s, 0.24 * s, BARK); }   // 树根
    for (let k = 0; k < 4; k++) { const a = a0 + k * 1.571; limb(b, T[3], q(Math.sin(a) * 0.8, 4.98, Math.cos(a) * 0.72), 0.17 * s, 0.1 * s, BARK); }
    const grow = (p, d, l, r, n) => {
      const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; limb(b, p, e, r, r * 0.62, BARK, n > 1 ? 5 : 4);
      if (n) for (const k of [-1, 1]) grow(e, new THREE.Vector3(d[0] * 0.8 + k * 0.45 * (0.6 + rnd() * 0.5), d[1] * 0.7 + 0.3 + k * 0.25, d[2] * 0.7 + (rnd() - 0.5) * 0.9).normalize().toArray(), l * 0.72, r * 0.62, n - 1);
    };
    // 墓园里那棵只留高处的树枝，不会穿过小朋友的头
    for (const [h, side, l] of [[2.3, 1, 1.5], [2.9, -1, 1.55], [3.6, 1, 1.35], [3.7, -1, 1.2]]) if (i < 8 || h > 3) grow(q(0, h, 0), new THREE.Vector3(side, 0.35 + rnd() * 0.3, (rnd() - 0.5) * 0.9).normalize().toArray(), l * s, 0.17 * s, 2);
    b.add(DRUM, ['#5f4248', '#a47c5c'], [x, 5.06 * s, z], [0, 0, 0], [0.92 * s, 0.28 * s, 0.82 * s]); b.add(DRUM, '#c9a06a', [x, 5.19 * s, z], [0, 0, 0], [0.74 * s, 0.04, 0.66 * s]);
    as(1, () => { for (let k = 0; k < 14; k++) { const a = k * 0.449; b.add(ROD, pick(['#8a6050', '#b98a62', '#6b4a50']), [x + Math.sin(a) * 0.9 * s, (5.05 + rnd() * 0.16) * s, z + Math.cos(a) * 0.8 * s], [rnd() - 0.5, -a, 1.57 + rnd() * 0.5 - 0.25], [0.035 * s, 0.75 * s, 0.035 * s]); } });
    if (i % 3 === 0) crow(b, x + 1.9 * s, 3.95 * s, z + 0.3, -0.6, 1.15); if (i % 3 === 1) { b.add(LEAF, '#e8ff6a', [x - 0.17 * s, 2.15 * s, z + 0.3 * s], [0, 0, 0.3], [0.11 * s, 0.14 * s, 0.06], 1.7); b.add(LEAF, '#e8ff6a', [x + 0.15 * s, 2.15 * s, z + 0.3 * s], [0, 0, -0.3], [0.11 * s, 0.14 * s, 0.06], 1.7); }
    if (i % 2) drip(b, x - 0.1 * s, 2.55 * s, z + 0.24 * s, 0.55, 0.9, 0.06);
  }

  // ---------- 每一种障碍物怎么画 ----------
  const PIPE = ['#8a86b8', '#dcd8f6'], HAT = ['#3a2470', '#7a4fd0'];
  const DRAW = {
    goal(b, o) {
      const x1 = o.x + o.w / 2, x0 = o.x - o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, H = o.h, W = '#f2efff', N = '#d5cff0';
      for (const z of [z0, z1]) { bar(b, [x1, 0, z], [x1, H, z], 0.1, W); bar(b, [x1, H, z], [x0 + 0.7, H, z], 0.06, W); bar(b, [x0 + 0.7, H, z], [x0, 0, z], 0.06, W); }
      bar(b, [x1, H, z0 - 0.1], [x1, H, z1 + 0.1], 0.1, W); bar(b, [x0, 0.05, z0], [x0, 0.05, z1], 0.06, W); bar(b, [x0 + 0.7, H, z0], [x0 + 0.7, H, z1], 0.05, W);
      for (let i = 1; i < 13; i++) { const z = z0 + (z1 - z0) * i / 13; bar(b, [x0 + 0.7, H, z], [i % 5 === 2 ? x0 + 0.35 : x0, i % 5 === 2 ? H / 2 : 0, z], 0.018, N); bar(b, [x0 + 0.7, H, z], [x1, H, z], 0.018, N); }
      for (let i = 1; i < 6; i++) { const u = i / 6; bar(b, [x0 + 0.7 * u, H * u, z0], [x0 + 0.7 * u, H * u, z1], 0.018, N); for (const z of [z0, z1]) bar(b, [x0 + 0.7 * u, H * u, z], [x1, H * u, z], 0.014, N); }
      drip(b, x0 + 1, H + 0.03, z1 + 0.02, 0.9, 1, 0.08);
      for (const r of [0.35, 0.6, 0.85]) bar(b, [x1, H - r, z0], [x1 - r, H, z0], 0.014, '#ffffff');   // 蜘蛛网
    },
    hoop(b, o) {
      b.add(POLE, ['#2b3f92', '#4a6fd0'], [o.x, 1.9, o.z - 0.2], [0, 0, 0], [0.17, 3.8, 0.17]); b.add(rbox(1, 0.5, 1, 0.12), ['#2b3f92', '#4a6fd0'], [o.x, 0.25, o.z - 0.2]); b.add(rbox(0.14, 0.14, 0.9, 0.04), '#4a6fd0', [o.x, 3.7, o.z + 0.15]);
      b.add(rbox(3, 2, 0.14, 0.06), '#7f7ab8', [o.x, 4.4, o.z + 0.55]); b.add(rbox(2.76, 1.76, 0.05, 0.02), ['#cfc9f2', '#f0eeff'], [o.x, 4.4, o.z + 0.62]);
      for (const [x, y, w, h] of [[0, 4.6, 1.1, 0.08], [0, 3.8, 1.1, 0.08], [-0.55, 4.2, 0.08, 0.88], [0.55, 4.2, 0.08, 0.88]]) box(b, '#7a4fd0', o.x + x, y, o.z + 0.66, w, h, 0.04);
      b.add(G.ring, '#ff5a3a', [o.x, 3.75, o.z + 1.25], [Math.PI / 2, 0, 0], [0.5, 0.5, 0.3]);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add(ROD, '#ffffff', [o.x + Math.sin(a) * 0.41, 3.38, o.z + 1.25 + Math.cos(a) * 0.41], [Math.cos(a) * -0.22, 0, Math.sin(a) * 0.22 + (i % 2 ? 0.3 : -0.3)], [0.018, 0.75, 0.018]); }
      drip(b, o.x + 1, 5.36, o.z + 0.6, 0.9, 0.9, 0.08);
    },
    bench(b, o) {
      const { x, z } = o, c = ['#9a5a44', '#d68f5c'];
      for (const s of [-1, 1]) { b.add(rbox(0.12, 0.5, 0.7, 0.03), '#4a4670', [x + s * 1.3, 0.25, z]); b.add(rbox(0.1, 0.7, 0.1, 0.03), '#4a4670', [x + s * 1.3, 0.78, z - 0.32], [-0.18, 0, 0]); }
      for (let i = 0; i < 3; i++) b.add(rbox(3.2, 0.09, 0.21, 0.03), c, [x, 0.53, z - 0.24 + i * 0.25]);
      for (let i = 0; i < 2; i++) b.add(rbox(3.2, 0.22, 0.08, 0.03), c, [x, 0.8 + i * 0.27, z - 0.36 - i * 0.05], [-0.18, 0, i && x < -10 ? 0.07 : 0]);
      drip(b, x + 1, 1.16, z - 0.36, 0.7, 0.5, 0.07);
    },
    planter(b, o) {
      const { x, z, r } = o;
      b.add(DRUM, ['#6a6088', '#b3a9c9'], [x, 0.32, z], [0, 0, 0], [r, 0.64, r]); b.add(HOOP, '#cfc5e0', [x, 0.64, z], [Math.PI / 2, 0, 0], [r * 0.94, r * 0.94, 1]); b.add(DRUM, '#4f3a55', [x, 0.63, z], [0, 0, 0], [r * 0.9, 0.08, r * 0.9]);
      foliage(b, x, 0.82, z, 0.72, 34, DARK, BALL); foliage(b, x + 0.75, 0.78, z + 0.3, 0.5, 18, PURPLE); foliage(b, x - 0.7, 0.76, z + 0.35, 0.52, 18, PURPLE); foliage(b, x - 0.2, 0.74, z + 0.85, 0.36, 12);
      as(1, () => { for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, d = 1.32, s = 0.8 + (i % 3) * 0.3; b.add(TUBE, '#efe6ff', [x + Math.sin(a) * d, 0.78, z + Math.cos(a) * d], [0, 0, 0], [0.06 * s, 0.3 * s, 0.06 * s]); b.add(CAP, i % 2 ? ['#d0409a', '#ff9ade'] : ['#2fa8a0', '#9affe0'], [x + Math.sin(a) * d, 0.8 + 0.1 * s, z + Math.cos(a) * d], [0, 0, 0], [0.2 * s, 0.17 * s, 0.2 * s], 1.35); } });
      drip(b, x + 0.3, 0.66, z + r * 0.94, 1.2, 0.5, 0.1);
    },
    jack(b, o, st, glow) {
      pumpkin(b, glow, o.x, 0, o.z, o.r * 1.04, o.h * 1.04, L.jack); st.add(C.star, o.x, o.h + 0.03, o.z + 0.15, 0.7);
      for (const s of [-1, 1]) { b.add(PETAL, '#579a4e', [o.x + s * 1.5, 0.05, o.z + 0.9], [0, s, 0], [0.5, 0.2, 0.36]); b.add(PETAL, '#86bd4c', [o.x + s * 1.2, 0.05, o.z + 1.3], [0, s * 2, 0], [0.4, 0.16, 0.3]); }
    },
    bin(b, o, st, glow) {
      const { x, z, r } = o, c = ['#3a3468', '#6f68a8'];
      b.add(new THREE.CylinderGeometry(r, r * 0.86, 1.4, 20), c, [x, 0.7, z]); for (const y of [0.18, 0.72]) b.add(HOOP, '#8a83c4', [x, y, z], [Math.PI / 2, 0, 0], [r * (0.88 + y * 0.08), r * (0.88 + y * 0.08), 0.5]);
      b.add(HOOP, '#a8a2dc', [x, 1.4, z], [Math.PI / 2, 0, 0], [r, r, 1]); b.add(DRUM, '#7a5548', [x, 1.4, z], [0, 0, 0], [r * 0.92, 0.1, r * 0.92]); b.add(BALL1, ['#6b4844', '#9a7058'], [x, 1.38, z], [0, 0, 0], [r * 0.72, 0.17, r * 0.72]);
      glow.tube(L.skull, x, 0.74, z, r * 1.0, 0.95, 0.95); drip(b, x + 0.55, 1.45, z + 0.58, 0.6, 0.6, 0.06);
    },
    slimebarrel(b, o, st, glow) {
      const { x, z, r } = o; b.add(DRUM, ['#4fae1e', '#9cec3a'], [x, 0.62, z], [0, 0, 0], [r, 1.2, r], 1.1); b.add(DRUM, ['#3a3468', '#5a5290'], [x, 0.6, z], [0, 0, 0], [r * 1.02, 0.66, r * 1.02]); for (const y of [0.1, 0.27, 0.93, 1.16]) b.add(HOOP, '#d8ff8a', [x, y, z], [Math.PI / 2, 0, 0], [r, r, 0.5]);
      b.add(DRUM, '#d2ff5a', [x, 1.2, z], [0, 0, 0], [r * 0.9, 0.08, r * 0.9], 1.4); b.add(BALL1, SLIME, [x - 0.15, 1.24, z], [0, 0, 0], [0.3, 0.14, 0.3], 1.3); drip(b, x + 0.1, 1.24, z + r * 0.9, 0.9, 0.5, 0.08); glow.tube(C.skullD, x, 0.58, z, r * 1.03, 0.62, 0.62);
    },
    barrier(b, o, st) {
      const { x, z } = o;
      for (const s of [-1, 1]) { for (const k of [-1, 1]) b.add(rbox(0.13, 1.06, 0.1, 0.03), WOOD, [x + s * 1.08, 0.5, z + k * 0.13], [-k * 0.2, 0, 0]); b.add(DRUM, '#6a3f2e', [x + s * 1.08, 1.03, z], [0, 0, 0], [0.1, 0.06, 0.1]); b.add(BALL1, ['#ff8a1e', '#ffe05a'], [x + s * 1.08, 1.14, z], [0, 0, 0], 0.12, 1.7); }
      b.add(rbox(2.6, 0.38, 0.1, 0.03), '#ffc62e', [x, 0.78, z + 0.16]); st.add(C.tape, x, 0.78, z + 0.22, 2.58, 0.36, 'front'); b.add(rbox(2.4, 0.16, 0.08, 0.03), WOOD, [x, 0.34, z + 0.2], [0, 0, 0.05]);
    },
    swing(b, o) {   // 秋千板会动，在 moving 里画
      for (const s of [-1, 1]) { const x = o.x + s * 2.95; for (const k of [-1, 1]) bar(b, [x + s * 0.05, 0, o.z + k * 0.85], [x, 2.5, o.z], 0.11, ['#5a36a8', '#a57fe8'], POLE); bar(b, [x, 1.1, o.z - 0.48], [x, 1.1, o.z + 0.48], 0.06, '#ffb84a'); pumpkin(b, null, x + s * 0.1, 2.5, o.z, 0.24, 0.36, null, 0, true); }
      b.add(rbox(6.3, 0.2, 0.24, 0.08), ['#3a2470', '#8a5cd8'], [o.x, 2.45, o.z]); for (const r of [0.35, 0.65, 0.95]) bar(b, [o.x + 2.85, 2.4 - r, o.z], [o.x + 2.9 - r, 2.4, o.z], 0.016, '#ffffff');
      ivy(b, o.x - 2.9, 2.4, o.z + 0.1, 0.5, 1.6, 12);
    },
    webdome(b, o, st) {   // 蜘蛛网攀爬架
      const at = (i, j) => { const a = (i + (j % 2) / 2) / 8 * 6.283, e = [0, 0.48, 0.9][j], r = Math.cos(e) * o.r; return [o.x + Math.sin(a) * r, Math.sin(e) / Math.sin(1.05) * o.h * 0.98, o.z + Math.cos(a) * r]; };
      const mid = (p, q, k = 0.5) => p.map((v, i) => v + (q[i] - v) * k);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) {
        const p = at(i, j); if (j) { bar(b, p, at(i + 1, j), 0.055, '#f0ecff'); b.add(BALL1, SLIME, p, [0, 0, 0], 0.11, 1.2); }
        if (j < 2) for (const k of [0, -1]) bar(b, p, at(i + (j % 2) + k, j + 1), 0.055, ['#6a44b8', '#b48cf0']);
        if (j < 2) { const u = at(i + (j % 2), j + 1), w = at(i + (j % 2) - 1, j + 1); for (const k of [0.35, 0.7]) bar(b, mid(p, u, k), mid(p, w, k), 0.02, '#ffffff'); }
      }
      b.add(DRUM, ['#3a2470', '#8a5cd8'], [o.x, o.h - 0.05, o.z], [0, 0, 0], [0.95, 0.18, 0.95]); for (let i = 0; i < 8; i++) { const p = at(i, 2); bar(b, p, [o.x + (p[0] - o.x) * 0.6, o.h - 0.05, o.z + (p[2] - o.z) * 0.6], 0.055, '#b48cf0'); }
      st.add(C.star, o.x, o.h + 0.06, o.z, 1.2);
      // 一只大眼睛的小蜘蛛
      const x = o.x + 0.75, y = 1.02, z = o.z + 1.72; as(1, () => { b.add(BALL1, ['#2a1f4a', '#5a4690'], [x, y, z], [0, 0, 0], [0.27, 0.24, 0.2]); for (const s of [-1, 1]) { b.add(DOT, '#ffffff', [x + s * 0.1, y + 0.05, z + 0.17], [0, 0, 0], [0.09, 0.1, 0.05], 1.4); b.add(DOT, '#2a1f4a', [x + s * 0.09, y + 0.04, z + 0.215], [0, 0, 0], 0.04); for (let i = 0; i < 4; i++) { const k = [x + s * 0.42, y + 0.28 - i * 0.16, z]; bar(b, [x + s * 0.18, y, z], k, 0.022, '#3a2c62'); bar(b, k, [x + s * 0.52, y + 0.06 - i * 0.18, z + 0.03], 0.02, '#3a2c62'); } } });
    },
    fort(b, o, st, glow) {   // 闹鬼的小城堡：两座塔有眼睛，中间是大嘴
      const z1 = o.z + o.d / 2 - 0.12, z0 = o.z - o.d / 2 + 0.12;
      for (const s of [-1, 1]) {
        const x = o.x + s * 2.2;
        b.add(rbox(2.6, 0.2, 2.6, 0.06), ['#4a2f8a', '#8a5cd8'], [x, o.h - 0.1, o.z]);
        for (const i of [-1, 1]) for (const z of [z0, z1]) { b.add(POLE, ['#4a3058', '#8a6488'], [x + i * 1.17, 1.5, z], [0, 0, 0], [0.12, 3, 0.12]); b.add(G.cone, HAT, [x + i * 1.17, 3.25, z], [0, 0, 0], [0.25, 0.6, 0.25]); b.add(DRUM, HAT[1], [x + i * 1.17, 2.98, z], [0, 0, 0], [0.3, 0.05, 0.3]); }
        for (const i of [0, 1, 2, 3]) b.add(rbox(0.52, 1.86 - (i % 2) * 0.1, 0.1, 0.04), i % 2 ? ['#5a3f8a', '#8a68c0'] : ['#4f3678', '#7a58b0'], [x - 0.81 + i * 0.54, 1.02, z1], [0, 0, (i - 1.5) * 0.015]);
        glow.flat(L.eyes, x, 1.3, z1 + 0.075, 1.7, 1.2);
        for (const y of [2.6, 2.9]) box(b, '#b48cf0', x, y, z0, 2.3, 0.07, 0.07); b.add(rbox(0.1, 1.9, 2.3, 0.04), ['#4f3678', '#7a58b0'], [x + s * 1.24, 1, o.z]);
        st.add(C.star, x, o.h + 0.02, o.z, 1.2);
      }
      for (let i = 0; i < 6; i++) b.add(rbox(0.3, 0.12, 2.4, 0.04), i % 2 ? WOOD : ['#8a5f58', '#c48f6e'], [o.x - 0.8 + i * 0.32, o.h - 0.05, o.z]);
      b.add(CUBE, ['#8f2f58', '#3a1f48'], [o.x, 1.05, o.z - 0.5], [0, 0, 0], [2.1, 2.1, 0.1]); for (let i = 0; i < 4; i++) { b.add(TIP, '#fff8e0', [o.x - 0.72 + i * 0.48, 1.86, z1 - 0.02], [Math.PI, 0, 0], [0.24, 0.42, 0.12]); if (i < 3) b.add(TIP, '#fff8e0', [o.x - 0.48 + i * 0.48, 0.2, z1 - 0.02], [0, 0, 0], [0.24, 0.4, 0.12]); }
      b.add(BALL1, ['#d0406a', '#ff7a9a'], [o.x, 0.05, o.z + 0.5], [0, 0, 0], [0.62, 0.2, 0.9]); b.add(POLE, '#8a6488', [o.x - 3.37, 3.9, z0], [0, 0, 0], [0.04, 1.2, 0.04]); b.add(new THREE.ConeGeometry(0.3, 0.9, 3, 1), ['#5fc414', '#c2ff3e'], [o.x - 2.95, 4.25, z0], [0, 0, -1.57], [1, 1, 0.14], 1.2);
      drip(b, o.x + 2.6, o.h, z1 + 0.07, 1, 0.6, 0.08);
    },
    spinner(b, o) { b.add(DRUM, '#4a4670', [o.x, 0.08, o.z], [0, 0, 0], [0.5, 0.2, 0.5]); },   // 转盘会动，在 moving 里画
    tomb(b, o, st) {
      const { x, z, n } = o, c = [['#766d94', '#c4bbd8'], ['#6c7a98', '#b6c8d8'], ['#86708e', '#d2bccf']][n];
      b.add(rbox(1.4, 0.16, 0.66, 0.05), '#6d6488', [x, 0.07, z]);
      if (n === 0) { b.add(rbox(1.16, 0.72, 0.36, 0.05), [c[0], '#a097b8'], [x, 0.4, z]); b.add(new THREE.CylinderGeometry(0.58, 0.58, 0.36, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), ['#a097b8', c[1]], [x, 0.66, z]); }
      else if (n === 1) { b.add(rbox(1.1, 1.06, 0.36, 0.1), c, [x, 0.56, z]); b.add(rbox(1.3, 0.2, 0.48, 0.07), c[1], [x, 1.13, z]); }
      else { b.add(rbox(1.14, 1.16, 0.36, 0.16), c, [x, 0.63, z]); for (const s of [-1, 1]) { b.add(G.cone, c, [x + s * 0.38, 1.24, z], [0, 0, -s * 0.15], [0.19, 0.3, 0.16]); } }   // 小猫耳朵
      st.add(C['t' + n], x, 0.68, z + 0.19, 0.74, 0.74, 'front');
      as(1, () => { for (let i = 0; i < 5; i++) b.add(PETAL, pick(DARK[1]), [x + (rnd() - 0.5) * 1.3, 0, z + 0.34 + rnd() * 0.1], [0, rnd() * 6, 0], [0.13, 0.26, 0.13]); const q = x + (n - 1) * 0.5 || x + 0.5; if (n !== 1) { b.add(TUBE, '#fff4dc', [q, 0.2, z + 0.5], [0, 0, 0], [0.07, 0.28, 0.07]); b.add(LEAF, '#ffcf4a', [q, 0.42, z + 0.5], [0, 0, 0], [0.05, 0.11, 0.05], 1.9); } else shroom(b, x + 0.55, z + 0.5, 1.1, ['#2fa8a0', '#9affe0']); });
    },
    crypt(b, o, st, glow) {
      const { x, z } = o, f = z + o.d / 2, S2 = ['#6f6690', '#b9aed0'];
      b.add(rbox(o.w, 0.3, o.d, 0.06), '#7d7498', [x, 0.15, z]); b.add(rbox(4.5, 2.2, 2.5, 0.06), S2, [x, 1.3, z - 0.05]); b.add(rbox(5, 0.3, 3, 0.08), ['#8a80a8', '#d6cbe6'], [x, 2.47, z]);
      for (const s of [-1, 1]) { for (const k of [1.0, 2.15]) { b.add(POLE, ['#8a80a8', '#e0d6ee'], [x + s * k, 1.3, f - 0.25], [0, 0, 0], [0.19, 2.1, 0.19]); b.add(rbox(0.52, 0.18, 0.46, 0.05), '#d6cbe6', [x + s * k, 2.26, f - 0.25]); b.add(rbox(0.52, 0.18, 0.46, 0.05), '#9a90b4', [x + s * k, 0.38, f - 0.25]); } pumpkin(b, glow, x + s * 2.15, 2.62, f - 0.28, 0.25, 0.4, L.cute, 0, true); }
      b.add(rbox(1.56, 1.9, 0.2, 0.05), '#57507a', [x, 1.2, f - 0.32]); glow.flat(L.door, x, 1.17, f - 0.21, 1.3, 1.74); for (let i = 0; i < 4; i++) bar(b, [x - 0.45 + i * 0.3, 0.32, f - 0.18], [x - 0.45 + i * 0.3, 1.85, f - 0.18], 0.03, '#3a3458');
      b.add(GABLE, ['#d6cbe6', '#a79cc0'], [x, 2.72, f - 0.14], [0, 0, Math.PI], [1.1, 0.24, 0.24]); b.add(BALL1, ['#d8d0ec', '#ffffff'], [x, 2.36, f + 0.02], [0, 0, 0], [0.22, 0.2, 0.12]); for (const s of [-1, 1]) b.add(DOT, '#3a2c62', [x + s * 0.08, 2.36, f + 0.13], [0, 0, 0], [0.055, 0.065, 0.03]);
      st.add(C.star, x, o.h + 0.04, z - 0.2, 1.5); ivy(b, x - 1.8, 2.6, f - 0.05, 0.9, 1.9, 26); ivy(b, x + 2.3, 2.6, f + 0.02, 0.6, 1.3, 14); drip(b, x + 1.55, 2.58, f - 0.02, 1, 0.7, 0.08);
    },
    deadtree() {},   // 和别的树一起画
    post(b, o, st, glow) {   // 墓园的门柱
      b.add(rbox(0.9, 0.3, 0.9, 0.06), '#6d6488', [o.x, 0.15, o.z]); b.add(rbox(0.66, 2.1, 0.66, 0.06), STONE, [o.x, 1.3, o.z]); b.add(rbox(0.9, 0.24, 0.9, 0.06), '#d6cbe6', [o.x, 2.44, o.z]);
      pumpkin(b, glow, o.x, 2.55, o.z, 0.4, 0.6, o.z < 26 ? L.grin : L.cute, 0, true); ivy(b, o.x, 2.3, o.z + 0.36, 0.5, 1.8, 14);
    },
    cauldron(b, o) {
      const { x, z } = o;
      b.add(new THREE.LatheGeometry([[0, 0.12], [0.75, 0.16], [1.28, 0.45], [1.42, 0.82], [1.24, 1.14], [1.36, 1.28], [1.2, 1.3], [1.14, 1.12]].map(V2), 26), ['#2b2548', '#6a6098'], [x, 0, z]); b.add(DRUM, '#a8f53a', [x, 1.12, z], [0, 0, 0], [1.17, 0.05, 1.17], 1.35); for (const [r, c] of [[0.85, '#d2ff6a'], [0.45, '#eaffa0']]) b.add(new THREE.RingGeometry(r - 0.1, r, 22), c, [x, 1.15, z], [-Math.PI / 2, 0, 0], 1, 1.35);
      for (let i = 0; i < 9; i++) { const a = i * 0.698; b.add(TUBE, ['#4a2f48', '#8a5c58'], [x + Math.sin(a) * 1.25, 0.13, z + Math.cos(a) * 1.25], [Math.PI / 2, 0, -a], [0.13, 0.9, 0.13]); b.add(LEAF, i % 2 ? ['#ff6a1e', '#ffe05a'] : ['#ff8a1e', '#fff08a'], [x + Math.sin(a + 0.3) * 1.16, 0.3, z + Math.cos(a + 0.3) * 1.16], [0, a, 0], [0.16, 0.36, 0.16], 1.7); }
      for (const s of [-1, 1]) b.add(HOOP, '#8a80b8', [x + s * 1.43, 0.95, z], [0, Math.PI / 2, 0], [0.2, 0.2, 0.5]); drip(b, x + 0.35, 1.3, z + 1.26, 1, 0.6, 0.08);
      bar(b, [x - 0.2, 1, z - 0.2], [x - 1.05, 2.15, z - 0.75], 0.055, ['#8a5f58', '#d6a070']);   // 搅拌的勺子
    },
    log(b, o) { b.add(new THREE.CylinderGeometry(0.42, 0.42, o.d, 12), ['#5f4250', '#8f6864'], [o.x, 0.11, o.z], [Math.PI / 2, 0, 0]); for (const [r, c] of [[0.36, '#e0b088'], [0.24, '#c08a6a'], [0.13, '#e0b088']]) b.add(DRUM, c, [o.x, 0.11, o.z], [Math.PI / 2, 0, 0], [r, o.d + 0.06 - r * 0.06, r]); shroom(b, o.x + 0.44, o.z + 0.6, 0.9); shroom(b, o.x + 0.46, o.z + 0.2, 0.7); },
    hay(b, o, st, glow) { for (const s of [-1, 1]) for (const y of [0.3, 0.9]) { b.add(rbox(1.18, 0.6, 1.18, 0.1), ['#c98f3a', '#f6d478'], [o.x + s * 0.6, y, o.z]); box(b, '#8a4f3a', o.x + s * 0.6, y, o.z, 0.08, 0.61, 1.2); } for (let i = 0; i < 18; i++) box(b, '#ffe79a', o.x + (rnd() - 0.5) * 2.4, 0.05 + rnd(), o.z + 0.6, 0.03, 0.3, 0.03, [0.3, 0, rnd() * 3]); st.add(C.star, o.x + 0.3, o.h + 0.02, o.z, 0.9); },
    pumpkin(b, o, st, glow) { pumpkin(b, glow, o.x, 0, o.z, o.r * 1.04, o.h * 1.08, o.x === -17 ? L.grin : o.x > 0 ? L.cute : o.x < -18 ? L.wow : null, o.x < -18 ? 0.25 : 0); },
    scarecrow(b, o, st, glow) {
      const { x, z } = o;
      b.add(ROD, '#7a5252', [x, 0.9, z], [0, 0, 0], [0.08, 1.8, 0.08]); b.add(ROD, '#7a5252', [x, 1.32, z], [0, 0, 1.57], [0.06, 1.9, 0.06]); b.add(G.taper, ['#4a2f8a', '#8a5cd8'], [x, 1.02, z], [0, 0, 0], [0.42, 0.8, 0.3]); b.add(CUBE, '#ffb84a', [x + 0.12, 0.85, z + 0.33], [0, 0, 0.2], [0.24, 0.24, 0.03]);
      for (const s of [-1, 1]) { b.add(ROD, '#5fb04a', [x + s * 0.45, 1.32, z], [0, 0, 1.57], [0.16, 0.7, 0.16]); b.add(LEAF, '#ffdf7a', [x + s * 0.92, 1.32, z], [0, 0, 0], [0.22, 0.12, 0.12]); }
      pumpkin(b, glow, x, 1.42, z, 0.4, 0.62, L.cute, 0, true); b.add(DRUM, '#3a2470', [x, 2.02, z], [0.08, 0, 0.1], [0.56, 0.05, 0.56]); b.add(G.cone, HAT, [x + 0.03, 2.34, z], [0.05, 0, -0.16], [0.33, 0.7, 0.33]); b.add(DRUM, '#ffb84a', [x, 2.1, z], [0.08, 0, 0.1], [0.335, 0.1, 0.335]); crow(b, x + 0.66, 1.42, z, 0.4, 0.8);
    },
    bus(b, o, st, glow) {   // 旧校车，车头朝东
      const { x, z } = o, Y = ['#b9782a', '#f2c24a'], R = '#a85a3a', f = z + 1.15;
      b.add(rbox(5.7, 1.85, 2.3, 0.2), Y, [x - 0.3, 1.45, z]); b.add(rbox(0.8, 0.95, 2.1, 0.18), Y, [x + 2.8, 0.95, z]); b.add(rbox(5.8, 0.14, 2.22, 0.06), ['#d8c8b0', '#f6ead2'], [x - 0.2, 2.39, z]);
      for (let i = 0; i < 5; i++) { b.add(rbox(0.92, 0.76, 0.06, 0.03), '#6b4a48', [x - 2.52 + i * 1.02, 1.78, f]); glow.flat(i === 1 ? L.ghost : i === 4 ? L.ghost : L.dim, x - 2.52 + i * 1.02, 1.78, f + 0.045, 0.8, 0.64); }
      plank(b, x + 0.55, 1.78, f + 0.1, 1.2, 0.4); for (const y of [0.78, 1.28]) box(b, '#3b2c44', x - 0.3, y, f + 0.005, 5.5, 0.07, 0.03); st.add(C.bus, x - 0.4, 1.03, f + 0.03, 2.6, 0.5, 'front');
      for (const q of [-1.95, 1.7]) for (const s of [-1, 1]) { b.add(DRUM, '#2f2a44', [x + q, 0.42, z + s * 1.04], [1.57, 0, 0], [0.43, 0.32, 0.43]); b.add(POLE, '#a8a2c4', [x + q, 0.42, z + s * 1.21], [1.57, 0, 0], [0.2, 0.03, 0.2]); }
      for (const [dx, y, w, h] of [[-2.85, 0.75, 0.5, 0.36], [2.1, 1.15, 0.5, 0.3], [-1.2, 0.68, 0.5, 0.2]]) b.add(BALL1, R, [x + dx, y, f - 0.015], [0, 0, 0], [w * 0.5, h, 0.04]);
      b.add(rbox(0.06, 0.7, 1.9, 0.03), ['#3f7f7a', '#9fe08a'], [x + 2.56, 1.85, z]); for (const s of [-1, 1]) { b.add(BALL1, '#fff6b0', [x + 3.2, 1, z + s * 0.72], [0, 0, 0], [0.08, 0.19, 0.19], 1.7); b.add(BALL1, '#ff5f5f', [x + 2.56, 2.3, z + s * 0.85], [0, 0, 0], 0.12, 1.4); } b.add(rbox(0.16, 0.2, 2.24, 0.05), '#6b6290', [x + 3.18, 0.5, z]);
      st.add(C.star, x - 1, o.h + 0.075, z, 1.4); drip(b, x - 2.1, 2.42, f, 1.5, 0.8, 0.08); ivy(b, x + 2.1, 2.44, f + 0.06, 0.8, 1.5, 20); ivy(b, x - 3, 2.2, f + 0.04, 0.5, 1.8, 14);
    },
    crate(b, o, st) { const { x, z, w, h } = o; b.add(rbox(w - 0.1, h - 0.06, w - 0.1, 0.04), ['#7a5060', '#b08070'], [x, h / 2, z]); for (const s of [-1, 1]) { b.add(rbox(w, 0.18, 0.1, 0.03), ['#a06a5c', '#dca67c'], [x, h / 2 + s * (h / 2 - 0.1), z + w / 2 - 0.04]); b.add(rbox(0.18, h - 0.3, 0.1, 0.03), ['#a06a5c', '#dca67c'], [x + s * (w / 2 - 0.1), h / 2, z + w / 2 - 0.04]); b.add(rbox(0.18, 0.06, w, 0.02), '#dca67c', [x + s * (w / 2 - 0.1), h - 0.02, z]); } b.add(rbox(0.16, 1.5, 0.08, 0.03), ['#a06a5c', '#dca67c'], [x, h / 2, z + w / 2 - 0.05], [0, 0, 0.82]); st.add(C.star, x, h + 0.03, z, 0.9); drip(b, x - 0.4, h, z + w / 2, 0.6, 0.5, 0.07); }
  };

  // 破木栅栏：高矮不一，有几根歪了
  function fence(b, x0, z0, x1, z1, h) {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.95), a = Math.atan2(-(z1 - z0), x1 - x0), at = u => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u];
    for (let i = 0; i <= n; i++) { const [x, z] = at(i / n), big = i % 4 === 0, k = h * (big ? 1 : 0.72 + rnd() * 0.2), t = (rnd() - 0.5) * (rnd() < 0.2 ? 0.55 : 0.12); b.add(PICKET, ['#5a3a4c', big ? '#b27f68' : '#96685e'], [x, k / 2, z], [0, a, t], [big ? 0.24 : 0.17, k, big ? 0.2 : 0.1]); }
    for (let i = 0; i < n; i += 4) for (const y of [0.3, 0.6]) { if (rnd() < 0.12) continue; const e = Math.min(4, n - i), [x, z] = at((i + e / 2) / n); b.add(CUBE, ['#6b4450', '#a8735f'], [x, h * y, z], [0, a, (rnd() - 0.5) * 0.08], [l / n * e, 0.1, 0.07]); }
  }

  // ---------- 会动的 ----------
  function moving({ root, mat, M, seen }) {
    const find = t => M.OBST.find(o => o.type === t), sw = find('swing'), sp = find('spinner'), ca = find('cauldron'), o = new THREE.Object3D();
    const many = (geo, m, n, shadow) => { const q = new THREE.InstancedMesh(geo, m, n); q.frustumCulled = false; q.castShadow = !!shadow; root.add(q); return q; };
    const put = (m, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    const show = (m, n) => { m.visible = n > 0; m.count = Math.max(1, n); m.instanceMatrix.needsUpdate = true; };

    const s = new Batch(); for (const k of [-1, 1]) bar(s, [k * 0.42, 0, 0], [k * 0.42, -1.85, 0], 0.03, '#dcd8f6'); s.add(rbox(1.05, 0.12, 0.45, 0.05), ['#d86a2a', '#ffb84a'], [0, -1.88, 0]);
    const seats = many(s.geometry(), mat, 2, true);
    const w = new Batch(), CW = ['#4a2f8a', '#8fdc2e', '#8a5cd8', '#2f2a5a', '#ffb84a', '#b48cf0'];
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, p = k => [Math.sin(a + k) * 1.3, Math.cos(a + k) * 1.3], [x, z] = p(0), [c, d] = p(0.6); w.add(new THREE.CylinderGeometry(1, 1, 1, 4, 1, false, a, Math.PI / 3), CW[i], [0, 0.28, 0], [0, 0, 0], [sp.r, 0.16, sp.r]); bar(w, [x, 0.3, z], [x, 0.95, z], 0.05, '#dcd8f6'); bar(w, [c, 0.3, d], [c, 0.95, d], 0.05, '#dcd8f6'); bar(w, [x, 0.95, z], [c, 0.95, d], 0.06, '#c2ff3e'); }
    w.add(DRUM, '#f0ecff', [0, 0.3, 0], [0, 0, 0], [0.3, 0.16, 0.3]);
    const wheel = new THREE.Mesh(w.geometry(), mat); wheel.position.set(sp.x, 0, sp.z); wheel.castShadow = wheel.receiveShadow = true; root.add(wheel);

    // 蝙蝠：一边翅膀画一次，扇起来就是转翅膀
    const half = new THREE.BufferGeometry(); half.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.3, 0, 0, 0.35, 0.45, 0.02, -0.34, 0.45, 0.02, 0.12, 1.1, 0, -0.16, 0.72, 0, 0.3, 1.25, 0, 0.3, 0, 0.13, -0.05, 0.1, 0.05, -0.5, 0.16, 0.14, -0.32], 3)); half.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 6, 0, 7, 1, 1, 7, 3, 7, 0, 3, 0, 8, 9]);
    const bats = many(half, new THREE.MeshBasicMaterial({ color: '#32236a', side: THREE.DoubleSide }), 22);
    const BATS = [[2, 6.4, -41, 5, 1.2, 1.5, 0.5], [3, 3.6, -41, 4, 1, 1.25, -0.6], [0, 8.6, -41, 7, 1.4, 1.1, 0.4], [6, 5.4, -41, 3, 0.8, 1, 0.8], [-22, 9.6, -24, 7, 2, 0.8, 0.5], [-4, 11, -22, 6, 2, 0.75, -0.6], [-36, 6.8, -18, 5, 1.5, 0.7, 0.7], [-45, 7.5, 12, 1.6, 7, 0.65, 0.5], [-44, 7, 30, 2, 5, 0.65, -0.6], [-29, 8.4, -21, 4, 1.5, 0.7, 0.8]];
    // 锅里的泡泡、萤火虫：都是小亮球
    const orb = many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d4ff7a' }), 40), FLY = Array.from({ length: 26 }, (_, i) => i < 14 ? [-42 + rnd() * 17, 0.8 + rnd() * 1.6, 15 + rnd() * 21] : i < 20 ? [-24 + rnd() * 30, 0.8 + rnd(), -13.4 - rnd()] : [-22 + rnd() * 34, 0.7 + rnd() * 1.2, 16 + rnd() * 21]);

    return t => {
      if (seen(sw.x, 1.4, sw.z, 4)) { put(seats, 0, sw.x - 1.45, 2.42, sw.z, Math.sin(t * 1.7) * 0.42, 0, 0, 1); put(seats, 1, sw.x + 1.45, 2.42, sw.z, Math.sin(t * 1.2 + 2) * 0.16, 0, 0, 1); show(seats, 2); } else seats.visible = false;
      wheel.rotation.y = t * 0.6;
      let n = 0; BATS.forEach(([x, y, z, rx, rz, size, v], i) => {
        const a = t * v + i * 2.1, px = x + Math.sin(a) * rx, pz = z + Math.cos(a) * rz * (z < -40 ? 0.4 : 1), py = y + Math.sin(t * 1.7 + i) * 0.5; if (!seen(px, py, pz, 1.5)) return;
        const f = Math.sin(t * 11 + i * 1.7) * 0.6, far = z < -40, yaw = far ? 0 : Math.atan2(-Math.cos(a) * v * rx, Math.sin(a) * v * rz);
        // 月亮前面的翻过来对着镜头，才看得出是蝙蝠
        for (const k of [-1, 1]) put(bats, n++, px, py, pz, far ? 1.15 : 0.35, yaw, k * (f * (far ? 0.6 : 1) + 0.15), size * k, size, size);
      }); show(bats, n);
      n = 0; if (seen(ca.x, 1.2, ca.z, 2)) for (let i = 0; i < 12; i++) { const u = (t * (0.5 + i % 3 * 0.13) + i * 0.37) % 1, a = i * 2.4, r = 0.25 + (i % 4) * 0.22, k = u < 0.7 ? 0.08 + u * 0.18 : Math.max(0.01, (1 - u) * 0.7); put(orb, n++, ca.x + Math.sin(a) * r, 1.13 + Math.max(0, u - 0.35) * (i % 3 ? 0.35 : 1.7), ca.z + Math.cos(a) * r, 0, 0, 0, k); }
      FLY.forEach(([x, y, z], i) => { const px = x + Math.sin(t * 0.5 + i) * 1.1, py = y + Math.sin(t * 0.9 + i * 2) * 0.35, pz = z + Math.cos(t * 0.4 + i * 1.3) * 0.9, k = 0.03 + 0.045 * Math.max(0, Math.sin(t * 2 + i * 1.9)); if (seen(px, py, pz, 0.2)) put(orb, n++, px, py, pz, 0, 0, 0, k); }); show(orb, n);
    };
  }

  window.LabParts = window.LabParts || {};
  LabParts.yard = function (kit) {
    const { root, b, M, stickers } = kit;
    C.skullD = L.skull;   // 粘液桶上的骷髅和垃圾桶用同一个
    const st = stickers(root, 1024, paper), glow = lamps(root, 1024, light);
    ground(root, M); sky(root); school(b, st, glow);
    for (const o of M.OBST) if (o.type !== 'wall' && MINE(o)) DRAW[o.type](b, o, st, glow);
    M.TREES.forEach(([x, z, s], i) => { tree(b, x, z, s, i); st.add(C.star, x, 5.2 * s + 0.03, z, 0.9 * s); });
    // 墓园大门上面的拱
    { const [p, q] = M.OBST.filter(o => o.type === 'post'), mid = (p.z + q.z) / 2, r = (q.z - p.z) / 2, pt = (k, h) => { const a = k / 10 * Math.PI; return [p.x, 2.75 + Math.sin(a) * h, mid - Math.cos(a) * r]; }; for (let i = 0; i < 10; i++) { bar(b, pt(i, 1.5), pt(i + 1, 1.5), 0.08, '#57508a'); bar(b, pt(i, 1), pt(i + 1, 1), 0.06, '#6f68a8'); bar(b, pt(i, 1), pt(i, 1.5), 0.04, '#6f68a8'); } b.add(DOT, '#d4ff7a', [p.x, 4.4, mid], [0, 0, 0], 0.2, 1.6); }

    // 操场的边，和北边楼下的花坛
    for (const [x, z, w, d] of [[-24.1, 1, 0.3, 27.4], [-15.9, 14.6, 16, 0.3], [5.3, 14.6, 18.4, 0.3]]) b.add(CUBE, '#a79dc0', [x, 0, z], [0, 0, 0], [w, 0.06, d]);
    for (const [x, w] of [[-21.3, 9], [1, 15]]) b.add(rbox(w, 0.24, 0.45, 0.06), ['#857a9f', '#b9aecb'], [x, 0.08, -12.9]);
    for (const [x, z, r, k] of [[-28.6, -14.4, 1], [-25.6, -14.9, 0.8, 1], [-22.6, -14.3, 1], [-19.4, -14.6, 0.85], [-4.4, -14.4, 0.9], [-1.4, -14.8, 0.9, 1], [1.8, -14.5, 1], [4.6, -14.6, 0.8]]) bush(b, x, z, r, 20, k ? PURPLE : DARK);
    for (let i = 0; i < 16; i++) { const x = -29 + i * 2.2 + rnd(); if (x < -17.5 || x > -6.5) { fern(b, x, -13.5 - rnd() * 0.5, 0.8); if (i % 2) shroom(b, x + 0.6, -13.4, 1.3); } }
    // 骷髅木牌和钉起来的木板
    for (const [x, z] of [[-3, -12.3], [-44.7, 13.4]]) { b.add(ROD, WOOD, [x, 0.9, z], [0, 0, 0.04], [0.09, 1.8, 0.09]); b.add(rbox(1.1, 0.9, 0.08, 0.05), '#8a5a50', [x, 1.75, z + 0.05]); st.add(C.sign, x, 1.75, z + 0.11, 1.35, 1.3, 'front'); }
    { const x = 4.4, z = -12.6; for (const s of [-1, 1]) b.add(rbox(0.18, 1.5, 0.16, 0.04), WOOD, [x + s * 0.75, 0.75, z]); plank(b, x, 0.8, z + 0.1, 1.9, 0.62); plank(b, x, 0.8, z + 0.18, 1.9, -0.62); plank(b, x, 1.38, z + 0.1, 1.9, 0.03); }

    fence(b, -44, -12.6, -44, 38.6, 1.05); fence(b, -44, 38.7, 13.6, 38.7, 0.62);
    // 南边只种矮的，不挡视线
    for (let i = 0; i < 30; i++) { const x = -45 + i * 2 + rnd() * 0.8; if (i % 3 === 0) bush(b, x, 40.6 + rnd() * 0.6, 0.62, 12, i % 2 ? PURPLE : DARK); else fern(b, x, 39.9 + rnd() * 1.4, 0.85 + rnd() * 0.3); if (i % 2) fern(b, x + 0.8, 42.5 + rnd() * 2, 1.1, ['#2a2f66', '#6a68b0']); }
    for (let i = 0; i < 20; i++) foliage(b, -50 + i * 3.3, 0.5, 45.5 + rnd() * 2, 1.2 + rnd() * 0.3, 10, i % 3 ? DARK : PURPLE);
    [[-37, 40.2, 0.62, L.grin], [-27.4, 40, 0.5, L.cute], [-18.6, 40.3, 0.7, L.jack], [-7.6, 40, 0.5, L.wow], [2, 40.2, 0.62, L.grin], [10.6, 40.1, 0.7, L.jack]].forEach(([x, z, r, f], i) => pumpkin(b, glow, x, 0, z, r, r * 1.25, f, (i % 2 - 0.5) * 0.3, true));
    // 南瓜地里的小南瓜和叶子，很矮，可以踩过去
    as(1, () => {
      for (let i = 0; i < 46; i++) { const x = -23 + rnd() * 36, z = rnd() < 0.5 ? 15.6 + rnd() * 5.6 : 31 + rnd() * 6.2; if (M.OBST.some(o => Math.hypot(o.x - x, o.z - z) < (o.r || o.w / 2) + 0.7) || Math.abs(x + 5) < 3.4) continue; for (let k = 0; k < 3; k++) b.add(PETAL, pick(['#4f8a4a', '#6aa84c', '#86bd4c']), [x + k * 0.26 - 0.26, 0, z + (k % 2) * 0.2], [0, rnd() * 6, 0], [0.26, 0.15, 0.2]); if (i % 3 === 0) b.add(GOURD2, PUMP, [x + 0.15, 0.13, z + 0.3], [0, rnd() * 6, 0], [0.2, 0.15, 0.2]); }
      for (let i = 0; i < 34; i++) { const x = -42.6 + rnd() * 17, z = 15 + rnd() * 22; b.add(PETAL, pick(['#5a9a80', '#7fc090', '#4a8a80']), [x, 0, z], [0, rnd() * 6, 0], [0.13, 0.26, 0.13]); }
      for (const [x, z, s] of [[-42.4, 17.5, 1.3], [-42, 18.1, 0.9], [-26, 34.8, 1.2], [-25.6, 35.4, 0.8], [-42.6, 10.5, 1.2], [-25, -10.4, 1.1], [12.6, 36.6, 1.2], [13, 30.8, 1], [-22.6, 36.8, 1.1]]) shroom(b, x, z, s);
    });

    // 西边和北边的远处：黑黑的树丛、紫色的山
    for (const z of [-10, -1, 9.6, 20, 30]) bush(b, -46 - rnd(), z, 1, 14, rnd() < 0.4 ? PURPLE : DARK);
    const NIGHT = [['#2b3a68', '#4c6a86'], ['#3f5a80', '#587c8c', '#35507a']], LILAC = [['#3a3274', '#5f56a6'], ['#6a60b4', '#4f4690']];
    as(1, () => {
      for (let i = 0; i < 12; i++) foliage(b, -52.5 - rnd() * 3, 1.9, -24 + i * 6 + rnd() * 2, 2.5 + rnd() * 0.8, 34, i % 3 ? NIGHT : LILAC);
      for (let x = -62; x < 62; x += 6.2) foliage(b, x + rnd() * 2, 1.3, -30 - rnd() * 2.5, 2.3 + rnd() * 0.9, 26, rnd() < 0.5 ? NIGHT : LILAC);
      for (const [x, z, r, h] of [[-64, -36, 20, 7], [-38, -39, 16, 5], [-74, 2, 14, 9], [-72, 30, 13, 8], [36, -40, 20, 5], [62, -38, 18, 7]]) b.add(BALL, ['#4a4494', '#7068c0'], [x, -1, z], [0, 0, 0], [r, h, 5]);
    });
    for (const [x, z, s] of [[-51, -19, 1.25], [9.5, -24, 1.35], [-29, -27, 1.3], [-56, 8, 1.3]]) tree(b, x, z, s, 2);

    const fog = veil('#6a4fd0', 0.32); clouds(root, M.CLOUDS, ['#6f5cc8', '#d6c8ff'], fog);
    const f = new Batch(); for (const [x, y, z] of M.CLOUDS) { for (const s of [-1, 1]) { f.add(DOT, '#3a2470', [x + 0.5 + s * 0.27, y - 0.62, z + 1.5], [0, s * 0.3, 0], [0.085, 0.13, 0.06]); f.add(DOT, '#ff9ae0', [x + 0.5 + s * 0.48, y - 0.8, z + 1.42], [0, s * 0.5, 0], [0.1, 0.06, 0.05]); } f.add(DOT, '#3a2470', [x + 0.5, y - 0.84, z + 1.54], [0, 0, 0], [0.08, 0.07, 0.05]); }   // 云上的小脸
    const fm = new THREE.Mesh(f.geometry(), fog); fm.onBeforeRender = fog.userData.look; root.add(fm);
    st.done(); glow.done();
    return moving(kit);
  };
})();
