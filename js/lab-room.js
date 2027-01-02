// 僵尸实验室的东半边：挖在地底下的实验室。北边是切开的墙、大玻璃罐、屏幕和隧道，上面盖着泥土和草；东边一道矮墙；南边只放矮的，不挡镜头
// 位置都从 map-lab.js 拿。不动的加进 b，会动的在最后的 moving 里，看不到就不算
(function () {
  const { canvas, rbox, box, bar, veil, as, CUBE, POLE, TUBE, DRUM, TIP, HOOP, PETAL, BALL, BALL1, LEAF, FONT } = Worlds.tools, { Batch } = Models;
  const V3 = THREE.Vector3, PI = Math.PI, flat = [-PI / 2, 0, 0];
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  // 颜色：[下, 上]
  const DARK = ['#2a3654', '#435a80'], STEEL = ['#466088', '#7a9abf'], PALE = ['#8aa4c4', '#d6e8f6'], YEL = ['#e8960f', '#ffd23c'], INK = '#2a2d48', SLIME = '#8dff3c', AQUA = '#55e6ff';
  const SOIL = ['#5b3430', '#a4643f'], GRASS = ['#2f7a52', '#74c85a'];

  // ---------- 小零件 ----------
  const DISC = new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), SMILE = new THREE.TorusGeometry(1, 0.16, 4, 9, PI), RING = new THREE.TorusGeometry(1, 0.13, 6, 26), WALL = new THREE.CylinderGeometry(1, 1, 1, 26, 1, true);
  // 翻过来的圆筒：只看得到里面那一面，当罐子里发光的背景
  const INSIDE = WALL.clone(); { const i = INSIDE.index.array, n = INSIDE.attributes.normal.array; for (let k = 0; k < i.length; k += 3) { const q = i[k]; i[k] = i[k + 1]; i[k + 1] = q; } for (let k = 0; k < n.length; k++) n[k] *= -1; }
  // 方一点的圆柱：大罐子的盖子要站人，四个角不能空着
  const SQUIRCLE = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 32), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), l = Math.hypot(x, z); if (l > 0.01) { const k = 1 / Math.pow(Math.abs(x / l) ** 5 + Math.abs(z / l) ** 5, 0.2); P.setX(i, x * k); P.setZ(i, z * k); } } g.computeVertexNormals(); return g; })();
  const STAR = (() => { const s = []; for (let i = 0; i < 10; i++) { const a = -i * PI / 5, q = i % 2 ? 0.43 : 1; s.push(new THREE.Vector2(Math.sin(a) * q, Math.cos(a) * q)); } return new THREE.ShapeGeometry(new THREE.Shape(s)).rotateX(-PI / 2); })();

  // 黄黑警示条：一排斜的黄格子（朝南，中心在原点），两头切齐。底下的黑色另外放
  const hcache = {};
  function stripes(l, h) {
    const key = l + ',' + h; if (hcache[key]) return hcache[key];
    const P = [], n = Math.max(2, Math.round(l / (h * 1.9))), w = l / n, clip = (q, x, s) => q.flatMap((p, i) => { const e = q[(i + 1) % q.length], a = (p[0] - x) * s, c = (e[0] - x) * s, r = a >= 0 ? [p] : []; if (a * c < 0) { const k = a / (a - c); r.push([x, p[1] + (e[1] - p[1]) * k]); } return r; });
    for (let i = -2; i <= n; i++) {
      const x = i * w, q = clip(clip([[x, 0], [x + w / 2, 0], [x + w / 2 + h, h], [x + h, h]], 0, 1), l, -1);
      for (let k = 2; k < q.length; k++) for (const p of [q[0], q[k - 1], q[k]]) P.push(p[0] - l / 2, p[1] - h / 2, 0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    return (hcache[key] = g);
  }
  const haz = (b, x, y, z, l, h, rot = [0, 0, 0]) => b.add(stripes(l, h), '#ffc928', [x, y, z], rot, 1, 1.1);
  const onTop = (b, x, y, z, l, h, along) => haz(b, x, y, z, l, h, along ? [-PI / 2, 0, PI / 2] : flat);   // along：顺着南北放

  // 拐弯是圆的管子，一路经过 pts
  function pipe(b, pts, r, col, glow = 1, n = 8) {
    const Q = pts.map(p => new V3(...p)), O = Q[0].clone(), L = [Q[0]];
    for (let i = 1; i < Q.length - 1; i++) {
      const c = Q[i], u = Q[i - 1].clone().sub(c), v = Q[i + 1].clone().sub(c), k = Math.min(r * 2.6, u.length() * 0.49, v.length() * 0.49), a = c.clone().addScaledVector(u.normalize(), k), e = c.clone().addScaledVector(v.normalize(), k);
      for (let j = 0; j <= 4; j++) { const t = j / 4; L.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(e, t * t)); }
    }
    L.push(Q[Q.length - 1]);
    const P = [], N = [], I = [], t = new V3(), m = new V3(), w = new V3(); let side = null;
    L.forEach((p, i) => {
      t.subVectors(L[Math.min(i + 1, L.length - 1)], L[Math.max(i - 1, 0)]).normalize();
      if (!side) side = Math.abs(t.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0);
      side.addScaledVector(t, -side.dot(t)).normalize(); w.crossVectors(t, side);
      for (let j = 0; j <= n; j++) { const a = j / n * 2 * PI; m.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); N.push(m.x, m.y, m.z); P.push(p.x - O.x + m.x * r, p.y - O.y + m.y * r, p.z - O.z + m.z * r); if (i && j < n) { const q = i * (n + 1) + j, o = q - n - 1; I.push(o, o + 1, q + 1, o, q + 1, q); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    b.add(g, col, [O.x, O.y, O.z], [0, 0, 0], 1, glow);
  }
  // 管子接头：套在 p 上的一圈，axis 是管子的方向
  const collar = (b, p, r, axis, col = PALE) => b.add(POLE, col, p, axis === 'x' ? [0, 0, PI / 2] : axis === 'z' ? [PI / 2, 0, 0] : [0, 0, 0], [r, r * 0.9, r]);
  const bolts = (b, list, col = '#c3cdec') => as(1, () => { for (const p of list) b.add(LEAF, col, p, [0, 0, 0], 0.07); });

  // 玻璃罐：里面发光的背景加进 b，外面的玻璃加进 glass（所有玻璃一起画一次）
  function jar(b, glass, x, z, y0, y1, rx, rz, col, glow = 1.9, level = 0.9, tint = '#e6fbff') {
    const h = y1 - y0, l = y0 + h * level;
    b.add(INSIDE, col, [x, (y0 + y1) / 2, z], [0, 0, 0], [rx * 0.97, h, rz * 0.97], glow);
    b.add(DISC, col[1], [x, y0 + 0.02, z], [0, 0, 0], [rx * 0.96, 1, rz * 0.96], glow);
    if (level < 1) b.add(RING, '#f4ffe0', [x, l, z], [PI / 2, 0, 0], [rx * 0.94, rz * 0.94, 0.12], 1.6);   // 水面
    glass.add(WALL, tint, [x, (y0 + y1) / 2, z], [0, 0, 0], [rx, h, rz]);
  }

  // 圆头圆脑的小僵尸，脚在原点，大约 2 米高，脸朝南。C：皮肤、头发、衣服、裤子、眼睛；pose 1 是漂在水里张开手，2 是睡着了
  function zombie(b, x, y, z, s, C, pose) {
    const q = (dx, dy, dz) => [x + dx * s, y + dy * s, z + dz * s], v = a => a.map(k => k * s), up = pose === 1;
    b.add(BALL, C.skin, q(0, 1.42, 0), [0, 0, 0], v([0.58, 0.52, 0.5]));
    b.add(BALL, C.hair, q(0, 1.58, -0.1), [0, 0, 0], v([0.62, 0.48, 0.5]));
    for (let i = 0; i < 9; i++) { const a = i * 0.7 - 2.8; b.add(TIP, C.hair, q(Math.sin(a) * 0.45, 1.86 + Math.cos(a) * 0.14, 0.18 - Math.abs(a) * 0.1), [0.5, 0, -a * 0.55], v([0.2, 0.42, 0.18])); }
    for (const k of [-1, 1]) {
      b.add(BALL1, C.skin, q(k * 0.58, 1.38, 0), [0, 0, 0], v([0.12, 0.15, 0.1]));
      if (pose === 2) b.add(SMILE, C.eye, q(k * 0.22, 1.42, 0.47), [0, 0, PI], v([0.1, 0.07, 0.1]));
      else { b.add(BALL1, C.eye, q(k * 0.22, 1.43, 0.44), [0, 0, 0], v([0.14, 0.15, 0.08]), 2); b.add(BALL1, C.pants, q(k * 0.2, 1.42, 0.51), [0, 0, 0], v([0.045, 0.05, 0.03])); }
      bar(b, q(k * 0.25, 0.82, 0), up ? q(k * 0.82, 1.05 + k * 0.18, 0.15) : q(k * 0.42, 0.45, 0.14), 0.12 * s, C.skin, POLE); b.add(BALL1, C.skin, up ? q(k * 0.88, 1.08 + k * 0.2, 0.17) : q(k * 0.43, 0.4, 0.15), [0, 0, 0], 0.15 * s);
      b.add(POLE, C.shirt, q(k * 0.34, 0.84 + (up ? 0.04 : -0.04), 0.03), [0, 0, k * (up ? 1.2 : 0.5)], v([0.16, 0.28, 0.16]));
      bar(b, q(k * 0.14, 0.45, 0), up ? q(k * 0.3, 0.1 + k * 0.08, -0.1 * k) : q(k * 0.17, 0.05, 0), 0.14 * s, C.pants, POLE); b.add(BALL1, C.hair, up ? q(k * 0.32, 0.05 + k * 0.08, 0.04 - 0.1 * k) : q(k * 0.18, 0.07, 0.07), [0, 0, 0], v([0.15, 0.11, 0.22]));
    }
    b.add(POLE, C.shirt, q(0, 0.68, 0), [0, 0, 0], v([0.32, 0.56, 0.24]));
    b.add(SMILE, C.pants, q(0, pose === 2 ? 1.2 : 1.15, 0.485), [0, 0, pose === 2 ? PI : 0], v([0.1, 0.05, 0.1]));
  }

  // ---------- 贴画 ----------
  // 生化标志：三个缺口的圈，在另一张小图上挖好再贴过来
  function bio(g, x, y, r, col) {
    const c = document.createElement('canvas'), s = c.width = c.height = Math.ceil(r * 2.4), q = c.getContext('2d'), m = s / 2, arc = (d, a, k) => { q.beginPath(); q.arc(m + Math.sin(a) * d * r, m - Math.cos(a) * d * r, k * r, 0, 7); };
    const A = [0, 2.094, 4.189]; q.fillStyle = q.strokeStyle = col;
    for (const a of A) { arc(0.5, a, 0.5); q.fill(); }
    q.globalCompositeOperation = 'destination-out'; for (const a of A) { arc(0.62, a, 0.37); q.fill(); q.save(); q.translate(m, m); q.rotate(a); q.fillRect(-0.15 * r, -1.2 * r, 0.3 * r, 0.5 * r); q.restore(); } arc(0, 0, 0.15); q.fill();
    q.globalCompositeOperation = 'source-over'; q.lineWidth = 0.12 * r; for (const a of A) { q.beginPath(); q.arc(m, m, 0.56 * r, a - PI / 2 - 0.42, a - PI / 2 + 0.42); q.stroke(); }   // 中间那一圈，从三个缺口里露出来
    g.drawImage(c, x - m, y - m);
  }
  const star5 = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? r * 0.43 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); };
  const flask = (g, x, y, s, col, juice) => { g.strokeStyle = col; g.lineWidth = s * 0.1; g.lineJoin = g.lineCap = 'round'; const p = () => { g.beginPath(); g.moveTo(x - s * 0.14, y - s * 0.45); g.lineTo(x - s * 0.14, y - s * 0.1); g.lineTo(x - s * 0.42, y + s * 0.45); g.lineTo(x + s * 0.42, y + s * 0.45); g.lineTo(x + s * 0.14, y - s * 0.1); g.lineTo(x + s * 0.14, y - s * 0.45); }; g.save(); p(); g.clip(); g.fillStyle = juice; g.fillRect(x - s, y + s * 0.08, s * 2, s); g.restore(); p(); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.22, y - s * 0.46); g.lineTo(x + s * 0.22, y - s * 0.46); g.stroke(); };

  // 地上的贴画，图是 2048×2048。线每 8 米一段，要多长切多长
  const F = { haz: [0, 0, 1024, 64], line: [0, 72, 1024, 16], ao: [1032, 8, 240, 120], arrow: [0, 128, 256, 256], grate: [256, 128, 256, 256], bio: [512, 128, 512, 512], ring: [1024, 128, 512, 512], goal: [1536, 128, 512, 1024], goo: [[0, 384, 512, 512], [0, 896, 512, 512], [0, 1408, 512, 512]], light: [[512, 640, 256, 256], [768, 640, 256, 256], [1024, 640, 256, 256], [1280, 640, 256, 256]], lane: [512, 896, 256, 1024], sign: [768, 896, 256, 256], tri: [1024, 896, 256, 256], txt: [[768, 1152, 512, 256], [768, 1408, 512, 256], [768, 1664, 512, 256]], patch: [1280, 1152, 768, 768], crack: [1280, 896, 256, 256] };
  function drawFloor(g) {
    const at = (c, f) => { g.save(); g.beginPath(); g.rect(...c); g.clip(); g.translate(c[0], c[1]); f(c[2], c[3]); g.restore(); };
    const wear = (w, h, n) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.4})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 16, 1 + rnd() * 3); } g.globalCompositeOperation = 'source-over'; };
    at(F.haz, (w, h) => { g.fillStyle = '#34374f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc62e'; for (let x = -128; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 32 + h, 0); g.lineTo(x + h, 0); g.fill(); } wear(w, h, 110); });
    at(F.line, (w, h) => { g.fillStyle = '#ffd23c'; g.fillRect(0, 0, w, h); wear(w, h, 60); });
    at(F.ao, (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(30,26,70,.62)'); q.addColorStop(1, 'rgba(30,26,70,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    at(F.arrow, (w) => { g.fillStyle = '#ffd23c'; for (const y of [0, 100]) { g.beginPath(); g.moveTo(w / 2, y + 14); g.lineTo(w - 22, y + 104); g.lineTo(w - 22, y + 150); g.lineTo(w / 2, y + 64); g.lineTo(22, y + 150); g.lineTo(22, y + 104); g.fill(); } wear(w, w, 60); });
    at(F.grate, (w) => { g.fillStyle = '#4b5378'; g.beginPath(); g.roundRect(8, 8, w - 16, w - 16, 26); g.fill(); g.fillStyle = '#98a4cc'; g.beginPath(); g.roundRect(16, 14, w - 32, w - 32, 22); g.fill(); g.fillStyle = '#23263f'; for (let i = 0; i < 6; i++) { g.beginPath(); g.roundRect(36, 34 + i * 32, w - 72, 18, 9); g.fill(); g.fillStyle = '#4fae3a'; g.fillRect(44, 47 + i * 32, w - 88, 4); g.fillStyle = '#23263f'; } });
    at(F.bio, (w) => { g.globalAlpha = 0.85; g.strokeStyle = '#ffc62e'; g.lineWidth = 16; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 14, 0, 7); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 36, 0, 7); g.stroke(); bio(g, w / 2, w / 2 + 14, 186, '#ffc62e'); g.globalAlpha = 1; wear(w, w, 260); });
    at(F.ring, (w) => { const r = w / 2 - 30; g.lineWidth = 46; g.strokeStyle = '#34374f'; g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.stroke(); g.strokeStyle = '#ffc62e'; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * (r - 23), w / 2 + Math.sin(a) * (r - 23)); g.arc(w / 2, w / 2, r - 23, a, a + 0.157); g.arc(w / 2, w / 2, r + 23, a + 0.257, a + 0.1, true); g.closePath(); g.fillStyle = '#ffc62e'; g.fill(); } wear(w, w, 120); });
    // 大嘴机器门前的半圆和罚球点，右边是球门
    at(F.goal, (w, h) => { g.strokeStyle = '#d9ffb0'; g.lineWidth = 18; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(w, h / 2, w - 20, h / 2 - 20, 0, PI / 2, PI * 1.5); g.stroke(); g.setLineDash([46, 34]); g.lineWidth = 10; g.beginPath(); g.ellipse(w, h / 2, w - 230, h / 2 - 240, 0, PI / 2, PI * 1.5); g.stroke(); g.fillStyle = '#8dff3c33'; g.beginPath(); g.ellipse(w, h / 2, w - 30, h / 2 - 30, 0, 0, 7); g.fill(); g.globalAlpha = 1; });
    F.goo.forEach((c, k) => at(c, (w) => {
      const blob = (r, col, dx = 0, dy = 0) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, q = r * (1 + 0.16 * Math.sin(a * 3 + k * 2) + 0.1 * Math.sin(a * 5 + k) + 0.06 * Math.sin(a * 8 + k * 3)); g.lineTo(w / 2 + dx + Math.cos(a) * q, w / 2 + dy + Math.sin(a) * q * 0.8); } g.fill(); };
      blob(190, '#3f9a2c'); blob(180, '#66d836', 0, -5); blob(140, '#8cf04a', -6, -12);
      g.fillStyle = '#e4ffb8'; for (const [x, y, r] of [[-70, -62, 20], [-38, -78, 11], [64, 30, 9], [20, 58, 7]]) { g.beginPath(); g.ellipse(w / 2 + x, w / 2 + y, r * 1.5, r * 0.8, -0.4, 0, 7); g.fill(); }
      for (const [x, y, r] of [[196, 90, 17], [-205, 70, 13], [-170, -130, 15], [150, -150, 11]]) { g.fillStyle = '#3f9a2c'; g.beginPath(); g.arc(w / 2 + x, w / 2 + y, r + 4, 0, 7); g.fill(); g.fillStyle = '#7fe63f'; g.beginPath(); g.arc(w / 2 + x, w / 2 + y - 2, r, 0, 7); g.fill(); }
    }));
    ['140,255,70', '90,230,255', '255,214,90', '30,26,70'].forEach((c, i) => at(F.light[i], (w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, `rgba(${c},${i === 3 ? 0.6 : 0.5})`); q.addColorStop(0.55, `rgba(${c},${i === 3 ? 0.42 : 0.2})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, w, w); }));
    at(F.lane, (w, h) => { g.fillStyle = '#5b4fa855'; g.fillRect(14, 0, w - 28, h); g.fillStyle = '#ffd23c'; g.fillRect(6, 0, 10, h); g.fillRect(w - 16, 0, 10, h); g.fillStyle = '#d9ffb0'; for (let i = 0; i < 5; i++) { const x = w / 2 + (i - 2) * 42, y = 330 + Math.abs(i - 2) * 46; g.beginPath(); g.moveTo(x - 13, y - 30); g.lineTo(x + 13, y - 30); g.lineTo(x, y + 16); g.fill(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2 + (i - 2.5) * 34, 180, 6, 0, 7); g.fill(); } });
    at(F.sign, (w) => { g.fillStyle = '#2a2d48'; g.beginPath(); g.roundRect(6, 6, w - 12, w - 12, 26); g.fill(); g.fillStyle = '#ffb92e'; g.beginPath(); g.roundRect(18, 18, w - 36, w - 36, 18); g.fill(); bio(g, w / 2, w / 2 + 8, 92, '#2a2d48'); });
    at(F.tri, (w) => { g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#2a2d48'; g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w - 34, w - 42); g.lineTo(34, w - 42); g.closePath(); g.stroke(); g.lineWidth = 14; g.strokeStyle = g.fillStyle = '#ffc62e'; g.stroke(); g.fill(); g.fillStyle = '#2a2d48'; g.beginPath(); g.moveTo(w / 2 + 16, 76); g.lineTo(w / 2 - 34, 152); g.lineTo(w / 2 - 4, 152); g.lineTo(w / 2 - 16, 204); g.lineTo(w / 2 + 36, 130); g.lineTo(w / 2 + 6, 130); g.fill(); });
    ['LAB 1', 'LAB 2', 'LAB 3'].forEach((t, i) => at(F.txt[i], (w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 170px ${FONT}`; g.fillStyle = '#ffd23c'; g.globalAlpha = 0.9; g.fillText(t, w / 2, h / 2 + 8); g.globalAlpha = 1; wear(w, h, 130); }));
    at(F.patch, (w) => { g.fillStyle = '#5a64a038'; g.beginPath(); g.roundRect(4, 4, w - 8, w - 8, 34); g.fill(); g.strokeStyle = '#ffd23ccc'; g.lineWidth = 12; g.beginPath(); g.roundRect(14, 14, w - 28, w - 28, 28); g.stroke(); wear(w, w, 120); });
    at(F.crack, (w) => { g.strokeStyle = '#565e8a'; g.lineWidth = 5; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { let x = w / 2, y = w / 2, a = k * 2.1 + 0.4; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 5; i++) { a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); } });
  }

  // 会亮的贴画：星星、屏幕、牌子
  const S = { star: [0, 0, 256, 256], dna: [256, 0, 384, 256], beat: [640, 0, 384, 256], face: [0, 256, 320, 224], chart: [320, 256, 320, 224], code: [640, 256, 320, 224], gauge: [0, 480, 128, 128], lab: [128, 480, 384, 160], go: [512, 480, 256, 128], green: [768, 480, 128, 128] };
  function drawScreens(g) {
    const at = (c, f) => { g.save(); g.translate(c[0], c[1]); f(c[2], c[3]); g.restore(); };
    const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const screen = (w, h, col = '#0f3f7a', net = '#1f62a8') => { g.fillStyle = '#1a2440'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 20); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 14); g.fill(); g.strokeStyle = net; g.lineWidth = 2; for (let x = 34; x < w - 12; x += 24) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, h - 12); g.stroke(); } for (let y = 34; y < h - 12; y += 24) { g.beginPath(); g.moveTo(12, y); g.lineTo(w - 12, y); g.stroke(); } };
    at(S.star, () => { disc(128, 128, 120, '#ffffffcc'); disc(128, 128, 104, '#4aa8f5'); g.fillStyle = '#ffe45a'; star5(g, 128, 128, 84); });
    at(S.dna, (w, h) => { screen(w, h); g.fillStyle = '#6fe9ff'; for (let i = 0; i < 4; i++) { g.fillRect(28, 34 + i * 16, 56 - i * 11, 7); g.fillRect(w - 84, h - 88 + i * 16, 30 + (i * 17) % 28, 7); } });
    at(S.beat, (w, h) => { screen(w, h); g.fillStyle = '#6fe9ff'; g.fillRect(28, 30, 90, 9); g.fillRect(28, 46, 54, 9); g.fillStyle = '#ff7fb0'; g.beginPath(); g.moveTo(w - 50, 62); g.bezierCurveTo(w - 92, 34, w - 62, 14, w - 50, 32); g.bezierCurveTo(w - 38, 14, w - 8, 34, w - 50, 62); g.fill(); for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 ? '#3fa8e0' : '#8dff3c'; const k = 14 + ((i * 29) % 34); g.fillRect(30 + i * 28, h - 24 - k, 16, k); } });
    at(S.face, (w, h) => { screen(w, h, '#14532f', '#1d7040'); disc(w / 2, h / 2 + 12, 62, '#8dff3c'); g.fillStyle = '#1c3a20'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w / 2 - 62 + i * 21, h / 2 - 18); g.lineTo(w / 2 - 50 + i * 21, h / 2 - 66 + Math.abs(i - 2.5) * 7); g.lineTo(w / 2 - 38 + i * 21, h / 2 - 18); g.fill(); } for (const s of [-1, 1]) { disc(w / 2 + s * 25, h / 2 + 10, 17, '#fff7a0'); disc(w / 2 + s * 23, h / 2 + 12, 7, '#1c3a20'); } g.strokeStyle = '#1c3a20'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(w / 2, h / 2 + 34, 20, 0.3, 2.84); g.stroke(); });
    at(S.chart, (w, h) => { screen(w, h, '#3a1f6e', '#55349a'); g.strokeStyle = '#ff8fe0'; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.beginPath(); [[30, 170], [80, 120], [120, 145], [170, 70], [220, 100], [286, 40]].forEach(p => g.lineTo(...p)); g.stroke(); for (const [x, y] of [[80, 120], [170, 70], [286, 40]]) disc(x, y, 11, '#ffe45a'); });
    at(S.code, (w, h) => { screen(w, h); flask(g, w / 2 - 62, h / 2, 130, '#bff4ff', '#8dff3c'); ['#8dff3c', '#6fe9ff', '#ffe45a', '#ff8fe0', '#6fe9ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(w / 2 + 22, 50 + i * 27, 110 - (i * 37) % 60, 13); }); });
    at(S.gauge, () => { disc(64, 64, 60, '#2a2d48'); disc(64, 64, 50, '#f2f7ff'); g.lineWidth = 12; g.strokeStyle = '#6fe04a'; g.beginPath(); g.arc(64, 64, 36, 2.6, 5); g.stroke(); g.strokeStyle = '#ff5f5f'; g.beginPath(); g.arc(64, 64, 36, 5.1, 6.8); g.stroke(); g.strokeStyle = '#2a2d48'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 64); g.lineTo(86, 36); g.stroke(); disc(64, 64, 9, '#2a2d48'); });
    at(S.lab, (w, h) => { g.fillStyle = '#ffb92e'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill(); g.fillStyle = '#2a2448'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill(); flask(g, 78, h / 2, 88, '#ffc62e', '#8dff3c'); g.fillStyle = '#ffc62e'; g.textBaseline = 'middle'; g.font = `900 96px ${FONT}`; g.fillText('LAB', 138, h / 2 + 6); });
    at(S.go, (w, h) => { g.fillStyle = '#8dff3c'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 22); g.fill(); g.fillStyle = '#1d3a30'; g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, 15); g.fill(); g.strokeStyle = '#ffe45a'; g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(58 + i * 52, 38); g.lineTo(86 + i * 52, 64); g.lineTo(58 + i * 52, 90); g.stroke(); } });
    at(S.green, (w) => { g.fillStyle = '#ffb92e'; g.beginPath(); g.roundRect(4, 4, w - 8, w - 8, 14); g.fill(); g.fillStyle = '#4fd03a'; g.beginPath(); g.roundRect(20, 20, w - 40, w - 40, 8); g.fill(); g.fillStyle = '#c8ff8a'; g.fillRect(28, 28, 46, 10); });
  }

  // ---------- 地面 ----------
  function ground(root, M, fl) {
    const n = 1024, tex = canvas(n, n, g => {   // 一张图是 10 米：蓝灰的铁板，有的切成两半，角上有钉子
      const s = n / 4; g.fillStyle = '#5b6680'; g.fillRect(0, 0, n, n);
      const plate = (x, y, w, h) => {
        g.fillStyle = '#a3afc4'; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 10); g.fill();
        g.fillStyle = `hsl(${214 + rnd() * 12} ${13 + rnd() * 5}% ${57 + rnd() * 5}%)`; g.beginPath(); g.roundRect(x + 4, y + 8, w - 8, h - 12, 9); g.fill();
        for (const [i, j] of [[18, 22], [w - 18, 22], [18, h - 18], [w - 18, h - 18]]) { g.fillStyle = '#69758f'; g.beginPath(); g.arc(x + i, y + j, 5, 0, 7); g.fill(); g.fillStyle = '#b4c0d4'; g.beginPath(); g.arc(x + i - 1, y + j - 1.5, 2.6, 0, 7); g.fill(); }
      };
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = rnd(); if (k < 0.22) { plate(x * s, y * s, s / 2, s); plate((x + 0.5) * s, y * s, s / 2, s); } else if (k < 0.44) { plate(x * s, y * s, s, s / 2); plate(x * s, (y + 0.5) * s, s, s / 2); } else plate(x * s, y * s, s, s); }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,60,110' : '235,240,255'},${rnd() * 0.12})`; g.fillRect(rnd() * n, rnd() * n, 2 + rnd() * 22, 1 + rnd() * 2); }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.1, 0.1);
    const G = M.GATE, s = new THREE.Shape([[G.x0, -15], [G.x0, G.z0], [G.x1, G.z1], [G.x1, 44.5], [66, 44.5], [66, 37.5], [47, 37.5], [47, -15]].map(p => new THREE.Vector2(p[0], -p[1])));   // 西边沿着 LAB 大门斜着切，外面是操场的地
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: tex })); m.receiveShadow = true; root.add(m);

    // 一条长线，切成 8 米一段。up 是南北向
    const line = (c, x, z, l, w, up) => { for (let a = -l / 2; a < l / 2 - 0.01; a += 8) { const d = Math.min(8, l / 2 - a), k = a + d / 2; fl.add([c[0], c[1], c[2] * d / 8, c[3]], up ? x : x + k, 0.012, up ? z + k : z, d, w, 'up', up ? PI / 2 : 0); } };
    const spot = (k, x, z, w, d = w) => fl.add(F.light[k], x, 0.006, z, w, d);
    // 墙脚暗一点，发光的东西旁边亮一点
    for (let i = 0; i < 5; i++) fl.add(F.ao, 10.9 + i * 8, 0.005, -13.9, 8, 2.2);
    for (let i = 0; i < 7; i++) fl.add(F.ao, 43.3, 0.005, -11.4 + i * 8, 8, 2.2, 'up', -PI / 2);
    spot(0, 19.5, -10.2, 11, 7); spot(1, 27, -10.4, 9, 5); spot(0, 34, -12.6, 9, 9); spot(1, 37.5, 4.6, 11, 5); spot(0, 17.7, 9, 4.6); spot(2, 17.7, 13.2, 4.6); spot(1, 17.7, 17.4, 4.6); spot(0, 23, 31.4, 11); spot(0, 39.8, 9, 7); spot(2, 32.5, 15.3, 13, 9);
    for (const o of M.OBST) if (o.x > 14.6 && o.type !== 'wall' && o.type !== 'pump') spot(3, o.x, o.z, (o.w || o.r * 2) * 1.3 + 0.5, (o.d || o.r * 2) * 1.3 + 0.5);
    // 从大门进来的路：两条警示线，中间的箭头
    line(F.haz, 27.3, -8.1, 23.6, 0.45); line(F.haz, 24.4, -2.3, 13, 0.45);
    for (const [x, z, a] of [[12.9, -7, -0.67], [16.4, -6.6, -1.3], [20.4, -5.3, -1.57], [24.4, -5.3, -1.57], [34.6, -5.3, -1.57]]) fl.add(F.arrow, x, 0.014, z, 1.9, 1.9, 'up', a);
    fl.add(F.bio, 29.5, 0.013, -5.2, 4.2); fl.add(F.txt[0], 39.6, 0.013, -5.4, 4.4, 2.2);
    // 玻璃舱、电塔、传送带各有一块地
    line(F.haz, 20.1, 13.2, 13, 0.4, true); line(F.line, 17.9, 6.7, 4.4, 0.12); line(F.line, 17.9, 19.7, 4.4, 0.12);
    fl.add(F.ring, 27.5, 0.012, 9, 4.6); fl.add(F.patch, 32.5, 0.011, 15.6, 11.4, 7.6);
    fl.add(F.goal, 38.5, 0.013, 9, 5.4, 9.4); fl.add(F.lane, 23.2, 0.012, 19.4, 3.1, 11);
    // 南边：办公区、粘液池、从墙洞进来的路
    line(F.haz, 22.9, 25.9, 8.6, 0.45); fl.add(F.arrow, 20, 0.014, 24.3, 1.8, 1.8, 'up', -1.57);   // 墙洞口的箭头在 lab.js 里
    line(F.haz, 34.2, 27.2, 12.5, 0.4, true); fl.add(F.patch, 38.9, 0.011, 27.2, 8.6, 12.6); fl.add(F.txt[1], 38.9, 0.013, 35.4, 3.8, 1.9); fl.add(F.txt[2], 31, 0.013, 21.8, 3.8, 1.9);
    fl.add(F.ring, 23, 0.012, 31.4, 8.6);
    for (const [x, z] of [[21.6, -0.4], [35.4, 7.4], [28.2, 23.8], [39.2, 17.6], [17.4, 21.6]]) fl.add(F.grate, x, 0.013, z, 1.3);
    [[16.6, 2.2, 2.6, 0], [29.2, -0.4, 2.2, 1], [25.2, 12.6, 1.9, 2], [38.4, 12.9, 1.7, 1], [31.6, 32.6, 3, 2], [18.2, 35.2, 2.6, 0], [41, -8.2, 2.6, 0], [26.2, 19.8, 1.5, 1], [41.4, 27, 2.2, 2], [21.6, -9.7, 1.6, 1]].forEach(([x, z, w, k]) => fl.add(F.goo[k], x, 0.016, z, w, w, 'up', x));
    for (const [x, z, a] of [[31.2, 5.6, 0], [19, 5.9, 1], [36.8, 20.4, 2], [29.6, 20.6, 3], [40.2, -3.2, 4]]) fl.add(F.crack, x, 0.01, z, 2, 2, 'up', a);
  }

  // ---------- 北边的墙、泥土和夜里的树 ----------
  const X0 = 6, X1 = 47, TUN = 34;   // 墙从哪到哪；隧道在中间
  function back(b, glass, sg, fl) {
    const Z = -15, H = 5.5, half = 3;
    // 一格一格的铁板，隧道那里空着
    for (const [a, c] of [[X0, TUN - half], [TUN + half, X1]]) { box(b, DARK, (a + c) / 2, H / 2, Z - 0.6, c - a, H, 1); box(b, '#262b49', (a + c) / 2, 0.3, Z + 0.06, c - a, 0.6, 0.5); haz(b, (a + c) / 2, 0.36, Z + 0.325, c - a, 0.3); }
    box(b, DARK, TUN, 5.05, Z - 0.6, half * 2, 0.9, 1);
    const plate = (x, y, w, h) => { b.add(rbox(w - 0.1, h - 0.1, 0.26, 0.07), pick([['#34486c', '#4f6c98'], ['#3a5076', '#5675a2'], ['#304262', '#48638c']]), [x, y, Z]); if (rnd() < 0.5) bolts(b, [[x - w / 2 + 0.25, y + h / 2 - 0.25, Z + 0.14], [x + w / 2 - 0.25, y + h / 2 - 0.25, Z + 0.14]], '#8c98c8'); };
    for (const [a, c] of [[X0, TUN - half], [TUN + half, X1]]) { const n = Math.round((c - a) / 2.8), w = (c - a) / n; for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * w; if (i % 3 === 1) { plate(x, 1.5, w, 1.9); plate(x, 3.9, w, 2.9); } else { plate(x, 2.3, w, 3.5); plate(x, 4.7, w, 1.3); } } }
    for (const x of [8.6, 15.6, 23, 30.4, 37.7, 44.3]) { b.add(rbox(0.6, H, 0.5, 0.08), STEEL, [x, H / 2, Z + 0.12]); b.add(rbox(0.8, 0.5, 0.66, 0.08), PALE, [x, 0.28, Z + 0.16]); b.add(rbox(0.8, 0.3, 0.66, 0.08), PALE, [x, 4.5, Z + 0.16]); }

    // 泥土和草的边：一团一团挂下来，还有树根
    box(b, SOIL, (X0 + 84) / 2, 5.9, Z - 1.6, 84 - X0, 0.95, 3); box(b, ['#2f6f58', '#549f5c'], 45, 6.36, -37.8, 78, 0.14, 45.8);
    for (let x = X0 + 0.3; x < 72; x += 1.15) {
      const k = rnd(); b.add(BALL1, SOIL, [x, 5.72 - k * 0.12, Z + 0.1], [0, k * 6, 0], [0.95, 0.5 + k * 0.28, 0.48]);
      b.add(BALL1, GRASS, [x + 0.4, 6.27, Z + 0.1], [0, k * 5, 0], [1, 0.19, 0.5]);
      for (let i = 0; i < 2; i++) b.add(PETAL, pick(['#7fcf52', '#a4e25c', '#5cb04a']), [x + rnd() * 1.1, 6.2, Z + 0.45 + rnd() * 0.15], [0.9, rnd() * 6, 0], [0.16, 0.34, 0.12]);
      if (rnd() < 0.25) b.add(LEAF, pick(['#c98a66', '#8b93b8']), [x, 5.66, Z + 0.52], [1, k, 0], 0.14);
    }
    for (const [x, l] of [[10.4, 1.2], [13.2, 0.8], [24.2, 0.9], [30.9, 1.4], [37.4, 1.1], [44, 0.8]]) { const k = x % 1 - 0.4; pipe(b, [[x, 5.7, Z + 0.3], [x + 0.15 + k, 5.5 - l * 0.4, Z + 0.42], [x - 0.1, 5.5 - l, Z + 0.34]], 0.08, '#8a5638', 1, 5); pipe(b, [[x + 0.5, 5.7, Z + 0.3], [x + 0.55, 5.4, Z + 0.42], [x + 0.9, 5.3 - l * 0.4, Z + 0.36]], 0.055, '#a0673f', 1, 5); }
    // 西边露出来的那一面（操场上看得到）
    box(b, DARK, X0 + 0.1, 3, -39, 0.4, 6, 42); box(b, SOIL, X0, 6, -39, 0.7, 0.8, 42);
    // 上面的夜景：树、灌木、石头、远处的小山
    const LEAVES = [['#1f5a52', '#4fa868'], ['#24527a', '#4f9ab0'], ['#2b6a48', '#7cc45c']];
    const tree = (x, z, s, c, y = 6.3) => { b.add(POLE, ['#4a3040', '#7a5048'], [x, y + 1.3 * s, z], [0, 0, 0.05], [0.3 * s, 2.8 * s, 0.3 * s]); for (const [dx, dy, dz, r] of [[0, 3.7, 0, 1.5], [1.15, 3, 0.3, 1.05], [-1.15, 3.1, 0.2, 1.1], [0.3, 4.7, 0, 1]]) { b.add(BALL, LEAVES[c], [x + dx * s, y + dy * s, z + dz * s], [0, dx, 0], [r * s, r * 0.86 * s, r * s]); for (let i = 0; i < 7; i++) { const a = rnd() * 3 - 1.5, u = rnd() * 1.4 - 0.5, q = Math.sqrt(1 - u * u); b.add(PETAL, pick(['#8ad86a', '#5fc07a', '#3f9a78']), [x + (dx + Math.sin(a) * q * r) * s, y + (dy + u * r * 0.86) * s, z + (dz + Math.cos(a) * q * r) * s], [0.9, a, 0], [0.3 * s, 0.14 * s, 0.2 * s]); } } };
    [[9, -20.5, 1, 0], [14.6, -22.6, 1.25, 2], [22.6, -20.8, 0.95, 1], [28.4, -23, 1.3, 0], [34.5, -21.4, 1, 2], [41, -22.8, 1.25, 1], [47.4, -20.6, 1.05, 0], [54, -22, 1.3, 2], [60, -20, 1.1, 0], [67, -22.5, 1.3, 1], [74, -20.5, 1.1, 2]].forEach(t => tree(...t));
    for (let i = 0; i < 17; i++) { const x = 8 + i * 3.3 + rnd(), z = -19 - rnd() * 1.4, r = 0.55 + rnd() * 0.35; b.add(BALL1, LEAVES[i % 3], [x, 6.4 + r * 0.45, z], [0, x, 0], [r * 1.25, r * 0.8, r]); if (i % 4 === 1) b.add(BALL1, ['#6a6f98', '#a6acd0'], [x + 1.4, 6.55, z + 0.4], [0, x, 0.2], [0.55, 0.36, 0.45]); }
    for (let i = 0; i < 46; i++) { const x = 7 + rnd() * 40, z = -15.6 - rnd() * 2.6; if (i % 3) b.add(PETAL, pick(['#7fcf52', '#a4e25c']), [x, 6.4, z], [0, rnd() * 6, 0], [0.13, 0.3, 0.13]); else { b.add(TUBE, pick(['#ffd54a', '#ff9fd0', '#ffffff']), [x, 6.56, z], [0.25, rnd() * 6, 0], [0.13, 0.05, 0.13]); b.add(LEAF, '#ffb02e', [x, 6.6, z], [0, 0, 0], 0.055); } }
    for (let i = 0; i < 9; i++) { const x = 8 + i * 6.5, r = 3 + rnd() * 1.4; b.add(BALL1, ['#1f4f5e', '#3a7f78'], [x, 7.4, -31 - rnd() * 4], [0, x, 0], [r, r * 0.9, r * 0.8]); }
    for (const [x, z, r, h] of [[16, -58, 20, 17], [44, -62, 24, 21], [66, -54, 18, 16]]) b.add(BALL, ['#2e3f78', '#4f62a8'], [x, 2, z], [0, 0, 0], [r, h, 9]);

    // 墙上的管子和灯
    const P1 = ['#55739c', '#9dbcd8'];
    pipe(b, [[X0 + 0.5, 4.95, Z + 0.55], [16.6, 4.95, Z + 0.55]], 0.24, P1); pipe(b, [[23.4, 5.05, Z + 0.55], [29.4, 5.05, Z + 0.55], [29.4, 2.2, Z + 0.55], [30.9, 2.2, Z + 0.55]], 0.2, P1); pipe(b, [[37.1, 4.2, Z + 0.55], [38.4, 4.2, Z + 0.55], [38.4, 5.05, Z + 0.55], [44, 5.05, Z + 0.55]], 0.24, P1); pipe(b, [[43.6, 5.05, Z + 0.9], [43.6, 0.3, Z + 0.9]], 0.2, P1);
    for (const x of [9.6, 12.6, 15.2, 25, 28, 40, 42.6]) collar(b, [x, x > 20 && x < 30 || x > 37 ? 5.05 : 4.95, Z + 0.55], 0.33, 'x');
    pipe(b, [[11.3, 4.95, Z + 0.6], [11.3, 3.9, Z + 0.6], [12.4, 3.9, Z + 0.6], [12.4, 0.2, Z + 0.6]], 0.15, P1); collar(b, [12.4, 2.3, Z + 0.6], 0.22, 'y', YEL);
    pipe(b, [[17.3, 5.5, -13.4], [16.2, 5.5, -13.4], [16.2, 4.1, -13.8], [14.3, 4.1, -14.2], [14.3, 4.1, Z]], 0.24, ['#52d820', '#c4ff6a'], 1.7); collar(b, [17.1, 5.5, -13.4], 0.36, 'x'); collar(b, [14.3, 4.1, Z + 0.3], 0.36, 'z'); collar(b, [15.2, 4.1, -14], 0.32, 'x');
    pipe(b, [[25.1, 5.05, Z + 0.6], [25.1, 4.3, Z + 0.6], [26, 4.3, Z + 0.5], [26, 3.3, Z + 0.5]], 0.2, ['#52d820', '#c4ff6a'], 1.7); collar(b, [25.1, 4.75, Z + 0.6], 0.3, 'y'); collar(b, [26, 3.72, Z + 0.5], 0.32, 'y');
    const lamp = (x, y, w, col, k = 2) => { b.add(rbox(w + 0.24, 0.34, 0.3, 0.08), STEEL, [x, y, Z + 0.28]); b.add(rbox(w, 0.2, 0.34, 0.07), col, [x, y - 0.02, Z + 0.34], [0, 0, 0], 1, k); };
    lamp(TUN, 5.05, 2.2, ['#ffb92e', '#fff0a8']); lamp(10, 3.3, 1.2, '#7fe9ff'); lamp(40.9, 5.2, 0.1, '#7fe9ff');
    for (const [x, y] of [[22.9, 3.2], [37.7, 2.9], [15.6, 2.7], [44.3, 3.3]]) { b.add(rbox(0.7, 0.8, 0.34, 0.1), PALE, [x, y, Z + 0.4]); b.add(rbox(0.44, 0.5, 0.1, 0.06), ['#4fd82a', '#c0ff6a'], [x, y, Z + 0.57], [0, 0, 0], 1, 1.8); }
    // 大门后面那段墙：牌子、表、一排柜子
    sg.add(S.lab, 10.2, 2.35, Z + 0.5, 2.5, 1.04, 'front'); b.add(rbox(2.7, 1.2, 0.3, 0.08), DARK, [10.2, 2.35, Z + 0.3]);
    for (const [x, c] of [[13.5, 0], [14.5, 1]]) { b.add(rbox(0.94, 2.3, 0.8, 0.08), c ? ['#3f7fb0', '#7fc4ea'] : ['#5a5fae', '#9aa2e8'], [x, 1.2, Z + 0.55]); for (let i = 0; i < 3; i++) box(b, INK, x, 1.95 - i * 0.14, Z + 0.96, 0.5, 0.05, 0.03); box(b, '#ffd23c', x + 0.3, 1.2, Z + 0.97, 0.07, 0.3, 0.06); }
    sg.add(S.gauge, 9, 3.95, Z + 0.3, 0.8, 0.8, 'front'); sg.add(S.gauge, 30.1, 3.3, Z + 0.5, 0.75, 0.75, 'front'); sg.add(S.go, 24.3, 2.6 + 1.6, Z + 0.42, 1.2, 0.6, 'front'); fl.add(F.tri, 38.35, 1.6, Z + 0.42, 1, 1, 'front'); fl.add(F.sign, 45.6, 2.2, Z + 0.2, 1.1, 1.1, 'front');

    // 隧道：八角形的黄黑框，往里一圈一圈，最里面发绿光
    const arch = (z, k, t, d, col) => { const A = [[-2.2, 0], [-2.2, 2.7], [-1.25, 3.9], [1.25, 3.9], [2.2, 2.7], [2.2, 0]].map(p => [p[0] * k, p[1] * k]); for (let i = 0; i < 5; i++) { const [x, y] = A[i], [u, v] = A[i + 1], l = Math.hypot(u - x, v - y), a = Math.atan2(v - y, u - x), ox = -Math.sin(a) * t / 2, oy = Math.cos(a) * t / 2; col((TUN + (x + u) / 2 + ox), (y + v) / 2 + oy, z, l + t * 0.42, t, d, a); } };
    arch(Z + 0.2, 1, 0.78, 0.7, (x, y, z, l, t, d, a) => { b.add(rbox(+l.toFixed(3), t, d, 0.08), ['#3a4064', '#59649a'], [x, y, z], [0, 0, a]); haz(b, x, y, z + d / 2 + 0.012, +(l - 0.34).toFixed(3), t * 0.62, [0, 0, a]); });
    for (let i = 0; i < 4; i++) { const g = i / 3; arch(Z - 0.9 - i * 1.3, 0.98 - i * 0.02, 0.5, 1.3, (x, y, z, l, t, d, a) => box(b, ['#25405a', '#2a6a5a', '#2f8a52', '#3fb04a'][i], x, y, z, l, t, d, [0, 0, a])); if (i < 3) arch(Z - 1.4 - i * 1.3, 0.94 - i * 0.02, 0.2, 0.24, (x, y, z, l, t, d, a) => box(b, ['#4a6a88', '#4a9a80', '#58c068'][i], x, y, z, l, t, d, [0, 0, a])); }
    box(b, '#2c5a5c', TUN, -0.02, Z - 2.8, 4.6, 0.1, 5.6); box(b, '#1fa03c', TUN, 2, Z - 5.9, 5, 4.4, 0.1);
    for (const [x, y, r] of [[0, 1.5, 1.35], [-0.8, 1, 0.9], [0.8, 1.2, 1], [0.3, 2.2, 0.9]]) b.add(DRUM, ['#3df02a', '#6dff3a'], [TUN + x, y, Z - 5.82 + r * 0.02], [PI / 2, 0, 0], [r, 0.04, r], 5);
    for (let i = 0; i < 3; i++) box(b, ['#2f5f68', '#4f9a88'], TUN + 1.1, 0.16 + i * 0.3, Z - 3.6 - i * 0.5, 1.7, 0.32, 0.5);
    b.add(POLE, ['#3a8a4a', '#6fd060'], [TUN - 1.4, 0.45, Z - 2.6], [0, 0, 0], [0.36, 0.9, 0.36]); fl.add(F.light[0], TUN, 0.07, Z - 1.4, 4.4, 4);

    // 东边地面上的草地，比墙矮一点点；南头露出泥土
    box(b, ['#2f6f58', '#549f5c'], 66, 3.86, 11.5, 39.4, 0.14, 53); box(b, SOIL, 66, 3, 37.8, 39.2, 1.7, 0.7); box(b, ['#3a2c48', '#6a4450'], 66, 1.1, 37.8, 39.2, 2.3, 0.6); box(b, SOIL, 65.5, 5, Z + 0.2, 37, 2.4, 0.4);
    for (let i = 0; i < 17; i++) { const k = rnd(); b.add(BALL1, SOIL, [47 + i * 1.15, 3.2, 38.1], [0, k * 6, 0], [0.9, 0.6, 0.4]); b.add(BALL1, GRASS, [47.2 + i * 1.15, 3.84, 38.1], [0, k * 6, 0], [0.95, 0.18, 0.5]); }
    [[52.5, -8, 1, 1], [55.5, 1.5, 1.2, 0], [51.8, 10.5, 0.95, 2], [56, 18.5, 1.25, 1], [52.4, 27, 1, 0], [55, 34.5, 1.1, 2], [63, -4, 1.4, 2], [64, 9, 1.3, 1], [63.5, 24, 1.4, 0]].forEach(([x, z, s, c]) => tree(x, z, s, c, 3.9));
    for (let i = 0; i < 12; i++) { const z = -11 + i * 4.3, r = 0.6 + rnd() * 0.35, x = 48.3 + rnd() * 1.2; b.add(BALL1, LEAVES[i % 3], [x, 3.95 + r * 0.4, z], [0, z, 0], [r * 1.2, r * 0.8, r]); b.add(BALL1, LEAVES[(i + 2) % 3], [x + r, 3.95 + r * 0.25, z + 0.3], [0, z, 0], [r * 0.8, r * 0.6, r * 0.7]); if (i % 3 === 0) b.add(BALL1, ['#5a6a98', '#a0b4d4'], [x - 0.2, 4, z + 1.9], [0, x, 0.2], [0.5, 0.32, 0.42]); }
    for (let i = 0; i < 70; i++) { const x = 46.9 + rnd() * 9, z = -12 + rnd() * 49; if (i % 4) b.add(PETAL, pick(['#6cc058', '#8fdc62', '#4fa060']), [x, 3.94, z], [0, rnd() * 6, 0], [0.16, 0.32, 0.16]); else { b.add(TUBE, pick(['#ffd54a', '#ff9fd0', '#ffffff']), [x, 4.1, z], [0.25, rnd() * 6, 0], [0.14, 0.05, 0.14]); b.add(LEAF, '#ffb02e', [x, 4.14, z], [0, 0, 0], 0.06); } }
  }

  // 东边的矮墙：顶上能走，朝西那一面有管子和灯
  function side(b, sg, fl) {
    const X = 45.4, z0 = -12, z1 = 38, L = z1 - z0, zm = (z0 + z1) / 2;
    box(b, DARK, X, 2, zm, 1.9, 4, L);
    box(b, DARK, X, 2.7, -13.5, 2, 5.4, 3);
    for (let z = z0 + 1.25; z < z1; z += 2.5) { b.add(rbox(0.24, 2.9, 2.36, 0.07), pick([['#34486c', '#54729e'], ['#3c5278', '#5f7eaa']]), [44.5, 2.05, z]); b.add(rbox(2.04, 0.16, 2.44, 0.05), pick([['#54729e', '#8aa6c8'], ['#4e6a94', '#7f9cc0']]), [X, 3.95, z]); }
    for (const s of [44.62, 46.18]) onTop(b, s, 4.045, zm, L, 0.3, true); haz(b, 44.36, 0.35, zm, L, 0.34, [0, -PI / 2, 0]); haz(b, X, 3.85, z1 + 0.02, 1.9, 0.26);
    for (let z = z0 + 2.5; z < z1; z += 7.5) b.add(rbox(0.5, 4, 0.5, 0.08), STEEL, [44.44, 1.98, z]);
    const P1 = ['#55739c', '#9dbcd8'];
    pipe(b, [[44.05, 3.2, z0 - 2], [44.05, 3.2, 3.2], [44.05, 1.2, 3.2], [44.05, 1.2, 14.4], [44.05, 3.2, 14.4], [44.05, 3.2, z1 - 0.6], [44.05, 0.1, z1 - 0.6]], 0.19, P1); pipe(b, [[44.1, 2.3, 15.5], [44.1, 2.3, 27.5], [44.1, 0.1, 27.5]], 0.15, ['#52d820', '#c4ff6a'], 1.7);
    for (const z of [-9, -2, 17.6, 25, 33]) collar(b, [44.05, 3.2, z], 0.28, 'z'); for (const z of [15.6, 20.8, 27]) collar(b, [44.1, 2.3, z], 0.24, 'z');
    for (const [z, c] of [[-6, AQUA], [1, '#ffd86a'], [8.9, AQUA], [18.5, '#ffd86a'], [30.5, AQUA]]) { b.add(rbox(0.3, 0.34, 1.7, 0.08), STEEL, [44.3, 2.75 - (z === 18.5 ? 0.9 : 0), z]); b.add(rbox(0.34, 0.2, 1.4, 0.07), c, [44.24, 2.75 - (z === 18.5 ? 0.9 : 0), z], [0, 0, 0], 1, 1.9); }
    for (const z of [-8.6, 23.4, 35.6]) { b.add(rbox(0.7, 1.5, 1.3, 0.1), STEEL, [44, 0.76, z]); b.add(rbox(0.74, 0.12, 1.34, 0.05), PALE, [44, 1.5, z]); box(b, ['#4fd82a', '#c0ff6a'], 43.64, 1.05, z, 0.05, 0.3, 0.8, [0, 0, 0]); }
    fl.add(F.sign, 44.32, 1.9, -3.4, 1.3, 1.3, -PI / 2); fl.add(F.tri, 44.32, 2.1, 5.8, 1.3, 1.3, -PI / 2);
  }

  // 南边：全都很矮，镜头从这边看过来。一条发光的粘液沟、管子、箱子顶
  function south(b, fl) {
    const x0 = 15.6, x1 = 64, L = x1 - x0, xm = (x0 + x1) / 2;
    b.add(rbox(+L.toFixed(2), 0.3, 0.5, 0.06), ['#3a4064', '#59649a'], [xm, 0.14, 38.3]); onTop(b, xm, 0.302, 38.3, L, 0.34); haz(b, xm, 0.15, 38.56, L, 0.2);
    box(b, ['#3fa52a', '#5fd838'], xm, 0.02, 40.9, L, 0.06, 1.5, [0, 0, 0]); for (const z of [40, 41.8]) b.add(rbox(+L.toFixed(2), 0.24, 0.34, 0.05), STEEL, [xm, 0.1, z]);
    for (let i = 0; i < 24; i++) { const x = x0 + 1 + i * 1.95 + rnd(), r = 0.16 + rnd() * 0.26; b.add(DRUM, ['#8cf04a', '#b6ff6a'], [x, 0.06, 40.6 + rnd() * 0.7], [0, 0, 0], [r * 1.5, 0.03, r * 0.8], 1.4); }
    for (const [x, w] of [[20.5, 2], [36.5, 2.4]]) { b.add(rbox(w, 0.16, 2.3, 0.05), PALE, [x, 0.27, 40.9]); for (const s of [-1, 1]) onTop(b, x + s * (w / 2 - 0.12), 0.356, 40.9, 2.2, 0.18, true); }
    pipe(b, [[x0, 0.3, 42.9], [26, 0.3, 42.9], [26, 0.3, 43.6], [x1, 0.3, 43.6]], 0.26, ['#55739c', '#a9c6e0']); pipe(b, [[24, 0.24, 39.3], [33.6, 0.24, 39.3], [33.6, 0.1, 40.6]], 0.16, ['#52d820', '#c4ff6a'], 1.6);
    for (const x of [18, 23, 30, 37, 43]) collar(b, [x, 0.3, x < 26 ? 42.9 : 43.6], 0.36, 'x'); for (const x of [25, 29, 32.6]) collar(b, [x, 0.24, 39.3], 0.24, 'x', YEL);
    for (const [x, z, s] of [[17.4, 39.2, 0], [30.6, 42.6, 1], [41.4, 39.3, 1], [44.6, 42.4, 0], [22.4, 43.7, 1]]) { b.add(rbox(1.3, 0.62, 1.1, 0.07), STEEL, [x, 0.31, z]); b.add(rbox(1.36, 0.14, 1.16, 0.05), PALE, [x, 0.56, z]); fl.add(s ? F.sign : F.tri, x, 0.64, z, 0.8); }
    // 再往南是草坡
    b.add(rbox(52, 0.5, 15, 0.12), ['#4a3040', '#5cae58'], [40.6, 0.2, 52.2]); for (let i = 0; i < 38; i++) { b.add(BALL1, GRASS, [15.4 + i * 1.3, 0.34, 44.9], [0, i, 0], [0.95, 0.24, 0.5]); if (i % 3 === 0) b.add(BALL1, ['#2b6a48', '#7cc45c'], [16 + i * 1.3, 0.5, 46.8 + rnd()], [0, i, 0], [0.8, 0.45, 0.6]); }
  }

  // ---------- 大罐子、屏幕 ----------
  function machines(b, glass, sg, fl, M) {
    const [T, C, I] = M.SOLID.filter(o => o.z > -13.5 && o.z < -13 && o.x > 14);
    // 大玻璃罐
    { const { x, z } = T, rx = 2.25, rz = 1.68;
      b.add(SQUIRCLE, DARK, [x, 0.2, z], [0, 0, 0], [2.4, 0.4, 1.8]); b.add(DRUM, STEEL, [x, 0.6, z], [0, 0, 0], [2.36, 0.5, 1.78]); b.add(DRUM, PALE, [x, 0.9, z], [0, 0, 0], [2.4, 0.16, 1.8]);
      for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; b.add(rbox(0.34, 0.24, 0.12, 0.05), i % 2 ? '#ffd23c' : SLIME, [x + Math.sin(a) * 2.36, 0.6, z + Math.cos(a) * 1.78], [0, a, 0], 1, 1.5); }
      jar(b, glass, x, z, 0.98, 4.9, rx, rz, ['#3fe01a', '#a8ff3c'], 3, 0.9, '#ecffe0');
      b.add(DRUM, PALE, [x, 4.98, z], [0, 0, 0], [2.4, 0.3, 1.8]); b.add(new THREE.CylinderGeometry(0.93, 1, 1, 28), ['#66719f', '#a9b6e0'], [x, 5.55, z], [0, 0, 0], [2.36, 0.9, 1.77]); b.add(SQUIRCLE, STEEL, [x, 6.1, z], [0, 0, 0], [2.3, 0.3, 1.7]); b.add(SQUIRCLE, PALE, [x, 6.42, z], [0, 0, 0], [2.24, 0.4, 1.64]);
      for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.42; b.add(LEAF, '#e2e9ff', [x + Math.sin(a) * 2.4, 4.98, z + Math.cos(a) * 1.8], [0, 0, 0], 0.09); }
      for (const s of [-1, 1]) { b.add(rbox(0.22, 4.1, 0.3, 0.06), STEEL, [x + s * 2.28, 2.95, z + 0.2]); } sg.add(S.gauge, x, 5.55, z + 1.76, 0.72, 0.72, 'front'); sg.add(S.star, x, T.h + 0.03, z, 2.6, 2.2); }
    // 屏幕：左边一大块，右边一个机柜
    { const { x, z } = C, f = z + 1.4;
      b.add(rbox(5.9, 0.95, 2.6, 0.1), DARK, [x, 0.48, z]); b.add(rbox(4.3, 2.7, 2.7, 0.14), STEEL, [x - 0.85, 2.25, z]); b.add(rbox(4.34, 0.2, 2.8, 0.06), PALE, [x - 0.85, 3.5, z]); b.add(rbox(1.66, 3.3, 2.56, 0.12), ['#434c78', '#6f7bb0'], [x + 2.15, 1.65, z]); b.add(rbox(1.7, 0.3, 2.6, 0.06), PALE, [x + 2.15, 3.45, z]);
      b.add(rbox(4.06, 2.1, 0.1, 0.05), '#232845', [x - 0.85, 2.28, f - 0.05]); sg.add(S.dna, x - 1.86, 2.28, f + 0.012, 1.94, 1.9, 'front'); sg.add(S.beat, x + 0.15, 2.28, f + 0.012, 1.94, 1.9, 'front');
      b.add(rbox(4.2, 0.34, 0.5, 0.06), PALE, [x - 0.85, 0.98, f - 0.25], [0.35, 0, 0]); for (let i = 0; i < 14; i++) b.add(CUBE, pick(['#ffd23c', '#ff7a6a', AQUA, SLIME, '#e8eeff']), [x - 2.7 + i * 0.285, 1.1, f - 0.12], [0.35, 0, 0], [0.18, 0.08, 0.14], 1.5);
      sg.add(S.code, x + 2.15, 2.75, z + 1.3, 1.3, 0.9, 'front'); for (let i = 0; i < 4; i++) box(b, '#2a2f50', x + 2.15, 1.9 - i * 0.16, z + 1.29, 1.1, 0.07, 0.03); b.add(rbox(0.9, 0.34, 0.1, 0.05), ['#ffa51f', '#ffe27a'], [x + 2.15, 0.95, z + 1.31], [0, 0, 0], 1, 1.8); haz(b, x - 0.85, 0.3, z + 1.315, 4.1, 0.26);
      sg.add(S.star, x - 0.85, C.h + 0.03, z, 2.2); }
    // 第二个罐子：铁的，前面开一扇长窗，里面是粉紫色的泡泡水
    { const { x, z } = I;
      b.add(SQUIRCLE, DARK, [x, 0.25, z], [0, 0, 0], [1.98, 0.5, 1.78]); b.add(DRUM, ['#565f94', '#8d9ad0'], [x, 2.7, z], [0, 0, 0], [1.82, 4.6, 1.64]); for (const y of [0.95, 3.9]) b.add(DRUM, PALE, [x, y, z], [0, 0, 0], [1.92, 0.22, 1.74]); b.add(SQUIRCLE, STEEL, [x, 4.95, z], [0, 0, 0], [1.9, 0.3, 1.7]); b.add(SQUIRCLE, PALE, [x, 5.3, z], [0, 0, 0], [1.84, 0.4, 1.64]);
      b.add(rbox(1.5, 2.6, 0.3, 0.14), PALE, [x, 2.42, z + 1.58]); b.add(rbox(1.14, 2.24, 0.34, 0.12), ['#b03ae0', '#ff9aea'], [x, 2.42, z + 1.62], [0, 0, 0], 1, 1.5); for (const [u, v, r] of [[-0.25, 1.8, 0.13], [0.2, 2.2, 0.17], [-0.1, 2.75, 0.11], [0.28, 3, 0.09], [-0.3, 3.2, 0.07]]) b.add(DRUM, '#ffe0ff', [x + u, v, z + 1.795], [PI / 2, 0, 0], [r, 0.02, r], 1.6);
      for (const s of [-1, 1]) { bar(b, [x + 1.3 + s * 0.26, 0.2, z + 1.5], [x + 1.3 + s * 0.26, 5.1, z + 1.5], 0.05, '#ffd23c'); } for (let i = 0; i < 9; i++) bar(b, [x + 1.04, 0.6 + i * 0.5, z + 1.5], [x + 1.56, 0.6 + i * 0.5, z + 1.5], 0.04, '#ffd23c');
      haz(b, x - 0.1, 4.42, z + 1.66, 1.6, 0.3); sg.add(S.star, x, I.h + 0.03, z, 2.3); }
  }

  // ---------- 场地里的东西 ----------
  const DRAW = {
    deck(b, o) {   // 高台：上面是亮的铁板，底下缩进去，有柱子
      const { x, z, w, d, h } = o, e = z + d / 2, l = x - w / 2, r = x + w / 2, n = z - d / 2;
      box(b, ['#262b49', '#3a4268'], x, 0.4, z, w - 0.7, 0.8, d - 0.7); box(b, ['#4c5682', '#8f9bcb'], x, h - 0.15, z, w, 0.3, d);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.add(rbox(w / 4 - 0.12, 0.05, d / 2 - 0.34, 0.02), (i + j) % 2 ? '#b4cbe0' : '#a5bfd8', [l + (i + 0.5) * w / 4, h - 0.012, z + (j - 0.5) * (d / 2 - 0.16)]);
      haz(b, x, h - 0.15, e + 0.012, w, 0.28); haz(b, l - 0.012, h - 0.15, z, d, 0.28, [0, -PI / 2, 0]); haz(b, r + 0.012, h - 0.15, z, d, 0.28, [0, PI / 2, 0]); onTop(b, x, h + 0.016, e - 0.14, w, 0.24);
      for (let i = 0; i < 5; i++) { b.add(rbox(0.3, 0.72, 0.3, 0.05), STEEL, [l + 0.25 + i * (w - 0.5) / 4, 0.36, e - 0.2]); }
      for (const k of [1.3, 5.7]) { b.add(rbox(1.3, 0.5, 0.3, 0.06), STEEL, [l + k, 0.27, e - 0.42]); b.add(rbox(0.8, 0.16, 0.08, 0.03), ['#ffa51f', '#ffe27a'], [l + k, 0.3, e - 0.26], [0, 0, 0], 1, 1.7); }
      for (let i = 0; i < 6; i++) bar(b, [l + 0.15 + i * (w - 0.3) / 5, h, n + 0.1], [l + 0.15 + i * (w - 0.3) / 5, h + 0.85, n + 0.1], 0.05, '#ffc928'); for (const y of [0.45, 0.85]) bar(b, [l + 0.15, h + y, n + 0.1], [r - 0.15, h + y, n + 0.1], 0.055, '#ffc928');
    },
    step(b, o) { const { x, z, w, d, h } = o, f = z + d / 2; box(b, ['#4c5682', '#7c88b8'], x, h / 2, z, w, h, d); b.add(rbox(w, 0.1, d, 0.03), PALE, [x, h - 0.05, z]); haz(b, x - w / 2 - 0.012, h - 0.17, z, d, 0.22, [0, -PI / 2, 0]); haz(b, x, h - 0.2, f + 0.012, w, 0.2); onTop(b, x - w / 2 + 0.14, h + 0.012, z, d - 0.1, 0.2, true); for (let i = 0; i < 3; i++) box(b, '#6b76a8', x - 0.05 + i * 0.22, h + 0.006, z, 0.07, 0.012, d - 0.4); },
    brain(b, o, k) {   // 大脑在 moving 里
      const { x, z, r, h } = o; b.add(DRUM, DARK, [x, 1.1, z], [0, 0, 0], [r, 0.24, r]); b.add(DRUM, STEEL, [x, 1.3, z], [0, 0, 0], [r * 0.95, 0.3, r * 0.95]); b.add(DRUM, PALE, [x, 1.48, z], [0, 0, 0], [r * 0.9, 0.12, r * 0.9]);
      jar(b, k.glass, x, z, 1.54, 3.3, r * 0.82, r * 0.82, ['#12b4d8', '#6ff4ff'], 2.3, 0.92, '#e8fdff');
      b.add(DRUM, PALE, [x, 3.36, z], [0, 0, 0], [r * 0.93, 0.16, r * 0.93]); b.add(DRUM, STEEL, [x, 3.55, z], [0, 0, 0], [r * 0.88, 0.26, r * 0.88]); b.add(DRUM, PALE, [x, h - 0.12, z], [0, 0, 0], [r * 0.94, 0.24, r * 0.94]);
      for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.5; b.add(rbox(0.26, 0.14, 0.08, 0.03), i % 2 ? '#ffd23c' : AQUA, [x + Math.sin(a) * r * 0.95, 1.3, z + Math.cos(a) * r * 0.95], [0, a, 0], 1, 1.7); }
      k.sg.add(S.star, x, h + 0.03, z, 1.9); pipe(b, [[x + 1.2, 1.3, z - 0.7], [x + 2, 1.3, z - 0.7], [x + 2, 1.05, z - 0.7]], 0.1, ['#55739c', '#9dbcd8']);
    },
    rack(b, o, k) {   // 试管靠后放，前面留出站人的地方
      const { x, z, w, d, h } = o, t = z - d / 2 + 0.3;
      b.add(rbox(w - 0.3, h - 0.1, d - 0.24, 0.08), STEEL, [x, (h - 0.1) / 2, z]); b.add(rbox(w, 0.16, d, 0.05), PALE, [x, h - 0.08, z]); haz(b, x, 0.16, z + d / 2 - 0.1, w - 0.4, 0.2);
      for (const s of [-1, 1]) { b.add(rbox(0.9, 0.46, 0.08, 0.04), ['#5f6ba0', '#8d99ca'], [x + s * 0.95, 0.62, z + d / 2 - 0.1]); box(b, '#ffd23c', x + s * 0.95, 0.72, z + d / 2 - 0.04, 0.34, 0.06, 0.05); } k.fl.add(F.sign, x, 0.62, z + d / 2 - 0.1, 0.62, 0.62, 'front');
      for (const y of [0.16, 0.56]) b.add(rbox(1.9, 0.09, 0.44, 0.03), ['#333a5e', '#525d8e'], [x + 0.45, h + y, t]); for (const s of [-1, 1]) b.add(rbox(0.1, 0.62, 0.44, 0.03), ['#333a5e', '#525d8e'], [x + 0.45 + s * 0.95, h + 0.3, t]);
      [['#58e02a', '#b6ff5a'], ['#ff3fa0', '#ff9ad4'], ['#a04bff', '#d8a6ff'], ['#ffb01f', '#ffe56a']].forEach((c, i) => { const q = x - 0.24 + i * 0.46, l = [0.62, 0.8, 0.5, 0.72][i]; b.add(POLE, c, [q, h + 0.1 + l / 2, t], [0, 0, 0], [0.145, l, 0.145], 1.7); k.glass.add(POLE, '#eafcff', [q, h + 0.55, t], [0, 0, 0], [0.17, 1, 0.17]); b.add(HOOP, '#f4fbff', [q, h + 1.05, t], [PI / 2, 0, 0], [0.18, 0.18, 0.3]); });
      // 左边一个圆烧瓶
      b.add(BALL, ['#1fb8e8', '#8ff0ff'], [x - 1.1, h + 0.3, t + 0.02], [0, 0, 0], [0.3, 0.27, 0.3], 1.5); k.glass.add(BALL, '#eafcff', [x - 1.1, h + 0.34, t + 0.02], [0, 0, 0], 0.35); b.add(POLE, ['#9fdcf0', '#eafcff'], [x - 1.1, h + 0.76, t + 0.02], [0, 0, 0], [0.1, 0.34, 0.1]); b.add(HOOP, '#f4fbff', [x - 1.1, h + 0.93, t + 0.02], [PI / 2, 0, 0], [0.13, 0.13, 0.3]);
      k.sg.add(S.star, x - 0.1, h + 0.012, z + 0.3, 0.72);
    },
    pod(all, o, key) {   // 下面的高度按 2.8 米写，实际矮一些就整个压扁，人站在后面能露出头
      const { x, z, r, n } = o, h = 2.8, f = o.h / h, flat = to => ({ add: (g, c, p, q, s = 1, w) => to.add(g, c, [p[0], p[1] * f, p[2]], q, Array.isArray(s) ? [s[0], s[1] * f, s[2]] : [s, s * f, s], w) });
      const b = flat(all), k = { glass: flat(key.glass) }, C = [[['#4fc81f', '#c0ff5a'], '#8dff3c'], [['#ff9a3a', '#ffe48a'], '#ffb84a'], [['#2a9be0', '#9fe9ff'], '#5cd4ff']][n];
      b.add(DRUM, DARK, [x, 0.14, z], [0, 0, 0], [r, 0.28, r]); b.add(DRUM, STEEL, [x, 0.38, z], [0, 0, 0], [r * 0.95, 0.3, r * 0.95]); b.add(DRUM, PALE, [x, 0.56, z], [0, 0, 0], [r * 0.92, 0.1, r * 0.92]); b.add(rbox(0.6, 0.18, 0.08, 0.03), C[0][1], [x, 0.38, z + r * 0.95], [0, 0, 0], 1, 1.7);
      b.add(DISC, C[0][1], [x, 0.63, z], [0, 0, 0], r * 0.82, 1.8); k.glass.add(WALL, C[1], [x, 1.45, z], [0, 0, 0], [r * 0.85, 1.7, r * 0.85]);   // 后面不放背景，人走到后面还看得见
      b.add(DRUM, PALE, [x, 2.34, z], [0, 0, 0], [r * 0.94, 0.14, r * 0.94]); b.add(DRUM, STEEL, [x, 2.5, z], [0, 0, 0], [r * 0.88, 0.22, r * 0.88]); b.add(DRUM, PALE, [x, h - 0.1, z], [0, 0, 0], [r * 0.92, 0.2, r * 0.92]); key.sg.add(S.star, x, o.h + 0.03, z, 1.2);
      if (n === 0) {   // 一坨史莱姆
        b.add(BALL, ['#1f8a2a', '#4fd040'], [x, 1, z], [0, 0, 0], [0.6, 0.48, 0.56], 1.1); b.add(BALL1, '#4fd040', [x + 0.1, 1.45, z], [0, 0, 0], [0.24, 0.2, 0.24], 1.1); for (const s of [-1, 1]) { b.add(BALL1, '#ffffff', [x + s * 0.2, 1.12, z + 0.47], [0, 0, 0], [0.15, 0.17, 0.09], 1.5); b.add(BALL1, '#1c3020', [x + s * 0.18, 1.12, z + 0.555], [0, 0, 0], [0.07, 0.08, 0.03]); } b.add(SMILE, '#1c5020', [x, 0.92, z + 0.545], [0, 0, PI], [0.12, 0.09, 0.1]);
      } else if (n === 1) {   // 小苗苗，会长成食人花
        b.add(new THREE.CylinderGeometry(0.42, 0.32, 0.42, 12), ['#b4532e', '#ee8a58'], [x, 0.83, z]); b.add(POLE, '#5a3a30', [x, 1.04, z], [0, 0, 0], [0.38, 0.04, 0.38]); bar(b, [x, 1, z], [x + 0.06, 1.42, z], 0.06, '#3fa03a'); for (const s of [-1, 1]) b.add(BALL1, ['#2f8f34', '#7fe050'], [x + 0.05 + s * 0.3, 1.25, z + 0.06], [0, 0, s * 0.5], [0.28, 0.07, 0.15]);
        b.add(BALL, ['#d8306a', '#ff86b0'], [x + 0.06, 1.68, z], [0, 0, 0], [0.36, 0.3, 0.32], 1.1); for (const s of [-1, 1]) { b.add(BALL1, '#ffffff', [x + 0.06 + s * 0.14, 1.76, z + 0.27], [0, 0, 0], [0.09, 0.1, 0.06], 1.4); b.add(BALL1, '#3a1430', [x + 0.06 + s * 0.13, 1.76, z + 0.32], [0, 0, 0], [0.04, 0.05, 0.03]); } b.add(SMILE, '#ffffff', [x + 0.06, 1.62, z + 0.3], [0.1, 0, PI], [0.13, 0.09, 0.14], 1.4);
      } else {   // 睡着的小僵尸
        zombie(b, x, 0.62, z, 0.76, { skin: ['#6fb04a', '#a8e070'], hair: ['#4a3226', '#6a4a34'], shirt: ['#6a6f8a', '#8f95b4'], pants: '#3a3550', eye: '#2a3a20' }, 2);
      }
    },
    tesla(b, o, k) {
      const { x, z, r, h } = o; b.add(DRUM, DARK, [x, 0.16, z], [0, 0, 0], [r, 0.32, r]); b.add(DRUM, STEEL, [x, 0.45, z], [0, 0, 0], [r * 0.86, 0.3, r * 0.86]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add(CUBE, i % 2 ? '#ffc928' : INK, [x + Math.sin(a) * r * 0.97, 0.18, z + Math.cos(a) * r * 0.97], [0, a, 0], [r * 0.52, 0.18, 0.1]); }
      b.add(new THREE.CylinderGeometry(0.34, 0.5, 2.2, 14), ['#5a3aa0', '#a884ff'], [x, 1.6, z]); for (let i = 0; i < 7; i++) b.add(RING, i % 2 ? ['#d8781f', '#ffb04a'] : ['#e8902a', '#ffcf6a'], [x, 0.78 + i * 0.27, z], [PI / 2, 0, 0], [0.62 - i * 0.03, 0.62 - i * 0.03, 0.75]);
      b.add(DRUM, PALE, [x, 2.68, z], [0, 0, 0], [0.5, 0.14, 0.5]); b.add(BALL, ['#7f6ae0', '#e8dcff'], [x, h - 0.5, z], [0, 0, 0], [0.9, 0.48, 0.9], 1.15); b.add(new THREE.TorusGeometry(0.88, 0.09, 6, 24), '#9feaff', [x, h - 0.5, z], [PI / 2, 0, 0], 1, 1.8); b.add(DRUM, ['#b9a8f0', '#f2ecff'], [x, h - 0.05, z], [0, 0, 0], [0.66, 0.1, 0.66]); k.sg.add(S.star, x, h + 0.02, z, 1.15); k.fl.add(F.tri, x, 1.3, z + 0.7, 0.62, 0.62, 'front');
    },
    labcrate(b, o, k) {
      const { x, z, w, d, h } = o; b.add(rbox(w, h, d, 0.1), STEEL, [x, h / 2, z]); for (const i of [-1, 1]) for (const j of [-1, 1]) b.add(rbox(0.26, h, 0.26, 0.06), PALE, [x + i * (w / 2 - 0.11), h / 2, z + j * (d / 2 - 0.11)]); b.add(rbox(w + 0.04, 0.18, d + 0.04, 0.05), PALE, [x, h - 0.09, z]); b.add(rbox(w + 0.04, 0.16, d + 0.04, 0.05), PALE, [x, 0.08, z]);
      k.fl.add(F.sign, x, h / 2, z + d / 2 + 0.03, 0.96, 0.96, 'front'); k.sg.add(S.green, x, h + 0.014, z, 1.1, 0.9);
    },
    arm(b, o) { const { x, z, r, h } = o; b.add(DRUM, DARK, [x, 0.15, z], [0, 0, 0], [r, 0.3, r]); b.add(new THREE.CylinderGeometry(0.78, 0.95, 0.7, 22), YEL, [x, 0.62, z]); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; if (i % 2) b.add(CUBE, INK, [x + Math.sin(a) * 0.87, 0.62, z + Math.cos(a) * 0.87], [0.12 * Math.cos(a), a, 0], [0.2, 0.36, 0.06]); } b.add(DRUM, STEEL, [x, 1.05, z], [0, 0, 0], [0.84, 0.2, 0.84]); b.add(DRUM, PALE, [x, h - 0.15, z], [0, 0, 0], [0.72, 0.3, 0.72]); },
    belt(b, o) {   // 一格一格的带子在 moving 里走
      const { x, z, w, d, h } = o; box(b, ['#262b49', '#3a4268'], x, 0.42, z, w - 0.3, 0.84, d - 0.3); for (const s of [-1, 1]) { b.add(rbox(w, 0.34, 0.16, 0.06), YEL, [x, h - 0.17, z + s * (d / 2 - 0.08)]); b.add(POLE, STEEL, [x + s * (w / 2 - 0.3), h - 0.36, z], [PI / 2, 0, 0], [0.34, d - 0.34, 0.34]); }
      haz(b, x, h - 0.18, z + d / 2 + 0.012, w - 0.2, 0.22); for (let i = 0; i < 5; i++) { b.add(rbox(0.28, 0.6, 0.24, 0.05), STEEL, [x - w / 2 + 0.5 + i * (w - 1) / 4, 0.3, z + d / 2 - 0.16]); } for (let i = 0; i < 4; i++) { const q = x - w / 2 + 1.5 + i * 2; b.add(POLE, ['#5f6ba0', '#8d99ca'], [q, 0.34, z + d / 2 - 0.17], [PI / 2, 0, 0], [0.22, 0.1, 0.22]); b.add(POLE, i % 2 ? SLIME : '#ffb02e', [q, 0.34, z + d / 2 - 0.12], [PI / 2, 0, 0], [0.1, 0.06, 0.1], 1.7); }
    },
    chute(b, o, k) {   // 大嘴机器：实验室的球门。嘴朝西，里面是空的，球滚进去就被“吃”掉
      const { x, z, d, h } = o, f = x - 1, g = ['#3fa83a', '#8be84e'], g2 = ['#56c840', '#b4ff6a'], hw = d / 2;
      b.add(rbox(2.3, 0.34, d + 0.5, 0.12), g2, [x + 0.05, h - 0.17, z]); b.add(rbox(0.4, 0.46, d + 0.7, 0.16), ['#a8324a', '#ff6f8a'], [f + 0.06, h - 0.24, z]);   // 上嘴唇
      for (const s of [-1, 1]) { b.add(rbox(2.3, h - 0.1, 0.34, 0.12), g, [x + 0.1, h / 2 - 0.05, z + s * (hw + 0.05)]); b.add(rbox(0.4, h - 0.1, 0.44, 0.16), ['#a8324a', '#ff6f8a'], [f + 0.06, h / 2 - 0.05, z + s * (hw + 0.06)]); }
      b.add(rbox(0.5, h + 0.1, d + 0.5, 0.14), g, [x + 1.2, h / 2 + 0.05, z]); for (let i = 0; i < 3; i++) b.add(TIP, ['#ffb02e', '#ffe27a'], [x + 1.3, h + [0.3, 0.42, 0.3][i], z + (i - 1) * 0.55], [0, 0, -0.15], [0.24, [0.5, 0.75, 0.5][i], 0.24]); box(b, ['#8a2456', '#d8507e'], x + 0.93, 1.05, z, 0.06, 2.1, d - 0.3); b.add(DRUM, '#3a1038', [x + 0.89, 1.05, z], [0, 0, PI / 2], [0.85, 0.04, 1.3]); b.add(RING, '#ff8fb0', [x + 0.87, 1.05, z], [0, PI / 2, 0], [1.3, 0.85, 0.5]);
      b.add(DRUM, ['#e04a80', '#ff8fb4'], [x - 0.75, 0.03, z], [0, 0, 0], [1.5, 0.07, 1.35]); box(b, '#c23a6c', x - 0.5, 0.07, z, 1.7, 0.012, 0.09);   // 舌头贴在地上，球从上面滚过去
      for (let i = 0; i < 8; i++) { const q = z - hw + 0.42 + i * (d - 0.84) / 7; b.add(G4, '#ffffff', [f + 0.02, h - 0.62, q], [PI, PI / 4, 0], [0.26, i % 7 ? 0.42 : 0.6, 0.2], 1.3); }
      // 眼睛鼓在后面，头顶留着站人；朝西南看
      for (const s of [-1, 1]) { const q = z + s * 1.35; b.add(POLE, g, [x + 1.25, h + 0.1, q], [0, 0, 0], [0.5, 0.5, 0.5]); b.add(BALL, '#ffffff', [x + 1.2, h + 0.62, q], [0, 0, 0], 0.62, 1.3); b.add(BALL, '#6a3ad8', [x + 0.9, h + 0.68, q + 0.32], [0, 0, 0], 0.32); b.add(BALL1, '#1d1638', [x + 0.78, h + 0.7, q + 0.44], [0, 0, 0], 0.21); b.add(LEAF, '#ffffff', [x + 0.66, h + 0.84, q + 0.5], [0, 0, 0], 0.08, 1.6); b.add(BALL, g2, [x + 1.32, h + 0.78, q - 0.06], [0, 0, 0], [0.62, 0.56, 0.64]); }
      for (const [u, v, r] of [[-0.5, 1.5, 0.24], [0.3, 0.9, 0.34], [0.7, 1.7, 0.18], [-0.4, 0.6, 0.15]]) b.add(DRUM, '#3f9a3a', [x + u, v, z + hw + 0.215], [PI / 2, 0, 0], [r, 0.03, r]);
      haz(b, x + 0.1, 0.22, z + hw + 0.225, 2.1, 0.26); bolts(b, [[x - 0.7, 2, z + hw + 0.23], [x + 1, 2, z + hw + 0.23]], '#d8ffb0'); k.sg.add(S.star, x - 0.02, h + 0.02, z, 1.6);
    },
    server(b, o) {   // 小灯在 moving 里闪
      const { x, z, w, d, h } = o; box(b, ['#2f3557', '#454f7e'], x, h / 2, z, w - 0.1, h - 0.1, d - 0.1); b.add(rbox(w, 0.2, d, 0.06), PALE, [x, h - 0.1, z]); b.add(rbox(w, 0.26, d, 0.06), DARK, [x, 0.13, z]);
      for (let i = 0; i < 3; i++) { const q = z + (i - 1) * 0.96; b.add(rbox(0.1, 2, 0.84, 0.05), ['#3f4874', '#5f6ba0'], [x - w / 2 + 0.03, 1.3, q]); for (let j = 0; j < 5; j++) box(b, '#232845', x - w / 2 - 0.022, 0.62 + j * 0.34, q + 0.12, 0.02, 0.2, 0.5); } b.add(rbox(w - 0.3, 2, 0.1, 0.05), ['#3f4874', '#5f6ba0'], [x, 1.3, z + d / 2 - 0.03]); for (let j = 0; j < 5; j++) box(b, '#232845', x + 0.1, 0.62 + j * 0.34, z + d / 2 + 0.022, 0.9, 0.2, 0.02);
      for (const s of [-1, 1]) b.add(HOOP, INK, [x, h + 0.005, z + s * 0.95], [PI / 2, 0, 0], [0.34, 0.34, 0.1]); pipe(b, [[x + 0.3, h - 0.3, z - d / 2], [x + 0.3, h - 0.3, z - d / 2 - 0.5], [x + 1.9, h - 0.3, z - d / 2 - 0.5]], 0.1, ['#8a4ad8', '#c792ff']);
    },
    desk(b, o, k) {
      const { x, z, w, d, h } = o, a = o.z > 27, f = z + d / 2; b.add(rbox(w, 0.16, d, 0.05), PALE, [x, h - 0.08, z]); for (const s of [-1, 1]) { b.add(rbox(0.8, h - 0.14, d - 0.16, 0.06), STEEL, [x + s * (w / 2 - 0.45), (h - 0.14) / 2, z]); for (let i = 0; i < 2; i++) { b.add(rbox(0.6, 0.36, 0.06, 0.03), ['#5f6ba0', '#8d99ca'], [x + s * (w / 2 - 0.45), 0.32 + i * 0.44, f - 0.08]); box(b, '#ffd23c', x + s * (w / 2 - 0.45), 0.38 + i * 0.44, f - 0.03, 0.26, 0.05, 0.04); } } box(b, '#2a2f50', x, 0.55, z - 0.2, w - 1.6, 0.95, 0.1);
      // 电脑放在靠北那边
      b.add(rbox(0.3, 0.3, 0.16, 0.04), STEEL, [x - 0.3, h + 0.12, z - 0.42]); b.add(rbox(1.36, 0.96, 0.16, 0.06), ['#333a5e', '#525d8e'], [x - 0.3, h + 0.66, z - 0.45]); k.sg.add(a ? S.chart : S.face, x - 0.3, h + 0.66, z - 0.36, 1.2, 0.82, 'front'); b.add(rbox(0.96, 0.05, 0.3, 0.02), '#454e7c', [x - 0.3, h + 0.02, z + 0.08]); for (let i = 0; i < 3; i++) box(b, '#a9b5de', x - 0.3, h + 0.05, z + i * 0.08, 0.84, 0.02, 0.05);
      b.add(POLE, a ? '#ff7a9a' : '#5cc4ff', [x + 0.72, h + 0.12, z - 0.2], [0, 0, 0], [0.11, 0.24, 0.11]); box(b, '#ffffff', x + 1.05, h + 0.012, z + 0.15, 0.42, 0.015, 0.54, [0, 0.25, 0]); for (let i = 0; i < 3; i++) box(b, '#7a86b4', x + 1.05, h + 0.022, z + 0.02 + i * 0.12, 0.28, 0.012, 0.03, [0, 0.25, 0]);
      b.add(POLE, a ? ['#a04bff', '#d8a6ff'] : ['#58e02a', '#b6ff5a'], [x - 1.25, h + 0.2, z - 0.35], [0, 0, 0], [0.12, 0.4, 0.12], 1.6);
    },
    pool(b, o) {
      const { x, z, r, h } = o; b.add(DRUM, ['#3fa52a', '#62dc34'], [x, h / 2 - 0.02, z], [0, 0, 0], [r - 0.14, h, r - 0.14], 1.15); for (const [q, c] of [[2.5, '#8cf04a'], [1.7, '#a6ff5c']]) b.add(new THREE.RingGeometry(q, q + 0.2, 30), c, [x, h - 0.012, z], flat, 1, 1.15);
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; b.add(CUBE, i % 2 ? '#ffc928' : '#34374f', [x + Math.sin(a) * (r - 0.1), h / 2 - 0.01, z + Math.cos(a) * (r - 0.1)], [0, a, 0], [0.84, h, 0.32]); }
      for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 1.2 + (i * 0.37) % 1.6, s = 0.1 + (i % 4) * 0.05; b.add(BALL1, ['#7ee83e', '#dcff9a'], [x + Math.sin(a) * q, h - 0.02, z + Math.cos(a) * q], [0, 0, 0], [s, s * 0.7, s], 1.3); } for (const [u, v, s] of [[-3.3, 1.3, 0.5], [2.9, 2, 0.4], [0.6, 3.35, 0.45]]) b.add(BALL1, ['#4fb82e', '#8cf04a'], [x + u, 0.03, z + v], [0, 0, 0], [s, 0.06, s * 0.7], 1.2);
    },
    pump(b, o, k) {   // 喷粘液的泵，水柱在 moving 里
      const { x, z, r, h } = o; b.add(DRUM, DARK, [x, 0.3, z], [0, 0, 0], [r, 0.5, r]); b.add(DRUM, ['#565f94', '#a3b0de'], [x, 1, z], [0, 0, 0], [r * 0.8, 1.2, r * 0.8]); for (const y of [0.62, 1.5]) b.add(DRUM, YEL, [x, y, z], [0, 0, 0], [r * 0.88, 0.14, r * 0.88]); b.add(DRUM, ['#58d030', '#a6ff5c'], [x, h - 0.16, z], [0, 0, 0], [r * 0.92, 0.32, r * 0.92], 1.3);
      for (let i = 0; i < 10; i++) { const a = i * 0.628, l = [0.5, 0.25, 0.7, 0.35][i % 4]; b.add(POLE, ['#8cf04a', '#a6ff5c'], [x + Math.sin(a) * r * 0.86, h - 0.2 - l / 2, z + Math.cos(a) * r * 0.86], [0, 0, 0], [0.13, l, 0.13], 1.3); b.add(BALL1, '#8cf04a', [x + Math.sin(a) * r * 0.86, h - 0.2 - l, z + Math.cos(a) * r * 0.86], [0, 0, 0], 0.15, 1.3); }
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; bar(b, [x + Math.sin(a) * 0.5, 1.15, z + Math.cos(a) * 0.5], [x + Math.sin(a) * 1, 1.4, z + Math.cos(a) * 1], 0.14, '#98a5d6', POLE); } k.fl.add(F.sign, x, 1.06, z + r * 0.82, 0.56, 0.56, 'front'); k.sg.add(S.star, x, h + 0.02, z, 1);
    },
    toxic(b, o, k) {
      const { x, z, r, h } = o; b.add(DRUM, ['#e08a14', '#ffc93a'], [x, h / 2, z], [0, 0, 0], [r * 0.94, h - 0.06, r * 0.94]); for (const y of [0.1, h / 2 - 0.3, h / 2 + 0.32, h - 0.07]) b.add(DRUM, ['#4a5078', '#6f7aa8'], [x, y, z], [0, 0, 0], [r, 0.1, r]); b.add(DRUM, ['#58d030', '#a6ff5c'], [x, h - 0.03, z], [0, 0, 0], [r * 0.84, 0.06, r * 0.84], 1.4);
      for (const [a, l] of [[-0.7, 0.4], [0.9, 0.55], [1.25, 0.25]]) { b.add(POLE, '#8cf04a', [x + Math.sin(a) * r, h - l / 2, z + Math.cos(a) * r], [0, 0, 0], [0.09, l, 0.09], 1.3); b.add(BALL1, '#8cf04a', [x + Math.sin(a) * r, h - l, z + Math.cos(a) * r], [0, 0, 0], 0.11, 1.3); } k.fl.add(F.sign, x, h / 2, z + r + 0.01, 0.56, 0.56, 'front');
    }
  };
  const G4 = new THREE.ConeGeometry(1, 1, 4);

  // 飞碟：停在空中，顶是平的，能站。挡在镜头和小朋友中间会变透明
  function drones(root, list, mat) {
    for (const [x, y, z] of list) {
      const b = new Batch(), at = (dx, dy, dz) => [dx, dy, dz];
      b.add(DRUM, ['#6a76b0', '#a9b6e6'], at(0, -0.16, 0), [0, 0, 0], [1.78, 0.24, 1.38]); b.add(DRUM, ['#aab6e4', '#e2e9ff'], at(0, -0.03, 0), [0, 0, 0], [1.68, 0.06, 1.28]); b.add(new THREE.CylinderGeometry(1, 0.55, 1, 24), ['#4a4f8c', '#7c86c4'], at(0, -0.5, 0), [0, 0, 0], [1.66, 0.46, 1.26]); b.add(DRUM, '#8dff3c', at(0, -0.76, 0), [0, 0, 0], [0.8, 0.08, 0.6], 1.8);
      b.add(DISC, '#ffffff', at(0, 0.008, 0), [0, 0, 0], [0.98, 1, 0.98]); b.add(DISC, '#4aa8f5', at(0, 0.014, 0), [0, 0, 0], [0.86, 1, 0.86]); b.add(STAR, '#ffe45a', at(0, 0.02, 0), [0, 0, 0], 0.7, 1.3);
      const m = new THREE.Mesh(b.geometry(), mat); m.position.set(x, y, z); m.onBeforeRender = mat.userData.look; root.add(m);
    }
  }

  // 玻璃：边上亮、中间几乎看不见（颜色越浓越看得见），左边一道竖的反光。所有玻璃合成一个，只画一次
  function glassMat() {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    m.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vN3; varying vec3 vP3;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vN3 = normalMatrix * normal; vP3 = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vN3; varying vec3 vP3;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        'vec3 gn = normalize(vN3); float ge = 1.0 - max(0.0, dot(gn, normalize(-vP3))); float gs = smoothstep(0.07, 0.03, abs(gn.x + 0.56)) + 0.6 * smoothstep(0.03, 0.01, abs(gn.x + 0.4));\n float gc = 1.0 - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));\n diffuseColor.a = 0.05 + 0.26 * gc + 0.8 * pow(ge, 2.6) + gs * 0.5;\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), gs * 0.6);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'labglass';
    return m;
  }

  // ---------- 会动的 ----------
  function moving({ root, mat, M, seen }, veilMat) {
    const find = t => M.OBST.find(o => o.type === t), O = new THREE.Object3D(), col = new THREE.Color(), lit = new THREE.MeshBasicMaterial();
    const own = (q, x, y, z, parent = root, shadow = true) => { const m = new THREE.Mesh(q.geometry(), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = shadow; parent.add(m); return m; };
    const many = (geo, m, n) => { const q = new THREE.InstancedMesh(geo, m, n); q.frustumCulled = false; root.add(q); return q; };
    const set = (q, i, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix(); q.setMatrixAt(i, O.matrix); };
    const done = (q, n) => { q.count = n; q.visible = n > 0; q.instanceMatrix.needsUpdate = true; };

    // 大罐子里的小僵尸：深绿的影子，眼睛发光
    const tank = M.SOLID.find(o => o.x === 19.5), zb = new Batch(); zombie(zb, 0, -1.1, 0, 1.55, { skin: ['#1a5c22', '#2c7a2a'], hair: '#12401c', shirt: '#184f20', pants: '#12401c', eye: '#f4ff7a' }, 1);
    const swim = own(zb, tank.x, 2.9, tank.z, root, false);
    // 大脑：两半，弯弯的沟，一张小脸
    const br = find('brain'), bb = new Batch(), lobe = new THREE.SphereGeometry(1, 34, 22), LP = lobe.attributes.position, deep = new Float32Array(LP.count);
    for (let i = 0; i < LP.count; i++) { const x = LP.getX(i), y = LP.getY(i), z = LP.getZ(i), w = Math.sin(x * 7 + 2.4 * Math.sin(y * 4 + z * 2)) * Math.sin(y * 6 + z * 7 + 2 * Math.sin(x * 4)), gap = Math.exp(-((x / 0.09) ** 2)) * (y > -0.3 ? 1 : 0), k = 1 + 0.07 * w - 0.16 * gap; deep[i] = Math.max(0, Math.min(1, 0.55 + w * 0.55 - gap * 0.7)); LP.setXYZ(i, x * k, y * k, z * k); }
    lobe.computeVertexNormals(); bb.add(lobe, '#ffffff', [0, 0, 0], [0, 0, 0], [0.86, 0.62, 0.72]);
    { const a = new THREE.Color('#8a4fd0'), c = new THREE.Color('#e2b4ff'); for (let i = 0; i < deep.length; i++) { col.copy(a).lerp(c, deep[i]); bb.c[i * 3] = col.r * 1.3; bb.c[i * 3 + 1] = col.g * 1.3; bb.c[i * 3 + 2] = col.b * 1.3; } }
    bb.add(BALL1, '#a868e0', [0, -0.52, -0.1], [0, 0, 0], [0.26, 0.3, 0.24]); for (const s of [-1, 1]) { bb.add(BALL1, '#ffffff', [s * 0.26, -0.06, 0.66], [0, 0, 0], [0.15, 0.17, 0.1], 1.5); bb.add(BALL1, '#2c1450', [s * 0.24, -0.06, 0.755], [0, 0, 0], [0.075, 0.09, 0.03]); bb.add(BALL1, '#ff9ad0', [s * 0.46, -0.22, 0.58], [0, 0, 0], [0.09, 0.05, 0.05], 1.2); } bb.add(SMILE, '#4a2080', [0, -0.2, 0.71], [0, 0, PI], [0.1, 0.07, 0.12]);
    const mind = own(bb, br.x, 2.45, br.z, root, false);

    // 机械臂：肩、肘、爪子。爪子一直在 3 米以上
    const ar = find('arm'), be = find('belt'), L1 = 2.9, L2 = 2.8, turn = new THREE.Group(); turn.position.set(ar.x, 1.75, ar.z); root.add(turn);
    const u1 = new Batch(), u2 = new Batch(), u3 = new Batch(), joint = (q, y, z, r, w) => { q.add(DRUM, ['#4c5682', '#7c88b8'], [0, y, z], [0, 0, PI / 2], [r, w, r]); q.add(DRUM, AQUA, [0, y, z], [0, 0, PI / 2], [r * 0.5, w + 0.06, r * 0.5], 1.6); };
    u1.add(DRUM, YEL, [0, -0.3, 0], [0, 0, 0], [0.62, 0.3, 0.62]); joint(u1, 0, 0, 0.5, 0.95); u1.add(rbox(0.56, L1, 0.62, 0.12), YEL, [0, L1 / 2, 0]); for (const s of [-1, 1]) u1.add(rbox(0.1, L1 - 1, 0.3, 0.04), '#3a3f60', [s * 0.27, L1 / 2, 0]); joint(u1, L1, 0, 0.42, 0.86);
    u2.add(rbox(0.44, L2, 0.48, 0.1), YEL, [0, L2 / 2, 0]); u2.add(rbox(0.5, 0.4, 0.54, 0.06), '#3a3f60', [0, L2 * 0.55, 0]); u2.add(POLE, PALE, [0, L2 * 0.42, 0.33], [0, 0, 0], [0.09, L2 * 0.5, 0.09]); joint(u2, L2, 0, 0.32, 0.66);
    u3.add(DRUM, STEEL, [0, -0.28, 0], [0, 0, 0], [0.24, 0.4, 0.24]); u3.add(rbox(0.9, 0.22, 0.4, 0.07), YEL, [0, -0.5, 0]); for (const s of [-1, 1]) { bar(u3, [s * 0.36, -0.5, 0], [s * 0.6, -0.84, 0], 0.13, '#ffb92e', POLE); bar(u3, [s * 0.6, -0.82, 0], [s * 0.3, -1.22, 0], 0.11, '#ffcf3c', POLE); u3.add(BALL1, '#3a3f60', [s * 0.6, -0.83, 0], [0, 0, 0], 0.16); }
    const a1 = own(u1, 0, 0, 0, turn), a2 = own(u2, 0, L1, 0, a1), a3 = own(u3, 0, L2, 0, a2);
    // 传送带：带子、瓶子、箱子
    const slat = many(new Batch().add(CUBE, ['#3f4470', '#6a74a8'], [0, 0, 0], [0, 0, 0], [0.4, 0.08, 1.24]).geometry(), mat, 21), jb = new Batch(), cb = new Batch(); slat.receiveShadow = true;
    jb.add(POLE, '#ffffff', [0, 0.26, 0], [0, 0, 0], [0.22, 0.5, 0.22], 1.5); jb.add(POLE, '#e8eeff', [0, 0.55, 0], [0, 0, 0], [0.15, 0.1, 0.15]); jb.add(POLE, '#ffffff', [0, 0.64, 0], [0, 0, 0], [0.18, 0.1, 0.18], 0.6); cb.add(rbox(0.6, 0.54, 0.6, 0.05), ['#d06a1e', '#ffa63e'], [0, 0.27, 0]); for (const a of [0, PI / 2]) cb.add(CUBE, '#3a4468', [0, 0.27, 0], [0, a, 0], [0.14, 0.56, 0.62]); cb.add(CUBE, SLIME, [0, 0.555, 0], [0, 0, 0], [0.2, 0.03, 0.2], 1.4);
    const jars = many(jb.geometry(), mat, 4), boxes = many(cb.geometry(), mat, 4); ['#8dff3c', '#ff6ac0', '#55e6ff', '#c08aff'].forEach((c, i) => jars.setColorAt(i, col.set(c))); jars.castShadow = boxes.castShadow = true;

    // 圆点：罐子里的泡泡、粘液池的水柱，一起画
    const dots = many(BALL1, lit, 90), pool = find('pool'), V = [{ x: tank.x, z: tank.z + 0.4, y0: 1.1, y1: 4.4, r: 1.5, n: 12, c: '#eaffb0', s: 0.13 }, { x: br.x, z: br.z + 0.1, y0: 1.65, y1: 3.1, r: 0.95, n: 8, c: '#e2ffff', s: 0.07 }, ...M.OBST.filter(o => o.type === 'pod').map((o, i) => ({ x: o.x, z: o.z + 0.1, y0: 0.6, y1: 1.7, r: 0.65, n: 4, c: ['#eaffb0', '#fff6c8', '#e2ffff'][i], s: 0.06 }))];
    // 电塔的小闪电
    const zag = new Batch(); { let p = [0.8, 0, 0]; [[1.15, 0.28, 0.1], [1.4, 0.02, -0.08], [1.72, 0.26, 0.06], [1.95, -0.1, 0], [2.2, 0.06, 0.04]].forEach((q, i) => { bar(zag, p, q, 0.055 - i * 0.008, '#ffffff'); p = q; }); }
    const te = find('tesla'), arcs = many(zag.geometry(), new THREE.MeshBasicMaterial({ color: '#c8f6ff' }), 5);
    // 屏幕上的心跳线和 DNA
    const beatTex = canvas(256, 64, g => { g.strokeStyle = '#8dff3c'; g.lineWidth = 6; g.lineJoin = g.lineCap = 'round'; g.beginPath(); [[-4, 36], [70, 36], [84, 26], [98, 36], [112, 40], [126, 6], [142, 60], [156, 36], [186, 36], [200, 24], [216, 36], [260, 36]].forEach(p => g.lineTo(...p)); g.stroke(); });
    beatTex.wrapS = THREE.RepeatWrapping; beatTex.repeat.set(1.3, 1);
    const con = M.SOLID.find(o => o.x === 27), cz = con.z + 1.4, beat = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), new THREE.MeshBasicMaterial({ map: beatTex, transparent: true })); beat.position.set(con.x + 0.15, 2.34, cz + 0.05); root.add(beat);
    const dna = many(BALL1, lit, 33), DX = con.x - 1.86; for (let i = 0; i < 33; i++) dna.setColorAt(i, col.set(i < 11 ? '#7ff2ff' : i < 22 ? '#ff9ae0' : '#4f9ae8'));
    // 一闪一闪的小灯：机房、飞碟
    const LED = []; for (const o of M.OBST) if (o.type === 'server') { for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 2; k++) LED.push([o.x - o.w / 2 - 0.04, 0.62 + j * 0.34, o.z + (i - 1) * 0.96 + 0.04 + k * 0.17, 0]); for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) LED.push([o.x - 0.2 + k * 0.2, 0.62 + j * 0.34, o.z + o.d / 2 + 0.04, 1]); }
    const leds = many(CUBE, lit, LED.length), HUE = ['#8dff3c', '#55e6ff', '#ffd23c', '#ff6a8a'].map(c => new THREE.Color(c)), OFF = new THREE.Color('#3a446c'); LED.forEach(([x, y, z, f], i) => { set(leds, i, x, y, z, f ? 0.11 : 0.03, 0.1, f ? 0.03 : 0.11); leds.setColorAt(i, OFF); });
    const rim = many(new Batch().add(BALL1, '#ffffff', [0, 0, 0], [0, 0, 0], 1, 1.6).geometry(), veilMat, M.DRONES.length * 8); rim.onBeforeRender = veilMat.userData.look; for (let i = 0; i < rim.instanceMatrix.count; i++) rim.setColorAt(i, col.set(i % 2 ? '#ffe45a' : '#8dff3c'));

    let blink = -1;
    return t => {
      if (swim.visible = seen(tank.x, 3, tank.z, 3)) { swim.position.y = 2.95 + Math.sin(t * 0.9) * 0.16; swim.rotation.set(0, Math.sin(t * 0.5) * 0.35, Math.sin(t * 0.7) * 0.13); }
      if (mind.visible = seen(br.x, 2.5, br.z, 1.5)) { mind.position.y = 2.45 + Math.sin(t * 1.6) * 0.09; mind.rotation.y = Math.sin(t * 0.6) * 0.4; const k = 1 + Math.sin(t * 3.2) * 0.02; mind.scale.set(k, 2 - k, k); }
      if (turn.visible = seen(ar.x, 3, ar.z + 1.5, 5)) {
        const dip = Math.max(0, Math.sin(t * 0.8)), R = be.z - ar.z - 0.25 - 0.3 * (1 - dip), up = 2.72 + (1 - dip) * 0.6, D = Math.hypot(R, up), f = Math.atan2(R, up), p1 = f - Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)), p2 = Math.atan2(R - Math.sin(p1) * L1, up - Math.cos(p1) * L1);
        turn.rotation.y = Math.sin(t * 0.4) * 0.55; a1.rotation.x = p1; a2.rotation.x = p2 - p1; a3.rotation.x = -p2; a3.scale.x = 1.1 - 0.4 * dip;
      }
      if (slat.visible = jars.visible = boxes.visible = seen(be.x, 1, be.z, 5)) {
        const v = t * 0.7, W = be.w - 0.3; for (let i = 0; i < 21; i++) set(slat, i, be.x - W / 2 + 0.2 + (i * W / 21 + v) % W * 0.99, be.h - 0.04, be.z, 1); slat.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < 8; i++) { const k = (i * W / 8 + v) % W, s = Math.min(1, k * 3, (W - k) * 3); set(i % 2 ? boxes : jars, i >> 1, be.x - W / 2 + k, be.h, be.z + (i % 3 - 1) * 0.16, Math.max(0.01, s), Math.max(0.01, s), Math.max(0.01, s), 0, i); } jars.instanceMatrix.needsUpdate = boxes.instanceMatrix.needsUpdate = true;
      }
      let n = 0; const put = (x, y, z, s, c) => { set(dots, n, x, y, z, s); dots.setColorAt(n++, col.set(c)); };
      for (const q of V) if (seen(q.x, (q.y0 + q.y1) / 2, q.z, 2.5)) for (let i = 0; i < q.n; i++) { const k = (t * (0.16 + (i % 3) * 0.05) + i * 0.37) % 1, a = i * 2.4; put(q.x + Math.sin(a) * q.r * (0.5 + (i % 4) * 0.16) + Math.sin(t * 2 + i) * 0.05, q.y0 + (q.y1 - q.y0) * k, q.z + Math.cos(a) * q.r * 0.5, q.s * (0.6 + (i % 3) * 0.4) * Math.min(1, (1 - k) * 8), q.c); }
      if (seen(pool.x, 1, pool.z, 4)) for (let i = 0; i < 40; i++) { const k = (t * 0.9 + (i >> 2) * 0.1) % 1, a = (i % 4) * 1.571 + 0.785, d = 1 + k * 1.5; put(pool.x + Math.sin(a) * d, 1.42 + 1.3 * k - 2.55 * k * k, pool.z + Math.cos(a) * d, 0.15 - k * 0.04, i % 8 < 4 ? '#8cf04a' : '#c4ff7a'); }
      done(dots, n); if (n && dots.instanceColor) dots.instanceColor.needsUpdate = true;
      if (arcs.visible = seen(te.x, 3.3, te.z, 2.5)) { const k = Math.floor(t * 14); for (let i = 0; i < 5; i++) { const h = Math.sin(k * 12.9 + i * 78.2) * 43758.5, q = h - Math.floor(h); set(arcs, i, te.x, te.h - 0.5, te.z, q < 0.35 ? 0.001 : 0.75 + q * 0.3, q < 0.35 ? 0.001 : (i % 2 ? 1 : -1), 1, 0, i * 1.257 + q * 1.2, (q - 0.5) * 0.9); } arcs.instanceMatrix.needsUpdate = true; }
      if (beat.visible = dna.visible = seen(con.x, 2, cz, 3)) {
        beatTex.offset.x = -(t * 0.35) % 1;
        for (let i = 0; i < 11; i++) { const y = 1.62 + i * 0.132, a = t * 1.5 + i * 0.55, s = Math.sin(a) * 0.42, c = Math.cos(a) * 0.03; set(dna, i, DX + s, y, cz + 0.06 + c, 0.075, 0.075, 0.03); set(dna, i + 11, DX - s, y, cz + 0.06 - c, 0.075, 0.075, 0.03); set(dna, i + 22, DX, y, cz + 0.04, Math.max(0.02, Math.abs(s)), 0.022, 0.01); } dna.instanceMatrix.needsUpdate = true;
      }
      const s1 = seen(41.8, 1.3, 21, 2.5), s2 = seen(41.8, 1.3, 33, 2.5), k = Math.floor(t * 5);
      if ((leds.visible = s1 || s2) && k !== blink) { blink = k; for (let i = 0; i < LED.length; i++) if ((i * 7 + k) % 5 === 0) { const h = Math.sin(i * 12.9 + k * 3.7) * 43758.5, q = h - Math.floor(h); leds.setColorAt(i, q < 0.35 ? OFF : HUE[i * 13 % 4]); } leds.instanceColor.needsUpdate = true; }
      n = 0; for (const [x, y, z] of M.DRONES) for (let i = 0; i < 8; i++) { const a = i * 0.7854 + t * 0.8; set(rim, n++, x + Math.sin(a) * 1.76, y - 0.17, z + Math.cos(a) * 1.36, 0.13); } rim.instanceMatrix.needsUpdate = true; rim.visible = M.DRONES.some(d => seen(...d, 2));
    };
  }

  window.LabParts = window.LabParts || {};
  LabParts.room = function (kit) {
    const { root, b, M, stickers } = kit, glass = new Batch(), fl = stickers(root, 2048, drawFloor), sg = stickers(root, 1024, drawScreens), k = { glass, fl, sg };
    ground(root, M, fl); back(b, glass, sg, fl); side(b, sg, fl); south(b, fl); machines(b, glass, sg, fl, M);
    for (const o of M.OBST) if (o.x > 14.6 && DRAW[o.type]) DRAW[o.type](b, o, k);
    for (const x of [9.5, 18, 27, 40]) sg.add(S.star, x, 6.47, -16.6, 2.3); for (const z of [-7, 5, 17, 30]) sg.add(S.star, 45.4, 4.06, z, 1.6);
    const veilMat = veil('#6a7ac0', 0.3); drones(root, M.DRONES, veilMat);
    fl.done(); sg.done(0.45);
    const tick = moving(kit, veilMat), g = new THREE.Mesh(glass.geometry(), glassMat()); g.renderOrder = 2; root.add(g);
    return tick;
  };
})();
