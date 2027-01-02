// 海底：沉船、潜水艇、神庙花园、珊瑚礁、贝壳小屋、贝壳广场、藏宝沙滩。不动的东西按位置一格一格合并（Cells），会动的在 tick 里。
(function () {
  const { Batch, G } = Models, { canvas, decal, LEAF } = Worlds.tools;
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
  // near：在镜头和小朋友中间的动物和鱼会慢慢消失，不挡视线。0.6 就是从镜头到小朋友这段路的前六成（竖屏镜头远一点，和 main.js 的 drawCam 一样算）
  function wet(m, sway = 0, power = 0.75, near = 0, move = '') {
    m.onBeforeCompile = s => {
      s.uniforms.uT = T; s.uniforms.uC = { value: caustic };
      s.vertexShader = 'uniform float uT; varying vec3 vW; varying float vFade;\n' + s.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n float sw = ${sway.toFixed(3)} * abs(position.y); transformed.x += sin(uT * 1.3 + position.y * 0.55 + position.x * 0.7) * sw; transformed.z += cos(uT * 1.0 + position.y * 0.5 + position.z) * sw * 0.5; ${move}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wp = vec4(transformed, 1.0);
 #ifdef USE_INSTANCING
 wp = instanceMatrix * wp;
 #endif
 vW = (modelMatrix * wp).xyz;${near ? `
 vec4 mid = vec4(0.0, 0.0, 0.0, 1.0);
 #ifdef USE_INSTANCING
 mid = instanceMatrix * mid;
 #endif
 float asp = projectionMatrix[1][1] / projectionMatrix[0][0], nd = 24.4 * ${near.toFixed(2)} * (asp > 1.25 ? 1.0 : min(1.75, 1.25 / asp));
 vFade = smoothstep(nd, nd + 3.0, distance(cameraPosition, (modelMatrix * mid).xyz));` : ''}`);
      s.fragmentShader = 'uniform float uT; uniform sampler2D uC; varying vec3 vW; varying float vFade;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        `vec2 cp = (vW.xz + vW.y * 0.45) * 0.085; float cv = min(texture2D(uC, cp + vec2(uT * 0.016, uT * 0.011)).r, texture2D(uC, cp * 1.23 - vec2(uT * 0.013, -uT * 0.017)).r);\n outgoingLight *= 1.0 + cv * ${power.toFixed(2)} * 2.2;\n${near ? ` if (vFade <= fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))))) discard;\n` : ''}#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => ['wet', sway, power, near, move].join('/');
    return m;
  }
  const lam = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));

  // ---------- 一格一格合并 ----------
  // 和 Models.ZoneBatch 一样按位置分格，镜头外面的格子不画。每格里再按大小排成三层：0 大的（有影子），1 小的（没影子），2 很小的（远处不画）。
  // 三层在同一个网格里，只是画到哪里为止不一样，所以画的次数不会变多。平时看东西多大来分层，level 是 0 就一定有影子，是 1 就一定没有，用 as(层, 做什么) 临时改
  let level = null;
  const as = (n, f) => { const old = level; level = n; f(); level = old; };
  // 把三角形按用不用得到分开。镜头总是朝北往下看（9 到 45 度）：从面往镜头去的方向，往南 1 的时候，左右最多 1.7，往上是 0 到 1.5。
  // 影子是用背着光的面画的（three.js 就是这样），sun 是往太阳去的方向。返回 [只给影子用的, 两边都用的, 只给镜头看的]，都用不到的就不要了
  function sortFaces({ p, i }, sun) {
    const out = [[], [], []];
    for (let k = 0; k < i.length; k += 3) {
      const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, see = Math.abs(x) * 1.7 + Math.max(y * 1.5, 0) + z > 0, dark = x * sun.x + y * sun.y + z * sun.z <= 0;
      if (see || dark) out[see ? dark ? 1 : 2 : 0].push(i[k], i[k + 1], i[k + 2]);
    }
    return out;
  }
  class Cells {
    constructor(size = 22) { this.size = size; this.cells = new Map(); }
    add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, glow = 1) {
      const k = Math.floor(pos[0] / this.size) + ',' + Math.floor(pos[2] / this.size);
      if (!this.cells.has(k)) this.cells.set(k, [new Batch(), new Batch(), new Batch()]);
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const r = geo.boundingSphere.radius * (Array.isArray(scale) ? Math.max(...scale) : scale);
      this.cells.get(k)[level === 0 ? 0 : Math.max(level ?? 0, r > 0.3 ? 0 : r > 0.15 ? 1 : 2)].add(geo, color, pos, rot, scale, glow);
      return this;
    }
    // sun：往太阳去的方向。给了就把镜头和影子用不到的面去掉，画面一模一样，少画很多
    meshes(mat, cast = true, receive = true, sun = null) {
      const g = new THREE.Group();
      for (const [a, b, c] of this.cells.values()) {
        let from = 0, dark = a.i.length;
        if (sun) { const [x, y, z] = sortFaces(a, sun); a.i = x.concat(y, z); from = x.length; dark = from + y.length; for (const q of [b, c]) { const [, y, z] = sortFaces(q, sun); q.i = y.concat(z); } }
        const mid = a.i.length + b.i.length, all = new Batch();
        for (const q of [a, b, c]) { const n = all.p.length / 3; for (const k of ['p', 'n', 'c']) all[k] = all[k].concat(q[k]); all.i = all.i.concat(n ? q.i.map(v => v + n) : q.i); }
        const geo = all.geometry(), m = new THREE.Mesh(geo, mat); geo.computeBoundingSphere();
        m.castShadow = cast && dark > 0; m.receiveShadow = receive; g.add(m);
        m.onBeforeShadow = () => geo.setDrawRange(0, dark);
        m.onBeforeRender = (rn, sc, cam) => geo.setDrawRange(from, cam.position.distanceTo(geo.boundingSphere.center) > cam.far * 0.7 ? mid - from : Infinity);
      }
      return g;
    }
  }
  // 一次画很多个的动物、鱼、泡泡：只留镜头里看得到的。eye 是画面的镜头，第一次画的时候记下来
  let eye = null;
  const view = new THREE.Frustum(), vm = new THREE.Matrix4(), spot = new THREE.Sphere();
  const aim = () => { if (eye) { eye.updateMatrixWorld(); view.setFromProjectionMatrix(vm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); } };
  const seen = (x, y, z, r) => { spot.center.set(x, y, z); spot.radius = r; return !eye || view.intersectsSphere(spot); };

  Object.assign(Worlds.tools, { Cells, as });   // 别的地图也用得上

  // ---------- 小零件 ----------
  // 小东西用面数少的形状，平板才跑得动
  const DOT = new THREE.SphereGeometry(1, 6, 4), PEBBLE = new THREE.IcosahedronGeometry(1, 1), COIN = new THREE.CylinderGeometry(1, 1, 1, 9);
  const BUD = new THREE.SphereGeometry(1, 5, 3), FROND = new THREE.SphereGeometry(1, 4, 3), RIM = new THREE.TorusGeometry(1, 0.2, 4, 9), RING = new THREE.TorusGeometry(1, 0.2, 6, 18), EYE = new THREE.SphereGeometry(1, 8, 6), LID = new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), LIMB = new THREE.SphereGeometry(1, 6, 3), SPH = new THREE.SphereGeometry(1, 13, 8), STEM = new THREE.CylinderGeometry(1, 1, 1, 9);
  // 圆角方块，面数是 Models.rbox 的三分之一
  const boxes = {};
  function rbox(w, h, d, r) {
    const key = [w, h, d, r].join(); if (boxes[key]) return boxes[key];
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, n = new V3();
    for (let i = 0; i < P.count; i++) {
      const q = [[P.getX(i), w], [P.getY(i), h], [P.getZ(i), d]].map(([v, l]) => { const out = Math.abs(v) > l * 0.49; return [Math.sign(v) * (l / 2 - r), out ? Math.sign(v) : 0]; });
      n.set(q[0][1], q[1][1], q[2][1]).normalize(); N.setXYZ(i, n.x, n.y, n.z); P.setXYZ(i, q[0][0] + n.x * r, q[1][0] + n.y * r, q[2][0] + n.z * r);
    }
    return (boxes[key] = g);
  }
  // 从 a 到 c 的一根棍子
  function stick(b, a, c, r, col, r2 = r, n = 8) {
    const A = new V3(...a), d = new V3(...c).sub(A), l = d.length(), m = A.addScaledVector(d, 0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
    b.add(new THREE.CylinderGeometry(r2, r, l, n, 1, n < 6), col, [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }
  // 石头：一根歪歪扭扭的柱子，平顶，能站
  function rock(b, x, z, r, h, col = ['#5b5f94', '#b3b4d6'], cap = '#7fcf9a', rows = Math.max(3, Math.round(h))) {
    let g = new THREE.CylinderGeometry(r * 0.82, r * 1.3, h, 10, rows);
    const P = g.attributes.position, k = rnd() * 9;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), top = y > h / 2 - 0.01;
      const w = 1 + (top ? 0.05 : 0.17) * Math.sin(a * 3 + y * 1.7 + k) + (top ? 0 : 0.1) * Math.sin(a * 5 - y * 2.3 + k * 2);
      P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w);
    }
    g = g.toNonIndexed(); g.computeVertexNormals();
    b.add(g, col, [x, h / 2, z]);
    if (cap) b.add(PEBBLE, [cap, '#d6f7b8'], [x, h - 0.1, z], [0, k, 0], [r * 0.86, 0.16, r * 0.86]);
  }
  const CORAL = [['#e8486f', '#ff9ab0'], ['#ff7a2f', '#ffc46b'], ['#a04fd8', '#e0a4ff'], ['#ffb21f', '#ffe98a'], ['#19b3a6', '#8ff0d8'], ['#ff5f9e', '#ffc0dc']];
  function branch(b, x, y, z, s, col = pick(CORAL)) {
    const grow = (p, d, l, r, n) => {
      const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
      stick(b, p, e, r, n ? col[0] : col, r * 0.8, n ? 5 : 4); b.add(n ? LEAF : tip, n ? col[0] : col[1], e, [0, 0, 0], r * (n ? 0.9 : 1.3));
      if (n) for (let i = 0; i < 3; i++) { const a = rnd() * 2 + i * 2.1; grow(e, new V3(d[0] * 0.6 + Math.sin(a) * 0.62, d[1] * 0.85 + 0.25, d[2] * 0.6 + Math.cos(a) * 0.62).normalize().toArray(), l * 0.76, r * 0.76, n - 1); }
    };
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(); grow([x, y, z], new V3(Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45).normalize().toArray(), 0.55 * s, 0.13 * s, 2); }
  }
  let tip = BUD;                                // 珊瑚枝头的小圆球，边上远处的用面数更少的
  const TUBE = new THREE.CylinderGeometry(0.2, 0.13, 1, 11, 1, true);
  function tubes(b, x, y, z, s, col = pick(CORAL), n = 6) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 0.18 * Math.sqrt(i) * s * 1.5, h = (0.7 + rnd() * 0.9) * s, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, tx = Math.cos(a) * 0.2, tz = -Math.sin(a) * 0.2;
      b.add(TUBE, col, [px, y + h / 2, pz], [tx, 0, tz], [s, h, s]);
      const ex = px + Math.sin(a) * h * 0.1, ez = pz + Math.cos(a) * h * 0.1;
      b.add(RIM, col[1], [ex, y + h * 0.985, ez], [Math.PI / 2 + tx, 0, 0], [0.19 * s, 0.19 * s, 0.2 * s]);
      b.add(LID, '#5a2340', [ex, y + h * 0.99, ez], [tx, 0, tz], 0.16 * s);
    }
  }
  function brain(b, x, y, z, r, col = pick(CORAL), n = r > 0.8 ? 26 : 14) {
    const g = new THREE.SphereGeometry(1, n, n / 2, 0, 6.2832, 0, 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const v = new V3().fromBufferAttribute(P, i), w = 1 + 0.045 * Math.sin(v.x * 13 + Math.sin(v.z * 9) * 2) * (v.y > 0 ? 1 : 0.4); P.setXYZ(i, v.x * w, v.y * w, v.z * w); }
    g.computeVertexNormals();
    b.add(g, col, [x, y, z], [0, rnd() * 6, 0], [r, r * 0.72, r]);
  }
  function anemone(b, x, y, z, s, col = pick(CORAL)) {
    b.add(STEM, col[0], [x, y + 0.15 * s, z], [0, 0, 0], [0.32 * s, 0.35 * s, 0.32 * s]);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = Math.sqrt(i / 16) * 0.55 * s, e = [x + Math.sin(a) * d * 1.5, y + (0.95 - d * 0.35) * s, z + Math.cos(a) * d * 1.5]; stick(b, [x + Math.sin(a) * d * 0.5, y + 0.3 * s, z + Math.cos(a) * d * 0.5], e, 0.06 * s, col, 0.06 * s, 5); b.add(tip, col[1], e, [0, 0, 0], 0.085 * s); }
  }
  function table(b, x, z, col) {
    b.add(new THREE.CylinderGeometry(0.95, 0.4, 0.9, 14), ['#8a5a86', col[0]], [x, 0.45, z]);
    b.add(G.sph, col, [x, 1.02, z], [0, 0, 0], [1.42, 0.17, 1.42]);
    b.add(RIM, col[1], [x, 1.03, z], [Math.PI / 2, 0, 0], [1.36, 1.36, 1.3]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.add(STEM, col[1], [x + Math.sin(a) * 0.75, 1.17, z + Math.cos(a) * 0.75], [0, 0, 0], [0.16, 0.04, 0.16]); }
  }
  function starfish(b, x, y, z, s, col, rx = 0) {
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.add(LIMB, col, [x + Math.sin(a) * 0.2 * s, y + 0.05 * s + Math.sin(rx) * -Math.cos(a) * 0.2 * s, z + Math.cos(a) * 0.2 * s * Math.cos(rx)], [Math.PI / 2 + rx, 0, -a], [0.095 * s, 0.27 * s, 0.06 * s]); }
    b.add(LIMB, Array.isArray(col) ? col[1] : col, [x, y + 0.06 * s, z], [0, 0, 0], [0.13 * s, 0.09 * s, 0.13 * s]);
  }
  function shell(b, x, y, z, s, col, rot = 0) {
    for (let i = 0; i < 5; i++) b.add(PEBBLE, i % 2 ? col : '#fff3e2', [x + Math.cos(rot) * i * 0.13 * s, y + (0.17 - i * 0.022) * s, z - Math.sin(rot) * i * 0.13 * s], [0, 0, 0], (0.2 - i * 0.036) * s);
  }
  // 贝壳的一半，边上有波浪
  function scallop(b, pos, rot, s, col, inner) {
    const g = new THREE.SphereGeometry(1, 56, 7, 0, 6.2832, 0, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), l = Math.hypot(x, z), w = 1 + 0.07 * l * Math.cos(a * 14); P.setX(i, x * w); P.setZ(i, z * w * (z < 0 ? 0.82 : 1)); }
    g.computeVertexNormals();
    b.add(g, col, pos, rot, [s, s * 0.42, s]);
    b.add(G.cyl, inner, pos, rot, [s * 0.93, 0.05, s * 0.9], 1.5);
  }
  function column(b, x, z, h, r, broken) {
    const g = new THREE.CylinderGeometry(1, 1.06, 1, 40, 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), w = 1 - 0.07 * Math.abs(Math.sin(a * 5)); P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w); if (broken && P.getY(i) > 0.49) P.setY(i, 0.5 + Math.sin(a * 2) * 0.05); }
    g.computeVertexNormals();
    b.add(rbox(r * 2.7, 0.35, r * 2.7, 0.08), ['#b9b3a8', '#efe8d6'], [x, 0.17, z]);
    b.add(g, ['#bdb8ae', '#fff8e6'], [x, 0.3 + (h - 0.3) / 2, z], [0, 0, 0], [r * 0.85, h - 0.3, r * 0.85]);
    if (!broken) { b.add(RING, '#fff8e6', [x, h - 0.25, z], [Math.PI / 2, 0, 0], [r * 0.82, r * 0.82, 0.6]); b.add(rbox(r * 2.6, 0.26, r * 2.6, 0.06), '#fff8e6', [x, h - 0.05, z]); }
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
    level = 1;   // 船身上的小装饰不用影子
    // 船舷上的木边和两条装饰线
    for (const s of [-1, 1]) for (const [dy, r, c] of [[0.02, 0.13, '#d89a52'], [-1.05, 0.09, '#e0a85c'], [-2.6, 0.08, '#c98a48']]) {
      const at = u => { const y = S(u) + dy, a = ((y + 0.5) / (S(u) + 0.5)) ** (1 / 1.15); return [xAt(u, y), y, Z + s * (W(u) * Math.sin(Math.min(1, a * 1.15) * Math.PI / 2) ** 0.6 + 0.03)]; };
      for (let i = 0; i < nu; i++) stick(b, at(i / nu), at((i + 1) / nu), r, c, r, 5);
    }
    // 炮口和大炮
    for (let i = 0; i < 4; i++) {
      const x = X - 4.6 + i * 3.2, z = Z + 2.83;
      b.add(rbox(1.05, 0.95, 0.12, 0.05), '#d89a52', [x, 3, z]); b.add(rbox(0.8, 0.7, 0.14, 0.04), '#241a26', [x, 3, z + 0.02]);
      b.add(G.cyl, ['#3a4058', '#6c7694'], [x, 3, z + 0.35], [Math.PI / 2 - 0.08, 0, 0], [0.19, 0.95, 0.19]); b.add(RING, '#7f8aa8', [x, 2.97, z + 0.82], [0, 0, 0], [0.19, 0.19, 0.3]);
      b.add(rbox(0.98, 0.1, 0.62, 0.04), ['#a86a35', '#d89a52'], [x, 3.62, z + 0.3], [0.35, 0, 0]);
    }
    // 船身上的破洞
    for (const [x, y, r] of [[X + 7.4, 1.6, 0.85], [X - 8, 1.7, 0.6]]) {
      const z = Z + (x > X ? 2.16 : 2.86);
      b.add(G.sph, '#1d1626', [x, y, z - 0.06], [0, x > X ? 0.3 : 0, 0], [r, r * 0.8, 0.16]);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(new THREE.BoxGeometry(0.2, 0.75, 0.1), ['#8a5630', '#c98a48'], [x + Math.sin(a) * r, y + Math.cos(a) * r * 0.8, z + 0.08], [0, 0, -a + 0.5]); }
    }
    level = null;
    // 船尾楼
    const cx = X - 9.3, H = 7.6, f = Z + 2.8;
    b.add(rbox(5.4, 3.4, 5.5, 0.15), ['#a5622f', '#d8914c'], [cx, 5.9, Z]);
    b.add(rbox(5.9, 0.24, 6, 0.08), ['#8a4f2a', '#f0b868'], [cx, H - 0.05, Z]);
    level = 1;
    for (const y of [4.55, 5.05]) b.add(rbox(5.55, 0.14, 5.65, 0.04), '#f2c14a', [cx, y, Z]);
    for (const i of [-1, 0, 1]) { b.add(rbox(1.25, 1.35, 0.12, 0.05), '#f2c14a', [cx + i * 1.65, 6.2, f - 0.02]); b.add(new THREE.BoxGeometry(0.98, 1.08, 0.12), ['#2b6f9c', '#9fe6f5'], [cx + i * 1.65, 6.2, f + 0.02]); b.add(new THREE.BoxGeometry(0.07, 1.08, 0.12), '#f2c14a', [cx + i * 1.65, 6.2, f + 0.05]); b.add(new THREE.BoxGeometry(0.98, 0.07, 0.12), '#f2c14a', [cx + i * 1.65, 6.2, f + 0.05]); }
    b.add(rbox(1.2, 1.9, 0.12, 0.05), ['#6b3b22', '#94562f'], [cx + 2.72, 5.65, Z], [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.add(STEM, '#f0b868', [cx - 2.7 + i * 0.9, H + 0.4, Z + s * 2.8], [0, 0, 0], [0.07, 0.7, 0.07]); b.add(rbox(5.8, 0.12, 0.18, 0.04), '#d8914c', [cx, H + 0.78, Z + s * 2.8]); }
    for (let i = 0; i < 7; i++) b.add(STEM, '#f0b868', [cx - 2.8, H + 0.4, Z - 2.7 + i * 0.9], [0, 0, 0], [0.07, 0.7, 0.07]);
    b.add(rbox(0.18, 0.12, 5.8, 0.04), '#d8914c', [cx - 2.8, H + 0.78, Z]);
    b.add(G.sph, ['#ffb52e', '#fff3a8'], [cx + 2.75, H + 0.45, f], [0, 0, 0], [0.24, 0.32, 0.24], 1.35); b.add(G.cone, '#8a4f2a', [cx + 2.75, H + 0.85, f], [0, 0, 0], [0.26, 0.24, 0.26]);
    level = null;
    // 主桅杆：上面有瞭望台，破帆挂着
    const mx = X + 1.5;
    b.add(new THREE.CylinderGeometry(0.2, 0.34, 8.6, 12), ['#7a4526', '#b8763f'], [mx, 8.7, Z]);
    b.add(new THREE.CylinderGeometry(1.15, 0.85, 0.75, 16, 1, true), ['#a5622f', '#e0a055'], [mx, 10.95, Z]); b.add(G.cyl, '#c98a48', [mx, 11.1, Z], [0, 0, 0], [1.05, 0.14, 1.05]); b.add(RING, '#f2c14a', [mx, 11.32, Z], [Math.PI / 2, 0, 0], [1.13, 1.13, 0.35]);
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
    level = 1;
    // 长在船上的珊瑚和海草
    for (const [x, y, z, s] of [[X + 10.2, 5.2, Z + 0.6, 0.7], [X - 6, 4.7, Z + 2, 0.6]]) branch(b, x, y, z, s);
    tubes(b, X + 5.2, 4.66, Z - 1.6, 0.7); starfish(b, X - 0.6, 1.6, Z + 2.8, 1.7, ['#ff7a2f', '#ffb45c'], 1.45); starfish(b, X + 4, 4.7, Z + 1, 1.3, ['#e8486f', '#ff9ab0']);
    level = null;
  }

  // ---------- 黄色潜水艇 ----------
  function submarine(b) {
    const { x: X, z: Z } = Sim.MAPS.sea.SUB, y = 2.15, Y = ['#f2a516', '#ffe04a'];
    b.add(new THREE.CapsuleGeometry(1.95, 5.6, 8, 24), '#ffcf2e', [X, y, Z], [0, 0, Math.PI / 2]);
    b.add(G.sph, ['#d9482f', '#ff7d5c'], [X - 2.95, y, Z], [0, 0, 0], [2.02, 1.9, 1.9]);
    for (const x of [-2.6, 2.4]) b.add(RING, '#fff6dc', [X + x, y, Z], [0, Math.PI / 2, 0], [1.93, 1.93, 0.6]);
    b.add(rbox(6.6, 0.14, 1.9, 0.05), ['#d99a1a', '#ffe98a'], [X, 4.1, Z]);
    b.add(G.cyl, Y, [X - 0.4, 4.95, Z], [0, 0, 0], [1.2, 1.7, 0.9]); b.add(RING, '#fff6dc', [X - 0.4, 5.78, Z], [Math.PI / 2, 0, 0], [1.14, 0.86, 0.6]); b.add(G.cyl, '#ff7d5c', [X - 0.4, 5.82, Z], [0, 0, 0], [1.08, 0.1, 0.8]);
    stick(b, [X + 0.45, 5.6, Z], [X + 0.45, 7.3, Z], 0.12, '#fff6dc'); b.add(rbox(0.7, 0.32, 0.36, 0.1), '#fff6dc', [X + 0.25, 7.35, Z]); b.add(G.sphS, '#59c9ff', [X - 0.1, 7.35, Z], [0, 0, 0], [0.08, 0.13, 0.14]);
    level = 1;   // 圆窗、螺旋桨这些不用影子
    for (const x of [-1, 0.8, 3.6]) { b.add(RING, '#fff6dc', [X + x, y + 0.35, Z + 1.88], [-0.15, 0, 0], [0.56, 0.56, 0.6]); b.add(G.sph, ['#1f6f9c', '#a8ecff'], [X + x, y + 0.35, Z + 1.84], [-0.15, 0, 0], [0.5, 0.5, 0.12]); b.add(G.sphS, '#ffffff', [X + x - 0.17, y + 0.55, Z + 1.95], [0, 0, 0], [0.12, 0.08, 0.04]); }
    b.add(G.sph, ['#1f6f9c', '#c4f3ff'], [X - 4.35, y + 0.35, Z + 0.5], [0, 0, 0], [0.62, 0.72, 0.8]); b.add(RING, '#fff6dc', [X - 4.2, y + 0.35, Z + 0.55], [0, -1.1, 0], [0.82, 0.76, 0.6]);
    for (let i = 0; i < 4; i++) b.add(G.sph, Y, [X + 4.95, y + Math.cos(i * 1.571 + 0.5) * 0.8, Z + Math.sin(i * 1.571 + 0.5) * 0.8], [i * 1.571 + 0.5, 0, 0.35], [0.12, 0.75, 0.32]);
    b.add(G.cyl, '#d9482f', [X + 4.9, y, Z], [0, 0, Math.PI / 2], [0.26, 0.7, 0.26]);
    for (const s of [-1, 1]) b.add(rbox(1.3, 0.16, 1.5, 0.07), ['#d9482f', '#ff7d5c'], [X + 3.4, y + 0.1, Z + s * 2.1], [0, s * 0.3, 0]);
    level = null;
    for (const x of [-1.9, 1.9]) rock(b, X + x, Z + 0.7, 0.75, 0.8, ['#5b5f94', '#9fa2cc'], null);
  }

  // ---------- 会动的大朋友 ----------
  // 每种动物的每个零件只画一次（InstancedMesh），多来几只也不慢
  const face = (b, x, y, z, s, rot) => { b.add(EYE, '#ffffff', [x, y, z], rot, [0.2 * s, 0.24 * s, 0.09 * s]); b.add(EYE, '#1d2340', [x, y - 0.01 * s, z + Math.sign(z) * 0.05 * s], rot, [0.13 * s, 0.17 * s, 0.08 * s]); b.add(DOT, '#ffffff', [x - 0.04 * s, y + 0.07 * s, z + Math.sign(z) * 0.12 * s], rot, [0.045 * s, 0.05 * s, 0.03 * s]); };
  const CAP = new THREE.SphereGeometry(1, 20, 7, 0, 6.2832, 0, Math.PI * 0.53);
  function floats(scene) {
    const F = Sim.MAPS.sea.FLOAT, NEAR = 0.58, mat = wet(lam(), 0, 0.4, NEAR), moving = [], o = new THREE.Object3D(), m4 = new THREE.Matrix4();
    // list 里每只动物是一个矩阵；at(第几只, 第几个零件, 时间) 摆好 o，就是这个零件在身上的位置
    const herd = (b, list, n = 1, at, material = mat, cols) => {
      const m = new THREE.InstancedMesh(b.geometry(), material, list.length * n);
      const put = t => {
        let k = 0;
        list.forEach((root, i) => { const e = root.elements; if (!seen(e[12], e[13], e[14], 5)) return; for (let j = 0; j < n; j++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); if (at) at(i, j, t); o.updateMatrix(); if (cols) m.setColorAt(k, cols[i]); m.setMatrixAt(k++, m4.multiplyMatrices(root, o.matrix)); } });
        m.count = k; m.instanceMatrix.needsUpdate = true; if (cols) m.instanceColor.needsUpdate = true;
      };
      put(0); m.frustumCulled = false; scene.add(m); moving.push(put);
    };
    const place = (list, dy, turn) => list.map(([x, y, z], i) => new THREE.Matrix4().makeRotationY(turn(i)).setPosition(x, y - dy, z));
    // 鲸鱼：背是平的，能站
    { const W = place(F.whale, 1.62, i => 0), body = new THREE.SphereGeometry(1, 26, 14), P = body.attributes.position;
      for (let i = 0; i < P.count; i++) { const px = P.getX(i), k = px > 0 ? 1 - 0.62 * px ** 1.5 : 1; P.setY(i, P.getY(i) * k + (px > 0 ? 0.16 * px * px : 0)); P.setZ(i, P.getZ(i) * k); }
      body.computeVertexNormals();
      const b = new Batch(); b.add(body, ['#3f7fd6', '#7cc0ff'], [0, 0, 0], [0, 0, 0], [3.7, 1.62, 1.75]); b.add(body, ['#dff2ff', '#ffffff'], [-0.12, -0.2, 0], [0, 0, 0], [3.5, 1.52, 1.62]);
      for (const s of [-1, 1]) { face(b, -2.55, 0.12, s * 1.2, 1.5, [0, s * -0.55, 0]); b.add(G.sphS, '#ff9fb4', [-2.35, -0.3, s * 1.27], [0, s * -0.5, 0], [0.22, 0.12, 0.06]); }
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.5; b.add(BUD, '#2c4f8f', [-3.45 + a * a * 0.62, -0.42 + a * a * 0.12, a * 1.1], [0, 0, 0], [0.05, 0.05, 0.1]); }   // 笑嘻嘻的嘴
      herd(b, W);
      const t = new Batch(); for (const s of [-1, 1]) t.add(SPH, ['#3f7fd6', '#6db4fa'], [0.75, 0.12, s * 0.72], [0, s * -0.55, 0], [0.5, 0.12, 0.95]); t.add(SPH, '#4f92e4', [0.15, 0.02, 0], [0, 0, 0.1], [0.75, 0.24, 0.3]);
      herd(t, W, 1, (i, j, t) => { o.position.set(3.35, 0.35, 0); o.rotation.z = Math.sin(t * 1.5 + i) * 0.3; });
      herd(new Batch().add(SPH, ['#3f7fd6', '#6db4fa'], [0.35, 0, 0.8], [0, -0.5, 0], [0.42, 0.11, 1]), W, 2, (i, j, t) => { const s = j ? 1 : -1; o.position.set(-1.2, -0.65, s * 1.3); o.rotation.set(s * (0.3 + Math.sin(t * 1.5 + 1 + i) * 0.28), j ? 0 : -Math.PI + 1.9, 0); }); }
    // 海龟
    { const W = place(F.turtle, 0.85, i => [0.35, -0.5, 2.7][i % 3]);
      const b = new Batch(); b.add(CAP, ['#2f8f5a', '#6fd07c'], [0, 0, 0], [0, 0, 0], [1.75, 0.86, 1.4]); b.add(SPH, ['#ffe6a8', '#ffd27a'], [0, 0, 0], [0, 0, 0], [1.68, 0.32, 1.34]); b.add(RING, '#257a4c', [0, 0.05, 0], [Math.PI / 2, 0, 0], [1.68, 1.33, 0.7]);
      for (const [px, pz] of [[0, 0], [0.8, 0], [-0.8, 0], [0.4, 0.68], [-0.4, 0.68], [0.4, -0.68], [-0.4, -0.68]]) { const h = Math.sqrt(Math.max(0, 1 - (px / 1.75) ** 2 - (pz / 1.4) ** 2)); b.add(new THREE.CylinderGeometry(0.3, 0.38, 0.1, 6), ['#3f9f5c', '#b6f08a'], [px, h * 0.86, pz], [pz * 0.55, 0, -px * 0.4]); }
      b.add(SPH, ['#6fc26a', '#a9e88c'], [-2.05, 0.2, 0], [0, 0, 0], [0.62, 0.52, 0.52]); for (const s of [-1, 1]) { face(b, -2.3, 0.32, s * 0.42, 0.95, [0, s * -0.5, 0]); b.add(DOT, '#ff9fb4', [-2.35, 0.1, s * 0.42], [0, s * -0.6, 0], [0.1, 0.07, 0.03]); }
      herd(b, W);
      const L = [[-1, 1, 1.15], [-1, -1, 1.15], [1.15, 1, 0.65], [1.15, -1, 0.65]];
      herd(new Batch().add(SPH, ['#6fc26a', '#a9e88c'], [0, 0, 0.8], [0, 0, 0], [0.38, 0.1, 1]), W, 4, (i, j, t) => { const [px, s, l] = L[j]; o.position.set(px, 0, s * 0.85); o.rotation.order = 'XYZ'; o.rotation.set(s * Math.sin(t * 2 + px + i) * 0.45, s > 0 ? 0.3 : Math.PI - 0.3, 0); o.scale.setScalar(l); }); }
    // 鳐鱼：像一张会飞的毯子，翅膀尖一上一下，背中间不动，能站
    { const W = place(F.ray, 0.5, i => [0.25, -0.3][i % 2]), body = new THREE.SphereGeometry(1, 20, 8), P = body.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.abs(z); P.setX(i, x * (1 - a * 0.45) + a * a * 0.55); P.setY(i, P.getY(i) * (1 - a * 0.55)); }
      body.computeVertexNormals();
      const b = new Batch(); b.add(body, ['#5a4fc0', '#a99cff'], [0, 0, 0], [0, 0, 0], [1.9, 0.5, 3]); b.add(body, '#f4eeff', [-0.03, -0.07, 0], [0, 0, 0], [1.84, 0.47, 2.9]);
      for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = [-0.9, -0.2, 0.5, 0.1, 0.9, -0.5, 0.55][i >> 1], z = s * [0.75, 1.25, 0.8, 1.9, 1.5, 1.5, 2.35][i >> 1]; const v = z / 3, u = Math.max(0, 1 - v * v - ((x / 1.9 - v * v * 0.55) / (1 - Math.abs(v) * 0.45)) ** 2); b.add(DOT, '#e8e2ff', [x, Math.sqrt(u) * 0.5 * (1 - Math.abs(v) * 0.55), z], [0, 0, 0], [0.17, 0.03, 0.17]); }
      for (const s of [-1, 1]) { face(b, -1.55, 0.26, s * 0.42, 0.95, [0, s * -0.7, 0]); b.add(DOT, '#ff9fd0', [-1.72, 0.02, s * 0.55], [0, s * -0.8, 0], [0.13, 0.08, 0.05]); b.add(SPH, ['#5a4fc0', '#8f80f0'], [-1.95, -0.02, s * 0.32], [0, s * 0.4, 0], [0.38, 0.09, 0.14]); }
      stick(b, [1.6, 0, 0], [4.4, 0.25, 0], 0.11, '#7d70dc', 0.025, 6);
      herd(b, W, 1, null, wet(lam(), 0, 0.4, NEAR, 'float wing = max(0.0, abs(position.z) - 0.9); transformed.y += sin(uT * 1.7 - abs(position.z) * 0.5) * wing * wing * 0.2;')); }
    // 水母：伞盖半透明，触手会飘
    { const W = place(F.jelly, 1.15, i => 0), cols = ['#ff7fb8', '#9a78ff', '#5cc8ff', '#ffa25c', '#ff7fb8', '#6fe0b0', '#9a78ff', '#ffd25c'].map(c => new THREE.Color(c));
      const jm = (op, sway) => wet(lam({ transparent: true, opacity: op, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), sway, 0.4, NEAR);
      const bell = new Batch().add(CAP, ['#d8d8d8', '#ffffff'], [0, 0, 0], [0, 0, 0], [1.6, 1.18, 1.6]); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; bell.add(BUD, '#ffffff', [Math.sin(a) * 1.55, -0.06, Math.cos(a) * 1.55], [0, 0, 0], 0.22, 1.3); }
      herd(bell, W, 1, (i, j, t) => { const q = 1 + Math.sin(t * 1.7 + i * 2) * 0.045; o.scale.set(q, 1, q); }, jm(0.84, 0), cols);
      const f = new Batch(); for (const s of [-1, 1]) { f.add(EYE, '#33204a', [s * 0.42, 0.28, 1.47], [-0.2, s * 0.28, 0], [0.12, 0.16, 0.07]); f.add(BUD, '#ffffff', [s * 0.42 + 0.03, 0.35, 1.54], [0, 0, 0], [0.04, 0.05, 0.03]); f.add(BUD, '#ff5f8e', [s * 0.72, 0.1, 1.38], [0, s * 0.5, 0], [0.13, 0.07, 0.04]); } f.add(EYE, '#33204a', [0, 0.12, 1.57], [0, 0, 0], [0.1, 0.06, 0.04]);
      herd(f, W);
      const tt = new Batch(); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i % 3 ? 1.05 : 0.4, l = 1.9 + (i % 4) * 0.45; tt.add(new THREE.CylinderGeometry(0.1, 0.03, l, 5, 3, true), ['#dddddd', '#ffffff'], [Math.sin(a) * r, -l / 2, Math.cos(a) * r]); }
      herd(tt, W, 1, null, jm(0.8, 0.13), cols); }
    return moving;
  }

  // ---------- 海藻 ----------
  // 海藻的叶子只有 4 个面，两面都画
  const LEAFLET = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, -1, 0, 0.4, 1, 0, 0.4, -0.6, 0.55, 0.3, 0.6, 0.55, 0.3, 0, 1, -0.6], 3)); g.setIndex([0, 2, 1, 1, 2, 4, 1, 4, 3, 3, 4, 5]); g.computeVertexNormals(); return g; })();
  function kelp(b, x, z, h, n = 3) {
    for (let k = 0; k < n; k++) {
      const px = x + (rnd() - 0.5) * 1.5, pz = z + (rnd() - 0.5) * 1.2, l = h * (0.65 + rnd() * 0.4), w = rnd() * 6, col = pick([['#1f7a55', '#8fdc6a'], ['#2a8a4a', '#b8e86a'], ['#1c6f6a', '#6fd9a0']]);
      const at = y => [px + Math.sin(y * 0.6 + w) * 0.3, y, pz];
      for (let y = 0; y < l; y += 0.8) {
        stick(b, at(y), at(Math.min(l, y + 0.8)), 0.07, col[0], 0.07, 4);
        const s = Math.round(y / 0.8) % 2 ? 1 : -1, p = at(y + 0.4), t = 1 - y / l * 0.45;
        b.add(LEAFLET, col, [p[0] + s * 0.36 * t, p[1] + 0.22, p[2] + 0.05], [0.25, s * 0.5, -s * 0.95], [0.19 * t, 0.62 * t, 0.045]);
      }
      const e = at(l); b.add(LEAFLET, col, [e[0], e[1] + 0.35, e[2]], [0, 0, 0.1], [0.2, 0.6, 0.05]);
    }
  }
  function grass(b, x, z, h) { const col = pick([['#1f8a5f', '#9fe87a'], ['#27967a', '#8ff0c0']]); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 0.09 * Math.sqrt(i) * 1.6, l = h * (0.6 + rnd() * 0.5); b.add(FROND, col, [x + Math.sin(a) * d * 1.4, l / 2, z + Math.cos(a) * d], [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.2], [0.075, l / 2, 0.03]); } }

  // ---------- 各个地方的东西 ----------
  const ring = (b, col, pos, rot, s) => b.add(RIM, col, pos, rot, s);
  const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
  // 平顶的圆包包，r 是半径，h 是高度；wave 是一圈有几道沟
  function dome(n, m, wave = 0, deep = 0) {
    const g = new THREE.SphereGeometry(1, n, m, 0, 6.2832, 0, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), l = Math.hypot(x, z), w = 1 - deep * l * (wave ? 0.5 - 0.5 * Math.cos(Math.atan2(x, z) * wave) : 0); P.setXYZ(i, x * w, Math.cbrt(Math.max(0, 1 - l ** 3)) * (1 - (1 - w) * 0.5), z * w); }
    g.computeVertexNormals(); return g;
  }
  // 章鱼国王的石像
  function statue(b, x, z) {
    const S = ['#58b8ae', '#a5ecd8'];
    b.add(rbox(3, 0.4, 3, 0.1), ['#b9b3a8', '#efe8d6'], [x, 0.2, z]); b.add(rbox(2.5, 0.45, 2.5, 0.1), ['#cfc8b6', '#fff8e6'], [x, 0.6, z]);
    for (let i = 0; i < 7; i++) b.add(G.cyl, '#4fb8c4', [x - 0.96 + i * 0.32, 0.6, z + 1.26], [Math.PI / 2, 0, 0], [0.1, 0.05, 0.1]);
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, p = (d, y, k = 0) => [x + Math.sin(a + k) * d, y, z + Math.cos(a + k) * d]; stick(b, p(0.35, 1.25), p(0.95, 0.95), 0.24, S, 0.2, 7); stick(b, p(0.95, 0.95), p(1.35, 1), 0.2, S, 0.14, 7); stick(b, p(1.35, 1), p(1.35, 1.3, 0.16), 0.14, S, 0.06, 7); b.add(BUD, S[1], p(0.95, 0.96), [0, 0, 0], 0.21); b.add(BUD, S[1], p(1.35, 1), [0, 0, 0], 0.145); }
    b.add(G.sph, S, [x, 1.72, z], [0, 0, 0], [0.95, 0.88, 0.9]);
    for (const s of [-1, 1]) { b.add(SPH, '#ffffff', [x + s * 0.33, 1.72, z + 0.82], [0, s * 0.35, 0], [0.19, 0.23, 0.09]); b.add(SPH, '#1d2340', [x + s * 0.32, 1.71, z + 0.88], [0, s * 0.35, 0], [0.11, 0.15, 0.07]); b.add(DOT, '#ffffff', [x + s * 0.32 + 0.04, 1.78, z + 0.95], [0, 0, 0], 0.04); b.add(DOT, '#ff9fb4', [x + s * 0.6, 1.45, z + 0.7], [0, s * 0.7, 0], [0.12, 0.07, 0.04]); }
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.5; b.add(DOT, '#1d5f6a', [x + Math.sin(a) * 0.17, 1.48 - Math.cos(a) * 0.1, z + 0.88], [0, 0, 0], [0.05, 0.035, 0.04]); }
    b.add(G.cyl, ['#e09a10', '#ffe06a'], [x, 2.52, z], [0, 0, 0], [0.78, 0.3, 0.78], 1.1); ring(b, '#fff0a0', [x, 2.4, z], [Math.PI / 2, 0, 0], [0.79, 0.79, 0.35]);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; b.add(G.cone, ['#ffcf2e', '#fff0a0'], [x + Math.sin(a) * 0.72, 2.8, z + Math.cos(a) * 0.72], [0, 0, 0], [0.15, 0.36, 0.1]); b.add(BUD, i % 2 ? '#ff4a7a' : '#4ad0ff', [x + Math.sin(a + 0.39) * 0.79, 2.55, z + Math.cos(a + 0.39) * 0.79], [0, 0, 0], 0.08, 1.2); }
  }
  // 倒在地上的柱子，上面能站
  function fallen(b, x, z) {
    b.add(new THREE.CylinderGeometry(0.64, 0.68, 4.4, 20), ['#bdb8ae', '#fff8e6'], [x, 0.58, z], [0, 0, Math.PI / 2 + 0.01]);
    for (const d of [-1.9, -0.7, 0.6, 1.9]) ring(b, '#e6dcc4', [x + d, 0.58, z], [0, Math.PI / 2, 0], [0.66, 0.66, 0.35]);
    b.add(rbox(0.3, 1.5, 1.5, 0.06), ['#b9b3a8', '#efe8d6'], [x - 2.3, 0.62, z], [0.15, 0, 0.05]);
    b.add(G.sph, ['#3fa07a', '#a8ecb0'], [x + 0.9, 0.9, z + 0.42], [0.5, 0, 0], [0.7, 0.24, 0.4]); starfish(b, x - 0.9, 0.75, z + 0.62, 1.2, CORAL[0], 1.1);
  }
  const JAR = lathe([[0, 0], [0.24, 0], [0.3, 0.08], [0.52, 0.5], [0.56, 0.78], [0.42, 1.08], [0.2, 1.22], [0.19, 1.38], [0.3, 1.48], [0.22, 1.5], [0.12, 1.4]], 14);
  function vases(b, x, z) {
    for (const [dx, dz, k, c, r] of [[-0.5, -0.3, 1, ['#c8583a', '#ffa46c'], 0], [0.58, 0.05, 0.82, ['#2f7fa8', '#8fe0f0'], 0], [-0.25, 0.75, 0.62, ['#d99a1a', '#ffe98a'], 0]]) {
      b.add(JAR, c, [x + dx, 0, z + dz], [0, 0, r], k);
      for (const s of [-1, 1]) ring(b, c[1], [x + dx + s * 0.34 * k, 1.16 * k, z + dz], [0, 0, 0], [0.15 * k, 0.19 * k, 0.2 * k]);
      for (let i = 0; i < 9; i++) { const a = i * 0.698; b.add(BUD, '#fff6dc', [x + dx + Math.sin(a) * 0.53 * k, 0.72 * k, z + dz + Math.cos(a) * 0.53 * k], [0, a, 0], [0.09 * k, 0.09 * k, 0.05]); }
    }
    b.add(JAR, ['#8a5a86', '#e0b0e8'], [x + 0.75, 0.3, z + 1], [0, 0.5, 1.5], 0.55);
  }
  // 神庙大门上的横梁
  function gate(b, x, z, gold) {
    b.add(rbox(6.3, 0.45, 1.7, 0.08), ['#cfc8b6', '#fff8e6'], [x, 4.5, z]); b.add(rbox(6.8, 0.42, 2, 0.08), ['#d9d2c0', '#fffaf0'], [x, 4.98, z]);
    for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(0.36, 0.22, 0.1), gold ? '#ffcf2e' : '#4fb8c4', [x - 2.7 + i * 0.675, 4.52, z + 0.88]);
    b.add(SPH, ['#3fa07a', '#a8ecb0'], [x - 2.5, 5.1, z + 0.7], [0, 0, 0], [0.7, 0.2, 0.4]); branch(b, x - 3, 5.15, z - 0.4, 0.45, CORAL[0]);
    if (gold) { scallop(b, [x, 4.35, z + 0.98], [Math.PI / 2, 0, 0], 0.85, ['#ffcf2e', '#fff0a0'], '#ffe06a'); b.add(SPH, '#ffffff', [x, 4.05, z + 1.4], [0, 0, 0], 0.2, 1.3); }
  }
  // 后面的大神庙：平屋顶能停
  function temple(b) {
    const { x, z, w, d, h } = Sim.MAPS.sea.TEMPLE, W = ['#cfc8b6', '#fff8e6'], f = z + d / 2;
    for (let i = 0; i < 3; i++) b.add(rbox(w + 1.6 - i * 0.7, 0.34, d + 1.6 - i * 0.7, 0.08), i % 2 ? ['#a9a498', '#e0d8c4'] : ['#b9b3a8', '#f4ecd8'], [x, 0.17 + i * 0.32, z]);
    b.add(new THREE.BoxGeometry(w - 1.6, 4.2, d - 2), ['#3f7f96', '#7fc8d0'], [x, 3, z - 0.6]);
    for (let i = 0; i < 6; i++) { const px = x - w / 2 + 0.9 + i * (w - 1.8) / 5; column2(b, px, 0.95, f - 0.6, 4.05, 0.62); }
    b.add(rbox(3, 3.2, 0.3, 0.1), ['#1d3f5c', '#2f6f8c'], [x, 2.5, z + d / 2 - 1.55]); b.add(RING, '#ffcf2e', [x, 3.9, f - 1.45], [0, 0, 0], [1.3, 1.3, 0.5]); b.add(G.cyl, ['#ffb52e', '#fff3a8'], [x, 3.9, f - 1.45], [Math.PI / 2, 0, 0], [1.15, 0.16, 1.15], 1.15); starfish(b, x, 3.9, f - 1.32, 2.6, CORAL[0], 1.57);
    b.add(rbox(w + 0.3, 0.8, d + 0.3, 0.1), W, [x, 5.35, z]); b.add(rbox(w + 1, 0.5, d + 0.9, 0.1), ['#d9d2c0', '#fffaf0'], [x, h - 0.17, z]);
    for (let i = 0; i < 15; i++) b.add(new THREE.BoxGeometry(0.5, 0.42, 0.12), i % 2 ? '#4fb8c4' : '#ffcf2e', [x - w / 2 + 0.5 + i * (w - 1) / 14, 5.35, f + 0.16]);
    for (const s of [-1, 1]) { b.add(G.sph, ['#3fa07a', '#a8ecb0'], [x + s * 6.3, h, f + 0.2], [0, 0, 0], [1, 0.26, 0.45]); branch(b, x + s * 7.3, h, z - 2.2, 0.8, CORAL[s > 0 ? 2 : 1]); tubes(b, x + s * 9.3, 0, f + 0.3, 1.1, CORAL[s > 0 ? 5 : 3]); brain(b, x + s * 8.9, 0.1, f + 1.4, 0.8, CORAL[s > 0 ? 4 : 0]); }
  }
  const SHAFT = (() => { const g = new THREE.CylinderGeometry(0.9, 1, 1, 24), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), w = 1 - 0.08 * Math.abs(Math.sin(a * 4)); P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w); } g.computeVertexNormals(); return g; })();
  function column2(b, x, y, z, h, r) { b.add(SHAFT, ['#bdb8ae', '#fff8e6'], [x, y + h / 2, z], [0, 0, 0], [r, h, r]); for (const [dy, k] of [[0.1, 1.1], [h - 0.12, 1.08]]) b.add(G.cyl, '#fff8e6', [x, y + dy, z], [0, 0, 0], [r * k, 0.24, r * k]); }
  // 右后面的珊瑚高台
  function ledge(b) {
    const { x, z, w, d, h } = Sim.MAPS.sea.LEDGE, f = z + d / 2;
    b.add(rbox(w, h, d, 0.7), ['#5b5f94', '#b3b4d6'], [x, h / 2, z]); b.add(rbox(w + 0.3, 0.5, d + 0.3, 0.24), ['#7fcf9a', '#d6f7b8'], [x, h - 0.15, z]);
    [-3.6, -1.2, 1.3, 3.7].forEach((dx, i) => { rock(b, x + dx, f + 0.3, 1.1, 1.5 + i % 2 * 1.3); [branch, tubes, anemone, branch][i](b, x + dx, 1.5 + i % 2 * 1.3, f + 0.3, 0.9, CORAL[i]); });
    branch(b, x - 3.4, h, z - 2.4, 1.3, CORAL[0]); tubes(b, x + 3.4, h, z - 2.2, 1.3, CORAL[2]); branch(b, x + 0.4, h, z - 2.9, 1.1, CORAL[3]); starfish(b, x + 0.2, 2.6, f + 0.1, 2.2, CORAL[1], 1.5);
  }
  // 大脑珊瑚，顶上平平的
  function bigBrain(b, x, z, r, h) {
    const g = new THREE.SphereGeometry(1, 56, 18, 0, 6.2832, 0, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const px = P.getX(i), pz = P.getZ(i), l = Math.hypot(px, pz), w = 1 + 0.055 * Math.sin(px * 15 + Math.sin(pz * 9) * 2.2); P.setXYZ(i, px * w, Math.cbrt(Math.max(0, 1 - l ** 3)) * (l > 0.5 ? w : 1 + (w - 1) * 0.5), pz * w); }
    g.computeVertexNormals(); b.add(g, ['#d8347a', '#ffa6cc'], [x, 0, z], [0, 0.4, 0], [r, h, r]);
    [[-1, 0.75, 'tubes', 1], [0.9, 0.95, 'anemone', 3], [0.1, 1.12, 'branch', 1], [1.15, 0.1, 'branch', 4], [-1.1, -0.2, 'anemone', 2]].forEach(([dx, dz, t, c]) => ({ branch, tubes, anemone })[t](b, x + dx * r, 0, z + dz * r, 0.72, CORAL[c]));
  }
  // 两层的大桌子珊瑚
  function plate(b, x, z, h) {
    const c = CORAL[4];
    b.add(new THREE.CylinderGeometry(0.6, 1.05, h - 0.2, 14), ['#3f5a86', c[0]], [x, h / 2 - 0.1, z]);
    for (const [dx, dz, y, r, k] of [[0, 0, h - 0.12, 2.1, c], [-0.7, 0.6, 1.15, 1.35, CORAL[3]]]) { b.add(G.sph, k, [x + dx, y, z + dz], [0, 0, 0], [r, 0.17, r]); b.add(G.band, k[1], [x + dx, y + 0.01, z + dz], [Math.PI / 2, 0, 0], [r * 0.97, r * 0.97, 1.4]); for (let i = 0; i < 9; i++) { const a = i * 0.698; b.add(STEM, k[1], [x + dx + Math.sin(a) * r * 0.72, y + 0.12, z + dz + Math.cos(a) * r * 0.72], [0, 0, 0], [0.17, 0.05, 0.17]); } }
    tubes(b, x + 1.1, 0, z + 0.9, 0.7, CORAL[2]);
  }
  // 海葵花园：小丑鱼的家
  function garden(b, x, z) { rock(b, x, z, 1.35, 0.45, ['#5b5f94', '#a5a8d4'], null); [[0, 0.1, 1, 5], [-0.95, 0.5, 0.75, 1], [0.95, 0.55, 0.8, 2], [0.65, -0.8, 0.8, 3], [-0.7, -0.7, 0.85, 4]].forEach(([dx, dz, s, c]) => anemone(b, x + dx, 0.3, z + dz, s, CORAL[c])); }
  // 大桶海绵
  function sponge(b, x, z, r, h) {
    const g = lathe([[0.72, 0], [0.95, 0.3], [1.05, 0.62], [1, 0.9], [0.94, 1], [0.84, 1.01], [0.78, 0.95]], 40), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), w = 1 - 0.07 * (0.5 - 0.5 * Math.cos(a * 13)); P.setX(i, P.getX(i) * w); P.setZ(i, P.getZ(i) * w); } g.computeVertexNormals();
    b.add(g, ['#7a35b8', '#dca0ff'], [x, 0, z], [0, 0, 0], [r, h, r]); b.add(LID, '#b77be6', [x, h * 0.985, z], [0, 0, 0], r * 0.82);
    tubes(b, x + 1.25, 0, z + 0.75, 0.75, CORAL[3]); tubes(b, x - 1.3, 0, z + 0.6, 0.6, CORAL[5], 4);
  }
  // 海扇：一把扁扁的大扇子
  function fan(b, x, z, h, col) {
    const grow = (px, py, a, l, r, n) => { const ex = px + Math.sin(a) * l, ey = py + Math.cos(a) * l; stick(b, [px, py, z], [ex, ey, z + (rnd() - 0.5) * 0.16], r, n ? col[0] : col, r * 0.75, 5); if (n) for (const d of n > 3 ? [-0.5, 0, 0.5] : [-0.34, 0.34]) grow(ex, ey, a + d + (rnd() - 0.5) * 0.12, l * 0.8, r * 0.72, n - 1); else b.add(BUD, col[1], [ex, ey, z], [0, 0, 0], r * 2.4); };
    grow(x, 0, 0, h * 0.27, 0.13, 4); rock(b, x, z, 0.5, 0.25, ['#5b5f94', '#a5a8d4'], null);
  }
  // 贝壳小屋：圆圆的墙、扇贝屋顶、圆门圆窗，烟囱冒泡泡
  const WALL = lathe([[1.6, 0], [1.85, 0.3], [1.92, 0.8], [1.75, 1.35], [1.4, 1.6]], 22), ROOF = dome(55, 6, 11, 0.13);
  const PAINT = [['#f0568c', '#ffb0cc', '#7a4ad0'], ['#2f9fd8', '#a8e8ff', '#ff8a3a'], ['#f59a1f', '#ffe48a', '#2fa08a']];
  function house(b, x, z, h, k) {
    const [c, l, d] = PAINT[k];
    b.add(WALL, ['#e8d2b0', '#fffaf0'], [x, 0, z]); b.add(ROOF, [c, l], [x, 1.3, z], [0, 0, 0], [2.3, h - 1.3, 2.3]);
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; b.add(BUD, '#fff6e2', [x + Math.sin(a) * 2.2, 1.33, z + Math.cos(a) * 2.2], [0, 0, 0], 0.15); }
    b.add(G.cyl, d, [x, 0.72, z + 1.86], [Math.PI / 2, 0, 0], [0.6, 0.3, 0.72]); for (const s of [-1, 0, 1]) b.add(new THREE.BoxGeometry(0.05, 1.3 - Math.abs(s) * 0.2, 0.04), l, [x + s * 0.24, 0.72, z + 2.01]); b.add(G.band, '#fff6e2', [x, 0.72, z + 1.98], [0, 0, 0], [0.63, 0.76, 1.8]); b.add(DOT, '#ffe06a', [x + 0.38, 0.68, z + 2.06], [0, 0, 0], 0.08, 1.2);
    for (const s of [-1, 1]) { const a = s * 0.82, px = x + Math.sin(a) * 1.9, pz = z + Math.cos(a) * 1.9; b.add(G.cyl, ['#58c8f0', '#e0fbff'], [px, 0.88, pz], [Math.PI / 2, 0, -a], [0.3, 0.12, 0.3], 1.15); ring(b, c, [px + Math.sin(a) * 0.05, 0.88, pz + Math.cos(a) * 0.05], [0, a, 0], [0.32, 0.32, 0.45]); }
    b.add(TUBE, [d, l], [x + 1.45, 2.1, z - 0.7], [0, 0, -0.15], [1.3, 1.1, 1.3]); ring(b, '#fff6e2', [x + 1.53, 2.64, z - 0.7], [Math.PI / 2, 0, 0], [0.26, 0.26, 0.3]);
    b.add(G.sph, ['#e8d2b0', '#fff6e2'], [x, 0.02, z + 2.5], [0, 0, 0], [0.75, 0.07, 0.5]); starfish(b, x - 1.25, 0, z + 2.3, 1, CORAL[k], 0); shell(b, x + 1.15, 0, z + 2.25, 1.3, l);
  }
  // 贝壳宝座
  function throne(b, x, z) {
    b.add(G.cyl, ['#c9a2e8', '#f4e6ff'], [x, 0.2, z], [0, 0, 0], [1.5, 0.4, 1.35]); b.add(rbox(2.1, 0.6, 1.5, 0.14), ['#e09a10', '#ffe06a'], [x, 0.66, z + 0.05]); b.add(rbox(1.8, 0.24, 1.3, 0.1), ['#e8486f', '#ff9ab0'], [x, 1.02, z + 0.1]);
    scallop(b, [x, 1.5, z - 0.7], [Math.PI / 2 - 0.12, 0, 0], 1.55, ['#ff8ac0', '#ffd6ea'], '#ffc4dc');
    for (const s of [-1, 1]) { b.add(SPH, ['#e0e4f8', '#ffffff'], [x + s * 1.12, 1.25, z + 0.5], [0, 0, 0], 0.25, 1.2); b.add(G.cyl, ['#e09a10', '#ffe06a'], [x + s * 1.12, 0.75, z + 0.5], [0, 0, 0], [0.16, 0.8, 0.16]); branch(b, x + s * 1.6, 0, z - 0.3, 0.7, CORAL[s > 0 ? 4 : 2]); }
    starfish(b, x, 2.45, z - 0.35, 1.5, ['#ffcf2e', '#fff0a0'], 1.45);
  }
  // 珍珠喷泉：泡泡从中间冒出来
  function fountain(b, x, z, h) {
    b.add(G.cyl, ['#b79be0', '#efe0ff'], [x, 0.14, z], [0, 0, 0], [2.2, 0.28, 2.2]); b.add(lathe([[0.9, 0.2], [0.55, 0.5], [0.7, 0.8], [2.05, 1.06]], 24), ['#e08ac0', '#ffe0f0'], [x, 0, z]);
    b.add(ROOF, ['#ffe0f0', '#ff9ccc'], [x, h - 0.06, z], [Math.PI, 0, 0], [2.3, 0.6, 2.3]); b.add(new THREE.CircleGeometry(1.98, 28).rotateX(-Math.PI / 2), '#7fe6f6', [x, h, z], [0, 0, 0], 1, 1.1);
    for (let i = 0; i < 11; i++) { const a = (i + 0.5) / 11 * 6.283; b.add(DOT, '#ffffff', [x + Math.sin(a) * 2.12, h + 0.02, z + Math.cos(a) * 2.12], [0, 0, 0], 0.17, 1.2); }
  }
  // 珍珠路灯
  function lamp(b, x, z, h, k) {
    b.add(STEM, ['#b79be0', '#efe0ff'], [x, 0.12, z], [0, 0, 0], [0.45, 0.24, 0.45]); b.add(new THREE.CylinderGeometry(0.1, 0.16, h - 0.7, 9), ['#2fa08a', '#8ff0d8'], [x, (h - 0.5) / 2, z]);
    for (let i = 0; i < 4; i++) ring(b, '#ffe06a', [x, 0.5 + i * 0.5, z], [Math.PI / 2, 0, 0], [0.16, 0.16, 0.25]);
    b.add(dome(27, 3, 9, 0.14), [CORAL[k][1], CORAL[k][0]], [x, h - 0.3, z], [Math.PI, 0, 0], [0.55, 0.35, 0.55]); b.add(SPH, ['#ffe9a8', '#ffffff'], [x, h - 0.12, z], [0, 0, 0], 0.34, 1.5);
  }
  // 大铁锚，斜插在沙里
  function anchor(b, x, z) {
    const C = ['#3f5f9c', '#8fb8ec'], t = 0.3, at = (u, y) => [x + u * Math.cos(t) + y * Math.sin(t), y * Math.cos(t) - u * Math.sin(t), z];
    stick(b, at(0, -0.1), at(0, 2.45), 0.2, C, 0.16); b.add(RING, '#ffcf2e', at(0, 2.68), [0, 0, 0], [0.28, 0.28, 0.45]); stick(b, at(-0.8, 2.05), at(0.8, 2.05), 0.12, ['#8a4f2a', '#d8914c']); for (const s of [-1, 1]) b.add(DOT, '#ffcf2e', at(s * 0.82, 2.05), [0, 0, 0], 0.19);
    for (const s of [-1, 1]) { let p = at(0, 0.12); for (let i = 1; i <= 5; i++) { const a = i / 5 * 1.25, q = at(s * Math.sin(a) * 1.35, 1.3 - Math.cos(a) * 1.18); stick(b, p, q, 0.17, '#5f86c4', 0.16, 7); b.add(BUD, '#5f86c4', q, [0, 0, 0], 0.165); p = q; } b.add(G.cone, C, at(s * 1.32, 1.2), [0, 0, -t - s * 0.35], [0.36, 0.72, 0.2]); }
    let p = at(0, 2.68); for (let i = 1; i <= 12; i++) { const u = i / 12, q = [p[0] + 0.24, Math.max(0.07, 2.55 * (1 - u * 1.5) ** 2 * (u < 0.66 ? 1 : 0)), z + 0.1 + Math.sin(u * 7) * 0.45]; stick(b, p, q, 0.075, i % 2 ? '#f0d09a' : '#d8a860', 0.075, 5); p = q; }
    b.add(G.sph, ['#e0b070', '#ffdca0'], [x + 0.1, 0, z], [0, 0, 0], [1.5, 0.22, 0.8]); starfish(b, x - 1.1, 0.12, z + 0.75, 1.1, CORAL[0], 0.3);
  }
  function cannon(b, x, z, h) {
    const M = ['#39405c', '#8089a8'], y = h - 0.42;
    b.add(rbox(2.2, 0.42, 1, 0.08), ['#8a4f2a', '#d8914c'], [x + 0.35, 0.55, z]);
    for (const dx of [-0.35, 1.05]) for (const s of [-1, 1]) { b.add(G.cyl, ['#7a4020', '#c77a3c'], [x + dx, 0.38, z + s * 0.62], [Math.PI / 2, 0, 0], [0.38, 0.16, 0.38]); b.add(DOT, '#ffcf2e', [x + dx, 0.38, z + s * 0.72], [0, 0, 0], 0.11); }
    b.add(new THREE.CylinderGeometry(0.32, 0.42, 2.9, 16), M, [x - 0.1, y, z], [0, 0, Math.PI / 2]); b.add(SPH, M, [x + 1.4, y, z], [0, 0, 0], [0.36, 0.41, 0.41]); b.add(DOT, '#ffcf2e', [x + 1.8, y, z], [0, 0, 0], 0.14);
    for (const [dx, r] of [[-1.5, 0.35], [-0.6, 0.38], [0.6, 0.41]]) ring(b, '#ffcf2e', [x + dx, y, z], [0, Math.PI / 2, 0], [r, r, 0.35]); b.add(G.cyl, '#171a2c', [x - 1.555, y, z], [0, 0, Math.PI / 2], [0.24, 0.02, 0.24]);
    for (const [dx, dy, dz] of [[0, 0, 0], [0.46, 0, 0.06], [0.2, 0, -0.38], [0.22, 0.36, -0.1]]) b.add(SPH, M, [x - 1.9 + dx * 0.9, 0.23 + dy, z + 1.3 + dz], [0, 0, 0], 0.24);
  }
  const KEG = lathe([[0, 0], [0.44, 0], [0.56, 0.33], [0.6, 0.66], [0.56, 0.99], [0.44, 1.32], [0, 1.32]], 16);
  function keg(b, x, y, z, rot, hoop) { const u = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...rot)); b.add(KEG, ['#8a4a24', '#d88a48'], [x, y, z], rot, [1, 1, 1]); for (const [d, r] of [[0.28, 0.555], [1.04, 0.555]]) b.add(G.band, hoop, [x + u.x * d, y + u.y * d, z + u.z * d], [Math.PI / 2 + rot[0], rot[2], 0], [r, r, 1.5]); }
  function barrels(b, x, z) {
    keg(b, x - 0.62, -0.02, z - 0.35, [0, 0, 0], '#4ad0ff'); keg(b, x + 0.62, -0.02, z - 0.35, [0, 0, 0], '#ffcf2e'); keg(b, x, -0.02, z + 0.7, [0, 0, 0], '#ff7d9c');
    starfish(b, x + 0.62, 1.3, z - 0.3, 1.1, CORAL[0]); for (let i = 0; i < 7; i++) b.add(COIN, '#ffe45a', [x + 1 + rnd() * 0.9, 0.05, z + 0.5 + rnd() * 0.9], [rnd() * 0.3, 0, rnd() * 0.3], [0.15, 0.05, 0.15], 1.15);
  }
  // 小木船：中间铺了木板，能站
  function boat(b, x, z, h) {
    const g = new THREE.SphereGeometry(1, 28, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const px = P.getX(i), y = P.getY(i); P.setY(i, Math.cbrt(y) * 0.5 - 0.5 + Math.abs(px) ** 3 * 0.34 * (1 + y) + 0.5); } g.computeVertexNormals();
    b.add(g, ['#1f86b0', '#5fd0ea'], [x, h * 0.62, z], [0, 0, 0], [2.6, h * 1.1, 1.15]);
    const at = a => [x + Math.cos(a) * 2.62, h * 0.62 + Math.abs(Math.cos(a)) ** 3 * 0.34 * h * 1.1 + 0.32, z + Math.sin(a) * 1.16];
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, e = (i + 1) / 24 * 6.2832; stick(b, at(a), at(e), 0.1, '#fff6dc', 0.1, 6); const p = at(a), q = at(e); stick(b, [p[0], p[1] - 0.18, p[2]], [q[0], q[1] - 0.18, q[2]], 0.16, '#ff7d5c', 0.16, 6); }
    for (let i = 0; i < 5; i++) b.add(new THREE.BoxGeometry(0.72, 0.1, 2.1 - Math.abs(i - 2) ** 2 * 0.16), ['#b06a30', i % 2 ? '#e8b070' : '#d89a52'], [x - 1.6 + i * 0.8, h - 0.02, z]);
    stick(b, [x - 1.6, 0.05, z + 2.1], [x + 1.5, 0.12, z + 1.5], 0.07, '#e0a055'); b.add(SPH, ['#b06a30', '#e8b070'], [x - 1.9, 0.08, z + 2.15], [0, 0.2, 0], [0.55, 0.05, 0.2]);
  }
  // 小海草：一丛几片叶子，给草地用
  function tuft(b, x, z, h, col) { for (let i = 0; i < 5; i++) { const a = i * 2.4 + x, d = 0.12 * Math.sqrt(i), l = h * (0.6 + rnd() * 0.5); b.add(FROND, col, [x + Math.sin(a) * d * 1.5, l / 2, z + Math.cos(a) * d], [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.25], [0.085, l / 2, 0.035]); } }

  // ---------- 搭起来 ----------
  Worlds.sea = function () {
    seed = 11; eye = null; caustic = causticTexture(); caustic.wrapS = caustic.wrapT = THREE.RepeatWrapping; caustic.colorSpace = THREE.NoColorSpace;
    const M = Sim.MAPS.sea, { x0, x1, z0, z1 } = Sim.FIELD, scene = new THREE.Group(), b = new Cells(), soft = new Cells(44);
    const clear = (x, z, gap) => M.OBST.every(o => Math.hypot(Math.max(0, Math.abs(o.x - x) - (o.w || 0) / 2), Math.max(0, Math.abs(o.z - z) - (o.d || 0) / 2)) > (o.r || 0) + gap);

    // 沙地。每一块地方颜色不一样，走出边界以后变成深蓝色
    const sand = canvas(1024, 1024, (g, w) => {
      g.fillStyle = '#ffdca0'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 32; i++) {   // 水流冲出来的一道道波纹，左右上下都接得上
        const y = i * 32, k = 1 + i % 3, ph = i * 1.7;
        for (const [o, c, lw] of [[0, 'rgba(214,170,110,.55)', 9], [-9, 'rgba(255,245,210,.75)', 8]]) for (const wrap of [0, w]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + o - wrap + (wrap ? w : 0) + Math.sin(x / w * 6.2832 * k + ph) * 7 + Math.sin(x / w * 6.2832 * 5 + ph * 2) * 3); g.stroke(); if (y > 20) break; }
      }
      for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${pick(['160,110,60', '255,255,240', '120,90,90'])},${rnd() * 0.28})`; const r = 1 + rnd() * 2.4; g.fillRect(rnd() * w, rnd() * w, r, r); }
    });
    sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(20, 15);
    const ZONES = [[-32, 0, 13, 11, '#c4e4e6'], [32, 1, 14, 12, '#ffc4d4'], [-31, 24, 14, 12, '#b4e69a'], [0, 25, 12, 11, '#eddcff'], [30, 25, 13, 11, '#ffce84']], OUT = new THREE.Color('#7f9fd0');
    const fg = new THREE.PlaneGeometry(200, 150, 66, 50).rotateX(-Math.PI / 2).translate(0, 0, 5), FP = fg.attributes.position, fc = [], c1 = new THREE.Color(), c2 = new THREE.Color();
    for (let i = 0; i < FP.count; i++) {
      const x = FP.getX(i), z = FP.getZ(i); c1.set('#ffffff');
      for (const [cx, cz, rx, rz, c] of ZONES) c1.lerp(c2.set(c), 1 - THREE.MathUtils.smoothstep(Math.hypot((x - cx) / rx, (z - cz) / rz), 0.7, 1.15));
      c1.lerp(OUT, THREE.MathUtils.smoothstep(Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, (z < 0 ? z0 - z - 5 : z - z1))), 0.5, 7) * 0.9); fc.push(c1.r, c1.g, c1.b);
    }
    fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
    const floor = new THREE.Mesh(fg, wet(lam({ map: sand }), 0, 0.5)); floor.receiveShadow = true; floor.onBeforeRender = (rn, sc, cam) => { eye = cam; }; scene.add(floor);
    const paint = (tex, w, d, x, z, rot, y) => { const m = decal(tex, w, d, x, z, rot, y); wet(m.material, 0, 0.5); scene.add(m); };
    // 贝壳广场的彩色地砖
    paint(canvas(1024, 1024, (g, w) => {
      const c = w / 2, RINGS = [[150, 205, 16, ['#ffd76a', '#ff9ab8']], [212, 275, 24, ['#8fe0ea', '#c8b0ff', '#fff3dc']], [282, 345, 32, ['#fff3dc', '#ffc4dc']], [352, 420, 40, ['#7fd4e4', '#fff3dc', '#a99cf0', '#fff3dc']], [427, 500, 48, ['#ffd76a', '#ffb0a0', '#fff3dc']]];
      g.fillStyle = '#d9c6e6'; g.beginPath(); g.arc(c, c, 508, 0, 7); g.fill();
      for (const [r0, r1, n, cols] of RINGS) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, e = (i + 1) / n * 6.2832, p0 = 5 / r0, p1 = 5 / r1; g.globalAlpha = 0.86 + rnd() * 0.14; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(c, c, r1, a + p1, e - p1); g.arc(c, c, r0, e - p0, a + p0, true); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(c, c, 142, 0, 7); g.fill();
    }), 21, 21, 0, 25);
    // 神庙花园的旧石板，缺了几块
    paint(canvas(768, 768, (g, w) => { const n = 8, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const e = Math.hypot(x - 3.5, y - 3.5); if (e > 2.5 && rnd() < (e - 2) * 0.28) continue; g.fillStyle = (x + y) % 2 ? `hsl(${185 + rnd() * 8} 40% ${74 + rnd() * 6}%)` : `hsl(42 48% ${85 + rnd() * 6}%)`; g.beginPath(); g.roundRect(x * s + 4, y * s + 4, s - 8, s - 8, 14); g.fill(); } }), 12, 12, -31, 1.5);
    // 藏宝地点的大红叉
    paint(canvas(256, 256, g => { g.lineCap = 'round'; for (const [c, w] of [['#fff3dc', 62], ['#e8402f', 42]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(48, 48); g.lineTo(208, 208); g.moveTo(208, 44); g.lineTo(46, 210); g.stroke(); } }), 7, 7, 31.5, 24.5);

    ship(b, scene); submarine(b); temple(b); ledge(b);
    for (const [i, [x, z]] of M.GATES.entries()) gate(b, x, z, i);
    let ci = 0, hi = 0, li = 0, cl = 0;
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
        const [c, e] = cl++ ? [['#1f9fb8', '#a8f4f0'], ['#1f9fb8', '#c8fff6']] : [['#c06bd6', '#f2b8ff'], ['#c06bd6', '#f6c8ff']];
        scallop(b, [x, 0.42, z + 0.1], [Math.PI, 0, 0], 1.65, c, '#ff9fc4'); scallop(b, [x, 0.98, z - 1.15], [-1.12, 0, 0], 1.6, e, '#ffc4dc');
        b.add(G.cyl, ['#f58ab4', '#ffc4dc'], [x, 0.6, z + 0.1], [0, 0, 0], [1.42, 0.4, 1.3]); b.add(G.sph, ['#d9dcf2', '#ffffff'], [x, 1.18, z - 0.75], [0, 0, 0], 0.46, 1.2); b.add(G.sphS, '#ffffff', [x - 0.15, 1.38, z - 0.4], [0, 0, 0], [0.1, 0.08, 0.05], 1.5);
      }
      if (o.type === 'chest') {
        b.add(rbox(2.5, 1.05, 1.6, 0.1), ['#7a4020', '#b56a32'], [x, 0.52, z]);
        for (const s of [-1, 0, 1]) b.add(rbox(0.24, 1.12, 1.7, 0.05), ['#d99a1a', '#ffe06a'], [x + s * 1.02, 0.53, z]);
        b.add(rbox(2.6, 0.2, 1.7, 0.05), ['#d99a1a', '#ffe06a'], [x, 1.02, z]); b.add(rbox(0.5, 0.55, 0.14, 0.06), '#fff0a0', [x, 0.8, z + 0.83]); b.add(G.sphS, '#5a3a10', [x, 0.8, z + 0.9], [0, 0, 0], [0.08, 0.11, 0.04]);
        const lid = new THREE.CylinderGeometry(0.85, 0.85, 2.5, 18, 1, false, 0, Math.PI); b.add(lid, ['#7a4020', '#c77a3c'], [x, 1.55, z - 1], [0, -0.55, Math.PI / 2]); for (const s of [-1, 0, 1]) b.add(new THREE.CylinderGeometry(0.9, 0.9, 0.24, 18, 1, false, 0, Math.PI), '#ffd23c', [x + s * 1.02, 1.55, z - 1], [0, -0.55, Math.PI / 2]);
        b.add(G.sph, ['#e09a10', '#ffd93c'], [x, 1.02, z + 0.05], [0, 0, 0], [1.1, 0.4, 0.66]);
        for (let i = 0; i < 46; i++) { const a = i * 2.4, d = Math.sqrt(i / 46); b.add(COIN, pick(['#ffe45a', '#ffcf2e', '#fff0a0']), [x + Math.sin(a) * d * 1.05, 1.42 - d * d * 0.3, z + 0.05 + Math.cos(a) * d * 0.62], [rnd() - 0.5, 0, rnd() - 0.5], [0.13, 0.05, 0.13], 1.15); }
        for (const [dx, c] of [[-0.6, '#ff4a7a'], [0.5, '#4ad0ff'], [0.95, '#7be86a']]) b.add(LEAF, c, [x + dx, 1.42, z + 0.45], [0.3, dx, 0.2], [0.17, 0.2, 0.17], 1.2);
        for (const [dx, dz] of [[1.7, 0.9], [-1.6, 1.1], [0.5, 1.4], [1.9, 0.2], [-0.4, 1.7]]) b.add(COIN, '#ffe45a', [x + dx, 0.05, z + dz], [0.15, 0, 0.1], [0.15, 0.05, 0.15], 1.15);
      }
      if (o.type === 'table') table(b, x, z, CORAL[(ci++ * 2 + 1) % 6]);
      if (o.type === 'house') house(b, x, z, o.h, hi++ % 3);
      if (o.type === 'lamp') lamp(b, x, z, o.h, [0, 2, 3, 4][li++ % 4]);
      if (o.type === 'fan') as(0, () => { fan(b, x - 0.55, z, o.h, CORAL[2]); fan(b, x + 0.95, z + 0.15, o.h * 0.72, CORAL[1]); });   // 都是细细的棍子，也要有影子
      const one = { statue, fallen, vases, throne, garden, anchor, barrels }[o.type]; if (one) as(o.type === 'anchor' ? 0 : null, () => one(b, x, z));
      if (o.type === 'brain') bigBrain(b, x, z, o.r, o.h); if (o.type === 'sponge') sponge(b, x, z, o.r, o.h);
      const tall = { plate, fountain, cannon, boat }[o.type]; if (tall) tall(b, x, z, o.h);
    }
    for (const [x, z, a] of [[-22.6, -2.4, 0.4], [-13.6, -13.4, 1.2], [-41.5, -12.6, 0.9]]) b.add(G.cyl, ['#bdb8ae', '#fff8e6'], [x, 0.4, z], [Math.PI / 2, 0, a], [0.5, 1.5, 0.5]);

    // 边上的高石头，远处一圈大石头
    tip = LEAF;
    for (const [x, z, r, h] of M.ROCKS) { const s = Math.sign(x), e = z < z0 ? 0 : 1; rock(b, x, z, r, h); rock(b, x + s * r * 1.3, z + 1.6, r * 0.8, h * 0.5); branch(b, x - s * r * 0.9 * e, 0.2, z + r * (1.1 + !e * 0.3), 0.9); }
    level = 1;   // 远处的石头影子看不见；下面的小珊瑚、小石头、小路都贴着地，也不用影子
    for (let x = -72; x <= 74; x += 7.5) rock(b, x + rnd() * 3, -31 - rnd() * 5, 3 + rnd() * 1.6, 7 + rnd() * 7, ['#4d5a9a', '#8f9fd2'], null, 4);
    for (const s of [-1, 1]) for (let z = -20; z < 42; z += 9) rock(b, s * (59 + rnd() * 4), z + rnd() * 3, 2.6 + rnd() * 1.4, 5 + rnd() * 6, ['#4d5a9a', '#8f9fd2'], null, 4);


    // 北边、两边、南边的珊瑚丛，很小，不用影子
    const clump = (x, z, s) => { const c = pick(CORAL); pick([branch, tubes, anemone])(b, x, 0, z, s * 1.25, c); brain(b, x + s * 0.95, 0.15, z + 0.4, 0.5 * s); pick([branch, tubes, anemone])(b, x - s * 0.95, 0, z + 0.35, s * 0.85); };
    for (const [x, z, s] of [[-21.5, -13.4, 1.2], [-18.6, -13.8, 0.9], [9.6, -13, 1.1], [11.6, -14.2, 0.9], [22.6, -13.2, 1.2], [-9.6, -13.6, 0.8], [1.5, -13.4, 0.8], [27, -13.4, 1.1], [41, -13.6, 1.4], [44.4, -14.5, 1]]) clump(x, z, s);
    for (const s of [-1, 1]) for (const z of [-4, 0.5, 8, 12, 20, 24, 32, 36]) clump(s * (45 + rnd()), z + rnd(), 0.9 + rnd() * 0.4);
    for (let x = -45; x < 46; x += 3.1) { const px = x + rnd(), z = 39.3 + rnd() * 0.9, k = Math.floor(rnd() * 5); if (k < 3) [branch, tubes, anemone][k](b, px, 0, z, 0.75 + rnd() * 0.25); else if (k === 3) brain(b, px, 0.15, z, 0.75); else rock(b, px, z, 0.6, 0.7, ['#5b5f94', '#a5a8d4'], null); grass(soft, px + 1.4, z + 0.3, 1.1); }
    tip = BUD;
    // 一圈小石头，告诉大家走到这里为止
    const STONE = [['#8f93bd', '#d0d2ea'], ['#a89cc4', '#e4daf2'], ['#7f9cc0', '#c4e0ee']], stone = (x, z, k = 1) => b.add(BUD, pick(STONE), [x, 0.08 * k, z], [0, rnd() * 6, 0], [(0.34 + rnd() * 0.2) * k, (0.22 + rnd() * 0.1) * k, 0.34 * k]);
    for (let x = x0 - 0.5; x <= x1 + 0.6; x += 1.3) for (const z of [z1 + 0.5, z0 - 1.1]) if (z > 0 || rnd() > 0.35) stone(x + rnd() * 0.4, z + rnd() * 0.3);
    for (let z = z0; z <= z1; z += 1.35) for (const s of [-1, 1]) stone(s * (x1 + 0.7) + rnd() * 0.3, z + rnd() * 0.4);
    // 平平的石头铺的小路，把每一块地方连起来
    const SLAB = new THREE.CylinderGeometry(0.92, 1, 1, 9, 1);
    const path = (pts, col) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], 0, p[1]))), n = Math.round(c.getLength() / 1.25); for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), x = p.x + (i % 2 - 0.5) * 0.7, z = p.z + (rnd() - 0.5) * 0.4; if (clear(x, z, 0.7)) b.add(SLAB, pick(col), [x, 0.02, z], [0, rnd() * 6, 0], [0.42 + rnd() * 0.16, 0.07, 0.34 + rnd() * 0.1]); } };
    path([[-3, 13.6], [-2, 9], [-3.5, 2], [-3, -6], [-2, -11]], ['#f4e6ff', '#dcc8f4', '#ffe0ee']);
    path([[-4.5, 7], [-11, 8], [-19, 9.5], [-25.5, 3.5]], ['#dff2f0', '#bfe4e4', '#fff3dc']); path([[-10.8, 24], [-16, 24.5], [-20, 26], [-27, 26.5]], ['#fff3dc', '#e6f6c8', '#ffe0c0']);
    path([[-25, 27], [-29, 23.5], [-34.5, 21.5]], ['#fff3dc', '#e6f6c8', '#ffe0c0']); path([[-31, 20], [-29, 14], [-31, 8.5]], ['#dff2f0', '#bfe4e4', '#fff3dc']);
    path([[2, 12.5], [9, 11.5], [16, 6.5], [22, 5]], ['#ffd6e4', '#ffb8cc', '#fff3dc']);
    // 藏宝图上的红色虚线：从广场一直通到大红叉
    { const c = new THREE.CatmullRomCurve3([[10.8, 22], [15, 20], [18, 23.5], [23.5, 25.5], [27.6, 25.2]].map(p => new V3(p[0], 0, p[1]))); for (let i = 0; i < 12; i++) { const p = c.getPointAt((i + 0.5) / 12), d = c.getTangentAt((i + 0.5) / 12); b.add(new THREE.BoxGeometry(0.95, 0.06, 0.34), '#e8503c', [p.x, 0.025, p.z], [0, Math.atan2(-d.z, d.x), 0]); } }
    // 散在沙上的海星、贝壳、小石子（都很矮，不会绊脚）
    for (let i = 0; i < 130; i++) {
      const x = x0 + 1 + rnd() * (x1 - x0 - 2), z = z0 + 1 + rnd() * (z1 - z0 - 2), k = rnd(); if (!clear(x, z, 0.9) || Math.hypot(x, z - 25) < 11) continue;
      if (k < 0.36) starfish(b, x, 0, z, 0.9 + rnd() * 0.6, pick([['#ff7a2f', '#ffb45c'], ['#e8486f', '#ff9ab0'], ['#a04fd8', '#e0a4ff']])); else if (k < 0.66) { const c = pick(['#ff9ab0', '#ffb45c', '#c4a4ff']), a = rnd() * 6; for (let i = 0; i < 4; i++) b.add(i ? BUD : LIMB, i % 2 ? c : '#fff3e2', [x + Math.cos(a) * i * 0.15, 0.17 - i * 0.03, z - Math.sin(a) * i * 0.15], [0, 0, 0], 0.22 - i * 0.045); } else for (let j = 0; j < 3; j++) b.add(BUD, ['#a99fae', '#ddd4dc'], [x + rnd() * 0.6, 0.03, z + rnd() * 0.5], [0, 0, 0], [0.13 + rnd() * 0.08, 0.07, 0.12]);
    }
    for (let i = 0; i < 9; i++) { const a = i * 2.1, x = 31.5 + Math.sin(a) * (3 + i * 0.35), z = 24 + Math.cos(a) * (2.6 + i * 0.3); b.add(i % 3 ? COIN : LEAF, i % 3 ? '#ffe45a' : pick(['#ff4a7a', '#4ad0ff', '#7be86a']), [x, i % 3 ? 0.05 : 0.15, z], [0.2, i, 0.2], i % 3 ? [0.17, 0.05, 0.17] : 0.18, 1.2); }
    level = null;
    // 海草：西南是一大片草地，别的地方几丛
    const GREEN = [['#1f8a5f', '#9fe87a'], ['#27967a', '#8ff0c0'], ['#4a9a3a', '#d0f080']];
    for (let i = 0; i < 190; i++) { const a = i * 2.4, d = Math.sqrt(i / 190), x = -31 + Math.sin(a) * d * 13 + rnd(), z = 24.5 + Math.cos(a) * d * 11.5 + rnd(); if (x < x0 + 0.5 || z > z1 || !clear(x, z, 0.6) || M.OBST.some(o => o.type === 'house' && Math.abs(o.x - x) < 1.6 && z > o.z && z < o.z + 4)) continue; tuft(soft, x, z, 0.55 + rnd() * 0.45, pick(GREEN)); if (i % 9 === 0) { b.add(STEM, '#6fc26a', [x + 0.4, 0.22, z], [0, 0, 0], [0.03, 0.44, 0.03]); b.add(LIMB, pick(CORAL)[1], [x + 0.4, 0.46, z], [0, 0, 0], [0.17, 0.11, 0.17], 1.1); } }
    for (const [x, z] of [[-3.5, -8], [6.5, 1], [-12.5, 1], [17, 1.5], [-6, 11.5], [10, 11.5], [-19.5, 12.5], [19.5, -8.5], [-27.5, -4], [-41, 2], [-22, -9.5], [28.5, -1], [35.5, -8.5], [41.5, 7], [22, 7.5], [-14, 18], [-13, 33], [13.5, 34], [14, 14.5], [26.5, 14], [41, 14.5], [35.5, 29], [22, 36], [41.5, 34], [-1, 36.6]]) grass(soft, x, z, 0.75);

    // 会飘的海藻林，长在边界外面
    for (const [x, z, h] of [[-23.4, -15, 6], [-20.2, -21.5, 10], [-24.8, -20.5, 9], [10.6, -22, 9], [12.4, -20.6, 7], [24.6, -16, 7], [27, -22, 10], [22.5, -22, 9], [2, -24.5, 10], [-9, -25, 11], [17, -24, 11], [-26.5, -16.5, 7], [-45.5, -15, 7], [-48, -20, 10], [-44, -24, 11], [-32, -25, 10], [40.5, -18, 9], [43.5, -21, 11], [45.5, -16, 7], [34, -25, 11]]) kelp(soft, x, z, h, 4);
    for (const s of [-1, 1]) for (const [x, z, h] of [[46.5, -4, 6], [50, -1, 8], [46.8, 9.5, 6], [51, 8, 8], [47, 20.5, 6], [51, 22, 8], [46.6, 33, 5], [51, 34, 7]]) kelp(soft, s * (x + rnd()), z + rnd(), h, 3);

    const still = wet(lam()); scene.add(b.meshes(still), soft.meshes(wet(lam({ side: THREE.DoubleSide }), 0.05), false, false));

    // 停靠点上的星星，全部合成一个网格
    const star = canvas(256, 256, g => {
      g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.fillStyle = '#ff7d5c'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
      g.fillStyle = '#ffe45a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? 36 : 84; g.lineTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); } g.fill();
    });
    const SIZE = { tower: 1.9, gate: 1.6, house: 1.5, brain: 1.7, plate: 2, sponge: 1.5, fountain: 1.9, boat: 1.4, rock: 1.9, ledge: 3.4, castle: 3, statue: 1.1 }, spots = [[-5.2, 4.7, -17.2, 2.4], [0.8, 4.7, -17.2, 2.4], [19.4, 4.2, -16.6, 1.5]];
    for (const d of [-5, 5]) spots.push([M.TEMPLE.x + d, M.TEMPLE.h + 0.1, M.TEMPLE.z + 0.6, 3]);
    for (const q of M.PERCH) if (SIZE[q.name]) spots.push([q.x, q.top + (q.name === 'rock' ? 0.08 : 0), q.z, SIZE[q.name]]);
    const sg = decal(star, 1, 1, 0, 0), up = [], uv = [], ix = []; spots.forEach(([x, y, z, s], i) => { for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { up.push(x + (u - 0.5) * s, y + 0.02, z + (0.5 - v) * s); uv.push(u, v); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
    sg.geometry = new THREE.BufferGeometry(); sg.geometry.setAttribute('position', new THREE.Float32BufferAttribute(up, 3)); sg.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(up.map((v, i) => +(i % 3 === 1)), 3)); sg.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.geometry.setIndex(ix); sg.rotation.set(0, 0, 0); sg.position.set(0, 0, 0); scene.add(sg);

    // 从水面照下来的光柱，一次画完，在北边的背景里一亮一暗
    { const p = [], a = [], k = []; [[-43, -12, 5], [-33, -13.5, 4], [-24, -12, 5], [-15, -12, 5], [-5, -14.5, 3.5], [5, -12, 5.5], [13, -14, 4], [22, -11, 5], [31, -13, 5], [41, -12, 4.5]].forEach(([x, z, w], i) => { const m = new THREE.Matrix4().compose(new V3(x, 12.5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, -0.32)), new V3(w, 27, 1)), q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => [new V3(u - 0.5, v - 0.5, 0).applyMatrix4(m), u, v]); for (const j of [0, 1, 2, 2, 1, 3]) { p.push(...q[j][0].toArray()); a.push(q[j][1], q[j][2], i * 1.8); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 3));
      scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: T }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'attribute vec3 a; varying vec3 vA; void main() { vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT; varying vec3 vA; void main() { float e = 1.0 - abs(vA.x * 2.0 - 1.0); gl_FragColor = vec4(0.84, 0.98, 1.0, e * vA.y * 0.9 * (0.2 + sin(uT * 0.5 + vA.z) * 0.07)); }' }))); }

    const moving = floats(scene);

    // 鱼群：一次画完。每一块地方都有自己的鱼
    const fishB = new Batch(), FIN = new THREE.ConeGeometry(1, 1, 4);
    fishB.add(new THREE.SphereGeometry(1, 8, 5), ['#dcdcdc', '#ffffff'], [0, 0, 0], [0, 0, 0], [0.17, 0.3, 0.46]); fishB.add(FIN, '#f2f2f2', [0, 0, -0.55], [Math.PI / 2, 0, 0], [0.05, 0.42, 0.3]); fishB.add(FIN, '#e6e6e6', [0, 0.3, -0.05], [-0.5, 0, 0], [0.04, 0.3, 0.2]);
    for (const s of [-1, 1]) { fishB.add(LEAF, '#ffffff', [s * 0.13, 0.07, 0.26], [0, 0, 0], [0.06, 0.11, 0.11], 1.3); fishB.add(LEAF, '#141830', [s * 0.165, 0.07, 0.285], [0, 0, 0], [0.045, 0.07, 0.065]); }
    const SCH = [[-13, 5.5, -9, 7, 2.5, '#ff8a2a', 9, 1, 0.42], [10, 6.5, -12, 8, 2, '#ffd93c', 10, 1, -0.38], [0, 9.5, -15, 13, 3, '#4ad0ff', 12, 0.85, 0.3], [20, 8.5, 2, 5, 6, '#ff6fae', 8, 0.95, 0.4], [2, 3.2, -13, 17, 1, '#6fe88a', 7, 0.9, 0.22],
      [-35, 8, -11, 8, 2, '#9f7bff', 9, 1.05, -0.36], [-30, 6.2, 5, 8, 3, '#ffd93c', 8, 0.9, 0.34], [26, 1.9, 3, 1.9, 1.7, '#ff7a1f', 5, 0.62, 0.7], [36, 6, -9, 6, 2, '#4ad0ff', 9, 1, 0.4], [34, 6, 5, 7, 3, '#ffe24a', 9, 0.9, -0.4],
      [-30, 6, 23, 8, 4, '#ff8a2a', 9, 0.9, 0.32], [0, 6.4, 23, 7, 5, '#ff6fae', 10, 0.9, -0.34], [28, 6, 25, 8, 4, '#6fe88a', 9, 0.95, 0.34], [-46, 5, 14, 2, 14, '#4ad0ff', 7, 1, 0.26], [46, 5, 14, 2, 14, '#9f7bff', 7, 1, -0.26]];
    const fish = []; for (const [x, y, z, rx, rz, c, n, s, v] of SCH) for (let i = 0; i < n; i++) fish.push({ x: x + rnd() - 0.5, y: y + (rnd() - 0.5) * (rx < 1.95 ? 0.6 : 1.9), z: z + rnd() - 0.5, rx: rx * (0.82 + rnd() * 0.3), rz: rz * (0.8 + rnd() * 0.4), c, s: s * (0.8 + rnd() * 0.45), v, p: i * (rx < 1.95 ? 1.2 : 0.22) + rnd() * 0.12 });
    const fishM = new THREE.InstancedMesh(fishB.geometry(), wet(lam(), 0, 0.3, 0.35), fish.length); fishM.frustumCulled = false; fish.forEach((f, i) => fishM.setColorAt(i, f.c = new THREE.Color(f.c))); scene.add(fishM);

    // 小螃蟹横着走
    const crabB = new Batch(); crabB.add(SPH, ['#d9382a', '#ff7a5c'], [0, 0.26, 0], [0, 0, 0], [0.4, 0.23, 0.29]);
    for (const s of [-1, 1]) { stick(crabB, [s * 0.13, 0.4, 0.13], [s * 0.15, 0.62, 0.17], 0.035, '#ff7a5c', 0.035, 5); crabB.add(LIMB, '#ffffff', [s * 0.15, 0.66, 0.18], [0, 0, 0], 0.09, 1.2); crabB.add(BUD, '#1d1430', [s * 0.15, 0.67, 0.25], [0, 0, 0], 0.045); stick(crabB, [s * 0.33, 0.28, 0.15], [s * 0.56, 0.42, 0.3], 0.06, '#f0563c', 0.06, 5); crabB.add(LIMB, ['#d9382a', '#ff8a6c'], [s * 0.6, 0.52, 0.32], [0, 0, s * -0.3], [0.13, 0.19, 0.11]); for (let i = 0; i < 3; i++) stick(crabB, [s * 0.32, 0.22, -0.15 + i * 0.12], [s * 0.62, 0, -0.24 + i * 0.19], 0.035, '#e04a34', 0.035, 4); }
    const crabs = [[-37, 35.8, 0.9], [-19, 35.5, 1], [-3, 35.6, 0.85], [14, 36, 1], [36, 36, 0.95], [-20, 14.5, 0.9], [24, 13.3, 0.9], [14, 13.6, 1], [-36, 11.5, 0.9]], crabM = new THREE.InstancedMesh(crabB.geometry(), lam(), crabs.length); crabM.frustumCulled = false; scene.add(crabM);

    // 往上冒的泡泡
    const H = M.OBST.filter(o => o.type === 'house').map(o => [o.x + 1.53, 2.7, o.z - 0.7]), SPOUT = [0, 1.3, 25];
    const VENT = [[-8, 1.5, 4], SPOUT, [3.5, 1.5, -4.5], [13, 1.2, 6], ...H, SPOUT, [-16.5, 3.3, 4.5], [17, 4.3, -16.6], [2, 2, -14.4], SPOUT, [24, 2.2, -8], [33, 1.2, 8], [31, 2, -5], [-43.8, 0, 9], [43.8, 0, 8], [31.5, 1.6, 23.5], [-36, 1.5, -14.5]], NB = 120;
    const bub = [...Array(NB)].map((_, i) => ({ v: VENT[i % VENT.length], p: rnd() * 14, s: 0.08 + rnd() * 0.16, w: rnd() * 6, k: 1.1 + rnd() * 0.8 })), bubM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), Models.bubbleMat(), NB); bubM.frustumCulled = false; scene.add(bubM);

    const o = new THREE.Object3D();
    function tick(t) {
      T.value = t; aim(); for (const f of moving) f(t);
      let n = 0;
      fish.forEach((f, i) => {
        const a = t * f.v + f.p, x = Math.cos(a) * f.rx, z = Math.sin(a) * f.rz, s = Math.sign(f.v); if (!seen(f.x + x, f.y, f.z + z, 1)) return;
        o.position.set(f.x + x, f.y + Math.sin(a * 3 + f.p) * 0.25, f.z + z); o.rotation.set(0, Math.atan2(-Math.sin(a) * f.rx * s, Math.cos(a) * f.rz * s) + Math.sin(t * 9 + i) * 0.16, 0); o.scale.setScalar(f.s); o.updateMatrix(); fishM.setColorAt(n, f.c); fishM.setMatrixAt(n++, o.matrix);
      });
      fishM.count = n; fishM.instanceColor.needsUpdate = true; n = 0;
      crabs.forEach(([x, z, s], i) => { if (!seen(x, 0.5, z, 4)) return; o.position.set(x + Math.sin(t * 0.5 + i * 2) * 2.4, Math.abs(Math.sin(t * 9 + i)) * 0.05, z); o.rotation.set(0, 0, Math.sin(t * 9 + i) * 0.05); o.scale.setScalar(s); o.updateMatrix(); crabM.setMatrixAt(n++, o.matrix); }); crabM.count = n; n = 0;
      bub.forEach((q, i) => { const y = (t * q.k + q.p) % 14, s = q.s * Math.min(1, y * 2) * Math.min(1, (14 - y)); if (!seen(q.v[0], q.v[1] + y, q.v[2], 1.5)) return; o.position.set(q.v[0] + Math.sin(t * 2 + q.w) * 0.16 + Math.sin(q.w * 5) * 0.4, q.v[1] + y, q.v[2] + Math.cos(q.w * 3) * 0.3); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); bubM.setMatrixAt(n++, o.matrix); }); bubM.count = n;
      fishM.instanceMatrix.needsUpdate = crabM.instanceMatrix.needsUpdate = bubM.instanceMatrix.needsUpdate = true;
    }
    tick(0);
    return { root: scene, tick, sky: '#2f9ed6', fog: ['#2f9ed6', 30, 74], hemi: ['#d2eeff', '#b0a8b8', 1.7], sun: ['#fff1dc', 2.45] };
  };
})();
