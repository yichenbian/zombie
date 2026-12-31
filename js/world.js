// 学校操场：地面、教学楼、球场、树。所有不动的东西合并成一个网格。
(function () {
  const { Batch, G, rbox } = Models;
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
  const GREENS = ['#7fbf3f', '#93cc48', '#6aae3a', '#a9d653', '#5d9f38'];
  function foliage(b, x, y, z, r, leaves = 40, tone = ['#3c7a34', '#86c243']) {
    b.add(BLOB, tone, [x, y, z], [0, rnd() * 6, 0], [r, r * 0.88, r]);
    for (let i = 0; i < leaves; i++) {
      const a = rnd() * 6.283, u = rnd() * 1.7 - 0.7, s = Math.sqrt(Math.max(0, 1 - u * u)), k = r * 1.0;
      b.add(LEAF, pick(GREENS), [x + Math.sin(a) * s * k, y + u * k * 0.88, z + Math.cos(a) * s * k], [rnd() * 3, rnd() * 6, rnd() * 3], [0.2, 0.07, 0.13]);
    }
  }
  function bush(b, x, z, r) {
    foliage(b, x, r * 0.62, z, r, 34); foliage(b, x + r * 0.75, r * 0.45, z + 0.1, r * 0.7, 20); foliage(b, x - r * 0.7, r * 0.42, z + 0.15, r * 0.66, 20);
  }
  function tree(b, x, z, s) {
    b.add(new THREE.CylinderGeometry(0.22, 0.42, 3, 9), ['#5d3d2c', '#8a6044'], [x, 1.5 * s, z], [0, 0, 0.04], s);
    b.add(G.cyl, '#7a5239', [x + 0.5 * s, 2.9 * s, z], [0, 0, -0.8], [0.12 * s, 1.4 * s, 0.12 * s]);
    const P = [[0, 4.6, 0, 1.6], [1.2, 3.9, 0.3, 1.2], [-1.2, 4, 0.2, 1.25], [0.2, 3.8, 1.1, 1.15], [0.1, 4, -1.1, 1.2], [0.5, 5.6, 0.1, 1.05]];
    for (const p of P) foliage(b, x + p[0] * s, p[1] * s, z + p[2] * s, p[3] * s, 34);
  }
  function flowers(b, x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r, c = pick(['#ffd54a', '#ff8fb0', '#ffffff', '#ff7a59']);
      b.add(G.sphS, c, [x + Math.sin(a) * d, 0.95 + rnd() * 0.25, z + Math.cos(a) * d], [0, 0, 0], [0.13, 0.09, 0.13]);
    }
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

  function school(b, scene) {
    const Z = -17.4;
    b.add(new THREE.BoxGeometry(46, 7, 6), ['#e6b877', '#f8dca6'], [0, 3.5, Z - 3]);
    b.add(new THREE.BoxGeometry(46.3, 0.9, 6.3), '#a9a2ad', [0, 0.45, Z - 3]);
    b.add(rbox(46.4, 0.25, 0.4, 0.05), '#fff1d8', [0, 3.75, Z + 0.05]);
    b.add(rbox(47, 0.4, 7, 0.1), '#fff1d8', [0, 7.05, Z - 3]);
    // 平屋顶，可以停上去
    b.add(new THREE.BoxGeometry(46.8, 0.06, 6.8), '#c9788c', [0, 7.25, Z - 3]);
    b.add(rbox(47.2, 0.5, 0.3, 0.08), ['#8f4a5e', '#b9667a'], [0, 7.4, Z + 0.45]); b.add(rbox(47.2, 0.8, 0.3, 0.08), ['#8f4a5e', '#b9667a'], [0, 7.6, Z - 6.4]);
    for (const x of [-16, 13]) { b.add(rbox(1.5, 1.3, 1.1, 0.08), ['#b8b2be', '#e6e0e8'], [x, 7.9, Z - 5.5]); b.add(G.ring, '#6f7fa3', [x, 8, Z - 4.93], [0, 0, 0], [0.4, 0.4, 0.3]); }
    for (const x of [-20.5, -17, -13.5, -10, 10, 13.5, 17, 20.5]) { win(b, x, 2.3, Z + 0.05); win(b, x, 5.35, Z + 0.05); }
    // 中间的大门
    b.add(new THREE.BoxGeometry(12, 8.2, 2.4), ['#eec284', '#ffe6b5'], [0, 4.1, Z + 0.6]);
    b.add(new THREE.BoxGeometry(12.2, 0.9, 2.6), '#a9a2ad', [0, 0.45, Z + 0.6]);
    const gable = new THREE.CylinderGeometry(1, 1, 1, 3, 1); gable.rotateX(Math.PI / 2); gable.computeVertexNormals();
    b.add(gable, '#ffe6b5', [0, 8.95, Z + 0.6], [0, 0, Math.PI], [7.1, 1.7, 2.3]);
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
    const sign = canvas(512, 128, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 96px "Arial Rounded MT Bold", "Baloo 2", Arial, sans-serif';
      g.lineWidth = 14; g.strokeStyle = '#fff6e6'; g.lineJoin = 'round'; g.strokeText('SCHOOL', w / 2, h / 2 + 4);
      g.fillStyle = '#c0503f'; g.fillText('SCHOOL', w / 2, h / 2 + 4);
    });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.45), new THREE.MeshLambertMaterial({ map: sign, transparent: true }));
    sm.position.set(0, 5.25, Z + 1.85); scene.add(sm);
    const clock = canvas(256, 256, g => {
      g.fillStyle = '#b8783a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
      g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
      g.strokeStyle = '#4b3a44'; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 6 : 12; g.beginPath(); g.moveTo(128 + Math.sin(a) * 80, 128 - Math.cos(a) * 80); g.lineTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); g.stroke(); }
      g.lineWidth = 13; g.beginPath(); g.moveTo(128, 128); g.lineTo(168, 105); g.stroke();
      g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 58); g.stroke();
    });
    const cm = new THREE.Mesh(new THREE.CircleGeometry(1.05, 36), new THREE.MeshLambertMaterial({ map: clock }));
    cm.position.set(0, 7.35, Z + 1.88); scene.add(cm);
  }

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
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 110), new THREE.MeshLambertMaterial({ color: '#83b94c' }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.06; grass.receiveShadow = true; scene.add(grass);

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
  }

  window.Worlds = { tools: { canvas, decal, LEAF, BLOB } };
  Worlds.school = function () {
    const scene = new THREE.Group(), b = new Batch(), { OBST, TREES, CLOUDS } = Sim.MAPS.school;
    ground(scene); school(b, scene);
    // 路沿
    for (const s of [-1, 1]) b.add(rbox(0.5, 0.24, 28.6, 0.06), '#d9d2d6', [s * 23.1, 0.08, 1]);
    b.add(rbox(46.6, 0.24, 0.5, 0.06), '#d9d2d6', [0, 0.08, 15.1]);
    for (const s of [-1, 1]) b.add(rbox(17.5, 0.24, 0.5, 0.06), '#d9d2d6', [s * 14.4, 0.08, -12.9]);

    for (const o of OBST) {
      if (o.type === 'bench') bench(b, o.x, o.z);
      if (o.type === 'planter') {
        b.add(G.cyl, ['#a98f86', '#d8c3b4'], [o.x, 0.32, o.z], [0, 0, 0], [o.r, 0.64, o.r]);
        b.add(G.ring, '#efe2d3', [o.x, 0.64, o.z], [Math.PI / 2, 0, 0], [o.r * 0.94, o.r * 0.94, 0.6]);
        b.add(G.cyl, '#6d4a37', [o.x, 0.63, o.z], [0, 0, 0], [o.r * 0.9, 0.08, o.r * 0.9]);
        foliage(b, o.x, 0.85, o.z, 0.75, 40); foliage(b, o.x + 0.7, 0.75, o.z + 0.3, 0.5, 20); foliage(b, o.x - 0.6, 0.75, o.z + 0.4, 0.55, 20);
        flowers(b, o.x, o.z + 0.25, o.r * 0.85, 26);
      }
      if (o.type === 'tower') {
        for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add(G.cyl, ['#d9462f', '#ff7a4a'], [o.x + i * 1.2, 1.95, o.z + j * 1.2], [0, 0, 0], [0.12, 3.9, 0.12]);
        b.add(rbox(2.9, 0.22, 2.9, 0.06), ['#2f62c4', '#4a90ea'], [o.x, 3.1, o.z]);
        for (const y of [3.6, 3.9]) { b.add(rbox(2.4, 0.09, 0.09, 0.03), '#ffd54a', [o.x, y, o.z - 1.2]); for (const s of [-1, 1]) b.add(rbox(0.09, 0.09, 2.4, 0.03), '#ffd54a', [o.x + s * 1.2, y, o.z]); }
        for (let i = 0; i < 6; i++) b.add(G.cyl, '#ffd54a', [o.x, 0.4 + i * 0.5, o.z - 1.25], [0, 0, Math.PI / 2], [0.05, 1.1, 0.05]);
      }
      if (o.type === 'slide') {
        b.add(rbox(1.1, 0.1, 4.3, 0.04), ['#ffb71f', '#ffe45a'], [o.x, 1.62, o.z + 0.2], [0.8, 0, 0]);
        for (const s of [-1, 1]) b.add(rbox(0.1, 0.34, 4.3, 0.04), '#ff9a1f', [o.x + s * 0.55, 1.75, o.z + 0.2], [0.8, 0, 0]);
      }
      if (o.type === 'goal') {
        const w = '#ffffff', x1 = o.x + o.w / 2, x0 = o.x - o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, H = o.h;
        const bar = (a, c, r = 0.09, col = w) => {
          const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), m = A.clone().add(C).multiplyScalar(0.5);
          const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
          b.add(G.cyl, col, [m.x, m.y, m.z], [e.x, e.y, e.z], [r, d.length(), r]);
        };
        for (const z of [z0, z1]) { bar([x1, 0, z], [x1, H, z]); bar([x1, H, z], [x0 + 0.7, H, z], 0.06); bar([x0 + 0.7, H, z], [x0, 0, z], 0.06); }
        bar([x1, H, z0], [x1, H, z1]); bar([x0, 0.05, z0], [x0, 0.05, z1], 0.06);
        for (let i = 0; i <= 13; i++) { const z = z0 + (z1 - z0) * i / 13; bar([x0 + 0.7, H, z], [x0, 0, z], 0.016, '#eef2ff'); }
        for (let i = 1; i < 6; i++) { const u = i / 6; bar([x0 + 0.7 * u, H * u, z0], [x0 + 0.7 * u, H * u, z1], 0.016, '#eef2ff'); }
      }
      if (o.type === 'hoop') {
        b.add(G.cyl, ['#274b92', '#3a6fc8'], [o.x, 1.9, o.z - 0.2], [0, 0, 0], [0.17, 3.8, 0.17]);
        b.add(rbox(1, 0.5, 1, 0.12), '#2f5cad', [o.x, 0.25, o.z - 0.2]);
        b.add(rbox(0.14, 0.14, 0.9, 0.04), '#3a6fc8', [o.x, 3.7, o.z + 0.15]);
        b.add(rbox(3, 2, 0.14, 0.06), '#ffffff', [o.x, 4.4, o.z + 0.55]);
        b.add(rbox(2.74, 1.74, 0.05, 0.02), '#dcecff', [o.x, 4.4, o.z + 0.62]);
        for (const [x, y, w, h] of [[0, 4.6, 1.1, 0.08], [0, 3.8, 1.1, 0.08], [-0.55, 4.2, 0.08, 0.88], [0.55, 4.2, 0.08, 0.88]]) b.add(new THREE.BoxGeometry(w, h, 0.04), '#e2553f', [o.x + x, y, o.z + 0.66]);
        b.add(G.ring, '#ff6a35', [o.x, 3.75, o.z + 1.2], [Math.PI / 2, 0, 0], [0.5, 0.5, 0.3]);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.add(G.cyl, '#ffffff', [o.x + Math.sin(a) * 0.41, 3.38, o.z + 1.2 + Math.cos(a) * 0.41], [Math.cos(a) * -0.22, 0, Math.sin(a) * 0.22 + 0.3], [0.018, 0.75, 0.018]); }
      }
    }
    // 树和灌木围一圈，前排矮一点，不挡视线
    for (const [x, z, s] of TREES) tree(b, x, z, s);
    for (let x = -30; x <= 30; x += 7.5) foliage(b, x + rnd() * 2, 2.6, -29 - rnd() * 3, 3.2, 40);
    for (const [x, z, r] of [[-14.6, -14, 0.95], [-11.5, -14.3, 0.8], [8, -14.2, 1], [11, -14.4, 0.85], [14.6, -14.2, 1], [-23.9, 13, 0.9]]) bush(b, x, z, r);
    for (let x = -21; x < 22; x += 3.1) bush(b, x + rnd(), 16.6 + rnd() * 0.5, 0.75 + rnd() * 0.25);
    // 栅栏
    for (const s of [-1, 1]) {
      for (let z = -12; z <= 14.5; z += 1.9) b.add(rbox(0.16, 1.1, 0.16, 0.04), '#6f7fa3', [s * 23.7, 0.55, z]);
      for (const y of [0.45, 0.95]) b.add(rbox(0.09, 0.1, 27, 0.03), '#7f90b6', [s * 23.7, y, 1.2]);
    }
    // 右边的小楼
    b.add(new THREE.BoxGeometry(8, 3.4, 9), ['#c4623f', '#e88a5c'], [29.4, 1.7, 9.5]);
    b.add(rbox(8.6, 0.4, 9.6, 0.1), '#ffe2c4', [29.4, 3.5, 9.5]);
    // 地上的落叶
    for (let i = 0; i < 70; i++) b.add(LEAF, pick(['#a8cc4c', '#e8c84a', '#7fb544']), [rnd() * 43 - 21.5, 0.035, rnd() * 26 - 12], [0, rnd() * 6, 0], [0.2, 0.02, 0.11]);

    // 云朵：飞得特别高才够得着，也能站
    const cb = new Batch();
    for (const [x, y, z] of CLOUDS) for (const [dx, dy, dz, r] of [[0, 0, 0, 1.15], [1.35, -0.1, 0.1, 0.95], [-1.35, -0.08, 0, 1], [2.3, -0.3, 0, 0.62], [-2.3, -0.3, 0.1, 0.66], [0.6, -0.15, 0.7, 0.85], [-0.7, -0.15, -0.6, 0.85]])
      cb.add(BLOB, ['#cfe4fa', '#ffffff'], [x + dx, y - 0.62 + dy, z + dz], [0, 0, 0], [r, r * 0.62, r]);
    const clouds = new THREE.Mesh(cb.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5f7f9f', emissiveIntensity: 0.35 })); scene.add(clouds);
    // 停靠点上画星星，告诉小朋友这里能站
    const star = canvas(256, 256, g => {
      g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.fillStyle = '#4aa8f5'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
      g.fillStyle = '#ffe45a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 36 : 84; g.lineTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); } g.fill();
    });
    for (const [x, y, z, s] of [[-14, 7.3, -20, 3], [0, 7.3, -21.4, 3], [14, 7.3, -20, 3], [29.4, 3.74, 9.5, 4], [-16.5, 3.23, 4, 2]]) scene.add(decal(star, s, s, x, z, 0, y));

    const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);

    // 足球
    const ballTex = canvas(256, 128, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3040';
      for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i + (r % 2) / 2) * w / 5 + 12, 16 + r * 32, 9, 0, 7); g.fill(); }
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshLambertMaterial({ map: ballTex }));
    ball.castShadow = true; scene.add(ball);
    return { root: scene, ball, sky: '#bfe3fb', fog: ['#cfe8f7', 38, 85], hemi: ['#dfeaff', '#c9a58c', 1.75], sun: ['#ffe9c4', 2.7] };
  };
})();
