// 海底：沉船、潜水艇、神庙、珊瑚、鲸鱼。不动的东西合并成一个网格，会动的在 tick 里。
(function () {
  const { Batch, G, rbox } = Models, { canvas, decal, LEAF, BLOB } = Worlds.tools;
  const V3 = THREE.Vector3;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const T = { value: 0 };                       // 所有会晃的东西共用的时钟

  // ---------- 材质 ----------
  // 水面照下来的光斑：在有光的地方一闪一闪地流动
  function causticTexture() {
    const n = 256, cell = 32, k = n / cell, pts = [];
    for (let i = 0; i < k * k; i++) pts.push([rnd(), rnd()]);
    return canvas(n, n, g => {
      const im = g.createImageData(n, n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell); let a = 9, b = 9;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
          const p = pts[((cy + j + k) % k) * k + (cx + i + k) % k], d = Math.hypot(cx + i + p[0] - x / cell, cy + j + p[1] - y / cell);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        const v = 255 * Math.pow(Math.max(0, 1 - (b - a) * 1.5), 3), q = (y * n + x) * 4;
        im.data[q] = im.data[q + 1] = im.data[q + 2] = v; im.data[q + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    });
  }
  let caustic;
  function wet(m, sway = 0, power = 0.75) {
    m.onBeforeCompile = s => {
      s.uniforms.uT = T; s.uniforms.uC = { value: caustic };
      s.vertexShader = 'uniform float uT; varying vec3 vW;\n' + s.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n float sw = ${sway.toFixed(3)} * abs(position.y); transformed.x += sin(uT * 1.3 + position.y * 0.55 + position.x * 0.7) * sw; transformed.z += cos(uT * 1.0 + position.y * 0.5 + position.z) * sw * 0.5;`)
        .replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = 'uniform float uT; uniform sampler2D uC; varying vec3 vW;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        `vec2 cp = (vW.xz + vW.y * 0.45) * 0.085; float cv = min(texture2D(uC, cp + vec2(uT * 0.016, uT * 0.011)).r, texture2D(uC, cp * 1.23 - vec2(uT * 0.013, -uT * 0.017)).r);\n outgoingLight *= 1.0 + cv * ${power.toFixed(2)} * 2.2;\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'wet' + sway + '/' + power;
    return m;
  }
  const lam = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));

  // ---------- 小零件 ----------
  // 小东西用面数少的形状，平板才跑得动
  const DOT = new THREE.SphereGeometry(1, 6, 4), BLADE = new THREE.SphereGeometry(1, 6, 5), PEBBLE = new THREE.IcosahedronGeometry(1, 1), MOSS = new THREE.IcosahedronGeometry(1, 2), ARM = new THREE.CapsuleGeometry(1, 2, 2, 7), COIN = new THREE.CylinderGeometry(1, 1, 1, 9);
  // 从 a 到 c 的一根棍子
  function stick(b, a, c, r, col, r2 = r, n = 8) {
    const A = new V3(...a), d = new V3(...c).sub(A), l = d.length(), m = A.addScaledVector(d, 0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
    b.add(new THREE.CylinderGeometry(r2, r, l, n, 1, n < 6), col, [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }
  // 石头：一根歪歪扭扭的柱子，平顶，能站
  function rock(b, x, z, r, h, col = ['#5b5f94', '#b3b4d6'], cap = '#7fcf9a') {
    let g = new THREE.CylinderGeometry(r * 0.82, r * 1.3, h, 10, Math.max(3, Math.round(h)));
    const P = g.attributes.position, k = rnd() * 9;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), top = y > h / 2 - 0.01;
      const w = 1 + (top ? 0.05 : 0.17) * Math.sin(a * 3 + y * 1.7 + k) + (top ? 0 : 0.1) * Math.sin(a * 5 - y * 2.3 + k * 2);
      P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w);
    }
    g = g.toNonIndexed(); g.computeVertexNormals();
    b.add(g, col, [x, h / 2, z]);
    if (cap) b.add(MOSS, [cap, '#d6f7b8'], [x, h - 0.1, z], [0, k, 0], [r * 0.86, 0.16, r * 0.86]);
  }
  const CORAL = [['#e8486f', '#ff9ab0'], ['#ff7a2f', '#ffc46b'], ['#a04fd8', '#e0a4ff'], ['#ffb21f', '#ffe98a'], ['#19b3a6', '#8ff0d8'], ['#ff5f9e', '#ffc0dc']];
  function branch(b, x, y, z, s, col = pick(CORAL)) {
    const grow = (p, d, l, r, n) => {
      const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
      stick(b, p, e, r, n ? col[0] : col, r * 0.8, 5); b.add(DOT, n ? col[0] : col[1], e, [0, 0, 0], r * (n ? 0.85 : 1.25));
      if (n) for (let i = 0; i < 3; i++) { const a = rnd() * 2 + i * 2.1; grow(e, new V3(d[0] * 0.6 + Math.sin(a) * 0.62, d[1] * 0.85 + 0.25, d[2] * 0.6 + Math.cos(a) * 0.62).normalize().toArray(), l * 0.76, r * 0.76, n - 1); }
    };
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(); grow([x, y, z], new V3(Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45).normalize().toArray(), 0.55 * s, 0.13 * s, 2); }
  }
  function tubes(b, x, y, z, s, col = pick(CORAL), n = 6) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 0.18 * Math.sqrt(i) * s * 1.5, h = (0.7 + rnd() * 0.9) * s, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, tx = Math.cos(a) * 0.2, tz = -Math.sin(a) * 0.2;
      b.add(new THREE.CylinderGeometry(0.2, 0.13, 1, 11), col, [px, y + h / 2, pz], [tx, 0, tz], [s, h, s]);
      const ex = px + Math.sin(a) * h * 0.1, ez = pz + Math.cos(a) * h * 0.1;
      b.add(G.ring, col[1], [ex, y + h * 0.985, ez], [Math.PI / 2 + tx, 0, 0], [0.19 * s, 0.19 * s, 0.2 * s]);
      b.add(G.cyl, '#5a2340', [ex, y + h * 0.985, ez], [tx, 0, tz], [0.15 * s, 0.03, 0.15 * s]);
    }
  }
  function brain(b, x, y, z, r, col = pick(CORAL)) {
    const g = new THREE.SphereGeometry(1, 28, 14), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const v = new V3().fromBufferAttribute(P, i), w = 1 + 0.045 * Math.sin(v.x * 13 + Math.sin(v.z * 9) * 2) * (v.y > 0 ? 1 : 0.4); P.setXYZ(i, v.x * w, v.y * w, v.z * w); }
    g.computeVertexNormals();
    b.add(g, col, [x, y, z], [0, rnd() * 6, 0], [r, r * 0.72, r]);
  }
  function anemone(b, x, y, z, s, col = pick(CORAL)) {
    b.add(G.cyl, col[0], [x, y + 0.15 * s, z], [0, 0, 0], [0.32 * s, 0.35 * s, 0.32 * s]);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = Math.sqrt(i / 16) * 0.55 * s, e = [x + Math.sin(a) * d * 1.5, y + (0.95 - d * 0.35) * s, z + Math.cos(a) * d * 1.5]; stick(b, [x + Math.sin(a) * d * 0.5, y + 0.3 * s, z + Math.cos(a) * d * 0.5], e, 0.06 * s, col, 0.06 * s, 5); b.add(DOT, col[1], e, [0, 0, 0], 0.085 * s); }
  }
  function table(b, x, z, col) {
    b.add(new THREE.CylinderGeometry(0.95, 0.4, 0.9, 14), ['#8a5a86', col[0]], [x, 0.45, z]);
    b.add(BLOB, col, [x, 1.02, z], [0, 0, 0], [1.42, 0.17, 1.42]);
    b.add(G.ring, col[1], [x, 1.03, z], [Math.PI / 2, 0, 0], [1.32, 1.32, 0.5]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.add(G.cyl, col[1], [x + Math.sin(a) * 0.75, 1.17, z + Math.cos(a) * 0.75], [0, 0, 0], [0.16, 0.04, 0.16]); }
  }
  function starfish(b, x, y, z, s, col, rx = 0) {
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.add(ARM, col, [x + Math.sin(a) * 0.2 * s, y + 0.05 * s + Math.sin(rx) * -Math.cos(a) * 0.2 * s, z + Math.cos(a) * 0.2 * s * Math.cos(rx)], [Math.PI / 2 + rx, 0, -a], [0.085 * s, 0.14 * s, 0.055 * s]); }
    b.add(G.sphS, Array.isArray(col) ? col[1] : col, [x, y + 0.06 * s, z], [0, 0, 0], [0.13 * s, 0.09 * s, 0.13 * s]);
  }
  function shell(b, x, y, z, s, col, rot = 0) {
    for (let i = 0; i < 5; i++) b.add(PEBBLE, i % 2 ? col : '#fff3e2', [x + Math.cos(rot) * i * 0.13 * s, y + (0.17 - i * 0.022) * s, z - Math.sin(rot) * i * 0.13 * s], [0, 0, 0], (0.2 - i * 0.036) * s);
  }
  // 贝壳的一半，边上有波浪
  function scallop(b, pos, rot, s, col, inner) {
    const g = new THREE.SphereGeometry(1, 56, 12, 0, 6.2832, 0, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), l = Math.hypot(x, z), w = 1 + 0.07 * l * Math.cos(a * 14); P.setX(i, x * w); P.setZ(i, z * w * (z < 0 ? 0.82 : 1)); }
    g.computeVertexNormals();
    b.add(g, col, pos, rot, [s, s * 0.42, s]);
    b.add(G.cyl, inner, pos, rot, [s * 0.93, 0.05, s * 0.9], 1.5);
  }
  function column(b, x, z, h, r, broken) {
    const g = new THREE.CylinderGeometry(1, 1.06, 1, 40, 4), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), w = 1 - 0.07 * Math.abs(Math.sin(a * 5)); P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w); if (broken && P.getY(i) > 0.49) P.setY(i, 0.5 + Math.sin(a * 2) * 0.05); }
    g.computeVertexNormals();
    b.add(rbox(r * 2.7, 0.35, r * 2.7, 0.08), ['#b9b3a8', '#efe8d6'], [x, 0.17, z]);
    b.add(g, ['#bdb8ae', '#fff8e6'], [x, 0.3 + (h - 0.3) / 2, z], [0, 0, 0], [r * 0.85, h - 0.3, r * 0.85]);
    if (!broken) { b.add(G.ring, '#fff8e6', [x, h - 0.25, z], [Math.PI / 2, 0, 0], [r * 0.82, r * 0.82, 0.6]); b.add(rbox(r * 2.6, 0.26, r * 2.6, 0.06), '#fff8e6', [x, h - 0.05, z]); }
  }

  // ---------- 沉船 ----------
  function woodTexture() {
    const t = canvas(512, 512, (g, w) => {
      for (let y = 0; y < 8; y++) {
        const off = rnd() * 200;
        for (let x = -1; x < 4; x++) { g.fillStyle = `hsl(${22 + rnd() * 8} ${44 + rnd() * 10}% ${39 + rnd() * 9}%)`; g.fillRect(x * 180 + off, y * 64, 178, 61); }
        g.fillStyle = 'rgba(60,30,20,.55)'; g.fillRect(0, y * 64 + 60, w, 5);
        for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '50,25,15' : '255,215,160'},${0.06 + rnd() * 0.12})`; g.fillRect(rnd() * w, y * 64 + rnd() * 58, 40 + rnd() * 120, 2); }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function ship(b, scene) {
    const { x: X, z: Z } = Sim.MAPS.sea.SHIP, L = 25, nu = 36, nv = 16, DECK = 4.66;
    const W = u => u < 0.6 ? 2.75 + 0.2 * Math.sin(u * 5) : 2.7 * Math.sqrt(Math.max(0.0008, 1 - ((u - 0.6) / 0.4) ** 2.2));
    const S = u => 5.25 + 2.6 * Math.max(0, u - 0.6) ** 1.6 * 2.4;         // 船舷高度，船头翘起来
    const xAt = (u, y) => X - 12.4 + u * (L - 2.4) + Math.max(0, y / 5) * 2.6 * u ** 5;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv * 2 - 1, a = Math.abs(v), y = -0.5 + (S(u) + 0.5) * a ** 1.15, z = Math.sign(v) * W(u) * Math.sin(Math.min(1, a * 1.15) * Math.PI / 2) ** 0.6;
      pos.push(xAt(u, y), y, Z + z); uv.push(u * 5, y * 0.24);
      if (i < nu && j < nv) { const q = i * (nv + 1) + j; idx.push(q, q + nv + 1, q + 1, q + 1, q + nv + 1, q + nv + 2); }
    }
    const wood = woodTexture(), mat = wet(new THREE.MeshLambertMaterial({ map: wood, side: THREE.DoubleSide }));
    const mk = (p, t, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(k); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m); };
    mk(pos, uv, idx);
    const dp = [], du = [], di = [];
    for (let i = 0; i <= nu; i++) { const u = i / nu, w = W(u) * 0.97, x = xAt(u, DECK) - 0.05; dp.push(x, DECK, Z - w, x, DECK, Z + w); du.push(u * 5, 0, u * 5, w * 0.5); if (i < nu) { const q = i * 2; di.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
    mk(dp, du, di);
    // 船舷上的木边和两条装饰线
    for (const s of [-1, 1]) for (const [dy, r, c] of [[0.02, 0.13, '#d89a52'], [-1.05, 0.09, '#e0a85c'], [-2.6, 0.08, '#c98a48']]) {
      const at = u => { const y = S(u) + dy, a = ((y + 0.5) / (S(u) + 0.5)) ** (1 / 1.15); return [xAt(u, y), y, Z + s * (W(u) * Math.sin(Math.min(1, a * 1.15) * Math.PI / 2) ** 0.6 + 0.03)]; };
      for (let i = 0; i < nu; i++) stick(b, at(i / nu), at((i + 1) / nu), r, c);
    }
    // 炮口和大炮
    for (let i = 0; i < 4; i++) {
      const x = X - 4.6 + i * 3.2, z = Z + 2.83;
      b.add(rbox(1.05, 0.95, 0.12, 0.05), '#d89a52', [x, 3, z]); b.add(rbox(0.8, 0.7, 0.14, 0.04), '#241a26', [x, 3, z + 0.02]);
      b.add(G.cyl, ['#3a4058', '#6c7694'], [x, 3, z + 0.35], [Math.PI / 2 - 0.08, 0, 0], [0.19, 0.95, 0.19]); b.add(G.ring, '#7f8aa8', [x, 2.97, z + 0.82], [0, 0, 0], [0.19, 0.19, 0.3]);
      b.add(rbox(0.98, 0.1, 0.62, 0.04), ['#a86a35', '#d89a52'], [x, 3.62, z + 0.3], [0.35, 0, 0]);
    }
    // 船身上的破洞
    for (const [x, y, r] of [[X + 7.4, 1.6, 0.85], [X - 8, 1.7, 0.6]]) {
      const z = Z + (x > X ? 2.16 : 2.86);
      b.add(G.sph, '#1d1626', [x, y, z - 0.06], [0, x > X ? 0.3 : 0, 0], [r, r * 0.8, 0.16]);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(rbox(0.2, 0.75, 0.1, 0.03), ['#8a5630', '#c98a48'], [x + Math.sin(a) * r, y + Math.cos(a) * r * 0.8, z + 0.08], [0, 0, -a + 0.5]); }
    }
    // 船尾楼
    const cx = X - 9.3, H = 7.6, f = Z + 2.8;
    b.add(rbox(5.4, 3.4, 5.5, 0.15), ['#a5622f', '#d8914c'], [cx, 5.9, Z]);
    b.add(rbox(5.9, 0.24, 6, 0.08), ['#8a4f2a', '#f0b868'], [cx, H - 0.05, Z]);
    for (const y of [4.55, 5.05]) b.add(rbox(5.55, 0.14, 5.65, 0.04), '#f2c14a', [cx, y, Z]);
    for (const i of [-1, 0, 1]) { b.add(rbox(1.25, 1.35, 0.12, 0.05), '#f2c14a', [cx + i * 1.65, 6.2, f - 0.02]); b.add(new THREE.BoxGeometry(0.98, 1.08, 0.12), ['#2b6f9c', '#9fe6f5'], [cx + i * 1.65, 6.2, f + 0.02]); b.add(new THREE.BoxGeometry(0.07, 1.08, 0.12), '#f2c14a', [cx + i * 1.65, 6.2, f + 0.05]); b.add(new THREE.BoxGeometry(0.98, 0.07, 0.12), '#f2c14a', [cx + i * 1.65, 6.2, f + 0.05]); }
    b.add(rbox(1.2, 1.9, 0.12, 0.05), ['#6b3b22', '#94562f'], [cx + 2.72, 5.65, Z], [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.add(G.cyl, '#f0b868', [cx - 2.7 + i * 0.9, H + 0.4, Z + s * 2.8], [0, 0, 0], [0.07, 0.7, 0.07]); b.add(rbox(5.8, 0.12, 0.18, 0.04), '#d8914c', [cx, H + 0.78, Z + s * 2.8]); }
    for (let i = 0; i < 7; i++) b.add(G.cyl, '#f0b868', [cx - 2.8, H + 0.4, Z - 2.7 + i * 0.9], [0, 0, 0], [0.07, 0.7, 0.07]);
    b.add(rbox(0.18, 0.12, 5.8, 0.04), '#d8914c', [cx - 2.8, H + 0.78, Z]);
    b.add(G.sph, ['#ffb52e', '#fff3a8'], [cx + 2.75, H + 0.45, f], [0, 0, 0], [0.24, 0.32, 0.24], 1.35); b.add(G.cone, '#8a4f2a', [cx + 2.75, H + 0.85, f], [0, 0, 0], [0.26, 0.24, 0.26]);
    // 主桅杆：上面有瞭望台，破帆挂着
    const mx = X + 1.5;
    b.add(new THREE.CylinderGeometry(0.2, 0.34, 8.6, 12), ['#7a4526', '#b8763f'], [mx, 8.7, Z]);
    b.add(new THREE.CylinderGeometry(1.15, 0.85, 0.75, 16, 1, true), ['#a5622f', '#e0a055'], [mx, 10.95, Z]); b.add(G.cyl, '#c98a48', [mx, 11.1, Z], [0, 0, 0], [1.05, 0.14, 1.05]); b.add(G.ring, '#f2c14a', [mx, 11.32, Z], [Math.PI / 2, 0, 0], [1.13, 1.13, 0.35]);
    stick(b, [mx - 4, 10.05, Z + 0.35], [mx + 4, 10.3, Z + 0.35], 0.13, '#a5622f');
    const sail = new THREE.PlaneGeometry(6.2, 2.7, 26, 16), sp = sail.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), k = (1.35 - y) / 2.7; sp.setZ(i, Math.sin(k * Math.PI) * 0.85 + Math.sin(x * 2.2) * 0.12 * k); if (k > 0.99) sp.setY(i, y + Math.abs(Math.sin(x * 2.9)) * 0.5 + (x > 1.8 ? 0.5 : 0)); }
    sail.computeVertexNormals();
    const skull = canvas(512, 288, (g, w, h) => {
      g.fillStyle = '#fbf0d8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(170,140,100,.16)'; for (let i = 0; i < 6; i++) g.fillRect(i * 90, 0, 7, h);
      g.fillStyle = '#e8576d'; g.beginPath(); g.ellipse(256, 128, 74, 60, 0, 0, 7); g.fill();                       // 笑脸章鱼
      g.lineWidth = 21; g.lineCap = 'round'; g.strokeStyle = '#e8576d'; for (const i of [-3, -1, 1, 3]) { g.beginPath(); g.moveTo(256 + i * 18, 160); g.quadraticCurveTo(256 + i * 26, 205, 256 + i * 34, 196); g.stroke(); }
      g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(256 + s * 26, 120, 17, 0, 7); g.fill(); } g.fillStyle = '#2a1c2c'; for (const s of [-1, 1]) { g.beginPath(); g.arc(256 + s * 24, 123, 9, 0, 7); g.fill(); }
      g.strokeStyle = '#2a1c2c'; g.lineWidth = 6; g.beginPath(); g.arc(256, 138, 17, 0.35, 2.8); g.stroke();
    });
    const sm = new THREE.Mesh(sail, wet(new THREE.MeshLambertMaterial({ map: skull, side: THREE.DoubleSide }))); sm.position.set(mx, 8.8, Z + 0.45); sm.rotation.z = 0.031; sm.castShadow = true; scene.add(sm);
    // 断掉的前桅杆和船头的长杆
    b.add(new THREE.CylinderGeometry(0.2, 0.28, 2.6, 10), ['#7a4526', '#b8763f'], [X + 7, 5.9, Z], [0, 0, -0.12]); stick(b, [X + 7.3, 7.1, Z], [X + 10.6, 5.3, Z + 1.2], 0.17, '#b8763f');
    stick(b, [X + 11, 6, Z], [X + 15.6, 8, Z], 0.2, '#b8763f', 0.1);
    // 长在船上的珊瑚和海草
    for (const [x, y, z, s] of [[X + 10.2, 5.2, Z + 0.6, 0.7], [X - 6, 4.7, Z + 2, 0.6]]) branch(b, x, y, z, s);
    tubes(b, X + 5.2, 4.66, Z - 1.6, 0.7); starfish(b, X - 0.6, 1.6, Z + 2.8, 1.7, ['#ff7a2f', '#ffb45c'], 1.45); starfish(b, X + 4, 4.7, Z + 1, 1.3, ['#e8486f', '#ff9ab0']);
  }

  // ---------- 黄色潜水艇 ----------
  function submarine(b) {
    const { x: X, z: Z } = Sim.MAPS.sea.SUB, y = 2.15, Y = ['#f2a516', '#ffe04a'];
    b.add(new THREE.CapsuleGeometry(1.95, 5.6, 14, 30), '#ffcf2e', [X, y, Z], [0, 0, Math.PI / 2]);
    b.add(G.sph, ['#d9482f', '#ff7d5c'], [X - 2.95, y, Z], [0, 0, 0], [2.02, 1.9, 1.9]);
    for (const x of [-2.6, 2.4]) b.add(G.ring, '#fff6dc', [X + x, y, Z], [0, Math.PI / 2, 0], [1.93, 1.93, 0.6]);
    b.add(rbox(6.6, 0.14, 1.9, 0.05), ['#d99a1a', '#ffe98a'], [X, 4.1, Z]);
    b.add(G.cyl, Y, [X - 0.4, 4.95, Z], [0, 0, 0], [1.2, 1.7, 0.9]); b.add(G.ring, '#fff6dc', [X - 0.4, 5.78, Z], [Math.PI / 2, 0, 0], [1.14, 0.86, 0.6]); b.add(G.cyl, '#ff7d5c', [X - 0.4, 5.82, Z], [0, 0, 0], [1.08, 0.1, 0.8]);
    stick(b, [X + 0.45, 5.6, Z], [X + 0.45, 7.3, Z], 0.12, '#fff6dc'); b.add(rbox(0.7, 0.32, 0.36, 0.1), '#fff6dc', [X + 0.25, 7.35, Z]); b.add(G.sphS, '#59c9ff', [X - 0.1, 7.35, Z], [0, 0, 0], [0.08, 0.13, 0.14]);
    for (const x of [-1, 0.8, 3.6]) { b.add(G.ring, '#fff6dc', [X + x, y + 0.35, Z + 1.88], [-0.15, 0, 0], [0.56, 0.56, 0.6]); b.add(G.sph, ['#1f6f9c', '#a8ecff'], [X + x, y + 0.35, Z + 1.84], [-0.15, 0, 0], [0.5, 0.5, 0.12]); b.add(G.sphS, '#ffffff', [X + x - 0.17, y + 0.55, Z + 1.95], [0, 0, 0], [0.12, 0.08, 0.04]); }
    b.add(G.sph, ['#1f6f9c', '#c4f3ff'], [X - 4.35, y + 0.35, Z + 0.5], [0, 0, 0], [0.62, 0.72, 0.8]); b.add(G.ring, '#fff6dc', [X - 4.2, y + 0.35, Z + 0.55], [0, -1.1, 0], [0.82, 0.76, 0.6]);
    for (let i = 0; i < 4; i++) b.add(G.sph, Y, [X + 4.95, y + Math.cos(i * 1.571 + 0.5) * 0.8, Z + Math.sin(i * 1.571 + 0.5) * 0.8], [i * 1.571 + 0.5, 0, 0.35], [0.12, 0.75, 0.32]);
    b.add(G.cyl, '#d9482f', [X + 4.9, y, Z], [0, 0, Math.PI / 2], [0.26, 0.7, 0.26]);
    for (const s of [-1, 1]) b.add(rbox(1.3, 0.16, 1.5, 0.07), ['#d9482f', '#ff7d5c'], [X + 3.4, y + 0.1, Z + s * 2.1], [0, s * 0.3, 0]);
    for (const x of [-1.9, 1.9]) rock(b, X + x, Z + 0.7, 0.75, 0.8, ['#5b5f94', '#9fa2cc'], null);
  }

  // ---------- 会动的大朋友 ----------
  const face = (b, x, y, z, s, rot) => { b.add(G.sph, '#ffffff', [x, y, z], rot, [0.2 * s, 0.24 * s, 0.09 * s]); b.add(G.sph, '#1d2340', [x, y - 0.01 * s, z + Math.sign(z) * 0.05 * s], rot, [0.13 * s, 0.17 * s, 0.08 * s]); b.add(G.sphS, '#ffffff', [x - 0.04 * s, y + 0.07 * s, z + Math.sign(z) * 0.12 * s], rot, [0.045 * s, 0.05 * s, 0.03 * s]); };
  function floats(scene) {
    const F = Sim.MAPS.sea.FLOAT, mat = wet(lam(), 0, 0.4), moving = [];
    const add = (b, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(b.geometry(), mat); m.position.set(x, y, z); parent.add(m); return m; };
    // 鲸鱼：背是平的，能站
    { const [x, y, z] = F.whale, g = new THREE.Group(); g.position.set(x, y - 1.62, z); scene.add(g);
      const body = new THREE.SphereGeometry(1, 40, 26), P = body.attributes.position;
      for (let i = 0; i < P.count; i++) { const px = P.getX(i), k = px > 0 ? 1 - 0.62 * px ** 1.5 : 1; P.setY(i, P.getY(i) * k + (px > 0 ? 0.16 * px * px : 0)); P.setZ(i, P.getZ(i) * k); }
      body.computeVertexNormals();
      const b = new Batch(); b.add(body, ['#3f7fd6', '#7cc0ff'], [0, 0, 0], [0, 0, 0], [3.7, 1.62, 1.75]); b.add(body, ['#dff2ff', '#ffffff'], [-0.12, -0.2, 0], [0, 0, 0], [3.5, 1.52, 1.62]);
      for (const s of [-1, 1]) { face(b, -2.55, 0.12, s * 1.2, 1.5, [0, s * -0.55, 0]); b.add(G.sphS, '#ff9fb4', [-2.35, -0.3, s * 1.27], [0, s * -0.5, 0], [0.22, 0.12, 0.06]); }
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.5; b.add(G.sphS, '#2c4f8f', [-3.45 + a * a * 0.62, -0.42 + a * a * 0.12, a * 1.1], [0, 0, 0], [0.05, 0.05, 0.1]); }   // 笑嘻嘻的嘴
      add(b, g);
      const t = new Batch(); for (const s of [-1, 1]) t.add(G.sph, ['#3f7fd6', '#6db4fa'], [0.75, 0.12, s * 0.72], [0, s * -0.55, 0], [0.5, 0.12, 0.95]); t.add(G.sph, '#4f92e4', [0.15, 0.02, 0], [0, 0, 0.1], [0.75, 0.24, 0.3]);
      const tail = add(t, g, 3.35, 0.35, 0), fins = [-1, 1].map(s => { const f = new Batch().add(G.sph, ['#3f7fd6', '#6db4fa'], [0.35, 0, s * 0.8], [0, s * -0.5, 0], [0.42, 0.11, 1]); return [add(f, g, -1.2, -0.65, s * 1.3), s]; });
      moving.push(t => { tail.rotation.z = Math.sin(t * 1.5) * 0.3; for (const [f, s] of fins) f.rotation.x = s * (0.3 + Math.sin(t * 1.5 + 1) * 0.28); }); }
    // 海龟
    { const [x, y, z] = F.turtle, g = new THREE.Group(); g.position.set(x, y - 0.85, z); g.rotation.y = 0.35; scene.add(g);
      const b = new Batch(); b.add(G.cap, ['#2f8f5a', '#6fd07c'], [0, 0, 0], [0, 0, 0], [1.75, 0.86, 1.4]); b.add(G.sph, ['#ffe6a8', '#ffd27a'], [0, 0, 0], [0, 0, 0], [1.68, 0.32, 1.34]); b.add(G.ring, '#257a4c', [0, 0.05, 0], [Math.PI / 2, 0, 0], [1.68, 1.33, 0.7]);
      for (const [px, pz] of [[0, 0], [0.8, 0], [-0.8, 0], [0.4, 0.68], [-0.4, 0.68], [0.4, -0.68], [-0.4, -0.68]]) { const h = Math.sqrt(Math.max(0, 1 - (px / 1.75) ** 2 - (pz / 1.4) ** 2)); b.add(new THREE.CylinderGeometry(0.3, 0.38, 0.1, 6), ['#3f9f5c', '#b6f08a'], [px, h * 0.86, pz], [pz * 0.55, 0, -px * 0.4]); }
      b.add(G.sph, ['#6fc26a', '#a9e88c'], [-2.05, 0.2, 0], [0, 0, 0], [0.62, 0.52, 0.52]); for (const s of [-1, 1]) { face(b, -2.3, 0.32, s * 0.42, 0.95, [0, s * -0.5, 0]); b.add(G.sphS, '#ff9fb4', [-2.35, 0.1, s * 0.42], [0, s * -0.6, 0], [0.1, 0.07, 0.03]); }
      add(b, g);
      const fl = [[-1, 1, 1.15], [-1, -1, 1.15], [1.15, 1, 0.65], [1.15, -1, 0.65]].map(([px, s, l]) => [add(new Batch().add(G.sph, ['#6fc26a', '#a9e88c'], [l * 0.25, 0, s * l * 0.8], [0, s * -0.45, 0], [l * 0.38, 0.1, l]), g, px, 0, s * 0.85), s, px]);
      moving.push(t => { for (const [f, s, p] of fl) f.rotation.x = s * Math.sin(t * 2 + p) * 0.45; }); }
    // 水母：伞盖半透明，触手会飘
    const jm = (c, o) => { const m = wet(lam({ transparent: true, opacity: o, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.3 }), 0, 0.4); return m; };
    F.jelly.forEach(([x, y, z], k) => {
      const c = k ? ['#8f6bff', '#d9c2ff'] : ['#ff6fae', '#ffd0e6'], g = new THREE.Group(); g.position.set(x, y - 1.15, z); scene.add(g);
      const bell = new Batch().add(G.cap, c, [0, 0, 0], [0, 0, 0], [1.6, 1.18, 1.6]); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; bell.add(G.sphS, c[1], [Math.sin(a) * 1.55, -0.06, Math.cos(a) * 1.55], [0, 0, 0], 0.22); }
      const bm = new THREE.Mesh(bell.geometry(), jm(c[0], 0.82)); g.add(bm);
      const f = new Batch(); for (const s of [-1, 1]) { f.add(G.sph, '#33204a', [s * 0.42, 0.28, 1.47], [-0.2, s * 0.28, 0], [0.12, 0.16, 0.07]); f.add(G.sphS, '#ffffff', [s * 0.42 + 0.03, 0.35, 1.54], [0, 0, 0], [0.04, 0.05, 0.03]); f.add(G.sphS, '#ff5f8e', [s * 0.72, 0.1, 1.38], [0, s * 0.5, 0], [0.13, 0.07, 0.04]); } f.add(G.sph, '#33204a', [0, 0.12, 1.57], [0, 0, 0], [0.1, 0.06, 0.04]); add(f, g);
      const tt = new Batch(); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i % 3 ? 1.05 : 0.4, l = 1.9 + (i % 4) * 0.45; tt.add(new THREE.CylinderGeometry(0.1, 0.03, l, 7, 9), c, [Math.sin(a) * r, -l / 2, Math.cos(a) * r]); }
      const tm = wet(lam({ transparent: true, opacity: 0.8 }), 0.13, 0.4); g.add(new THREE.Mesh(tt.geometry(), tm));
      moving.push(t => { const q = Math.sin(t * 1.7 + k * 2) * 0.045; bm.scale.set(1 + q, 1, 1 + q); });
    });
    return moving;
  }

  // ---------- 海藻 ----------
  function kelp(b, x, z, h, n = 3) {
    for (let k = 0; k < n; k++) {
      const px = x + (rnd() - 0.5) * 1.5, pz = z + (rnd() - 0.5) * 1.2, l = h * (0.65 + rnd() * 0.4), w = rnd() * 6, col = pick([['#1f7a55', '#8fdc6a'], ['#2a8a4a', '#b8e86a'], ['#1c6f6a', '#6fd9a0']]);
      const at = y => [px + Math.sin(y * 0.6 + w) * 0.3, y, pz];
      for (let y = 0; y < l; y += 0.8) {
        stick(b, at(y), at(Math.min(l, y + 0.8)), 0.07, col[0], 0.07, 4);
        const s = Math.round(y / 0.8) % 2 ? 1 : -1, p = at(y + 0.4), t = 1 - y / l * 0.45;
        b.add(BLADE, col, [p[0] + s * 0.36 * t, p[1] + 0.22, p[2] + 0.05], [0.25, s * 0.5, -s * 0.95], [0.19 * t, 0.62 * t, 0.045]);
      }
      const e = at(l); b.add(BLADE, col, [e[0], e[1] + 0.35, e[2]], [0, 0, 0.1], [0.2, 0.6, 0.05]);
    }
  }
  function grass(b, x, z, h) { const col = pick([['#1f8a5f', '#9fe87a'], ['#27967a', '#8ff0c0']]); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 0.09 * Math.sqrt(i) * 1.6, l = h * (0.6 + rnd() * 0.5); b.add(BLADE, col, [x + Math.sin(a) * d * 1.4, l / 2, z + Math.cos(a) * d], [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.2], [0.075, l / 2, 0.03]); } }

  // ---------- 搭起来 ----------
  Worlds.sea = function () {
    seed = 11; caustic = causticTexture(); caustic.wrapS = caustic.wrapT = THREE.RepeatWrapping; caustic.colorSpace = THREE.NoColorSpace;
    const M = Sim.MAPS.sea, scene = new THREE.Group(), b = new Batch(), soft = new Batch();

    // 沙地
    const sand = canvas(1024, 1024, (g, w) => {
      g.fillStyle = '#ffdca0'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 32; i++) {   // 水流冲出来的一道道波纹，左右上下都接得上
        const y = i * 32, k = 1 + i % 3, ph = i * 1.7;
        for (const [o, c, lw] of [[0, 'rgba(214,170,110,.55)', 9], [-9, 'rgba(255,245,210,.75)', 8]]) for (const wrap of [0, w]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + o - wrap + (wrap ? w : 0) + Math.sin(x / w * 6.2832 * k + ph) * 7 + Math.sin(x / w * 6.2832 * 5 + ph * 2) * 3); g.stroke(); if (y > 20) break; }
      }
      for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${pick(['160,110,60', '255,255,240', '120,90,90'])},${rnd() * 0.28})`; const r = 1 + rnd() * 2.4; g.fillRect(rnd() * w, rnd() * w, r, r); }
    });
    sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(17, 13);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(170, 130), wet(new THREE.MeshLambertMaterial({ map: sand }), 0, 0.5));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    ship(b, scene); submarine(b);
    let ci = 0;
    for (const o of M.OBST) {
      const { x, z } = o;
      if (o.type === 'coral') {
        rock(b, x, z, 1.35, 0.85, ['#5b5f94', '#a5a8d4'], null); brain(b, x, 0.85, z, 0.92, CORAL[ci * 4 % 6]);
        const S = [[1.15, 0.3, 'branch'], [-1.15, 0.35, 'tubes'], [0.45, 1.2, 'anemone'], [-0.55, 1.15, 'branch'], [0.3, -1.2, 'tubes'], [-0.7, -1, 'anemone']];
        S.forEach(([dx, dz, t], i) => ({ branch, tubes, anemone })[t](b, x + dx, 0.45, z + dz, 0.62 + (i % 3) * 0.12, CORAL[(i + 1 + ci * 3) % 6])); ci++;
      }
      if (o.type === 'tower') {
        rock(b, x, z, 1.75, 3.2, ['#5b5f94', '#c0c1e2'], null); rock(b, x - 1.3, z + 1, 0.8, 1.5); rock(b, x + 1.25, z + 1.1, 0.65, 0.9);
        branch(b, x - 1.3, 1.45, z + 1, 0.7, CORAL[1]); tubes(b, x + 1.3, 0.85, z + 1.15, 0.6, CORAL[0]); starfish(b, x + 0.2, 1.9, z + 1.62, 1.5, ['#ff7a2f', '#ffb45c'], 1.35);
      }
      if (o.type === 'column') column(b, x, z, o.h, o.r);
      if (o.type === 'stump') { column(b, x, z, 1.95, o.r, true); b.add(G.cyl, '#e8e0cc', [x, 1.93, z], [0, 0, 0], [0.62, 0.05, 0.62]); }
      if (o.type === 'clam') {
        scallop(b, [x, 0.42, z + 0.1], [Math.PI, 0, 0], 1.65, ['#c06bd6', '#f2b8ff'], '#ff9fc4'); scallop(b, [x, 0.98, z - 1.15], [-1.12, 0, 0], 1.6, ['#c06bd6', '#f6c8ff'], '#ffc4dc');
        b.add(G.cyl, ['#f58ab4', '#ffc4dc'], [x, 0.6, z + 0.1], [0, 0, 0], [1.42, 0.4, 1.3]); b.add(G.sph, ['#d9dcf2', '#ffffff'], [x, 1.18, z - 0.75], [0, 0, 0], 0.46, 1.2); b.add(G.sphS, '#ffffff', [x - 0.15, 1.38, z - 0.4], [0, 0, 0], [0.1, 0.08, 0.05], 1.5);
      }
      if (o.type === 'chest') {
        b.add(rbox(2.5, 1.05, 1.6, 0.1), ['#7a4020', '#b56a32'], [x, 0.52, z]);
        for (const s of [-1, 0, 1]) b.add(rbox(0.24, 1.12, 1.7, 0.05), ['#d99a1a', '#ffe06a'], [x + s * 1.02, 0.53, z]);
        b.add(rbox(2.6, 0.2, 1.7, 0.05), ['#d99a1a', '#ffe06a'], [x, 1.02, z]); b.add(rbox(0.5, 0.55, 0.14, 0.06), '#fff0a0', [x, 0.8, z + 0.83]); b.add(G.sphS, '#5a3a10', [x, 0.8, z + 0.9], [0, 0, 0], [0.08, 0.11, 0.04]);
        const lid = new THREE.CylinderGeometry(0.85, 0.85, 2.5, 18, 1, false, 0, Math.PI); b.add(lid, ['#7a4020', '#c77a3c'], [x, 1.55, z - 1], [0, -0.55, Math.PI / 2]); for (const s of [-1, 0, 1]) b.add(new THREE.CylinderGeometry(0.9, 0.9, 0.24, 18, 1, false, 0, Math.PI), '#ffd23c', [x + s * 1.02, 1.55, z - 1], [0, -0.55, Math.PI / 2]);
        b.add(BLOB, ['#e09a10', '#ffd93c'], [x, 1.02, z + 0.05], [0, 0, 0], [1.1, 0.4, 0.66]);
        for (let i = 0; i < 46; i++) { const a = i * 2.4, d = Math.sqrt(i / 46); b.add(COIN, pick(['#ffe45a', '#ffcf2e', '#fff0a0']), [x + Math.sin(a) * d * 1.05, 1.42 - d * d * 0.3, z + 0.05 + Math.cos(a) * d * 0.62], [rnd() - 0.5, 0, rnd() - 0.5], [0.13, 0.05, 0.13], 1.15); }
        for (const [dx, c] of [[-0.6, '#ff4a7a'], [0.5, '#4ad0ff'], [0.95, '#7be86a']]) b.add(LEAF, c, [x + dx, 1.42, z + 0.45], [0.3, dx, 0.2], [0.17, 0.2, 0.17], 1.2);
        for (const [dx, dz] of [[1.7, 0.9], [-1.6, 1.1], [0.5, 1.4], [1.9, 0.2], [-0.4, 1.7]]) b.add(G.cyl, '#ffe45a', [x + dx, 0.05, z + dz], [0.15, 0, 0.1], [0.15, 0.05, 0.15], 1.15);
      }
      if (o.type === 'table') table(b, x, z, CORAL[(ci++ * 2 + 1) % 6]);
    }
    // 神庙的横梁
    b.add(rbox(6.3, 0.45, 1.7, 0.08), ['#cfc8b6', '#fff8e6'], [-17.4, 4.5, -5.5]); b.add(rbox(6.8, 0.42, 2, 0.08), ['#d9d2c0', '#fffaf0'], [-17.4, 4.98, -5.5]);
    for (let i = 0; i < 9; i++) b.add(rbox(0.36, 0.22, 0.1, 0.03), '#4fb8c4', [-20.1 + i * 0.675, 4.52, -4.62]);
    b.add(G.sph, ['#3fa07a', '#a8ecb0'], [-19.9, 5.1, -4.8], [0, 0, 0], [0.7, 0.2, 0.4]); branch(b, -20.4, 5.15, -5.9, 0.45, CORAL[0]);
    for (const [x, z, a] of [[-20.6, -0.4, 0.4], [-13.6, -13.4, 1.2]]) { b.add(G.cyl, ['#bdb8ae', '#fff8e6'], [x, 0.4, z], [Math.PI / 2, 0, a], [0.5, 1.5, 0.5]); }

    // 高石头和石台
    for (const [x, z, r, h] of M.ROCKS) { rock(b, x, z, r, h); rock(b, x + (x > 0 ? 1 : -1) * r * 1.3, z + 1.6, r * 0.8, h * 0.5); branch(b, x - Math.sign(x) * r * 0.9, 0.2, z + r * 1.1, 0.9); }
    { const [x, z] = [29.4, 9.5]; b.add(rbox(8, 3.55, 9, 0.7), ['#5b5f94', '#b3b4d6'], [x, 1.8, z]); b.add(rbox(8.3, 0.5, 9.3, 0.24), ['#7fcf9a', '#d6f7b8'], [x, 3.45, z]); branch(b, x - 2.8, 3.65, z - 3.4, 0.9); tubes(b, x + 1, 3.65, z - 3.6, 0.9); for (const d of [-3, 0, 3]) rock(b, x - 4, z + d, 1.1, 1.7 + (d ? 0.4 : 0)); }
    for (let x = -36; x <= 38; x += 7) rock(b, x + rnd() * 3, -31 - rnd() * 5, 3 + rnd() * 1.6, 7 + rnd() * 7, ['#4d5a9a', '#8f9fd2']);

    // 后排和两边的珊瑚
    for (const [x, z, s] of [[-21.5, -13.4, 1.2], [-18.6, -13.8, 0.9], [9.6, -13, 1.1], [11.6, -14.2, 0.9], [22.6, -13.2, 1.2], [-9.6, -13.6, 0.8], [1.5, -13.4, 0.8], [23.8, 3.4, 1.2], [-23.8, 3, 1.1], [-24, 11.5, 1.2], [23.6, -5.5, 1]]) { const c = pick(CORAL); pick([branch, tubes, anemone])(b, x, 0, z, s * 1.25, c); brain(b, x + s * 0.95, 0.15, z + 0.4, 0.5 * s); pick([branch, tubes, anemone])(b, x - s * 0.95, 0, z + 0.35, s * 0.85); }
    for (let x = -21; x < 22; x += 2.9) { const px = x + rnd(), z = 16.4 + rnd() * 0.8, k = Math.floor(rnd() * 5); if (k < 3) [branch, tubes, anemone][k](b, px, 0, z, 0.75 + rnd() * 0.25); else if (k === 3) brain(b, px, 0.15, z, 0.75); else rock(b, px, z, 0.6, 0.7, ['#5b5f94', '#a5a8d4'], null); grass(soft, px + 1.3, z + 0.3, 1.1); }
    // 操场边：一圈小石头和贝壳，告诉大家走到这里为止
    for (let x = -22.4; x <= 22.5; x += 1.15) for (const z of [14.5, -12.2]) { if (z < 0 && rnd() < 0.35) continue; b.add(PEBBLE, pick([['#8f93bd', '#d0d2ea'], ['#a89cc4', '#e4daf2'], ['#7f9cc0', '#c4e0ee']]), [x + rnd() * 0.4, 0.1, z + rnd() * 0.35], [0, rnd() * 6, 0], [0.3 + rnd() * 0.2, 0.2 + rnd() * 0.1, 0.28]); }
    for (let z = -11; z <= 14; z += 1.2) for (const s of [-1, 1]) b.add(PEBBLE, pick([['#8f93bd', '#d0d2ea'], ['#a89cc4', '#e4daf2'], ['#7f9cc0', '#c4e0ee']]), [s * 22.7 + rnd() * 0.3, 0.1, z + rnd() * 0.4], [0, rnd() * 6, 0], [0.32, 0.2 + rnd() * 0.12, 0.3 + rnd() * 0.2]);
    // 散在沙上的海星、贝壳、小石子（都很矮，不会绊脚）
    for (let i = 0; i < 46; i++) { const x = rnd() * 42 - 21, z = rnd() * 23 - 10, k = rnd(); if (M.OBST.some(o => Math.hypot(o.x - x, o.z - z) < 2.4)) continue; if (k < 0.33) starfish(b, x, 0, z, 0.9 + rnd() * 0.6, pick([['#ff7a2f', '#ffb45c'], ['#e8486f', '#ff9ab0'], ['#a04fd8', '#e0a4ff']])); else if (k < 0.62) shell(b, x, 0, z, 1.1, pick(['#ff9ab0', '#ffb45c', '#c4a4ff']), rnd() * 6); else for (let j = 0; j < 3; j++) b.add(PEBBLE, ['#a99fae', '#ddd4dc'], [x + rnd() * 0.6, 0.03, z + rnd() * 0.5], [0, 0, 0], [0.12 + rnd() * 0.08, 0.07, 0.11]); }
    for (const [x, z] of [[-3.5, -8], [6.5, 1], [-12.5, 2], [17, 2.5], [-2, 10.5], [10, 11.5], [-19.5, 9], [19.5, -8.5]]) grass(soft, x, z, 0.75);

    // 会飘的海藻林
    for (const [x, z, h] of [[-23.4, -15, 6], [-27.5, -14.5, 8], [-20.2, -21.5, 10], [-24.8, -20, 9], [10.6, -22, 9], [12.4, -20.6, 7], [24.6, -16.5, 8], [28, -13, 9], [26.8, -20.5, 11], [22.5, -22, 9], [-29, 2.5, 7], [-28.4, 11, 6], [29, 2.8, 7], [30, -5, 8], [2, -24.5, 10], [-9, -25, 11], [17, -24, 11]]) kelp(soft, x, z, h, 4);
    const plants = new THREE.Mesh(soft.geometry(), wet(lam(), 0.05)); plants.castShadow = true; scene.add(plants);

    const mesh = new THREE.Mesh(b.geometry(), wet(lam())); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);

    // 停靠点上的星星
    const star = canvas(256, 256, g => {
      g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.fillStyle = '#ff7d5c'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
      g.fillStyle = '#ffe45a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 36 : 84; g.lineTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); } g.fill();
    });
    for (const [x, y, z, s] of [[-1.2 - 4, 4.7, -17.2, 2.4], [0.8, 4.7, -17.2, 2.4], [-13.3, 7.68, -17.6, 3], [29.2, 3.74, 10.5, 4], [-16.5, 3.24, 4.5, 1.9], [19.4, 4.2, -16.6, 1.5], [-17.4, 5.22, -5.5, 1.6]]) scene.add(decal(star, s, s, x, z, 0, y));

    // 从水面照下来的光柱
    const beam = canvas(64, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h); const c = g.createLinearGradient(0, 0, w, 0); c.addColorStop(0, 'rgba(0,0,0,1)'); c.addColorStop(0.5, 'rgba(0,0,0,0)'); c.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = c; g.fillRect(0, 0, w, h); });
    const beams = [[-15, -12, 5], [-5, -14.5, 3.5], [5, -12, 5.5], [13, -14, 4], [22, -11, 5]].map(([x, z, w], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 27), new THREE.MeshBasicMaterial({ map: beam, color: '#d6fbff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(x, 12.5, z); m.rotation.set(-0.12, 0, -0.32); scene.add(m); return m; });

    const moving = floats(scene);

    // 鱼群：一次画完
    const fishB = new Batch();
    fishB.add(new THREE.SphereGeometry(1, 12, 8), ['#dcdcdc', '#ffffff'], [0, 0, 0], [0, 0, 0], [0.17, 0.3, 0.46]); fishB.add(G.cone, '#f2f2f2', [0, 0, -0.55], [Math.PI / 2, 0, 0], [0.05, 0.42, 0.3]); fishB.add(G.cone, '#e6e6e6', [0, 0.3, -0.05], [-0.5, 0, 0], [0.04, 0.3, 0.2]);
    for (const s of [-1, 1]) { fishB.add(DOT, '#ffffff', [s * 0.13, 0.07, 0.26], [0, 0, 0], [0.06, 0.095, 0.09], 1.3); fishB.add(DOT, '#141830', [s * 0.165, 0.07, 0.285], [0, 0, 0], [0.04, 0.06, 0.055]); fishB.add(BLADE, '#d0d0d0', [s * 0.2, -0.06, 0.02], [0, s * 0.6, s * 0.5], [0.03, 0.12, 0.16]); }
    const SCH = [[-13, 5.5, -9, 7, 2.5, '#ff8a2a', 9, 1, 0.42], [10, 6.5, -12, 8, 2, '#ffd93c', 10, 1, -0.38], [0, 9.5, -15, 13, 3, '#4ad0ff', 12, 0.85, 0.3], [20, 8.5, 2, 5, 6, '#ff6fae', 8, 0.95, 0.4], [-21, 8, 3, 4, 7, '#9f7bff', 8, 1.05, -0.36], [2, 3.2, -13, 17, 1, '#6fe88a', 7, 0.9, 0.22]];
    const fish = []; for (const [x, y, z, rx, rz, c, n, s, v] of SCH) for (let i = 0; i < n; i++) fish.push({ x: x + rnd() - 0.5, y: y + (rnd() - 0.5) * 1.9, z: z + rnd() - 0.5, rx: rx * (0.82 + rnd() * 0.3), rz: rz * (0.8 + rnd() * 0.4), c, s: s * (0.8 + rnd() * 0.45), v, p: i * 0.22 + rnd() * 0.12 });
    const fishM = new THREE.InstancedMesh(fishB.geometry(), lam(), fish.length); fishM.frustumCulled = false; fish.forEach((f, i) => fishM.setColorAt(i, new THREE.Color(f.c))); scene.add(fishM);

    // 小螃蟹在前面横着走
    const crabB = new Batch(); crabB.add(G.sph, ['#d9382a', '#ff7a5c'], [0, 0.26, 0], [0, 0, 0], [0.4, 0.23, 0.29]);
    for (const s of [-1, 1]) { stick(crabB, [s * 0.13, 0.4, 0.13], [s * 0.15, 0.62, 0.17], 0.035, '#ff7a5c'); crabB.add(G.sphS, '#ffffff', [s * 0.15, 0.66, 0.18], [0, 0, 0], 0.09, 1.2); crabB.add(G.sphS, '#1d1430', [s * 0.15, 0.67, 0.25], [0, 0, 0], 0.045); stick(crabB, [s * 0.33, 0.28, 0.15], [s * 0.56, 0.42, 0.3], 0.06, '#f0563c'); crabB.add(G.sph, ['#d9382a', '#ff8a6c'], [s * 0.6, 0.52, 0.32], [0, 0, s * -0.3], [0.13, 0.19, 0.11]); for (let i = 0; i < 3; i++) stick(crabB, [s * 0.32, 0.22, -0.15 + i * 0.12], [s * 0.62, 0, -0.24 + i * 0.19], 0.035, '#e04a34'); }
    const crabs = [[-14, 13.9, 0.8], [-2, 13.8, 1], [9, 14, 0.85], [17, 13.8, 0.95]], crabM = new THREE.InstancedMesh(crabB.geometry(), lam(), 4); crabM.castShadow = true; crabM.frustumCulled = false; scene.add(crabM);

    // 往上冒的泡泡
    const VENT = [[-8, 1.5, 4], [3.5, 1.5, -4.5], [13, 1.2, 6], [-16.5, 3.3, 4.5], [17, 4.3, -16.6], [2, 2, -14.4], [-23, 0, -7], [23, 0, 7]], NB = 88;
    const bub = [...Array(NB)].map((_, i) => ({ v: VENT[i % VENT.length], p: rnd() * 14, s: 0.08 + rnd() * 0.16, w: rnd() * 6, k: 1.1 + rnd() * 0.8 })), bubM = new THREE.InstancedMesh(G.sphS, Models.bubbleMat(), NB); bubM.frustumCulled = false; scene.add(bubM);

    // 沙滩球
    const ballTex = canvas(256, 128, (g, w, h) => { ['#ff5a6e', '#ffffff', '#ffd93c', '#ffffff', '#4ac0ff', '#ffffff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 6, 0, w / 6 + 1, h); }); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9); });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshLambertMaterial({ map: ballTex })); ball.castShadow = true; scene.add(ball);

    const o = new THREE.Object3D();
    function tick(t) {
      T.value = t; for (const f of moving) f(t);
      beams.forEach((m, i) => { m.material.opacity = 0.2 + Math.sin(t * 0.5 + i * 1.8) * 0.07; });
      fish.forEach((f, i) => {
        const a = t * f.v + f.p, x = Math.cos(a) * f.rx, z = Math.sin(a) * f.rz, s = Math.sign(f.v);
        o.position.set(f.x + x, f.y + Math.sin(a * 3 + f.p) * 0.25, f.z + z); o.rotation.set(0, Math.atan2(-Math.sin(a) * f.rx * s, Math.cos(a) * f.rz * s) + Math.sin(t * 9 + i) * 0.16, 0); o.scale.setScalar(f.s); o.updateMatrix(); fishM.setMatrixAt(i, o.matrix);
      });
      crabs.forEach(([x, z, s], i) => { o.position.set(x + Math.sin(t * 0.5 + i * 2) * 2.4, Math.abs(Math.sin(t * 9 + i)) * 0.05, z); o.rotation.set(0, 0, Math.sin(t * 9 + i) * 0.05); o.scale.setScalar(s); o.updateMatrix(); crabM.setMatrixAt(i, o.matrix); });
      bub.forEach((q, i) => { const y = (t * q.k + q.p) % 14, s = q.s * Math.min(1, y * 2) * Math.min(1, (14 - y)); o.position.set(q.v[0] + Math.sin(t * 2 + q.w) * 0.16 + Math.sin(q.w * 5) * 0.4, q.v[1] + y, q.v[2] + Math.cos(q.w * 3) * 0.3); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); bubM.setMatrixAt(i, o.matrix); });
      fishM.instanceMatrix.needsUpdate = crabM.instanceMatrix.needsUpdate = bubM.instanceMatrix.needsUpdate = true;
    }
    tick(0);
    return { root: scene, ball, tick, sky: '#2f9ed6', fog: ['#2f9ed6', 30, 74], hemi: ['#d2eeff', '#b0a8b8', 1.7], sun: ['#fff1dc', 2.45] };
  };
})();
