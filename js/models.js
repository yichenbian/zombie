// 用基本形状拼出角色。整个人合并成一个网格，手脚用“骨头”转动，50 个人平板上也跑得动。
(function () {
  const V = THREE.Vector3;
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();

  // 把很多小形状合并成一个网格；color 可以是单色，也可以是 [下, 上] 渐变
  class Batch {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, glow = 1) {
      const s = Array.isArray(scale) ? scale : [scale, scale, scale];
      const m = new THREE.Matrix4().compose(new V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V(...s));
      const nm = new THREE.Matrix3().getNormalMatrix(m);
      const P = geo.attributes.position, N = geo.attributes.normal, base = this.p.length / 3, v = new V();
      geo.computeBoundingBox();
      const y0 = geo.boundingBox.min.y, dy = geo.boundingBox.max.y - y0 || 1;
      const two = Array.isArray(color);
      tmpC.set(two ? color[0] : color); if (two) tmpC2.set(color[1]);
      const c = new THREE.Color();
      for (let k = 0; k < P.count; k++) {
        c.copy(tmpC); if (two) c.lerp(tmpC2, (P.getY(k) - y0) / dy);
        this.c.push(c.r * glow, c.g * glow, c.b * glow);
        v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      }
      if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.getX(k));
      else for (let k = 0; k < P.count; k++) this.i.push(base + k);
      return this;
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setIndex(this.i);
      return g;
    }
  }

  // 大地图用：按位置把东西分到一格一格里，每格一个网格，镜头外面的格子就不用画。add 的用法和 Batch 一样
  class ZoneBatch {
    constructor(size = 22) { this.size = size; this.cells = new Map(); }
    add(geo, color, pos = [0, 0, 0], ...rest) {
      const k = Math.floor(pos[0] / this.size) + ',' + Math.floor(pos[2] / this.size);
      if (!this.cells.has(k)) this.cells.set(k, new Batch());
      this.cells.get(k).add(geo, color, pos, ...rest);
      return this;
    }
    meshes(mat, cast = true, receive = true) {
      const g = new THREE.Group();
      for (const b of this.cells.values()) { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; g.add(m); }
      return g;
    }
  }

  // 圆角方块
  const rcache = {};
  function rbox(w, h, d, r = 0.05, seg = 5) {
    const key = [w, h, d, r, seg].join();
    if (rcache[key]) return rcache[key];
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), P = g.attributes.position, N = g.attributes.normal, a = new V(), b = new V();
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i);
      // 把中间的分段挤到边角，圆角才够圆
      for (const [ax, l] of [['x', w], ['y', h], ['z', d]]) {
        const t = a[ax] / (l / 2), s = Math.sign(t), u = Math.abs(t);
        a[ax] = s * (u > 0.99 ? l / 2 : seg < 5 ? l / 2 - r : u > 0.5 ? l / 2 - r * 0.45 : u * (l / 2 - r) * 2);
      }
      b.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, a.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, a.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, a.z)));
      a.sub(b).normalize();
      N.setXYZ(i, a.x, a.y, a.z);
      P.setXYZ(i, b.x + a.x * r, b.y + a.y * r, b.z + a.z * r);
    }
    return (rcache[key] = g);
  }
  const G = {
    sph: new THREE.SphereGeometry(1, 20, 14),
    sphS: new THREE.SphereGeometry(1, 10, 8),
    cap: new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, Math.PI * 0.53),
    cone: new THREE.ConeGeometry(1, 1, 9),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
    taper: new THREE.CylinderGeometry(0.72, 1, 1, 18),
    skirt: new THREE.CylinderGeometry(0.7, 1, 1, 18),
    ring: new THREE.TorusGeometry(1, 0.2, 8, 22),
    band: new THREE.TorusGeometry(1, 0.07, 8, 28),
    tuft: new THREE.LatheGeometry([[0, -0.35], [0.36, -0.22], [0.5, 0], [0.42, 0.24], [0.24, 0.48], [0.08, 0.64], [0, 0.67]].map(p => new THREE.Vector2(...p)), 10),
    limb: new THREE.CapsuleGeometry(1, 2, 5, 12)
  };
  // 小朋友和僵尸人多，用面少一点的形状，看着一样圆。LITE[1] 平时用，LITE[0] 给远处的、挤在后排的人和描边用
  const TUFT = [[0, -0.35], [0.46, -0.14], [0.46, 0.18], [0.24, 0.48], [0, 0.67]].map(p => new THREE.Vector2(...p));
  const lite = (ball, cap, round, side, tuft) => ({ big: new THREE.SphereGeometry(1, ...ball[0]), mid: new THREE.SphereGeometry(1, ...ball[1]), tiny: new THREE.SphereGeometry(1, ...ball[2]), of: new Map([
    [G.cap, new THREE.SphereGeometry(1, ...cap, 0, 6.2832, 0, Math.PI * 0.53)], [G.cone, new THREE.ConeGeometry(1, 1, side - 3)], [G.cyl, new THREE.CylinderGeometry(1, 1, 1, side)],
    [G.taper, new THREE.CylinderGeometry(0.72, 1, 1, round)], [G.skirt, new THREE.CylinderGeometry(0.7, 1, 1, round)], [G.ring, new THREE.TorusGeometry(1, 0.2, 3, round - 1)],
    [G.tuft, new THREE.LatheGeometry(tuft, side - 2)], [G.limb, new THREE.CapsuleGeometry(1, 2, side > 7 ? 2 : 1, side - 2)]
  ]) });
  const LITE = [lite([[11, 7], [6, 4], [5, 3]], [11, 5], 8, 7, [TUFT[0], TUFT[1], TUFT[2], TUFT[4]]), lite([[15, 9], [9, 6], [6, 4]], [16, 7], 12, 8, TUFT)];

  // 拼一个人：每个点记住自己跟着哪根骨头动。kind 1 = 不受光照（翅膀），2 = 枪上的能量球
  class Fig extends Batch {
    constructor(level) { super(); this.level = level; this.bone = 0; this.kind = 0; this.si = []; this.sw = []; }
    on(bone, kind = 0) { this.bone = bone; this.kind = kind; return this; }
    // rough：看不清的小地方，用最省的形状
    add(geo, color, pos, rot, scale = 1, glow, rough) {
      const r = Math.max(...[].concat(scale)), ball = geo === G.sph || geo === G.sphS, k = LITE[this.level];
      if (!k) { if (ball) geo = r > 0.3 ? G.sph : r > 0.12 ? LITE[1].big : G.sphS; } else geo = ball ? (rough ? k.tiny : r > 0.3 ? k.big : r > 0.1 ? k.mid : k.tiny) : k.of.get(geo) || geo;
      super.add(geo, color, pos, rot, scale, glow);
      for (let k = this.si.length / 4; k < this.p.length / 3; k++) { this.si.push(this.bone, 0, 0, 0); this.sw.push(1, this.kind > 0 ? 1 : 0, this.kind > 1 ? 1 : 0, 0); }
      return this;
    }
    geometry() {
      const g = super.geometry();
      g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(this.sw, 4));
      return g;
    }
  }
  // 每个点只跟一根骨头，所以把 three.js 里“四根骨头混合”的那几行换成简单的
  Object.assign(THREE.ShaderChunk, {
    skinbase_vertex: '#ifdef USE_SKINNING\n mat4 boneM = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;\n#endif',
    skinnormal_vertex: '#ifdef USE_SKINNING\n objectNormal = mat3(boneM) * objectNormal;\n#endif',
    skinning_vertex: '#ifdef USE_SKINNING\n transformed = (boneM * vec4(transformed, 1.0)).xyz;\n#endif'
  });

  // 边缘发光的材质：玩家蓝色，僵尸绿色，小朋友暖白
  const gem = { value: new THREE.Color('#ffd22e') };   // 枪上能量球的颜色，换枪时大家一起变
  function rimMat(hex, power, person) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    const u = { rim: { value: new THREE.Color(hex) }, rimK: { value: power }, gem };
    m.userData = u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      if (person) s.vertexShader = 'varying vec2 vKind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKind = skinWeight.yz;');
      s.fragmentShader = 'uniform vec3 rim; uniform float rimK; uniform vec3 gem; varying vec2 vKind;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        'float rf = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);\n outgoingLight += rim * rf * rimK;' + (person ? ' outgoingLight = mix(outgoingLight, diffuseColor.rgb * mix(vec3(1.0), gem, vKind.y), vKind.x);' : '') + '\n#include <opaque_fragment>');
      if (!person) s.fragmentShader = s.fragmentShader.replace(' varying vec2 vKind;', '');
    };
    m.customProgramCacheKey = () => 'rim' + !!person;
    return m;
  }
  function hullMat(hex, w) {
    const m = new THREE.MeshBasicMaterial({ color: hex, side: THREE.BackSide });
    m.onBeforeCompile = s => { s.uniforms.hullW = { value: w }; s.vertexShader = 'uniform float hullW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * hullW;')
      // 描边往后推一点，只留最外面一圈，不会画到脸上
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 back = projectionMatrix * (mvPosition + vec4(0.0, 0.0, -0.8, 0.0)); gl_Position.z = back.z / back.w * gl_Position.w;'); };
    m.customProgramCacheKey = () => 'hull';
    return m;
  }

  // 泡泡：边上亮、中间透明，左上角一小点高光（给一次画很多个的 InstancedMesh 用）
  function bubbleMat() {
    const m = new THREE.MeshBasicMaterial({ color: '#e2fbff', transparent: true, depthWrite: false });
    m.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vN2; varying vec3 vP2;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vN2 = normalize(normalMatrix * mat3(instanceMatrix) * normal); vP2 = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vN2; varying vec3 vP2;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        'vec3 hn = normalize(vN2); float he = 1.0 - max(0.0, dot(hn, normalize(-vP2))); float hs = smoothstep(0.975, 0.99, dot(hn, normalize(vec3(-0.62, 0.5, 0.6))));\n diffuseColor.a = 0.08 + 0.85 * pow(he, 2.4) + hs * 0.6;\n#include <opaque_fragment>');
    };
    return m;
  }

  const SKIN = ['#ffd9b8', '#ffd2ad', '#f3bd92', '#c98d62'];
  // 14 个小朋友 + 1 个最早的僵尸
  const LOOKS = [
    { hair: 'pony', h: '#5a3524', bag: '#ff8fb0', b: '#27406e', skirt: 1, s: 0 },
    { hair: 'short', h: '#4a2c1e', bag: '#4a9bea', b: '#27406e', s: 1 },
    { hair: 'twin', h: '#a8622f', bag: '#ff9cc0', b: '#34508a', skirt: 1, s: 0 },
    { hair: 'spiky', h: '#3a241b', bag: '#5fb95a', b: '#33415f', s: 2 },
    { hair: 'cap', h: '#4a2c1e', bag: '#3f86e0', b: '#2b3d66', s: 0 },
    { hair: 'pony', h: '#3b251d', bag: '#a583e0', b: '#27406e', skirt: 1, s: 1 },
    { hair: 'bob', h: '#6b3b22', bag: '#ffb545', b: '#8a3550', skirt: 1, s: 0 },
    { hair: 'short', h: '#7a4a2a', bag: '#4169cf', b: '#27406e', s: 0 },
    { hair: 'spiky', h: '#2c1c18', bag: '#ef6a4c', b: '#3d4a63', s: 3 },
    { hair: 'twin', h: '#33201a', bag: '#6fc7d8', b: '#27406e', skirt: 1, s: 3 },
    { hair: 'cap', h: '#6b3b22', bag: '#ef6a4c', b: '#33415f', s: 2, cap: '#e2553f' },
    { hair: 'bob', h: '#2f1f1b', bag: '#ff8fb0', b: '#34508a', skirt: 1, s: 1 },
    { hair: 'short', h: '#a8622f', bag: '#5fb95a', b: '#2b3d66', s: 1 },
    { hair: 'pony', h: '#c98a3e', bag: '#ffb545', b: '#27406e', skirt: 1, s: 0 },
    { hair: 'spiky', h: '#4a3a2a', bag: '#777777', b: '#4a4038', s: 0 }
  ];
  // 从外面来的僵尸，被你碰到也会变成小朋友
  for (const [i, c] of [[3, '#3fae9b'], [5, '#ff7d9c'], [7, '#ffb545'], [2, '#6db7ff'], [10, '#5fb95a'], [6, '#a583e0'], [12, '#ef6a4c'], [0, '#6db7ff'], [1, '#ffb545'], [11, '#5fb95a'], [8, '#3fae9b']]) LOOKS.push(Object.assign({}, LOOKS[i], { bag: c, s: (LOOKS[i].s + 1) % 4 }));
  // 人再多一些：换头发、书包、裤子和上衣的颜色，尽量不撞脸
  const HAIRC = ['#5a3524', '#2c1c18', '#a8622f', '#3a241b', '#c98a3e', '#6b3b22', '#33201a', '#7a4a2a'], BAGC = ['#ff8fb0', '#4a9bea', '#ffb545', '#5fb95a', '#a583e0', '#ef6a4c', '#3fae9b'], TOPC = ['#ffe9a8', '#cfe8ff', '#ffd3df', '#d5f2cf', '#e6dbff'];
  for (let i = 0; LOOKS.length < 52; i++) {
    const hair = ['short', 'pony', 'spiky', 'twin', 'cap', 'bob'][i % 6];
    LOOKS.push({ hair, h: HAIRC[i * 3 % 8], bag: BAGC[i * 2 % 7], b: ['#27406e', '#33415f', '#8a3550', '#2f6b5c'][i * 5 % 4], skirt: i % 2, s: (i * 3 + 1) % 4, t: TOPC[i % 5], cap: BAGC[i * 2 % 7] });
  }
  const HERO = { hair: 'spiky', h: '#6b3a20', bag: '#2f62c4', b: '#24427f', s: 0, hero: true, c: { shirt: '#2f6fd8', dark: '#2355b4', cuff: '#24427f', band: '#1f3e86', rim: '#2a56b0', lens: ['#49b7ff', '#c4f1ff'] } };
  const GIRL = { hair: 'twin', h: '#8a4a22', bag: '#ff5f9e', b: '#a83a7c', skirt: 1, s: 0, hero: true, girl: true, c: { shirt: '#ff86b6', dark: '#d9508a', cuff: '#a83a7c', band: '#a8326c', rim: '#d9488a', lens: ['#ff9ad0', '#ffeaf5'] } };   // 两个人玩时的女孩

  function hairInto(b, L, col, dark) {
    const c2 = [dark, col];
    if (L.hair === 'cap') {
      const cc = L.cap || '#2f63b8';
      b.add(G.cap, c2, [0, 0.42, -0.05], [-0.55, 0, 0], [0.55, 0.54, 0.54]);
      b.add(G.cap, ['#f4f6fb', '#ffffff'], [0, 0.56, -0.02], [-0.18, 0, 0], [0.575, 0.5, 0.575]);
      b.add(G.sph, cc, [0, 0.6, 0.42], [0.18, 0, 0], [0.42, 0.045, 0.4]);
      b.add(G.ring, cc, [0, 0.57, -0.02], [1.39, 0, 0], [0.55, 0.56, 0.3]);
      b.add(G.sphS, cc, [0, 1.06, -0.1], [0, 0, 0], 0.06);
      return;
    }
    b.add(G.cap, c2, [0, 0.45, -0.04], [-0.5, 0, 0], [0.56, 0.57, 0.56]);
    // 刘海
    const bangs = L.hair === 'bob' ? 7 : 5;
    for (let i = 0; i < bangs; i++) {
      const a = (i / (bangs - 1) - 0.5) * 1.75;
      b.add(G.sphS, col, [Math.sin(a) * 0.46, 0.72 - Math.abs(a) * 0.09, Math.cos(a) * 0.43], [0.35, a, (i % 2 ? 0.35 : -0.35)], [0.15, 0.2, 0.09]);
    }
    if (L.hair === 'spiky' || L.hair === 'short') {
      const n = L.hair === 'spiky' ? 11 : 8, len = L.hair === 'spiky' ? 0.44 : 0.3;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, t = 0.25 + (i / n) * 1.05;
        const d = new V(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t) * 0.8 - 0.25).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().add(new V(0.25, 0.15, 0)).normalize());
        const e = new THREE.Euler().setFromQuaternion(q);
        b.add(G.tuft, c2, [d.x * 0.55, 0.45 + d.y * 0.55, d.z * 0.55 - 0.02], [e.x, e.y, e.z], [0.44, len, 0.36]);
      }
    }
    const tail = (x, z, lean) => {
      b.add(G.ring, L.bag, [x * 0.92, 0.66, z * 0.92], [1.2, 0, lean], [0.09, 0.09, 0.12]);
      b.add(G.sph, c2, [x * 1.2, 0.56, z * 1.2], [0.3, 0, lean], [0.16, 0.24, 0.17]);
      b.add(G.sph, c2, [x * 1.38, 0.34, z * 1.34], [0.2, 0, lean * 1.2], [0.12, 0.22, 0.13]);
      b.add(G.cone, dark, [x * 1.46, 0.14, z * 1.36], [Math.PI, 0, 0], [0.09, 0.2, 0.09]);
    };
    if (L.hair === 'pony') tail(0.12, -0.55, 0.15);
    if (L.hair === 'twin') { tail(0.5, -0.22, 0.5); tail(-0.5, -0.22, -0.5); }
    if (L.hair === 'bob') {
      for (const s of [-1, 1]) b.add(G.sph, c2, [s * 0.46, 0.26, -0.06], [0, 0, s * 0.12], [0.14, 0.33, 0.3]);
      b.add(G.sph, c2, [0, 0.24, -0.38], [0, 0, 0], [0.42, 0.33, 0.2]);
    }
  }

  // 骨头：0 身体 1 头 2 左手 3 右手 4 左腿 5 右腿 6 左翅膀 7 右翅膀。原点：头在脖子，手在肩膀，腿在胯部，方便转动
  function buildGeo(L, undead, level) {
    const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
    const skin = undead ? '#7fb24a' : SKIN[L.s], skinD = undead ? '#5a8a37' : mix(skin, '#e08a62', 0.35);
    const hair = undead ? mix(L.h, '#33402a', 0.5) : L.h, hairD = mix(hair, '#140c08', 0.45);
    const shirt = undead ? '#8d8c86' : L.hero ? L.c.shirt : L.t || '#fbfbf7', shirtD = undead ? '#63635d' : L.hero ? L.c.dark : L.t ? mix(L.t, '#8a93b8', 0.3) : '#dfe3ee';
    const pants = undead ? mix(L.b, '#3b352c', 0.6) : L.b;
    const shoe = undead ? '#3c332b' : L.hero ? '#ffffff' : '#7a4632';
    // level：2 最圆，1 平时，0 最省
    const box = (w, h, d, r) => rbox(w, h, d, r, [1, 3, 5][level]), b = new Fig(level);

    const h = b.on(1);
    h.add(G.sph, [skinD, skin], [0, 0.42, 0], [0, 0, 0], [0.52, 0.48, 0.5]);
    for (const s of [-1, 1]) {
      h.add(G.sphS, skin, [s * 0.52, 0.4, 0], [0, 0, 0], [0.08, 0.11, 0.08]);
      const x = s * 0.19;
      if (undead) {
        h.add(G.sph, '#3f5f26', [x, 0.42, 0.435], [0, s * 0.35, 0], [0.145, 0.15, 0.07]);
        h.add(G.sph, '#fff04a', [x, 0.42, 0.46], [0, s * 0.35, 0], [0.105, 0.11, 0.07], 1.9);
        h.add(G.sphS, '#4a3a08', [x + 0.01, 0.41, 0.53], [0, 0, 0], [0.03, 0.035, 0.02]);
      } else {
        h.add(G.sph, '#33201a', [x, 0.41, 0.455], [0, s * 0.38, 0], [0.068, 0.105, 0.045]);
        h.add(G.sphS, '#ffffff', [x + 0.022, 0.455, 0.497], [0, 0, 0], [0.026, 0.032, 0.012], 1.4);
        h.add(G.sphS, '#ff9f8f', [s * 0.33, 0.29, 0.385], [0, s * 0.7, 0], [0.075, 0.045, 0.03]);
        h.add(G.sphS, hairD, [x, 0.575, 0.445], [0.2, s * 0.35, s * -0.15], [0.075, 0.018, 0.025]);
      }
    }
    if (undead) {
      h.add(G.sph, '#33201f', [0, 0.2, 0.44], [-0.3, 0, 0.08], [0.13, 0.075, 0.05]);
      h.add(G.sphS, '#f6f0cf', [-0.05, 0.245, 0.475], [0, 0, 0], [0.026, 0.03, 0.02]);
      h.add(G.sphS, '#f6f0cf', [0.06, 0.165, 0.465], [0, 0, 0], [0.026, 0.03, 0.02]);
      h.add(G.sphS, '#5f9136', [0.36, 0.55, 0.32], [0, 0.8, 0], [0.09, 0.07, 0.03]);
      h.add(G.sphS, '#5f9136', [-0.34, 0.24, 0.35], [0, -0.7, 0], [0.07, 0.05, 0.03]);
    } else {
      h.add(G.sph, '#a63a35', [0, 0.215, 0.452], [-0.3, 0, 0], [0.085, 0.055, 0.03]);
      h.add(G.sphS, skinD, [0, 0.32, 0.5], [0, 0, 0], [0.035, 0.028, 0.03]);
    }
    hairInto(h, L, hair, hairD);
    if (L.hero && !undead) {
      h.add(G.band, L.c.band, [0, 0.66, -0.02], [1.34, 0, 0], [0.55, 0.54, 0.9]);
      for (const s of [-1, 1]) {
        h.add(G.sph, L.c.rim, [s * 0.19, 0.73, 0.45], [-0.45, s * 0.38, 0], [0.19, 0.145, 0.08]);
        h.add(G.sph, L.c.lens, [s * 0.19, 0.735, 0.485], [-0.45, s * 0.38, 0], [0.145, 0.105, 0.07], 1.15);
      }
    }

    const t = b.on(0);
    t.add(G.taper, [shirtD, shirt], [0, 0.3, 0], [0, 0, 0], [0.3, 0.46, 0.24]);
    t.add(G.sph, shirt, [0, 0.5, 0], [0, 0, 0], [0.23, 0.12, 0.19]);
    t.add(G.cyl, skinD, [0, 0.6, 0], [0, 0, 0], [0.1, 0.12, 0.1]);
    if (L.skirt) t.add(G.skirt, [mix(pants, '#000000', 0.25), pants], [0, 0.03, 0], [0, 0, 0], [0.38, 0.28, 0.32]);
    else t.add(G.sph, pants, [0, 0.05, 0], [0, 0, 0], [0.31, 0.17, 0.25]);
    if (undead) {
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; t.add(G.cone, shirtD, [Math.sin(a) * 0.29, 0.06, Math.cos(a) * 0.235], [Math.PI, 0, 0], [0.09, 0.13 + (i % 3) * 0.05, 0.05]); }
      t.add(G.sphS, '#6b9a3c', [0.1, 0.32, 0.23], [0, 0, 0.5], [0.05, 0.09, 0.03]);
    } else {
      t.add(box(0.46, 0.5, 0.24, 0.1), [mix(L.bag, '#000022', 0.3), L.bag], [0, 0.32, -0.33]);
      t.add(box(0.32, 0.2, 0.1, 0.05), mix(L.bag, '#ffffff', 0.25), [0, 0.22, -0.46]);
      for (const s of [-1, 1]) t.add(G.ring, mix(L.bag, '#000022', 0.2), [s * 0.17, 0.35, 0.02], [0, 1.57, 0], [0.24, 0.23, 0.17]);
      if (L.hero) {
        t.add(G.sph, '#ffd23c', [0, 0.35, 0.225], [0, 0, 0], [0.095, 0.095, 0.03]);
        t.add(G.cone, '#ffffff', [0, 0.36, 0.25], [0, 0, 0], [0.05, 0.1, 0.02]);
      } else t.add(G.cone, L.bag, [0, 0.4, 0.215], [Math.PI, 0, 0], [0.06, 0.13, 0.03]);
    }

    for (const bone of [2, 3]) {
      const a = b.on(bone);
      a.add(G.limb, [skinD, skin], [0, -0.2, 0], [0, 0, 0], [0.068, 0.085, 0.068]);
      a.add(G.taper, [shirtD, shirt], [0, -0.07, 0], [0, 0, 0], [0.115, 0.2, 0.115]);
      a.add(G.sphS, shirt, [0, 0.01, 0], [0, 0, 0], 0.095);
      a.add(G.sph, skin, [0, -0.39, 0], [0, 0, 0], 0.095);
      if (undead) for (let i = -1; i < 2; i++) a.add(G.limb, skinD, [i * 0.055, -0.49, 0], [0, 0, i * 0.3], [0.024, 0.03, 0.024]);
      else if (L.hero) a.add(G.cyl, L.c.cuff, [0, -0.31, 0], [0, 0, 0], [0.085, 0.07, 0.085]);
    }
    for (const bone of [4, 5]) {
      const l = b.on(bone);
      l.add(G.limb, [skinD, skin], [0, -0.22, 0], [0, 0, 0], [0.082, 0.1, 0.082]);
      if (!L.skirt) l.add(G.taper, pants, [0, -0.08, 0], [0, 0, 0], [0.145, 0.24, 0.145]);
      if (undead && !L.skirt) l.add(G.taper, pants, [0, -0.24, 0], [0, 0, 0], [0.12, 0.26, 0.12]);
      if (!undead) l.add(G.cyl, '#ffffff', [0, -0.36, 0], [0, 0, 0], [0.09, 0.1, 0.09]);
      l.add(G.sph, shoe, [0, -0.46, 0.05], [0, 0, 0], [0.125, 0.09, 0.19]);
      l.add(G.sph, L.hero && !undead ? L.c.shirt : mix(shoe, '#000000', 0.4), [0, -0.5, 0.05], [0, 0, 0], [0.128, 0.045, 0.195], 1, true);
    }
    const plain = b.i.length;
    if (undead) return { geo: b.geometry() };

    // 玩具枪拿在右手上，背上有小翅膀。小朋友当了帮手才亮出来，所以放在最后面，平时不画这一段
    b.on(3);
    b.add(box(0.15, 0.42, 0.17, 0.05), ['#ff7a1f', '#ffb13d'], [0, -0.56, 0.05]);
    b.add(box(0.11, 0.15, 0.24, 0.04), '#2f62c4', [0, -0.42, -0.07]);
    b.add(G.cyl, '#2f62c4', [0, -0.84, 0.05], [0, 0, 0], [0.06, 0.18, 0.06]);
    b.add(G.cyl, '#ffe45a', [0, -0.95, 0.05], [0, 0, 0], [0.095, 0.06, 0.095]);
    b.on(3, 2).add(G.sph, '#ffffff', [0, -0.56, 0.17], [0, 0, 0], [0.12, 0.18, 0.12]);
    for (const s of [1, -1]) {
      b.on(s > 0 ? 6 : 7, 1);
      for (let i = 0; i < 4; i++) b.add(G.sph, ['#7fd4ff', '#ffffff'], [s * (0.24 + i * 0.13), 0.1 - i * 0.075, -0.02 * i], [0, 0, s * (0.55 - i * 0.35)], [0.3 - i * 0.03, 0.085, 0.035], 1, true);
    }
    const geo = b.geometry(), bare = new THREE.BufferGeometry();
    Object.assign(bare.attributes, geo.attributes); bare.setIndex(geo.index); bare.setDrawRange(0, plain);
    return { geo, bare };
  }

  const MAT = {
    kid: rimMat('#fff0d8', 0.35, true),
    zombie: rimMat('#9dff3a', 0.32, true),
    hero: rimMat('#6fd0ff', 0.4, true),
    zombieHull: hullMat('#8df03c', 0.045),
    heroHull: hullMat('#8fe0ff', 0.05), girl: rimMat('#ffb3d6', 0.4, true), girlHull: hullMat('#ffc2de', 0.05)
  };

  // 僵尸中招以后换的颜色：冻得发蓝、烧得发黑、电得发亮
  const FX = { ice: rimMat('#c8f2ff', 0.8, true), fire: rimMat('#ff7a1f', 0.9, true), bolt: rimMat('#fff27a', 1.3, true) };
  FX.ice.color.set('#7cc6ff'); FX.fire.color.set('#8a6452'); FX.bolt.color.set('#c9d4ff');
  const FXHULL = { ice: hullMat('#d6f6ff', 0.045), fire: hullMat('#ff8a2a', 0.045), bolt: hullMat('#ffe93b', 0.055) };
  function tint(r, fx) {
    if (r.fx === fx) return;
    r.fx = fx;
    r.body.material = FX[fx] || MAT.zombie; r.hull.material = FXHULL[fx] || MAT.zombieHull;
  }

  // 影子用几个椭圆球拼成的简单小人来投（全部人一次画完）：[骨头, 位置, 大小]
  const SHADE = [[0, [0, 0.28, -0.05], [0.35, 0.4, 0.32]], [1, [0, 0.5, -0.05], [0.6, 0.57, 0.58]], [2, [0, -0.24, 0], [0.11, 0.27, 0.11]], [3, [0, -0.24, 0], [0.11, 0.27, 0.11]], [4, [0, -0.28, 0.03], [0.13, 0.28, 0.16]], [5, [0, -0.28, 0.03], [0.13, 0.28, 0.16]], [6, [0.42, 0, 0], [0.38, 0.14, 0.06]], [7, [-0.42, 0, 0], [0.38, 0.14, 0.06]]]
    .map(([b, p, s]) => ({ b, m: new THREE.Matrix4().makeScale(...s).setPosition(...p) })), shadeM = new THREE.Matrix4();

  // 一个人 = 一个网格（僵尸和主角多一圈描边）。fine 是最圆的版本，给主角和头像用；别人有“平时”和“省”两种，用 r.far(true) 换成省的
  function rig(L, undead, fine = !!L.hero) {
    const hi = buildGeo(L, undead, fine ? 2 : 1), lo = buildGeo(L, undead, 0), root = new THREE.Group(), tilt = new THREE.Group();
    root.add(tilt); tilt.position.y = 0.58;
    const bones = [[0, 0, 0], [0, 0.6, 0.02], [0.31, 0.47, 0], [-0.31, 0.47, 0], [0.14, 0, 0], [-0.14, 0, 0], [0.1, 0.42, -0.46], [-0.1, 0.42, -0.46]].slice(0, undead ? 6 : 8).map(p => { const o = new THREE.Group(); o.position.set(...p); tilt.add(o); return o; });
    const skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), one = new THREE.Matrix4();
    const skin = (mat, g) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(skel, one); m.frustumCulled = false; root.add(m); return m; };
    const [torso, head, armL, armR, legL, legR, wingL, wingR] = bones;
    const r = { root, tilt, torso, head, armL, armR, legL, legR, wingL, wingR, body: skin(undead ? MAT.zombie : L.girl ? MAT.girl : L.hero ? MAT.hero : MAT.kid, hi.geo) };
    if (undead || L.hero) r.hull = skin(undead ? MAT.zombieHull : L.girl ? MAT.girlHull : MAT.heroHull, lo.geo);
    let now = hi, gear = undead || !!L.hero;
    const wear = () => { r.body.geometry = gear ? now.geo : now.bare; };
    r.far = on => { const g = on ? lo : hi; if (g !== now) { now = g; wear(); } };
    r.gear = on => { if (gear !== on) { gear = on; wear(); } };
    wear();
    // 把影子小人的位置写进 mesh，返回写到第几个
    r.shade = (mesh, n) => { for (const { b, m } of SHADE) if (b < 6 || L.hero) mesh.setMatrixAt(n++, shadeM.multiplyMatrices(bones[b].matrixWorld, m)); return n; };
    return r;
  }

  // 每一帧摆动作。speed 是地面速度，air 是 0~1 的飞行程度
  function pose(r, kind, t, dt, o) {
    const ph = o.phase, run = Math.min(1, o.speed / 3), k = 1 - Math.exp(-12 * dt);
    const to = (obj, ax, v) => { obj.rotation[ax] += (v - obj.rotation[ax]) * k; };
    const sw = Math.sin(ph);
    if (kind === 'zombie') {
      to(r.tilt, 'x', 0.12 + run * 0.12); r.tilt.rotation.z = Math.sin(ph) * 0.09;
      const up = o.reach ? -2.6 : -1.45;
      to(r.armL, 'x', up + Math.sin(t * 3 + 1) * 0.14); to(r.armR, 'x', up + Math.sin(t * 2.6) * 0.18);
      r.armL.rotation.z = 0.12; r.armR.rotation.z = -0.12;
      r.legL.rotation.x = sw * 0.6 * Math.max(run, 0.25); r.legR.rotation.x = -sw * 0.6 * Math.max(run, 0.25);
      r.head.rotation.z = Math.sin(t * 1.9 + ph * 0.1) * 0.13; to(r.head, 'x', o.reach ? -0.5 : -0.08);
      r.tilt.position.y = 0.58 + Math.abs(sw) * 0.04;
      return;
    }
    const air = o.air || 0;
    to(r.tilt, 'x', air * (0.35 + run * 0.65) + (1 - air) * run * 0.16);
    r.tilt.rotation.z = (1 - air) * sw * 0.05 * run;
    r.tilt.position.y = 0.58 + (1 - air) * Math.abs(Math.cos(ph)) * 0.09 * run + air * Math.sin(t * 5) * 0.05;
    const wave = o.wave ? -2.7 + Math.sin(t * 9) * 0.3 : null;
    to(r.armL, 'x', air * 0.7 + (1 - air) * -sw * 1.1 * run); r.armL.rotation.z = 0.18 + air * 0.5;
    to(r.armR, 'x', wave !== null ? wave : air * 0.7 + (1 - air) * sw * 1.1 * run); r.armR.rotation.z = -0.18 - air * 0.5;
    if (o.aim) { r.armR.rotation.x = -1.57 - (o.aimY || 0) - r.tilt.rotation.x; r.armR.rotation.z = 0; }
    to(r.legL, 'x', air * (0.35 + Math.sin(t * 7) * 0.15) + (1 - air) * sw * 1.05 * run);
    to(r.legR, 'x', air * (0.2 - Math.sin(t * 7) * 0.15) + (1 - air) * -sw * 1.05 * run);
    to(r.head, 'x', -air * run * 0.6 - (o.scared ? 0.08 : 0));
    r.head.rotation.z = Math.sin(t * 2) * 0.03;
    if (r.wingL) {
      const f = air > 0.05 ? Math.sin(t * 24) * 0.55 : Math.sin(t * 2.5) * 0.08 - 0.45;
      r.wingL.rotation.z = f; r.wingR.rotation.z = -f;
      r.wingL.rotation.y = 0.35; r.wingR.rotation.y = -0.35;
      const s = 0.75 + air * 0.6; r.wingL.scale.set(s, s, s); r.wingR.scale.set(s, s, s);
    }
  }

  // 用 3D 模型直接拍头像，界面里的头像就和游戏里一模一样
  function portraits(list) {
    const cv = document.createElement('canvas');
    const rn = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
    rn.setSize(220, 220, false);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20), out = {};
    lights(sc, false);
    for (const p of list) {
      const r = rig(p.look, p.undead, true); if (p.pal) r.gear(true);
      pose(r, p.undead ? 'zombie' : 'kid', 0.4, 1, { phase: 0.6, speed: p.fly ? 5 : p.undead ? 2 : 0, air: p.fly ? 1 : 0, aim: p.aim });
      r.root.rotation.y = p.turn; sc.add(r.root);
      if (p.full) { cam.position.set(0, 1.5, 5.9); cam.lookAt(0, 1.05, 0); } else { cam.position.set(0, 1.75, 3.2); cam.lookAt(0, 1.66, 0); }
      rn.render(sc, cam);
      out[p.name] = cv.toDataURL('image/png');
      sc.remove(r.root);
    }
    rn.dispose(); rn.forceContextLoss();
    return out;
  }

  const SUN = new THREE.Vector3(18, 34, 16);   // 太阳在哪边，合并景物时也要用
  function lights(scene, shadow) {
    const hemi = new THREE.HemisphereLight('#dfeaff', '#c9a58c', 1.75); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe9c4', 2.7);
    sun.position.copy(SUN);
    if (shadow) {
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 19, bottom: -19, near: 1, far: 90 });
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    }
    scene.add(sun, sun.target);
    sun.hemi = hemi;
    return sun;
  }

  window.Models = { Batch, ZoneBatch, G, rbox, rimMat, bubbleMat, rig, tint, pose, portraits, lights, SUN, gem: gem.value, SHADES: SHADE.length, LOOKS, HERO, GIRL, MAT };
})();
