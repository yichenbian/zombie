// 学校：教学楼和操场、游乐场、跑道球场、花园、交通小镇、小农场。不动的东西按位置合并成一格一格的网格，镜头外面的不画。
(function () {
  const { Batch, ZoneBatch, G } = Models;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];

  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function decal(tex, w, d, x, z, rot = 0, y = 0.02) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, y, z); m.receiveShadow = true;
    return m;
  }

  const LEAF = new THREE.OctahedronGeometry(1, 0);
  const BLOB = new THREE.IcosahedronGeometry(1, 3);
  // 下面这些三角形少，地图大、东西多也画得动
  const BALL = new THREE.IcosahedronGeometry(1, 2), BALL1 = new THREE.IcosahedronGeometry(1, 1);
  const CUBE = new THREE.BoxGeometry(1, 1, 1), ROD = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), POLE = new THREE.CylinderGeometry(1, 1, 1, 10), TUBE = new THREE.CylinderGeometry(1, 1, 1, 6, 1), DRUM = new THREE.CylinderGeometry(1, 1, 1, 24), TIP = new THREE.ConeGeometry(1, 1, 6, 1, true), HOOP = new THREE.TorusGeometry(1, 0.12, 6, 20);
  const GABLE = new THREE.CylinderGeometry(1, 1, 1, 3, 1); GABLE.rotateX(Math.PI / 2);   // 三角形的屋顶，倒过来用
  const PETAL = new THREE.BufferGeometry();   // 一片叶子：四个小三角形拼的尖顶
  PETAL.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, 0, 0, -1, 0, 1, 0, 0, 0, -1, -1, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0], 3)); PETAL.computeVertexNormals();
  // 圆角方块（省三角形的版本）
  const rcache = {};
  function rbox(w, h, d, r = 0.05) {
    const key = [w, h, d, r].join();
    if (rcache[key]) return rcache[key];
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, half = [w / 2, h / 2, d / 2];
    for (let i = 0; i < P.count; i++) {
      const v = [P.getX(i), P.getY(i), P.getZ(i)].map((q, k) => Math.abs(q) > half[k] * 0.9 ? q : Math.sign(q) * (half[k] - r));
      const c = v.map((q, k) => Math.max(r - half[k], Math.min(half[k] - r, q))), n = v.map((q, k) => q - c[k]), l = Math.hypot(...n) || 1;
      N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l); P.setXYZ(i, c[0] + n[0] / l * r, c[1] + n[1] / l * r, c[2] + n[2] / l * r);
    }
    return (rcache[key] = g);
  }
  const box = (b, col, x, y, z, w, h, d, rot) => b.add(CUBE, col, [x, y, z], rot, [w, h, d]);
  // 从 a 到 c 的一根杆子
  const UP = new THREE.Vector3(0, 1, 0);
  function bar(b, a, c, r = 0.09, col = '#ffffff', geo = ROD) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A), m = A.addScaledVector(d, 0.5), l = d.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    b.add(geo, col, [m.x, m.y, m.z], [e.x, e.y, e.z], [r, l, r]);
  }
  const GREENS = ['#7fbf3f', '#93cc48', '#6aae3a', '#a9d653', '#5d9f38'];
  // 树叶的颜色：绿、粉（樱花）、黄
  const TONES = [[['#3c7a34', '#86c243'], GREENS], [['#c2557f', '#ffb3cb'], ['#ff9fbf', '#ffc4d8', '#f283a8', '#ffe0ea']], [['#c47a1e', '#ffd04f'], ['#ffc23a', '#ffdc6b', '#f0a02a', '#ffe79a']]];
  const RAINBOW = ['#ff6b6b', '#ffa63d', '#ffd93d', '#6fcf5a', '#4aa8f5', '#a57be8'];
  function foliage(b, x, y, z, r, leaves = 30, tone = 0, core = BALL) {
    b.add(core, TONES[tone][0], [x, y, z], [0, rnd() * 6, 0], [r, r * 0.88, r]);
    for (let i = 0; i < leaves; i++) {
      const a = rnd() * 6.283, u = rnd() * 1.7 - 0.7, s = Math.sqrt(Math.max(0, 1 - u * u)), k = r * 0.98, z1 = Math.max(1, r / 1.5);
      b.add(PETAL, pick(TONES[tone][1]), [x + Math.sin(a) * s * k, y + u * k * 0.88, z + Math.cos(a) * s * k], [rnd() * 1.6 - 0.8 + 0.7 * s * Math.cos(a), rnd() * 6, rnd() * 1.6 - 0.8 - 0.7 * s * Math.sin(a)], [0.22 * z1, 0.1 * z1, 0.15 * z1]);
    }
  }
  function bush(b, x, z, r, n = 24) {
    foliage(b, x, r * 0.62, z, r, n); foliage(b, x + r * 0.75, r * 0.45, z + 0.1, r * 0.7, n >> 1, 0, BALL1); foliage(b, x - r * 0.7, r * 0.42, z + 0.15, r * 0.66, n >> 1, 0, BALL1);
  }
  const TRUNK = new THREE.CylinderGeometry(0.22, 0.42, 3, 8, 1, true);
  function tree(b, x, z, s, tone = 0) {
    b.add(TRUNK, ['#5d3d2c', '#8a6044'], [x, 1.5 * s, z], [0, 0, 0.04], s);
    b.add(ROD, '#7a5239', [x + 0.5 * s, 2.9 * s, z], [0, 0, -0.8], [0.12 * s, 1.4 * s, 0.12 * s]);
    const P = [[0, 4.6, 0, 1.6], [1.2, 3.9, 0.3, 1.2], [-1.2, 4, 0.2, 1.25], [0.2, 3.8, 1.1, 1.15], [0.1, 4, -1.1, 1.2], [0.5, 5.6, 0.1, 1.05]];
    P.forEach((p, i) => foliage(b, x + p[0] * s, p[1] * s, z + p[2] * s, p[3] * s, 32, tone, i > 2 && i < 5 ? BALL1 : BALL));
  }
  // 尖尖的松树，只在远处当背景
  function pine(b, x, z, s) {
    b.add(ROD, '#7a5239', [x, 0.5 * s, z], [0, 0, 0], [0.25 * s, s, 0.25 * s]);
    for (let i = 0; i < 3; i++) b.add(G.cone, ['#2f7a45', '#6cb858'], [x, (1.9 + i * 1.25) * s, z], [0, i, 0], [(1.7 - i * 0.42) * s, 2 * s, (1.7 - i * 0.42) * s]);
  }
  const BUDS = ['#ffd54a', '#ff8fb0', '#ffffff', '#ff7a59'];
  function flowers(b, x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r;
      b.add(BALL1, pick(BUDS), [x + Math.sin(a) * d, 0.95 + rnd() * 0.25, z + Math.cos(a) * d], [0, 0, 0], [0.13, 0.09, 0.13]);
    }
  }
  // 草地上的小花，很矮，可以踩过去
  function bloom(b, x, z, col, s = 1) {
    b.add(PETAL, '#5d9f38', [x, 0, z], [0, rnd() * 6, 0], [0.2 * s, 0.13 * s, 0.14 * s]);
    b.add(TUBE, col, [x, 0.17 * s, z], [0.25, rnd() * 6, 0], [0.13 * s, 0.05, 0.13 * s]); b.add(LEAF, col === '#ffd54a' ? '#ff9d2e' : '#ffe27a', [x, 0.2 * s, z], [0, 0, 0], 0.055 * s);
  }
  function bench(b, x, z) {
    for (const s of [-1, 1]) {
      b.add(rbox(0.12, 0.5, 0.7, 0.03), '#4b5670', [x + s * 1.3, 0.25, z]);
      b.add(rbox(0.1, 0.7, 0.1, 0.03), '#4b5670', [x + s * 1.3, 0.78, z - 0.32], [-0.18, 0, 0]);
    }
    for (let i = 0; i < 3; i++) b.add(rbox(3.2, 0.09, 0.21, 0.03), ['#b86f33', '#e39a52'], [x, 0.53, z - 0.24 + i * 0.25]);
    for (let i = 0; i < 2; i++) b.add(rbox(3.2, 0.22, 0.08, 0.03), ['#b86f33', '#e39a52'], [x, 0.8 + i * 0.27, z - 0.36 - i * 0.05], [-0.18, 0, 0]);
  }
  function win(b, x, y, z, w = 1.5, h = 1.7) {
    b.add(rbox(w + 0.3, h + 0.3, 0.18, 0.05), '#fff6e6', [x, y, z]);
    b.add(new THREE.BoxGeometry(w, h, 0.1), ['#4f7fae', '#a8d3ee'], [x, y, z + 0.08]);
    b.add(new THREE.BoxGeometry(0.09, h, 0.1), '#fff6e6', [x, y, z + 0.12]);
    b.add(new THREE.BoxGeometry(w, 0.09, 0.1), '#fff6e6', [x, y + 0.15, z + 0.12]);
    b.add(rbox(w + 0.5, 0.14, 0.36, 0.04), '#e8d3b0', [x, y - h / 2 - 0.16, z + 0.1]);
  }

  function school(b) {
    const Z = -17.4;
    b.add(new THREE.BoxGeometry(46, 7, 6), ['#e6b877', '#f8dca6'], [0, 3.5, Z - 3]);
    b.add(new THREE.BoxGeometry(46.3, 0.9, 6.3), '#a9a2ad', [0, 0.45, Z - 3]);
    b.add(rbox(46.4, 0.25, 0.4, 0.05), '#fff1d8', [0, 3.75, Z + 0.05]);
    b.add(rbox(47, 0.4, 7, 0.1), '#fff1d8', [0, 7.05, Z - 3]);
    // 平屋顶，可以停上去
    b.add(new THREE.BoxGeometry(46.8, 0.06, 6.8), '#c9788c', [0, 7.25, Z - 3]);
    b.add(rbox(47.2, 0.5, 0.3, 0.08), ['#8f4a5e', '#b9667a'], [0, 7.4, Z + 0.45]); b.add(rbox(47.2, 0.8, 0.3, 0.08), ['#8f4a5e', '#b9667a'], [0, 7.6, Z - 6.4]);
    for (const x of [-16, 13]) { b.add(rbox(1.5, 1.3, 1.1, 0.08), ['#b8b2be', '#e6e0e8'], [x, 7.9, Z - 5.5]); b.add(HOOP, '#6f7fa3', [x, 8, Z - 4.93], [0, 0, 0], [0.4, 0.4, 0.3]); }
    for (const x of [-20.5, -17, -13.5, -10, 10, 13.5, 17, 20.5]) { win(b, x, 2.3, Z + 0.05); win(b, x, 5.35, Z + 0.05); }
    // 中间的大门
    b.add(new THREE.BoxGeometry(12, 8.2, 2.4), ['#eec284', '#ffe6b5'], [0, 4.1, Z + 0.6]);
    b.add(new THREE.BoxGeometry(12.2, 0.9, 2.6), '#a9a2ad', [0, 0.45, Z + 0.6]);
    b.add(GABLE, '#ffe6b5', [0, 8.95, Z + 0.6], [0, 0, Math.PI], [7.1, 1.7, 2.3]);
    for (const s of [-1, 1]) {
      b.add(rbox(7.6, 0.35, 3.1, 0.08), ['#8f4a5e', '#b9667a'], [s * 3.35, 9.35, Z + 0.6], [0, 0, -s * 0.385]);
      b.add(G.cyl, '#fff6e6', [s * 3, 2, Z + 2.5], [0, 0, 0], [0.24, 4, 0.24]);
      b.add(rbox(0.75, 0.3, 0.75, 0.05), '#fff6e6', [s * 3, 0.65, Z + 2.5]);
      win(b, s * 4.6, 2.5, Z + 1.85, 1.2, 1.9); win(b, s * 4.6, 5.6, Z + 1.85, 1.2, 1.5);
      // 门
      b.add(rbox(1.35, 2.9, 0.16, 0.04), ['#8a4a24', '#bb7136'], [s * 0.72, 2, Z + 1.88]);
      b.add(new THREE.BoxGeometry(0.8, 1, 0.1), ['#4f7fae', '#a8d3ee'], [s * 0.72, 2.6, Z + 1.96]);
      b.add(G.sphS, '#ffd65a', [s * 0.18, 1.9, Z + 2.02], [0, 0, 0], 0.09);
    }
    b.add(rbox(3.3, 3.3, 0.2, 0.05), '#fff6e6', [0, 2.05, Z + 1.78]);
    b.add(rbox(7.6, 0.4, 2, 0.08), ['#a65a70', '#c9788c'], [0, 4.15, Z + 2.3]);
    for (let i = 0; i < 4; i++) b.add(rbox(8.6 + i * 0.7, 0.16, 1.5 + i * 0.8, 0.04), i % 2 ? '#cfc8d0' : '#ddd7dd', [0, 0.55 - i * 0.15, Z + 2.5 + i * 0.35]);
    // 彩旗
    const cols = ['#ff7d9c', '#ffffff', '#6db7ff', '#ffd54a'];
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
      const u = i / 12, y = 6.6 - Math.sin(u * Math.PI) * 1.1;
      b.add(G.cone, cols[i % 4], [s * (6.2 + u * 15.5), y, Z + 0.5], [Math.PI, 0, 0], [0.33, 0.62, 0.04]);
    }
  }

  // 画一块地面：g 里直接用地图坐标（米）画，(x0,z0) 到 (x1,z1) 是这块地的范围，px 是每米多少像素
  function zone(scene, x0, z0, x1, z1, px, draw) {
    const t = canvas(Math.round((x1 - x0) * px), Math.round((z1 - z0) * px), g => { g.scale(px, px); g.translate(-x0, -z0); g.lineCap = g.lineJoin = 'round'; draw(g); });
    scene.add(decal(t, x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2));
  }
  const rr = (g, x0, z0, x1, z1, r) => { g.beginPath(); g.roundRect(x0, z0, x1 - x0, z1 - z0, r); };
  const disc = (g, x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  const speck = (g, x0, z0, x1, z1, n, cols, s = 0.06) => { for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.fillRect(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), s, s); } };
  const FONT = '"Arial Rounded MT Bold", "Baloo 2", Arial, sans-serif';

  function ground(scene) {
    const stone = canvas(1024, 1024, (g, w) => {
      const n = 8, s = w / n;
      g.fillStyle = '#9d94a4'; g.fillRect(0, 0, w, w);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const l = 70 + rnd() * 6, off = y % 2 ? s / 2 : 0;
        for (const wrap of [0, -w]) {
          g.fillStyle = `hsl(${276 + rnd() * 20} ${7 + rnd() * 5}% ${l}%)`;
          g.beginPath(); g.roundRect(x * s + off + wrap + 3, y * s + 3, s - 6, s - 6, 9); g.fill();
        }
      }
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,55,80' : '255,250,255'},${rnd() * 0.1})`; const r = rnd() * 3; g.fillRect(rnd() * w, rnd() * w, r, r); }
    });
    stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.repeat.set(46 / 9, 28 / 9);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(46, 28), new THREE.MeshLambertMaterial({ map: stone }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0, 1); plaza.receiveShadow = true; scene.add(plaza);
    // 草地：浅浅的割草条纹和草叶
    const lawn = canvas(512, 512, (g, w) => {
      g.fillStyle = '#83b94c'; g.fillRect(0, 0, w, w); g.fillStyle = '#8bc253'; g.fillRect(0, 0, w / 2, w);
      for (let i = 0; i < 900; i++) { g.strokeStyle = pick(['#76ad42', '#97cc5c', '#7db348']); g.lineWidth = 2; const x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 6 - 3, y - 5 - rnd() * 6); g.stroke(); }
    });
    lawn.wrapS = lawn.wrapT = THREE.RepeatWrapping; lawn.repeat.set(200 / 7, 150 / 7);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 150), new THREE.MeshLambertMaterial({ map: lawn }));
    grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.06, 8); grass.receiveShadow = true; scene.add(grass);

    const court = canvas(1024, 1024, (g, w) => {
      g.fillStyle = '#c4695f'; g.beginPath(); g.roundRect(8, 8, w - 16, w - 16, 60); g.fill();
      g.fillStyle = '#d98a72'; g.fillRect(w / 2 - 150, 20, 300, 420);
      g.strokeStyle = '#fff3ea'; g.lineWidth = 12; g.beginPath(); g.roundRect(26, 26, w - 52, w - 52, 44); g.stroke();
      g.strokeRect(w / 2 - 150, 26, 300, 414);
      g.beginPath(); g.arc(w / 2, 440, 150, 0, Math.PI); g.stroke();
      g.strokeStyle = '#ffd36b'; g.beginPath(); g.moveTo(110, 26); g.lineTo(110, 300); g.bezierCurveTo(130, 830, w - 130, 830, w - 110, 300); g.lineTo(w - 110, 26); g.stroke();
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(90,30,30,${rnd() * 0.1})`; g.fillRect(rnd() * w, rnd() * w, 3, 3); }
    });
    scene.add(decal(court, 13, 13, 15, -4.6));
    const hop = canvas(512, 1024, g => {
      g.lineWidth = 13; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 100px "Arial Rounded MT Bold", Arial';
      const sq = (x, y, n, c) => { g.strokeStyle = g.fillStyle = c; g.strokeRect(x, y, 164, 164); g.fillText(n, x + 82, y + 88); };
      const c = ['#ffffff', '#ffe27a', '#ffb0c8', '#b7ecff'];
      sq(174, 848, 1, c[0]); sq(174, 684, 2, c[1]); sq(92, 520, 3, c[2]); sq(256, 520, 4, c[3]); sq(174, 356, 5, c[1]); sq(92, 192, 6, c[0]); sq(256, 192, 7, c[2]); sq(174, 28, 8, c[3]);
    });
    scene.add(decal(hop, 3.6, 7.2, 5, 5.6, -0.7));
    const lines = canvas(1024, 1024, g => {
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 12;
      g.strokeRect(-20, 150, 420, 724); g.beginPath(); g.arc(400, 512, 130, -1.57, 1.57); g.stroke();
    });
    scene.add(decal(lines, 14, 14, -14.6, -3));

    // 游乐场：彩色软垫，每样玩具下面一个颜色
    zone(scene, -43, -10.8, -23, 15, 52, g => {
      const blobs = [[-35, -6, 4.9], [-27.8, -5.6, 4.2], [-37, 2.6, 5.4], [-28.6, 1.6, 4.5], [-37.6, 10.6, 3.9], [-29, 8.8, 4.4], [-33, 5, 5], [-31.5, -2, 5], [-24, 3.5, 2.2]];
      for (const [x, z, r] of blobs) disc(g, x, z, r + 0.25, '#fff4dc');
      for (const [x, z, r] of blobs) disc(g, x, z, r, '#55bdb2');
      for (const [x, z, r, c] of [[-35, -6.1, 3.7, '#ffc94d'], [-27.3, -5.5, 3.1, '#ff8f78'], [-28.8, 1.6, 2.9, '#8fd06a'], [-29, 8.6, 3, '#b79bea'], [-38, 3.4, 4.1, '#ffa95c']]) { disc(g, x, z, r + 0.12, '#ffffff88'); disc(g, x, z, r, c); }
      // 沙坑
      disc(g, -37.6, 10.8, 3.5, '#b9783f'); disc(g, -37.6, 10.8, 3.2, '#f4dca0');
      for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 3.1; disc(g, -37.6 + Math.sin(a) * r, 10.8 + Math.cos(a) * r, 0.05, pick(['#e2c27c', '#fff0c4'])); }
      // 从操场走过来的数字小路
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 0.85px ' + FONT;
      [[-23.9, 4.3], [-25.3, 5], [-26.7, 5.3], [-28.1, 5.1], [-29.5, 4.8], [-30.9, 4.7], [-32.3, 5], [-33.6, 5.6], [-34.8, 6.5], [-35.7, 7.7]].forEach(([x, z], i) => { disc(g, x, z, 0.62, '#ffffff'); disc(g, x, z, 0.52, RAINBOW[i % 6]); g.fillStyle = '#ffffff'; g.fillText(i + 1, x, z + 0.05); });
    });

    // 跑道围着足球场
    zone(scene, 24.3, -10.9, 43, 19.9, 54, g => {
      rr(g, 24.5, -10.7, 42.9, 19.7, 9.2); g.fillStyle = '#fff3ea'; g.fill();
      rr(g, 24.65, -10.55, 42.75, 19.55, 9.05); g.fillStyle = '#d2644f'; g.fill();
      for (let i = 0; i < 2200; i++) { g.fillStyle = pick(['#c0553f55', '#e5836c55']); g.fillRect(24.5 + rnd() * 18.4, -10.7 + rnd() * 30.4, 0.08, 0.08); }
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#fff'; rr(g, 24.5, -10.7, 42.9, 19.7, 9.2); g.fill(); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#fff3ea'; g.lineWidth = 0.1;
      for (const k of [1.2, 2.4]) { rr(g, 24.5 + k, -10.7 + k, 42.9 - k, 19.7 - k, 9.2 - k); g.stroke(); }
      g.save(); rr(g, 28.1, -7.1, 39.3, 16.1, 5.6); g.fillStyle = '#5fae48'; g.fill(); g.clip();
      for (let i = 0; i < 12; i += 2) { g.fillStyle = '#70bf55'; g.fillRect(28, -7.1 + i * 1.94, 12, 1.94); }
      g.restore(); g.lineWidth = 0.16; rr(g, 28.1, -7.1, 39.3, 16.1, 5.6); g.stroke();
      g.lineWidth = 0.14; g.strokeRect(29.1, -4.5, 9.2, 18); g.beginPath(); g.moveTo(29.1, 4.5); g.lineTo(38.3, 4.5); g.stroke();
      g.beginPath(); g.arc(33.7, 4.5, 1.9, 0, 7); g.stroke(); disc(g, 33.7, 4.5, 0.18, '#fff3ea');
      g.strokeRect(30.7, -4.5, 6, 2.8); g.strokeRect(30.7, 10.7, 6, 2.8);
      // 起跑线和道次
      g.fillStyle = '#ffffff'; g.fillRect(24.6, 9.6, 3.5, 0.25); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 1px ' + FONT;
      for (let i = 0; i < 3; i++) g.fillText(i + 1, 25.15 + i * 1.18, 10.7);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#3b3f4c' : '#ffffff'; g.fillRect(39.3 + i * 0.58, 3.9 + j * 0.58, 0.58, 0.58); }   // 终点的格子线
    });

    // 花园：奶油色小路绕着水池
    zone(scene, -23, 15, 24.6, 38, 43, g => {
      const path = (w, col) => {
        g.strokeStyle = col; g.lineWidth = w;
        g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 22); g.moveTo(0, 32); g.lineTo(0, 39); g.moveTo(-24, 27); g.lineTo(-5, 27); g.moveTo(5, 27); g.lineTo(26, 27); g.stroke();
        g.beginPath(); g.moveTo(-15.5, 22.5); g.lineTo(-13, 27); g.moveTo(15.5, 22.5); g.lineTo(13, 27); g.stroke();
        g.beginPath(); g.arc(0, 27, 4.9, 0, 7); g.stroke();
        disc(g, -15.5, 22.5, 2.3 + w / 4, col); disc(g, 15.5, 22.5, 2.3 + w / 4, col);
      };
      path(3, '#d9bd8c'); path(2.6, '#f1deb4');
      for (let i = 0; i < 2600; i++) { const x = -23 + rnd() * 47.6, z = 15 + rnd() * 23; g.fillStyle = pick(['#dcc08f', '#fff3d4', '#cfae79']); g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.ellipse(x, z, 0.05 + rnd() * 0.07, 0.05 + rnd() * 0.04, 0, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      for (const s of [-1, 1]) { disc(g, s * 15.5, 32.4, 2.9, '#6f9f3d'); disc(g, s * 15.5, 32.4, 2.7, '#7a5236'); disc(g, s * 15.5, 32.4, 1.15, '#8a5f40'); }   // 圆花圃的土
      for (const s of [-1, 1]) { rr(g, s * 4.1 - 1.3, 15.7, s * 4.1 + 1.3, 18.6, 0.6); g.fillStyle = '#7a5236'; g.fill(); }
    });

    // 交通小镇：环形马路、斑马线、中间的安全岛
    zone(scene, -43, 15.9, -23, 37.4, 50, g => {
      rr(g, -42.9, 16, -23.1, 37.3, 3); g.fillStyle = '#e9e3da'; g.fill();
      g.save(); rr(g, -42.6, 16.3, -23.4, 37, 2.7); g.fillStyle = '#747a8b'; g.fill(); g.clip(); speck(g, -43, 16, -23, 37.3, 2600, ['#6b7182', '#7f8596'], 0.09); g.restore();
      g.strokeStyle = '#ffd95a'; g.lineWidth = 0.2; g.setLineDash([1.1, 0.9]); rr(g, -39.7, 19, -26.6, 34.3, 2.4); g.stroke(); g.setLineDash([]);
      rr(g, -36.9, 21.8, -29.4, 31.5, 2); g.fillStyle = '#e9e3da'; g.fill(); rr(g, -36.5, 22.2, -29.8, 31.1, 1.7); g.fillStyle = '#86c04e'; g.fill();
      disc(g, -33.5, 26.5, 1.9, '#f1deb4');
      g.fillStyle = '#747a8b'; g.fillRect(-29.2, 25.2, 5.6, 3.6); g.fillRect(-35.1, 31.7, 3.2, 5); g.fillRect(-41.4, 31, 3.4, 2.4);   // 斑马线和字下面不画黄线
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) g.fillRect(-29.05 + i * 0.95, 25.6, 0.55, 2.8);   // 通到花园的斑马线
      for (let i = 0; i < 4; i++) g.fillRect(-34.9, 32.1 + i * 1.15, 2.8, 0.62);
      for (const [x, z, a] of [[-28, 22.2, 0], [-25.2, 31.6, 0]]) { g.save(); g.translate(x, z); g.rotate(a); g.fillRect(-0.13, -0.3, 0.26, 1.7); g.beginPath(); g.moveTo(-0.5, -0.2); g.lineTo(0, -1.1); g.lineTo(0.5, -0.2); g.fill(); g.restore(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 1.1px ' + FONT; g.fillStyle = '#ffd95a'; g.fillText('BUS', -39.7, 32.2);
      // 停车位
      g.strokeStyle = '#ffffff'; g.lineWidth = 0.12; g.strokeRect(-34.3, 17.6, 3.6, 2.2);
    });

    // 小农场：一垄一垄的菜地，中间十字小路
    zone(scene, 24.6, 21.9, 43, 37.4, 46, g => {
      rr(g, 25.2, 22.1, 42.8, 37.2, 1); g.fillStyle = '#8a5a34'; g.fill(); rr(g, 25.5, 22.4, 42.5, 36.9, 0.8); g.fillStyle = '#e0c088'; g.fill();
      speck(g, 25.6, 22.5, 42.4, 36.8, 900, ['#cda869', '#efd6a4'], 0.1);
      for (const [x0, z0, x1, z1] of PLOTS) {
        rr(g, x0, z0, x1, z1, 0.4); g.fillStyle = '#7d4f30'; g.fill();
        for (let z = z0 + 0.35; z < z1 - 0.6; z += 1.1) { rr(g, x0 + 0.25, z, x1 - 0.25, z + 0.6, 0.25); g.fillStyle = '#a06a42'; g.fill(); }
      }
    });
  }
  const PLOTS = [[26, 25.6, 32.6, 29.8], [26, 31, 32.6, 36.4], [35.8, 29.2, 42, 36.4]];

  // 贴纸：招牌、钟、停靠点的星星。都画在一张图上，合成一个网格，只画一次
  function stickers(scene) {
    const tex = canvas(1024, 1024, g => {
      const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      C(128, 128, 120, '#ffffffcc'); C(128, 128, 104, '#4aa8f5');
      g.fillStyle = '#ffe45a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 36 : 84; g.lineTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); } g.fill();
      g.save(); g.translate(256, 0); C(128, 128, 126, '#b8783a'); C(128, 128, 104, '#fffdf4'); g.strokeStyle = '#4b3a44'; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 6 : 12; g.beginPath(); g.moveTo(128 + Math.sin(a) * 80, 128 - Math.cos(a) * 80); g.lineTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); g.stroke(); }
      g.lineWidth = 13; g.beginPath(); g.moveTo(128, 128); g.lineTo(168, 105); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 58); g.stroke(); g.restore();
      const word = (t, x, y, w, size, col, rim) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `900 ${size}px ${FONT}`; if (rim) { g.lineWidth = 14; g.strokeStyle = rim; g.strokeText(t, x + w / 2, y + 68); } g.fillStyle = col; g.fillText(t, x + w / 2, y + 68); };
      word('SCHOOL', 0, 256, 512, 96, '#c0503f', '#fff6e6'); word('LIBRARY', 512, 256, 512, 92, '#ffffff', '#2f8f86'); word('GYM', 0, 384, 512, 110, '#ffffff', '#b04e30'); word('SCHOOL BUS', 512, 384, 512, 76, '#3b3340');
      [['1', '#ffd23c'], ['2', '#dfe6f0'], ['3', '#e79a5a'], ['STOP', '#ff5f5f']].forEach(([t, c], i) => { C(64 + i * 128, 576, 60, '#ffffff'); C(64 + i * 128, 576, 52, c); g.fillStyle = i < 3 ? '#5b4636' : '#ffffff'; g.font = `900 ${i < 3 ? 76 : 36}px ${FONT}`; g.fillText(t, 64 + i * 128, 580); });
    });
    const P = [], N = [], U = [], I = [];
    const CELL = { star: [0, 0, 256, 256], clock: [256, 0, 256, 256], school: [0, 256, 512, 128], library: [512, 256, 512, 128], gym: [0, 384, 512, 128], bus: [512, 384, 512, 128], n1: [0, 512, 128, 128], n2: [128, 512, 128, 128], n3: [256, 512, 128, 128] };
    // dir：up 平放，front 朝南立着
    const add = (name, x, y, z, w, h = w, dir = 'up') => {
      const c = CELL[name], k = P.length / 3;
      for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
        P.push(x + i * w / 2, dir === 'up' ? y : y + j * h / 2, dir === 'up' ? z - j * h / 2 : z); N.push(0, dir === 'up' ? 1 : 0, dir === 'up' ? 0 : 1);
        U.push((c[0] + (i + 1) / 2 * c[2]) / 1024, 1 - (c[1] + (1 - j) / 2 * c[3]) / 1024);
      }
      I.push(k, k + 2, k + 1, k, k + 3, k + 2);
    };
    const done = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; scene.add(m);
    };
    return { add, done };
  }

  // 图书馆和体育馆：操场两边的背景
  function library(b, st) {
    const X = -35.5, Z = -16.6;
    box(b, ['#45a89e', '#7fd6c6'], X, 2.6, Z - 3, 15, 5.2, 6); box(b, '#a9a2ad', X, 0.4, Z - 3, 15.3, 0.8, 6.3);
    b.add(rbox(15.6, 0.4, 6.6, 0.1), '#fff6e6', [X, 5.2, Z - 3]); box(b, '#ffb35c', X, 5.43, Z - 3, 15.2, 0.06, 6.2);
    b.add(rbox(15.8, 0.45, 0.3, 0.08), ['#e8862e', '#ffb35c'], [X, 5.55, Z + 0.3]);
    for (const x of [-6, -3.6, 3.6, 6]) win(b, X + x, 2.5, Z + 0.05, 1.5, 2);
    b.add(rbox(4, 4.4, 0.5, 0.1), ['#ffd76a', '#ffe9a6'], [X, 2.2, Z + 0.1]);
    for (const s of [-1, 1]) { b.add(rbox(1.2, 2.5, 0.16, 0.04), ['#2f6f9e', '#58a7d8'], [X + s * 0.64, 1.3, Z + 0.4]); box(b, ['#a8d3ee', '#e3f5ff'], X + s * 0.64, 1.7, Z + 0.48, 0.7, 1, 0.06); }
    // 屋顶上一排大书
    [['#ff6b6b', 0, 1.5], ['#ffd93d', 0.48, 1.3], ['#4aa8f5', 0.96, 1.6], ['#6fcf5a', 1.44, 1.2]].forEach(([c, x, h]) => { b.add(rbox(0.42, h, 1, 0.06), c, [X + 4.4 + x, 5.45 + h / 2, Z - 5.3]); box(b, '#ffffff', X + 4.4 + x, 5.45 + h * 0.75, Z - 4.78, 0.44, 0.1, 0.04); });
    st.add('library', X, 3.7, Z + 0.42, 4.2, 1.05, 'front');
  }
  function gym(b, st) {
    const X = 35.5, Z = -16.6;
    box(b, ['#c4623f', '#ee9566'], X, 2.25, Z - 3, 13, 4.5, 6); box(b, '#a9a2ad', X, 0.4, Z - 3, 13.3, 0.8, 6.3);
    b.add(rbox(13.6, 0.4, 6.6, 0.1), '#ffe2c4', [X, 4.45, Z - 3]); box(b, '#5b93d6', X, 4.68, Z - 3, 13.2, 0.06, 6.2);
    for (const x of [-5.3, -3.9, 3.9, 5.3]) win(b, X + x, 2.6, Z + 0.05, 0.95, 2.1);
    b.add(rbox(5, 4, 0.4, 0.1), ['#e6784c', '#ffb184'], [X, 2, Z + 0.1]);
    for (const s of [-1, 1]) b.add(rbox(1.5, 2.3, 0.16, 0.04), ['#274b92', '#4a7fd0'], [X + s * 0.8, 1.2, Z + 0.36]);
    st.add('gym', X, 3.25, Z + 0.34, 3.8, 0.95, 'front');
    // 记分牌
    for (const s of [-1, 1]) b.add(ROD, '#54607c', [34 + s * 2, 1.6, -13.2], [0, 0, 0], [0.12, 3.2, 0.12]);
    b.add(rbox(5, 2.1, 0.5, 0.12), ['#22304f', '#2f4472'], [34, 3.88, -13.2]); b.add(rbox(5.1, 0.16, 0.66, 0.05), '#ffd54a', [34, 4.87, -13.2]);
    const seg = (x, on) => { for (const [i, [dx, dy, w, h]] of [[0, 0.5, 0.5, 0.1], [0.27, 0.25, 0.1, 0.42], [0.27, -0.25, 0.1, 0.42], [0, -0.5, 0.5, 0.1], [-0.27, -0.25, 0.1, 0.42], [-0.27, 0.25, 0.1, 0.42], [0, 0, 0.5, 0.1]].entries()) if (on.includes(i)) b.add(CUBE, '#ffe45a', [34 + x + dx, 3.85 + dy, -12.93], [0, 0, 0], [w, h, 0.06], 1.5); };
    seg(-1.3, [0, 1, 2, 3, 6]); seg(1.3, [0, 1, 3, 4, 6]); for (const y of [4.05, 3.65]) box(b, '#ffffff', 34, y, -12.93, 0.14, 0.14, 0.06);
  }

  // 彩色铅笔围栏
  function pencils(b, x0, z0, x1, z1, h = 1, gap = 1.25) {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / gap), a = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, c = RAINBOW[i % 6];
      b.add(ROD, c, [x, h * 0.4, z], [0, 0, 0], [0.16, h * 0.8, 0.16]); b.add(TIP, '#ffe3b8', [x, h * 0.9, z], [0, 0, 0], [0.16, h * 0.2, 0.16]); b.add(TIP, c, [x, h * 0.965, z], [0, 0, 0], [0.065, h * 0.08, 0.065]);
    }
    for (const y of [0.3, 0.62]) box(b, '#fff6e6', (x0 + x1) / 2, h * y, (z0 + z1) / 2, 0.08, 0.1, l, [0, a, 0]);
  }

  function goal(b, x, z, w, H, D, k) {   // k=1 球门口朝南，-1 朝北；D 是网有多深
    const w0 = x - w / 2, w1 = x + w / 2, f = z + k * D / 2, t = f - k * 0.9, g = z - k * D / 2, N = '#eef2ff';
    for (const s of [w0, w1]) { bar(b, [s, 0, f], [s, H, f], 0.1); bar(b, [s, H, f], [s, H, t], 0.06); bar(b, [s, H, t], [s, 0, g], 0.06); }
    bar(b, [w0 - 0.1, H, f], [w1 + 0.1, H, f], 0.1); bar(b, [w0, 0.05, g], [w1, 0.05, g], 0.06); bar(b, [w0, H, t], [w1, H, t], 0.04);
    for (let i = 1; i < 11; i++) { const s = w0 + w * i / 11; bar(b, [s, H, t], [s, 0, g], 0.016, N); bar(b, [s, H, f], [s, H, t], 0.016, N); }
    for (let i = 1; i < 5; i++) { const u = i / 5; bar(b, [w0, H * u, g + (t - g) * u], [w1, H * u, g + (t - g) * u], 0.016, N); }
  }

  // 每一种障碍物怎么画
  const DRAW = {
    bench: (b, o) => bench(b, o.x, o.z),
    planter(b, o) {
      b.add(DRUM, ['#a98f86', '#d8c3b4'], [o.x, 0.32, o.z], [0, 0, 0], [o.r, 0.64, o.r]);
      b.add(HOOP, '#efe2d3', [o.x, 0.64, o.z], [Math.PI / 2, 0, 0], [o.r * 0.94, o.r * 0.94, 1]);
      b.add(DRUM, '#6d4a37', [o.x, 0.63, o.z], [0, 0, 0], [o.r * 0.9, 0.08, o.r * 0.9]);
      foliage(b, o.x, 0.85, o.z, 0.75, 40); foliage(b, o.x + 0.7, 0.75, o.z + 0.3, 0.5, 20); foliage(b, o.x - 0.6, 0.75, o.z + 0.4, 0.55, 20);
      flowers(b, o.x, o.z + 0.25, o.r * 0.85, 22);
    },
    tower(b, o) {
      for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add(POLE, ['#d9462f', '#ff7a4a'], [o.x + i * 1.2, 1.95, o.z + j * 1.2], [0, 0, 0], [0.12, 3.9, 0.12]);
      b.add(rbox(2.9, 0.22, 2.9, 0.06), ['#2f62c4', '#4a90ea'], [o.x, 3.1, o.z]);
      for (const y of [3.6, 3.9]) { box(b, '#ffd54a', o.x, y, o.z - 1.2, 2.4, 0.09, 0.09); for (const s of [-1, 1]) box(b, '#ffd54a', o.x + s * 1.2, y, o.z, 0.09, 0.09, 2.4); }
      for (let i = 0; i < 6; i++) b.add(ROD, '#ffd54a', [o.x, 0.4 + i * 0.5, o.z - 1.25], [0, 0, Math.PI / 2], [0.05, 2.3, 0.05]);
    },
    slide(b, o) {
      b.add(rbox(1.1, 0.1, 4.3, 0.04), ['#ffb71f', '#ffe45a'], [o.x, 1.62, o.z + 0.2], [0.8, 0, 0]);
      for (const s of [-1, 1]) b.add(rbox(0.1, 0.34, 4.3, 0.04), '#ff9a1f', [o.x + s * 0.55, 1.75, o.z + 0.2], [0.8, 0, 0]);
    },
    goal(b, o) {
      const x1 = o.x + o.w / 2, x0 = o.x - o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, H = o.h;
      for (const z of [z0, z1]) { bar(b, [x1, 0, z], [x1, H, z]); bar(b, [x1, H, z], [x0 + 0.7, H, z], 0.06); bar(b, [x0 + 0.7, H, z], [x0, 0, z], 0.06); }
      bar(b, [x1, H, z0], [x1, H, z1]); bar(b, [x0, 0.05, z0], [x0, 0.05, z1], 0.06);
      for (let i = 0; i <= 13; i++) { const z = z0 + (z1 - z0) * i / 13; bar(b, [x0 + 0.7, H, z], [x0, 0, z], 0.016, '#eef2ff'); }
      for (let i = 1; i < 6; i++) { const u = i / 6; bar(b, [x0 + 0.7 * u, H * u, z0], [x0 + 0.7 * u, H * u, z1], 0.016, '#eef2ff'); }
    },
    hoop(b, o) {
      b.add(POLE, ['#274b92', '#3a6fc8'], [o.x, 1.9, o.z - 0.2], [0, 0, 0], [0.17, 3.8, 0.17]);
      b.add(rbox(1, 0.5, 1, 0.12), '#2f5cad', [o.x, 0.25, o.z - 0.2]);
      b.add(rbox(0.14, 0.14, 0.9, 0.04), '#3a6fc8', [o.x, 3.7, o.z + 0.15]);
      b.add(rbox(3, 2, 0.14, 0.06), '#ffffff', [o.x, 4.4, o.z + 0.55]);
      b.add(rbox(2.74, 1.74, 0.05, 0.02), '#dcecff', [o.x, 4.4, o.z + 0.62]);
      for (const [x, y, w, h] of [[0, 4.6, 1.1, 0.08], [0, 3.8, 1.1, 0.08], [-0.55, 4.2, 0.08, 0.88], [0.55, 4.2, 0.08, 0.88]]) box(b, '#e2553f', o.x + x, y, o.z + 0.66, w, h, 0.04);
      b.add(G.ring, '#ff6a35', [o.x, 3.75, o.z + 1.2], [Math.PI / 2, 0, 0], [0.5, 0.5, 0.3]);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add(ROD, '#ffffff', [o.x + Math.sin(a) * 0.41, 3.38, o.z + 1.2 + Math.cos(a) * 0.41], [Math.cos(a) * -0.22, 0, Math.sin(a) * 0.22 + 0.3], [0.018, 0.75, 0.018]); }
    },
    swing(b, o) {   // 秋千板会动，在 moving 里画
      for (const s of [-1, 1]) { const x = o.x + s * 2.95; for (const k of [-1, 1]) bar(b, [x + s * 0.05, 0, o.z + k * 0.85], [x, 2.5, o.z], 0.11, ['#d8453a', '#ff7a5c'], POLE); bar(b, [x, 1.1, o.z - 0.48], [x, 1.1, o.z + 0.48], 0.06, '#ffd54a'); }
      b.add(rbox(6.3, 0.2, 0.24, 0.08), ['#2f62c4', '#4a90ea'], [o.x, 2.47, o.z]); b.add(BALL1, '#ffd54a', [o.x - 3.15, 2.5, o.z], [0, 0, 0], 0.19); b.add(BALL1, '#ffd54a', [o.x + 3.15, 2.5, o.z], [0, 0, 0], 0.19);
    },
    dome(b, o) {   // 攀爬架
      const at = (i, j) => { const a = (i + (j % 2) / 2) / 8 * 6.283, e = [0, 0.48, 0.9][j], r = Math.cos(e) * o.r; return [o.x + Math.sin(a) * r, Math.sin(e) / Math.sin(1.05) * o.h * 0.98, o.z + Math.cos(a) * r]; };
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) {
        const p = at(i, j), c = RAINBOW[(i + j * 2) % 6];
        if (j) { bar(b, p, at(i + 1, j), 0.055, c); b.add(BALL1, '#ffffff', p, [0, 0, 0], 0.1); }
        if (j < 2) { bar(b, p, at(i + (j % 2), j + 1), 0.055, c); bar(b, p, at(i + (j % 2) - 1, j + 1), 0.055, c); }
      }
      b.add(DRUM, ['#ffb71f', '#ffe45a'], [o.x, o.h - 0.05, o.z], [0, 0, 0], [0.95, 0.18, 0.95]);
      for (let i = 0; i < 8; i++) { const p = at(i, 2); bar(b, p, [o.x + (p[0] - o.x) * 0.6, o.h - 0.05, o.z + (p[2] - o.z) * 0.6], 0.055, '#4a90ea'); }
    },
    fort(b, o) {   // 城堡滑梯：两座小塔，中间一座桥
      const z1 = o.z + o.d / 2 - 0.12, z0 = o.z - o.d / 2 + 0.12;
      for (const s of [-1, 1]) {
        const x = o.x + s * 2.2;
        b.add(rbox(2.6, 0.2, 2.6, 0.06), ['#2f62c4', '#4a90ea'], [x, o.h - 0.1, o.z]);
        for (const i of [-1, 1]) for (const z of [z0, z1]) { b.add(POLE, s < 0 ? ['#e0503c', '#ff8a5c'] : ['#7a4fd0', '#b08af0'], [x + i * 1.17, 1.6, z], [0, 0, 0], [0.11, 3.2, 0.11]); b.add(BALL1, '#ffd54a', [x + i * 1.17, 3.25, z], [0, 0, 0], 0.17); }
        for (const i of [0, 1, 2]) b.add(rbox(0.66, 1.75, 0.1, 0.05), RAINBOW[(i * 2 + (s > 0 ? 1 : 0)) % 6], [x - 0.72 + i * 0.72, 1.02, z1]);
        b.add(DRUM, '#3b4a7a', [x, 1.25, z1 + 0.05], [Math.PI / 2, 0, 0], [0.3, 0.04, 0.3]); b.add(DRUM, '#9fe0ff', [x, 1.25, z1 + 0.07], [Math.PI / 2, 0, 0], [0.22, 0.04, 0.22]);
        for (const y of [2.6, 2.9]) box(b, '#ffd54a', x, y, z0, 2.3, 0.07, 0.07);
      }
      for (let i = 0; i < 6; i++) b.add(rbox(0.3, 0.12, 1.7, 0.04), i % 2 ? '#e39a52' : '#c97f3c', [o.x - 0.8 + i * 0.32, o.h - 0.07, o.z]);
      for (const z of [o.z - 0.85, o.z + 0.85]) bar(b, [o.x - 1, 2.8, z], [o.x + 1, 2.8, z], 0.045, '#ffd54a');
      // 右边的攀岩墙
      b.add(rbox(0.12, 2, 2.2, 0.04), ['#c97f3c', '#f0b270'], [o.x + o.w / 2 - 0.02, 1, o.z]); for (let i = 0; i < 9; i++) b.add(BALL1, RAINBOW[i % 6], [o.x + o.w / 2 + 0.06, 0.35 + (i % 3) * 0.6, o.z - 0.7 + Math.floor(i / 3) * 0.7], [0, 0, 0], 0.13);
    },
    fortslide(b, o) {
      const a = [o.x, 2.15, o.z - 1.25], c = [o.x, 0.2, o.z + 1.25], l = Math.hypot(1.95, 2.5), t = Math.atan2(1.95, 2.5);
      b.add(rbox(1.1, 0.1, l, 0.04), ['#22a06b', '#5fe0a0'], [o.x, (a[1] + c[1]) / 2, o.z], [t, 0, 0]);
      for (const s of [-1, 1]) b.add(rbox(0.12, 0.34, l, 0.05), '#2fbf80', [o.x + s * 0.55, (a[1] + c[1]) / 2 + 0.12, o.z], [t, 0, 0]);
      b.add(rbox(1.2, 0.12, 0.7, 0.05), '#5fe0a0', [o.x, 0.18, o.z + 1.4]);
    },
    seesaw(b, o) {
      b.add(TIP, ['#2f62c4', '#4a90ea'], [o.x, 0.32, o.z], [0, 0, 0], [0.5, 0.75, 0.5]);
      b.add(rbox(o.w, 0.12, 0.5, 0.05), ['#ff9a1f', '#ffd54a'], [o.x, 0.66, o.z], [0, 0, 0.05]);
      for (const s of [-1, 1]) { b.add(rbox(0.5, 0.1, 0.6, 0.05), '#e2553f', [o.x + s * 1.75, 0.74 + s * 0.09, o.z]); bar(b, [o.x + s * 1.3, 0.7, o.z], [o.x + s * 1.3, 1.1, o.z], 0.05, '#4a90ea'); bar(b, [o.x + s * 1.3, 1.1 + s * 0.06, o.z - 0.25], [o.x + s * 1.3, 1.1 + s * 0.06, o.z + 0.25], 0.05, '#4a90ea'); }
    },
    spinner(b, o) { b.add(DRUM, '#54607c', [o.x, 0.08, o.z], [0, 0, 0], [0.5, 0.2, 0.5]); },   // 转盘会动，在 moving 里画
    castle(b, o) {
      const s = ['#d9ae62', '#f6d99a'];
      b.add(POLE, s, [o.x, 0.3, o.z], [0, 0, 0], [1.1, 0.6, 1.1]); b.add(POLE, s, [o.x, 0.75, o.z], [0, 0, 0], [0.75, 0.62, 0.75]);
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; b.add(POLE, s, [o.x + Math.sin(a) * 0.95, 0.5, o.z + Math.cos(a) * 0.95], [0, 0, 0], [0.28, 1, 0.28]); b.add(TIP, ['#e0503c', '#ff8a6a'], [o.x + Math.sin(a) * 0.95, 1.22, o.z + Math.cos(a) * 0.95], [0, 0, 0], [0.34, 0.45, 0.34]); }
      box(b, '#8a5f30', o.x, 0.22, o.z + 1.08, 0.4, 0.44, 0.06);
      // 小桶和铲子，贴着城堡放
      b.add(POLE, ['#2f7fd0', '#5cb8ff'], [o.x + 1.35, 0.2, o.z + 0.75], [0, 0, 0], [0.24, 0.4, 0.24]); b.add(POLE, '#f4dca0', [o.x + 1.35, 0.4, o.z + 0.75], [0, 0, 0], [0.2, 0.05, 0.2]); box(b, '#ff6b6b', o.x - 1.3, 0.08, o.z + 0.85, 0.22, 0.05, 0.8, [0, 0.6, 0]);
    },
    pitchgoal: (b, o) => goal(b, o.x, o.z, o.w, o.h, o.d, o.face),
    hurdle(b, o) {
      for (const s of [-1, 1]) { b.add(rbox(0.09, 0.8, 0.09, 0.03), '#2f62c4', [o.x + s * 0.8, 0.4, o.z]); b.add(rbox(0.1, 0.08, 0.6, 0.03), '#2f62c4', [o.x + s * 0.8, 0.05, o.z + 0.1]); }
      for (let i = 0; i < 6; i++) box(b, i % 2 ? '#ffffff' : '#ff6a35', o.x - 0.75 + i * 0.3, 0.72, o.z, 0.3, 0.2, 0.08);
    },
    podium(b, o, st) { b.add(rbox(1.2, o.h, 1.2, 0.05), [['#e8a91e', '#ffdf66'], ['#9fb0c8', '#e3ebf5'], ['#b9692e', '#eda868']][o.n - 1], [o.x, o.h / 2, o.z]); st.add('n' + o.n, o.x, o.h / 2 + 0.02, o.z + 0.61, Math.min(0.55, o.h * 0.9), undefined, 'front'); },
    pool(b, o) {
      b.add(DRUM, ['#3fa9e0', '#6fd0f5'], [o.x, 0.11, o.z], [0, 0, 0], [o.r - 0.1, 0.3, o.r - 0.1]);
      for (const [r, c] of [[2.6, '#8fe0ff'], [1.6, '#a8ebff']]) b.add(new THREE.RingGeometry(r, r + 0.14, 28), c, [o.x, 0.275, o.z], [-Math.PI / 2, 0, 0]);
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; b.add(rbox(1, 0.38, 0.5, 0.12), i % 2 ? '#e4d8d0' : '#cfc2c4', [o.x + Math.sin(a) * o.r, 0.17, o.z + Math.cos(a) * o.r], [0, a, 0]); }
      for (const [x, z, s] of [[-2.2, 1.1, 0.5], [-1.5, 1.9, 0.36], [2.3, -0.9, 0.45]]) { b.add(TUBE, '#4fae4a', [o.x + x, 0.28, o.z + z], [0, 0, 0], [s, 0.04, s]); b.add(LEAF, '#ff9fc0', [o.x + x + 0.1, 0.36, o.z + z], [0, 0, 0], [0.16, 0.1, 0.16]); }
      for (const [x, z, a] of [[1.9, 1.5, 0.6], [2.5, 0.6, 1.2], [-2.3, -1, -2]]) {   // 小黄鸭
        b.add(BALL1, ['#f2b51e', '#ffe15a'], [o.x + x, 0.4, o.z + z], [0, a, 0], [0.2, 0.16, 0.28]); b.add(BALL1, '#ffe15a', [o.x + x + Math.sin(a) * 0.2, 0.62, o.z + z + Math.cos(a) * 0.2], [0, 0, 0], 0.14); b.add(TIP, '#ff8a2e', [o.x + x + Math.sin(a) * 0.37, 0.6, o.z + z + Math.cos(a) * 0.37], [1.57, 0, -a], [0.06, 0.14, 0.04]);
      }
    },
    fountain(b, o) {
      b.add(POLE, ['#b9aeb8', '#eee6ea'], [o.x, 0.6, o.z], [0, 0, 0], [0.34, 1.1, 0.34]); b.add(DRUM, ['#c9bdc6', '#f4eef1'], [o.x, 1.15, o.z], [0, 0, 0], [1.15, 0.22, 1.15]); b.add(DRUM, '#7fd8f8', [o.x, 1.25, o.z], [0, 0, 0], [1.02, 0.06, 1.02]);
      b.add(POLE, ['#b9aeb8', '#eee6ea'], [o.x, 1.55, o.z], [0, 0, 0], [0.24, 0.7, 0.24]); b.add(DRUM, ['#c9bdc6', '#f4eef1'], [o.x, 1.94, o.z], [0, 0, 0], [0.72, 0.18, 0.72]); b.add(DRUM, '#9fe6ff', [o.x, 2.01, o.z], [0, 0, 0], [0.62, 0.06, 0.62]);
      // 一圈水柱
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, q = k => [o.x + Math.sin(a) * (1.1 + k * 0.5), 1.2 + 0.25 * k - 1.2 * k * k, o.z + Math.cos(a) * (1.1 + k * 0.5)]; for (let k = 0; k < 3; k++) bar(b, q(k / 3), q((k + 1) / 3), 0.03, '#e2f9ff'); if (i % 2) b.add(BALL1, '#ffffff', [q(1)[0], 0.28, q(1)[2]], [0, 0, 0], [0.2, 0.05, 0.2]); }
    },
    hedge(b, o) {
      b.add(rbox(o.w, o.h, o.d, 0.18), ['#3c7a34', '#7dbb40'], [o.x, o.h / 2, o.z]);
      for (let i = 0; i < 70; i++) { const top = rnd() < 0.55; b.add(PETAL, pick(GREENS), [o.x + (rnd() - 0.5) * (o.w - 0.2), top ? o.h - 0.02 : 0.15 + rnd() * 0.7, o.z + (top ? (rnd() - 0.5) * (o.d - 0.1) : o.d / 2)], top ? [0, rnd() * 6, 0] : [1.3, 0, rnd() * 6], [0.2, 0.09, 0.14]); }
      for (let i = 0; i < 12; i++) b.add(LEAF, pick(['#ff8fb0', '#ffffff', '#ffd54a']), [o.x + (rnd() - 0.5) * (o.w - 0.4), 0.3 + rnd() * 0.5, o.z + o.d / 2 + 0.03], [0, 0, 0], 0.085);
      for (const s of [-1, 1]) foliage(b, o.x + s * (o.w / 2 - 0.1), 0.62, o.z, 0.58, 22, 0);
    },
    picnic(b, o) {
      b.add(rbox(2, 0.12, 1, 0.04), ['#b86f33', '#e39a52'], [o.x, 0.72, o.z]); for (const s of [-1, 1]) { b.add(rbox(2, 0.1, 0.36, 0.04), ['#b86f33', '#e39a52'], [o.x, 0.42, o.z + s * 0.85]); box(b, '#8a5a34', o.x + s * 0.7, 0.36, o.z, 0.14, 0.7, 1.6); }
      b.add(DRUM, '#ffffff', [o.x - 0.55, 0.8, o.z + 0.1], [0, 0, 0], [0.24, 0.04, 0.24]); b.add(BALL1, '#ff5f5f', [o.x - 0.55, 0.9, o.z + 0.1], [0, 0, 0], 0.13); b.add(POLE, '#5cc4ff', [o.x + 0.5, 0.88, o.z + 0.2], [0, 0, 0], [0.09, 0.2, 0.09]);
      b.add(ROD, '#fff6e6', [o.x, 1.5, o.z], [0, 0, 0], [0.07, 2, 0.07]);
      const c = o.x < 0 ? '#ff6b6b' : '#4aa8f5';
      for (let i = 0; i < 12; i++) { b.add(WEDGE, i % 2 ? '#ffffff' : c, [o.x, 2.33, o.z], [0, i * Math.PI / 6, 0], [1.75, 0.42, 1.75]); b.add(TIP, i % 2 ? '#ffffff' : c, [o.x + Math.sin(i * 0.5236 + 0.262) * 1.62, 2.07, o.z + Math.cos(i * 0.5236 + 0.262) * 1.62], [Math.PI, 0, 0], [0.38, 0.22, 0.1]); }
      b.add(BALL1, '#ffd54a', [o.x, 2.55, o.z], [0, 0, 0], 0.11);
    },
    bus(b, o, st) {   // 校车，车头朝南
      const { x, z } = o, y = ['#f0a015', '#ffcf3a'];
      b.add(rbox(2.3, 1.85, 5.5, 0.22), y, [x, 1.45, z - 0.45]); b.add(rbox(2.1, 0.85, 1.3, 0.2), y, [x, 0.95, z + 2.6]);
      b.add(rbox(2.2, 0.14, 5.3, 0.06), '#fffaf0', [x, 2.39, z - 0.45]);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) b.add(rbox(0.06, 0.62, 0.78, 0.03), ['#4f7fae', '#a8d3ee'], [x + s * 1.15, 1.8, z - 2.65 + i * 0.98]);
        for (const q of [0.95, 1.32]) box(b, '#3b3340', x + s * 1.155, q, z - 0.45, 0.03, 0.07, 5.3);
        for (const q of [-2, 1.95]) { b.add(DRUM, '#35303c', [x + s * 1.02, 0.42, z + q], [0, 0, Math.PI / 2], [0.42, 0.32, 0.42]); b.add(POLE, '#e8ecf4', [x + s * 1.19, 0.42, z + q], [0, 0, Math.PI / 2], [0.2, 0.03, 0.2]); }
        b.add(BALL1, '#fff8d0', [x + s * 0.72, 1, z + 3.24], [0, 0, 0], [0.19, 0.19, 0.08], 1.3); b.add(BALL1, '#ff5f5f', [x + s * 0.85, 2.3, z + 2.28], [0, 0, 0], [0.13, 0.13, 0.08], 1.3);
        b.add(BALL1, '#3b3340', [x + s * 1.35, 1.5, z + 2.3], [0, 0, 0], [0.12, 0.2, 0.06]);
      }
      b.add(rbox(1.95, 0.62, 0.08, 0.04), ['#4f7fae', '#b8e0f6'], [x, 1.72, z + 2.3]); b.add(rbox(2.24, 0.22, 0.2, 0.06), '#3b3340', [x, 0.5, z + 3.2]);
      for (let i = 0; i < 3; i++) box(b, '#3b3340', x, 0.82 + i * 0.13, z + 3.25, 0.8, 0.05, 0.04);
      st.add('bus', x, 2.17, z + 2.31, 1.45, 0.34, 'front');
    },
    car(b, o) {
      const { x, z } = o, c = [['#d63c3c', '#ff7a6a'], ['#2f72d0', '#6db7ff']][o.c];
      b.add(rbox(2.4, 0.5, 1.2, 0.16), c, [x, 0.5, z]); b.add(rbox(1.3, 0.46, 1.04, 0.14), c, [x - 0.1, 0.86, z]);
      b.add(rbox(1, 0.28, 1.08, 0.04), ['#4f7fae', '#b8e0f6'], [x - 0.1, 0.86, z]); b.add(rbox(1.34, 0.28, 0.86, 0.04), ['#4f7fae', '#b8e0f6'], [x - 0.1, 0.86, z]);
      for (const s of [-1, 1]) for (const k of [-1, 1]) { b.add(POLE, '#35303c', [x + s * 0.72, 0.26, z + k * 0.52], [Math.PI / 2, 0, 0], [0.26, 0.2, 0.26]); b.add(TUBE, '#e8ecf4', [x + s * 0.72, 0.26, z + k * 0.63], [Math.PI / 2, 0, 0], [0.12, 0.03, 0.12]); }
      for (const k of [-1, 1]) b.add(BALL1, '#fff8d0', [x + 1.19, 0.56, z + k * 0.38], [0, 0, 0], [0.06, 0.11, 0.11], 1.3);
    },
    light(b, o) {   // 红绿灯
      b.add(DRUM, '#cfc8d0', [o.x, 0.12, o.z], [0, 0, 0], [0.5, 0.24, 0.5]); for (let i = 0; i < 5; i++) b.add(POLE, i % 2 ? '#3b3340' : '#ffd54a', [o.x, 0.4 + i * 0.36, o.z], [0, 0, 0], [0.1, 0.36, 0.1]);
      b.add(rbox(0.7, 1.45, 0.45, 0.14), ['#2c3346', '#46506c'], [o.x, 2.55, o.z]);
      for (const [i, c] of ['#4fe06a', '#ffd23c', '#ff5a4a'].entries()) { b.add(DRUM, c, [o.x, 2.12 + i * 0.43, o.z + 0.23], [Math.PI / 2, 0, 0], [0.17, 0.05, 0.17], 1.35); box(b, '#2c3346', o.x, 2.31 + i * 0.43, o.z + 0.32, 0.4, 0.05, 0.2); }
    },
    coop(b, o) {   // 鸡窝
      const { x, z } = o, w = ['#c0503f', '#ee8268'];
      b.add(rbox(2.9, 1.2, 2, 0.06), w, [x, 0.75, z]);
      b.add(GABLE, '#ee8268', [x, 1.5, z], [0, 0, Math.PI], [1.6, 0.4, 1.95]);
      for (const s of [-1, 1]) { b.add(rbox(1.95, 0.14, 2.5, 0.05), ['#8f4a2e', '#c97a44'], [x + s * 0.86, 1.66, z], [0, 0, -s * 0.423]); for (const k of [-1, 1]) box(b, '#fff6e6', x + s * 1.35, 0.1, z + k * 0.85, 0.2, 0.2, 0.2); box(b, '#fff6e6', x + s * 1.44, 0.75, z + 1, 0.14, 1.2, 0.05); }
      b.add(DRUM, '#4a2b26', [x - 0.5, 0.72, z + 0.99], [Math.PI / 2, 0, 0], [0.36, 0.06, 0.36]); b.add(HOOP, '#fff6e6', [x - 0.5, 0.72, z + 1.02], [0, 0, 0], [0.38, 0.38, 0.5]); b.add(rbox(0.7, 0.6, 0.08, 0.04), '#fff6e6', [x + 0.65, 0.9, z + 1]); box(b, ['#4f7fae', '#a8d3ee'], x + 0.65, 0.9, z + 1.03, 0.52, 0.42, 0.05);
      const hen = (x, y, z, a, c) => { const s = Math.sin(a), k = Math.cos(a); b.add(BALL1, c, [x, y + 0.24, z], [0, a, 0], [0.19, 0.19, 0.25]); b.add(BALL1, c, [x + s * 0.18, y + 0.48, z + k * 0.18], [0, 0, 0], 0.12); b.add(LEAF, '#ff5f4a', [x + s * 0.18, y + 0.61, z + k * 0.18], [0, a, 0], [0.04, 0.08, 0.1]); b.add(LEAF, '#ffb12e', [x + s * 0.32, y + 0.47, z + k * 0.32], [0, a, 0], [0.04, 0.04, 0.09]); b.add(PETAL, c, [x - s * 0.24, y + 0.28, z - k * 0.24], [0, a, 0], [0.08, 0.26, 0.1]); };
      hen(x - 0.5, 0, z + 1.4, 0.5, '#ffffff'); hen(x + 0.5, 0, z + 1.35, -1, '#d98a4a'); hen(x + 1.1, 0, z + 1.38, 0.2, '#fff0d0');
    },
    hay(b, o) { for (const s of [-1, 1]) for (const y of [0.3, 0.9]) { b.add(rbox(1.18, 0.58, 1.16, 0.1), ['#d8a53a', '#ffdf7a'], [o.x + s * 0.6, y, o.z]); box(b, '#b9782e', o.x + s * 0.6, y, o.z, 0.08, 0.6, 1.19); } for (let i = 0; i < 14; i++) box(b, '#ffe79a', o.x + (rnd() - 0.5) * 2.4, 0.05 + rnd() * 1, o.z + 0.6, 0.03, 0.3, 0.03, [0.3, 0, rnd() * 3]); },
    pumpkin(b, o) {
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.add(BALL1, i % 2 ? ['#d8641a', '#ff9a3a'] : ['#e5731f', '#ffae4e'], [o.x + Math.sin(a) * o.r * 0.45, o.h * 0.5, o.z + Math.cos(a) * o.r * 0.45], [0, a, 0], [o.r * 0.42, o.h * 0.52, o.r * 0.6]); }
      b.add(TUBE, ['#4f7a2e', '#8fbf4a'], [o.x + 0.05, o.h * 1.02, o.z], [0.15, 0, 0.3], [0.13, 0.4, 0.13]); b.add(PETAL, '#5d9f38', [o.x + 0.5, o.h * 0.94, o.z + 0.1], [0, 0.5, -0.3], [0.5, 0.1, 0.34]);
      for (const s of [-1, 1]) b.add(LEAF, '#4a2b1a', [o.x + s * o.r * 0.34, o.h * 0.62, o.z + o.r * 0.98], [0, 0, 0], [0.13, 0.17, 0.08]); b.add(G.cap, '#4a2b1a', [o.x, o.h * 0.42, o.z + o.r * 0.99], [0, 0, Math.PI], [0.26, 0.17, 0.08]);
    },
    scarecrow(b, o) {
      const { x, z } = o;
      b.add(ROD, '#8a5a34', [x, 0.9, z], [0, 0, 0], [0.08, 1.8, 0.08]); b.add(ROD, '#8a5a34', [x, 1.35, z], [0, 0, Math.PI / 2], [0.06, 1.9, 0.06]);
      b.add(G.taper, ['#2f72d0', '#5c9fee'], [x, 1.05, z], [0, 0, 0], [0.42, 0.8, 0.3]); for (const s of [-1, 1]) { b.add(ROD, '#ff8a5c', [x + s * 0.45, 1.35, z], [0, 0, Math.PI / 2], [0.16, 0.7, 0.16]); b.add(LEAF, '#ffdf7a', [x + s * 0.92, 1.35, z], [0, 0, 0], [0.2, 0.12, 0.12]); b.add(LEAF, '#4a2b1a', [x + s * 0.12, 1.83, z + 0.29], [0, 0, 0], 0.05); }
      b.add(BALL, '#f6dca8', [x, 1.78, z], [0, 0, 0], [0.33, 0.33, 0.3]); b.add(TIP, '#ff8a2e', [x, 1.74, z + 0.4], [1.57, 0, 0], [0.06, 0.26, 0.06]); b.add(DRUM, '#d8a53a', [x, 2, z], [0.08, 0, 0.1], [0.58, 0.05, 0.58]); b.add(G.cone, ['#c98a2a', '#f0c050'], [x, 2.2, z], [0.05, 0, 0.12], [0.34, 0.45, 0.34]);
    }
  };
  const WEDGE = new THREE.ConeGeometry(1, 1, 1, 1, true, 0, Math.PI / 6);

  // 菜地、花圃、小路边的花：都很矮，可以踩过去
  function plants(b) {
    PLOTS.forEach(([x0, z0, x1, z1], k) => {
      for (let z = z0 + 0.65, r = 0; z < z1 - 0.3; z += 1.1, r++) for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.85) {
        if (Sim.MAPS.school.OBST.some(o => Math.hypot(o.x - x, o.z - z) < (o.r || 1.2) + 0.35)) continue;
        const a = rnd() * 6;
        if (k === 0) { b.add(BALL1, r % 2 ? ['#8a4f9e', '#c792d8'] : ['#5fae3c', '#b6e06a'], [x, 0.14, z], [0, a, 0], [0.24, 0.2, 0.24]); b.add(PETAL, r % 2 ? '#a86fc0' : '#8fce4e', [x, 0.05, z], [0, a, 0], [0.38, 0.16, 0.32]); }   // 生菜和紫甘蓝
        else if (k === 1) { b.add(PETAL, '#5fae3c', [x, 0.02, z], [0, a, 0], [0.34, 0.16, 0.26]); if (rnd() < 0.55) b.add(BALL1, ['#e5731f', '#ffae4e'], [x + 0.1, 0.13, z + 0.1], [0, a, 0], [0.2, 0.15, 0.2]); }   // 小南瓜
        else if (r % 2) { b.add(TIP, ['#ff7a1f', '#ff9d45'], [x, 0.08, z], [Math.PI, 0, 0], [0.12, 0.3, 0.12]); for (const s of [-1, 1]) b.add(PETAL, '#6fc04a', [x, 0.2, z], [0, a, s * 0.4], [0.06, 0.34, 0.16]); }   // 胡萝卜
        else { b.add(PETAL, '#4f9e3a', [x, 0.03, z], [0, a, 0], [0.3, 0.24, 0.3]); b.add(LEAF, '#ff4f5e', [x + 0.16, 0.13, z + 0.14], [0, 0, 0], [0.1, 0.13, 0.1]); b.add(LEAF, '#ff4f5e', [x - 0.14, 0.11, z + 0.16], [0, 0, 0], [0.09, 0.12, 0.09]); }   // 草莓
      }
    });
    for (const s of [-1, 1]) {
      const C = s < 0 ? ['#ff6b8a', '#ffb3cb', '#ffffff'] : ['#ffd54a', '#ff9d3d', '#ffffff'];
      [[0.3, 1, 1.5], [1.15, 9, 1.2], [1.8, 13, 1.1], [2.4, 18, 1]].forEach(([r, n, k], j) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + j; bloom(b, s * 15.5 + Math.sin(a) * r, 32.4 + Math.cos(a) * r, C[j % 3], k * 1.15); } });
      for (let i = 0; i < 12; i++) bloom(b, s * 4.1 - 0.9 + (i % 4) * 0.6, 16.3 + Math.floor(i / 4) * 0.85, ['#ffd54a', '#ff8fb0', '#a57be8'][Math.floor(i / 4)], 1.25);
      for (let i = 0; i < 9; i++) for (const z of [25.1, 28.9]) bloom(b, s * (7.4 + i * 1.75), z, pick(BUDS), 1.1);
    }
    for (let i = 0; i < 10; i++) bloom(b, -35.6 + (i % 5) * 1.05, i < 5 ? 23.2 : 30.1, pick(BUDS), 1.2);   // 安全岛上
    for (let i = 0; i < 70; i++) { const x = -22 + rnd() * 44, z = 17 + rnd() * 20; if (Math.abs(x) > 2.3 && Math.abs(z - 27) > 2.3 && Math.hypot(x, z - 27) > 7) b.add(PETAL, pick(GREENS), [x, 0, z], [0, rnd() * 6, 0], [0.12, 0.28, 0.12]); }
  }

  // 会动的：秋千、转盘
  function moving(scene, mat) {
    const own = (b, x, y, z) => { const m = new THREE.Mesh(b.geometry(), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    const find = t => Sim.MAPS.school.OBST.find(o => o.type === t), sw = find('swing'), sp = find('spinner');
    const seats = [-1.45, 1.45].map((x, i) => {
      const b = new Batch(); for (const s of [-1, 1]) bar(b, [s * 0.42, 0, 0], [s * 0.42, -1.85, 0], 0.03, '#e8ecf4');
      b.add(rbox(1.05, 0.12, 0.45, 0.05), ['#ff9a1f', '#6fcf5a'][i], [0, -1.88, 0]); return own(b, sw.x + x, 2.42, sw.z);
    });
    const b = new Batch();
    for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(1, 1, 1, 4, 1, false, i * Math.PI / 3, Math.PI / 3), RAINBOW[i], [0, 0.28, 0], [0, 0, 0], [sp.r, 0.16, sp.r]);
    b.add(DRUM, '#ffffff', [0, 0.3, 0], [0, 0, 0], [0.3, 0.2, 0.3]);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.sin(a) * 1.3, z = Math.cos(a) * 1.3, c = Math.sin(a + 0.6) * 1.3, d = Math.cos(a + 0.6) * 1.3; bar(b, [x, 0.3, z], [x, 0.95, z], 0.05, '#e8ecf4'); bar(b, [c, 0.3, d], [c, 0.95, d], 0.05, '#e8ecf4'); bar(b, [x, 0.95, z], [c, 0.95, d], 0.06, '#ffd54a'); }
    const wheel = own(b, sp.x, 0, sp.z);
    return t => { seats[0].rotation.x = Math.sin(t * 1.9) * 0.42; seats[1].rotation.x = Math.sin(t * 1.9 + 2) * 0.34; wheel.rotation.y = t * 0.7; };
  }

  // 云：飞得特别高才够得着，也能站。挡在镜头和小朋友中间的云会变透明
  function clouds(scene) {
    const cb = new ZoneBatch(30);
    for (const [x, y, z] of Sim.MAPS.school.CLOUDS) for (const [dx, dy, dz, r] of [[0, 0, 0, 1.15], [1.35, -0.1, 0.1, 0.95], [-1.35, -0.08, 0, 1], [2.3, -0.3, 0, 0.62], [-2.3, -0.3, 0.1, 0.66], [0.6, -0.15, 0.7, 0.85], [-0.7, -0.15, -0.6, 0.85]])
      cb.add(BALL, ['#cfe4fa', '#ffffff'], [x + dx, y - 0.62 + dy, z + dz], [0, 0, 0], [r, r * 0.62, r]);
    const near = { value: 15 }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5f7f9f', emissiveIntensity: 0.35, transparent: true });
    mat.onBeforeCompile = s => { s.uniforms.near = near; s.fragmentShader = 'uniform float near;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(0.1, 1.0, smoothstep(near, near * 1.25, vViewPosition.z));\n#include <opaque_fragment>'); };
    const g = cb.meshes(mat, false, false);
    for (const m of g.children) m.onBeforeRender = (r, s, cam) => { near.value = 17 * (cam.aspect > 1.25 ? 1 : Math.min(1.75, 1.25 / cam.aspect)); };   // 竖屏镜头远一些
    scene.add(g);
  }

  window.Worlds = { tools: { canvas, decal, LEAF, BLOB } };
  Worlds.school = function () {
    const scene = new THREE.Group(), b = new ZoneBatch(), { OBST, TREES } = Sim.MAPS.school, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    ground(scene); const st = stickers(scene); school(b); library(b, st); gym(b, st);
    st.add('school', 0, 5.25, -15.55, 5.8, 1.45, 'front'); st.add('clock', 0, 7.35, -15.52, 2.1, 2.1, 'front');
    for (const o of OBST) DRAW[o.type](b, o, st);
    plants(b);

    // 操场的边：平平的一条石头
    for (const s of [-1, 1]) box(b, '#d9d2d6', s * 23.1, 0, 1, 0.5, 0.05, 28.6);
    for (const s of [-1, 1]) { box(b, '#d9d2d6', s * 12.5, 0, 15.1, 21.6, 0.05, 0.5); b.add(rbox(17.5, 0.24, 0.5, 0.06), '#d9d2d6', [s * 14.4, 0.08, -12.9]); }
    // 围栏：三边是高的，南边矮，不挡视线
    for (const s of [-1, 1]) { pencils(b, s * 43.9, -12.4, s * 43.9, 38.4); pencils(b, s * 24, -12.4, s * 43.9, -12.4); pencils(b, s * 2.6, 38.5, s * 43.9, 38.5, 0.62, 1.4); }

    // 树和灌木围一圈，南边只种矮的，不挡视线
    for (const [x, z, s, tone] of TREES) tree(b, x, z, s, tone);
    for (const [x, z, r] of [[-14.6, -14, 0.95], [-11.5, -14.3, 0.8], [8, -14.2, 1], [11, -14.4, 0.85], [14.6, -14.2, 1], [-28.8, -14.4, 0.95], [-42, -14.4, 0.95], [29.2, -14.6, 0.9], [41.5, -14.6, 1]]) bush(b, x, z, r);
    for (let i = 0; i < 30; i++) { const x = -43.5 + i * 3; if (Math.abs(x) > 3) bush(b, x + rnd(), 40 + rnd() * 0.5, 0.7 + rnd() * 0.22, 14); }
    for (const s of [-1, 1]) for (const z of [-10, -1.5, 8, 17.5, 26, 33]) if (s < 0 || z < -2 || z > 12) bush(b, s * (46 + rnd()), z, 0.9, 16);
    for (let x = -58; x <= 58; x += 7.5) foliage(b, x + rnd() * 2, 2.4, -29 - rnd() * 3, 2.7 + rnd() * 0.9, 40);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) pine(b, s * (52 + rnd() * 5), -20 + i * 7 + rnd() * 3, 1.3 + rnd() * 0.5);
    for (const [x, z, r, h] of [[-52, -52, 34, 13], [0, -60, 40, 17], [50, -52, 32, 12]]) b.add(BALL, ['#7fb86a', '#b5dc9a'], [x, -1, z], [0, 0, 0], [r, h, 14]);   // 远处的小山
    // 山脚下的小房子和松树
    [[-47, '#ffd76a', '#d8604a'], [-29, '#ffffff', '#4a90ea'], [-13, '#ffb59a', '#8f5aa8'], [13, '#cfe8ff', '#d8604a'], [29, '#ffe9a6', '#3f9e7a'], [47, '#ffffff', '#e8862e']].forEach(([x, c, r], i) => {
      const z = -37 - (i % 3) * 2; box(b, c, x, 2, z, 5, 4, 4); b.add(GABLE, r, [x, 4.75, z], [0, 0, Math.PI], [3.4, 1.5, 4.6]);
      for (const k of [-1, 1]) { box(b, '#5f8fbf', x + k * 1.3, 2.6, z + 2.02, 0.9, 1, 0.06); pine(b, x + k * 5 + rnd(), z + 1, 1.5 + rnd() * 0.4); }
    });
    // 东边的看台
    Sim.MAPS.school.SOLID.slice(4).forEach((o, i) => { b.add(rbox(o.w, o.h, o.d, 0.05), ['#8f97ad', '#c3cad9'], [o.x, o.h / 2 - 0.03, o.z]); for (let k = 0; k < 10; k++) b.add(rbox(0.55, 0.06, 0.95, 0.03), RAINBOW[(k + i) % 6], [o.x + 0.15, o.h - 0.02, o.z - 5.4 + k * 1.2]); });
    // 校门外的小马路
    box(b, '#d9d2d6', 0, -0.02, 42.3, 130, 0.1, 1.2); box(b, '#7b8192', 0, -0.03, 46, 130, 0.06, 6.2); for (let x = -58; x < 60; x += 4) box(b, '#ffd95a', x, 0.01, 46, 1.8, 0.02, 0.2); for (let i = 0; i < 6; i++) box(b, '#ffffff', -2.5 + i, 0.01, 46, 0.5, 0.02, 5);
    box(b, '#f1deb4', 0, -0.03, 39.9, 4.4, 0.06, 3.8); for (const s of [-1, 1]) { b.add(rbox(0.8, 1.2, 0.8, 0.08), ['#c97f3c', '#ffcf8a'], [s * 2.6, 0.6, 38.6]); b.add(BALL1, '#ffd54a', [s * 2.6, 1.4, 38.6], [0, 0, 0], 0.28); }
    for (const [x, c] of [[-17, 0], [22, 1], [40, 0]]) DRAW.car(b, { x, z: 44.8, c });
    // 地上的落叶
    for (let i = 0; i < 70; i++) b.add(LEAF, pick(['#a8cc4c', '#e8c84a', '#7fb544']), [rnd() * 43 - 21.5, 0.035, rnd() * 26 - 12], [0, rnd() * 6, 0], [0.2, 0.02, 0.11]);

    clouds(scene);
    // 停靠点上画星星，告诉小朋友这里能站
    for (const [x, y, z, s] of [[-14, 7.3, -20, 3], [0, 7.3, -21.4, 3], [14, 7.3, -20, 3], [-35.5, 5.48, -19.4, 3.4], [35.5, 4.73, -19.4, 3.4], [-16.5, 3.23, 4, 2], [-39.4, 2.23, 2.2, 1.7], [-35, 2.23, 2.2, 1.7], [-27.3, 1.86, -5.5, 1.4], [-39.7, 2.48, 26.3, 1.9]]) st.add('star', x, y, z, s);
    st.done(); scene.add(b.meshes(mat));
    const tick = moving(scene, mat);

    // 足球
    const ballTex = canvas(256, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3040';
      for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i + (r % 2) / 2) * w / 5 + 12, 16 + r * 32, 9, 0, 7); g.fill(); }
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshLambertMaterial({ map: ballTex }));
    ball.castShadow = true; scene.add(ball);
    return { root: scene, ball, tick, sky: '#bfe3fb', fog: ['#cfe8f7', 38, 85], hemi: ['#dfeaff', '#c9a58c', 1.75], sun: ['#ffe9c4', 2.7] };
  };
})();
