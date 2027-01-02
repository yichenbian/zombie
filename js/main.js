// 主程序：画面、操作、界面、声音
{
  const $ = id => document.getElementById(id);
  const TEXT = {
    zh: { title: '僵尸抓人', you: '我', flyTag: '（会飞！）', zombies: '僵尸：', shoot: '打', shootKey: 'F 键', saved: '救回', popped: '打倒', how: '怎么玩', fly: '飞', flyKey: '回车 / 空格', paused: '休息一下', resume: '继续玩', restart: '重新开始', again: '再玩一次',
      help: '怎么玩', sound: '声音', pause: '暂停', lang: 'English',
      start: '一个人玩', duo: '两个人玩', duoTip: '两台设备打开同一个网址，就能一起玩', openRoom: '开一个房间', joinRoom: '我有号码', back: '返回', home: '回到开头', roomNo: '房间号码', roomTip: '小伙伴打开同一个网址，点“两个人玩”，再点“我有号码”', share: '把网址发给小伙伴', copied: '网址复制好了，发给小伙伴吧', typeNo: '输入房间号码', opening: '正在开房间…', finding: '正在找小伙伴…', found: '小伙伴来啦！', friend: '小伙伴', coming: '还没来', boy: '男孩', girl: '女孩', swap: '换一换', go2: '开始', ready: '等小伙伴准备好…',
      err_none: '没有这个房间，看看号码对不对', err_full: '这个房间已经有两个人了', err_far: '连不上小伙伴。再试一次，或者换一个网络', err_net: '连不上网，看看 Wi-Fi 再试试', err_old: '两边的游戏版本不一样，请都刷新一下网页', err_no: '这个浏览器不能两个人玩，请换 Safari 或 Chrome',
      off_lost: '小伙伴掉线了', offp_lost: '正在等小伙伴回来…', off_off: '连接断了', offp_off: '正在重新连…', off_bye: '小伙伴不玩了', offp_bye: '下次再一起玩！', alone: '我自己接着玩', winDuo: (s, k, t) => `你们一起救回了 ${s} 个小朋友，打倒了 ${k} 个僵尸！` + (t ? `有 ${t} 个帮手陪着你们！` : ''),
      r1: '按住“飞”就往上飞，帮手也跟着飞。松手慢慢落下', pals: '帮手', pal: '有帮手啦！', r2: '碰到小朋友或僵尸，就变成你的帮手！僵尸抓不到你', star: '普通枪', ice: '冰枪', bolt: '闪电枪', fire: '火枪', r3: '按“打”开枪，帮手也一起打！还能换冰、闪电、火', r4: '房顶、篮筐、树上、云上都能停，不用一直按',
      goal: '进球啦！', goal_sea: '进啦！', strike: '全部撞倒啦！', go: '出发！', horde: '僵尸大军来啦！快去救人！', perch: '站稳啦！可以松手休息', school: '学校', sea: '海底', goTo_sea: '去海底玩', goTo_school: '去学校玩', load_sea: '正在去海底…', load_school: '正在去学校…', lab: '僵尸实验室', goTo_lab: '去实验室玩', load_lab: '正在去僵尸实验室…', r4_lab: '房顶、大罐子、飞碟、南瓜上都能停。LAB 大门能进去！', fly_sea: '游', flyTag_sea: '（会游泳！）', r1_sea: '按住“游”就往上游，帮手也跟着游。松手慢慢沉下去', r4_sea: '沉船、潜水艇、鲸鱼、水母上都能停，不用一直按', win: '你赢了！', winAll: '大家都得救啦！', winText: (s, k, t) => `你救回了 ${s} 个小朋友，打倒了 ${k} 个僵尸！` + (t ? `有 ${t} 个帮手陪着你！` : '') },
    en: { title: 'Zombie Tag', you: 'You', flyTag: '(can fly!)', zombies: 'Zombies:', shoot: 'Zap', shootKey: 'F key', saved: 'Saved', popped: 'Zapped', how: 'How to play', fly: 'Fly', flyKey: 'Enter / Space', paused: 'Taking a break', resume: 'Keep playing', restart: 'Start over', again: 'Play again',
      help: 'How to play', sound: 'Sound', pause: 'Pause', lang: '中文',
      start: '1 Player', duo: '2 Players', duoTip: 'Open the same web page on two devices and play together', openRoom: 'Make a room', joinRoom: 'I have a number', back: 'Back', home: 'Main menu', roomNo: 'Room number', roomTip: 'Your friend opens the same page, taps “2 Players”, then “I have a number”', share: 'Send the link', copied: 'Link copied. Send it to your friend!', typeNo: 'Type the room number', opening: 'Making a room…', finding: 'Looking for your friend…', found: 'Your friend is here!', friend: 'Friend', coming: 'Not here yet', boy: 'Boy', girl: 'Girl', swap: 'Swap', go2: 'Play', ready: 'Waiting for your friend…',
      err_none: 'No such room. Check the number', err_full: 'That room already has two players', err_far: 'Can’t reach your friend. Try again, or use a different network', err_net: 'No internet. Check the Wi-Fi and try again', err_old: 'The two games are different versions. Please reload both pages', err_no: 'This browser can’t do 2 players. Please try Safari or Chrome',
      off_lost: 'Your friend got cut off', offp_lost: 'Waiting for them to come back…', off_off: 'Connection lost', offp_off: 'Connecting again…', off_bye: 'Your friend left', offp_bye: 'Play together again soon!', alone: 'Keep playing alone', winDuo: (s, k, t) => `Together you saved ${s} ${s === 1 ? 'kid' : 'kids'} and zapped ${k} ${k === 1 ? 'zombie' : 'zombies'}!` + (t ? ` ${t} ${t === 1 ? 'helper is' : 'helpers are'} with you!` : ''),
      r1: 'Hold Fly to go up. Your helpers fly too! Let go to float down', pals: 'Helpers:', pal: 'You got a helper!', r2: 'Touch a kid or a zombie and they become your helper! Zombies can’t get you', star: 'Star blaster', ice: 'Ice blaster', bolt: 'Lightning blaster', fire: 'Fire blaster', r3: 'Zap the zombies and your helpers zap too! Try ice, lightning and fire', r4: 'Rest on roofs, the hoop, trees and clouds. No need to hold',
      goal: 'Goal!', goal_sea: 'It’s in!', strike: 'Strike! All down!', go: 'Go!', horde: 'Zombie crowd! Save everyone!', perch: 'Nice landing! You can let go', school: 'School', sea: 'Ocean', goTo_sea: 'Go to the ocean', goTo_school: 'Go to school', load_sea: 'Diving in…', load_school: 'Off to school…', lab: 'Zombie Lab', goTo_lab: 'Go to the lab', load_lab: 'Sneaking into the lab…', r4_lab: 'Rest on roofs, big tanks, saucers and pumpkins. Walk in through the LAB gate!', fly_sea: 'Swim', flyTag_sea: '(can swim!)', r1_sea: 'Hold Swim to go up. Your helpers swim too! Let go to sink down', r4_sea: 'Rest on the shipwreck, submarine, whale and jellyfish. No need to hold', win: 'You win!', winAll: 'Everyone is saved!', winText: (s, k, t) => `You saved ${s} ${s === 1 ? 'kid' : 'kids'} and zapped ${k} ${k === 1 ? 'zombie' : 'zombies'}!` + (t ? ` ${t} ${t === 1 ? 'helper is' : 'helpers are'} with you!` : '') }
  };
  // 每张地图不一样的小地方：icon 说明牌上的图，wind 风声多高，burst 气球破了的颜色，water 在水里（泡泡往上飘、戴头盔）
  const PLACE = {
    school: { icon: 'i-cloud', wind: 700, burst: ['#ff4f6d', '#ffe23d', '#3fa9ff', '#5fce5a', '#b06bff'] },
    sea: { icon: 'i-whale', wind: 260, burst: ['#ffffff', '#bdf3ff', '#ffe45a'], water: true },
    lab: { icon: 'i-flask', wind: 480, burst: ['#ffffff', '#c8ffb0', '#d9c2ff', '#a6ff3a'] }
  };
  let lang = 'zh', muted = false, map = 'school';
  try { lang = localStorage.getItem('zt-lang') === 'en' ? 'en' : 'zh'; muted = localStorage.getItem('zt-mute') === '1'; const m = localStorage.getItem('zt-map'); if (Object.hasOwn(Sim.MAPS, m)) map = m; } catch (e) {}
  const T = k => TEXT[lang][k + '_' + map] || TEXT[lang][k];
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  function fail() { $('fail').hidden = false; $('fail').textContent = '这个浏览器打不开 3D 画面，请换 Safari 或 Chrome 试试。 This browser can’t show 3D. Please try Safari or Chrome.'; }

  let renderer;
  const M = window.Models, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pics = {};
  try {
    pics = M.portraits([
      { name: 'me', look: M.HERO, turn: 0.35 }, { name: 'girl', look: M.GIRL, turn: 0.35 }, { name: 'boyAll', look: M.HERO, turn: 0.4, full: true }, { name: 'girlAll', look: M.GIRL, turn: -0.4, full: true }, { name: 'fly', look: M.HERO, turn: 0.9, fly: true, full: true },
      { name: 'zface', look: M.LOOKS[14], undead: true, turn: 0 }, { name: 'zwalk', look: M.LOOKS[14], undead: true, turn: 0.8, full: true },
      { name: 'kid', look: M.LOOKS[0], turn: 0.3 }, { name: 'kidz', look: M.LOOKS[0], undead: true, turn: -0.3 }, { name: 'aim', look: M.HERO, turn: 0.95, full: true, aim: true }, { name: 'pal', look: M.LOOKS[0], turn: 0.5, pal: true, full: true, fly: true }
    ]);
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) { console.error(e); fail(); throw e; }

  let ratio = Math.min(devicePixelRatio || 1, 2);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;   // 每帧自己清零，这样 zombieTag.info 里连影子也算进去
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 1, 130);
  scene.matrixAutoUpdate = false;    // 场景自己不动，里面看不见的东西就不用每帧重算位置
  const sun = M.lights(scene, true);
  const sunOff = sun.position.clone();

  // 横屏时枪按钮靠近中间：走到最右边，你要停在按钮的左边。east 是那时你离画面中间多远（占半个画面的几成）
  let east = 0.4;
  function measure() { east = innerWidth > innerHeight ? THREE.MathUtils.clamp(($('guns').getBoundingClientRect().left / innerWidth * 2 - 1.1) * 0.78, 0, 0.4) : 0.4; }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    sizeMini(); measure();
  }

  // ---------- 场景：每张地图第一次去的时候才搭 ----------
  const built = {}; let world;
  function loadWorld() {
    Sim.use(map);
    if (world) world.root.visible = world.root.matrixWorldAutoUpdate = false;
    if (!built[map]) { const w = built[map] = Worlds[map](); w.toys = Toys.make(map); w.root.add(w.toys.root); scene.add(w.root); }
    world = built[map]; world.root.visible = world.root.matrixWorldAutoUpdate = true;
    scene.background = new THREE.Color(world.sky); scene.fog = new THREE.Fog(...world.fog);
    sun.hemi.color.set(world.hemi[0]); sun.hemi.groundColor.set(world.hemi[1]); sun.hemi.intensity = world.hemi[2];
    sun.color.set(world.sun[0]); sun.intensity = world.sun[1];
  }
  loadWorld();

  // ---------- 角色 ----------
  const MANY = Sim.CFG.kids + Sim.CFG.extra;   // 除了你以外一共多少人，下面各种“一次画很多个”的数量都按它算
  const view = Array.from({ length: MANY }, (_, i) => M.LOOKS[i % M.LOOKS.length]).map(L => ({ kid: M.rig(L, false), zombie: M.rig(L, true) }));
  const boy = { kid: M.rig(M.HERO, false) }, girl = { kid: M.rig(M.GIRL, false) }, rigs = [];
  let girls = [false];   // 每个玩家是不是女孩；一个人玩时是男孩
  const people = new THREE.Group(); people.matrixWorldAutoUpdate = false; scene.add(people);   // 位置由 drawChars 自己算，镜头外面的人不算
  for (const v of [...view, boy, girl]) for (const r of [v.kid, v.zombie]) if (r) { r.root.visible = false; people.add(r.root); rigs.push(r); }

  // 现在镜头里看得到 (x,y,z) 吗？r 是东西的大小。看不到的人不摆动作，也不冒烟花
  const frustum = new THREE.Frustum(), ballS = new THREE.Sphere(), viewM = new THREE.Matrix4();
  function inView(x, y, z, r = 1.6) { ballS.center.set(x, y, z); ballS.radius = r; return frustum.intersectsSphere(ballS); }

  // 子弹：一次最多几个人一起开枪 × 每颗飞 1.1 秒里能再开几枪
  const GUNNERS = Math.min(MANY, Sim.CFG.palGuns || MANY) + 1, SHOTS = GUNNERS * (Math.ceil(1.1 / Math.min(...Sim.GUNS.map(g => g.gap))) + 1);
  const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial(), SHOTS), aimAt = new THREE.Object3D();
  bolts.frustumCulled = false; scene.add(bolts);
  const GUN = { star: ['#ffe23d', '#ff9d2e'], ice: ['#7fdcff', '#2aa5ee'], bolt: ['#fff04a', '#7a5cf0'], fire: ['#ff7a1f', '#ef4a2c'] };   // [子弹, 按钮]
  for (let i = 0; i < SHOTS; i++) bolts.setColorAt(i, new THREE.Color(GUN.star[0]));

  // 冰块、火苗、闪电：都是一次画很多个，僵尸再多也不卡
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  // 大家的影子：简单小人，只在算影子的时候画，画面上不画
  const shadeM = many(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshBasicMaterial(), (MANY + 2) * M.SHADES); let shades = 0;
  shadeM.castShadow = true; shadeM.onBeforeShadow = () => { shadeM.count = shades; }; shadeM.onBeforeRender = () => { shadeM.count = 0; };
  const iceMat = M.rimMat('#ffffff', 0.9); iceMat.transparent = true; iceMat.opacity = 0.55; iceMat.depthWrite = false;
  const iceGeo = new M.Batch().add(M.rbox(1.5, 2.3, 1.6, 0.16), ['#58baf5', '#c4eeff'], [0, 1.17, 0.12]);
  for (let i = 0; i < 9; i++) { const a = i * 0.7; iceGeo.add(M.G.cone, ['#8fd8ff', '#ffffff'], [Math.sin(a) * 0.86, 0.22, 0.12 + Math.cos(a) * 0.9], [Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45], [0.2, 0.5 + (i % 3) * 0.2, 0.2]); }
  const iceM = many(iceGeo.geometry(), iceMat, view.length);
  // 火苗：下面圆、上面尖，尖儿歪一点
  const tongue = new THREE.LatheGeometry([[0, 0], [0.17, 0.06], [0.25, 0.2], [0.22, 0.38], [0.13, 0.6], [0, 1.05]].map(p => new THREE.Vector2(...p)), 7), tp = tongue.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.sin(y * 3.4) * 0.09 * y); }
  const flameGeo = new M.Batch().add(tongue, ['#fff04a', '#f01c00']).add(tongue, ['#ffd22e', '#ff5a0a'], [0.2, 0, 0.05], [0, 2, -0.25], 0.62).add(tongue, ['#ffd22e', '#ff5a0a'], [-0.18, 0, 0.05], [0, 4, 0.25], 0.55).geometry();
  const flameM = many(flameGeo, new THREE.MeshBasicMaterial({ vertexColors: true }), view.length * 7);
  // 闪电最多几段：帮手每人一条细的（≤12 段），触电的僵尸身上（≤12 段），再加你自己的大闪电
  const SEG = MANY * 24 + 240, segGeo = new THREE.BoxGeometry(1, 1, 1);
  const glowM = many(segGeo, new THREE.MeshBasicMaterial({ color: '#5b54ff', transparent: true, opacity: 0.6, depthWrite: false }), SEG);
  const coreM = many(segGeo, new THREE.MeshBasicMaterial({ color: '#fff98a', transparent: true, depthWrite: false }), SEG);
  glowM.renderOrder = 3; coreM.renderOrder = 4;   // 亮芯画在外圈光的上面
  let arcs = [];
  // 两点之间拐来拐去的一条闪电；细的不分叉
  function zigzag(a, b, amp, w, out) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.min(w > 0.09 ? 16 : 12, Math.ceil(len / (amp * 2.2))));
    let q = a;
    for (let i = 1; i <= n; i++) {
      const j = i < n ? amp : 0, t = i / n, e = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t + (Math.random() - 0.5) * 2 * j);
      out.push([q, e, w]);
      if (i < n && w > 0.09 && Math.random() < 0.3) out.push([e, e.map((v, k) => v + (b[k] - a[k]) / len * 0.5 + (Math.random() - 0.5) * 1.3), w * 0.55]);   // 小分叉
      q = e;
    }
    return out;
  }
  function drawArcs(dt) {
    let n = 0;
    for (const a of arcs) {
      a.life -= dt; a.next -= dt;
      if (a.next <= 0 && !calm) { a.next = 0.08; a.segs = null; }
      if (!a.segs) { a.segs = []; for (let i = 1; i < a.pts.length; i++) zigzag(a.pts[i - 1], a.pts[i], a.amp, a.w, a.segs); }
      for (const [p, q, w] of a.segs) {
        if (n >= SEG || a.life <= 0) break;
        const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), k = w * Math.min(1, a.life * 8);
        aimAt.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); aimAt.lookAt(q[0], q[1], q[2]);
        aimAt.scale.set(k, k, l + k * 0.5); aimAt.updateMatrix(); coreM.setMatrixAt(n, aimAt.matrix);
        aimAt.scale.set(k * 2.8, k * 2.8, l + k * 1.6); aimAt.updateMatrix(); glowM.setMatrixAt(n++, aimAt.matrix);
      }
    }
    arcs = arcs.filter(a => a.life > 0);
    coreM.count = glowM.count = n; coreM.instanceMatrix.needsUpdate = glowM.instanceMatrix.needsUpdate = true;
  }

  // 海底：小朋友头上的泡泡头盔，边上亮、中间透明
  const helmMat = M.bubbleMat();
  const helmM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), helmMat, view.length + 2), helmAt = new THREE.Matrix4().makeScale(0.8, 0.8, 0.8).setPosition(0, 0.5, 0), m4 = new THREE.Matrix4();
  helmM.frustumCulled = false; helmM.renderOrder = 2; scene.add(helmM);

  // 玩家脚下的落点光圈
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 36), new THREE.MeshBasicMaterial({ color: '#4cc4ff', transparent: true, opacity: 0.85, depthWrite: false }));
  spot.rotation.x = -Math.PI / 2; scene.add(spot);

  // 头顶上的小箭头。金色的是你：帮手多了，一眼就找得到自己。两个人玩时，小伙伴头上是蓝色或粉色的
  const marker = color => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(20, 26); g.lineTo(76, 26); g.lineTo(48, 74); g.closePath();
    g.lineWidth = 32; g.strokeStyle = '#22304f'; g.stroke(); g.lineWidth = 22; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 10; g.strokeStyle = g.fillStyle = color; g.stroke(); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return m;
  };
  const mark = marker('#ffc61f'), markF = { boy: marker('#3fa2ff'), girl: marker('#ff6fab') };

  // 变僵尸时的绿圈
  const rings = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#8dff3d', transparent: true, opacity: 0.9, depthWrite: false });
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 40, 4.4), m); t.rotation.x = Math.PI / 2; t.rotation.z = i * 2; t.position.y = 0.35 + i * 0.65; g.add(t); }
    g.visible = false; scene.add(g); return g;
  });

  // 小朋友头上的 !!
  const bang = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.font = '900 104px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#7a4b00'; g.fillStyle = '#ffe23d';
    for (const [x, r] of [[42, -0.2], [86, 0.2]]) { g.save(); g.translate(x, 66); g.rotate(r); g.strokeText('!', 0, 0); g.fillText('!', 0, 0); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bangM = many(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bang, transparent: true, depthWrite: false }), MANY); bangM.renderOrder = 5;

  // ---------- 小粒子 ----------
  const N = 800, dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), N), P = [];
  dots.frustumCulled = false; scene.add(dots);
  for (let i = 0; i < N; i++) { P.push({ life: 0, c: new THREE.Color() }); dots.setColorAt(i, P[i].c); }
  let pi = 0; const mat4 = new THREE.Matrix4(), col = new THREE.Color();
  function puff(x, y, z, color, n, o = {}) {
    if (!inView(x, y, z, 2.5)) return;
    for (let i = 0; i < n; i++) {
      const p = P[pi], a = Math.random() * 6.283, s = (o.speed || 2) * (0.4 + Math.random() * 0.6);
      Object.assign(p, { x: x + (Math.random() - 0.5) * (o.spread || 0.3), y: y + (Math.random() - 0.5) * (o.spread || 0.3), z: z + (Math.random() - 0.5) * (o.spread || 0.3), vx: Math.sin(a) * s, vy: (o.up || 1) * (0.5 + Math.random()), vz: Math.cos(a) * s, g: o.g === undefined ? 4 : o.g, life: 1, k: 1 / (o.life || 0.7), size: (o.size || 0.1) * (0.6 + Math.random() * 0.8) });
      p.c.set(Array.isArray(color) ? color[i % color.length] : color); pi = (pi + 1) % N;
    }
  }
  function drawDots(dt) {
    let n = 0;
    for (const p of P) {
      if (p.life <= 0) continue;
      p.life -= dt * p.k; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      const s = p.size * Math.max(0, Math.min(1, p.life * 2));
      dots.setColorAt(n, p.c); dots.setMatrixAt(n++, mat4.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
    }
    dots.count = n; dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true;
  }

  // ---------- 声音（全部现场合成，没有音频文件） ----------
  let ac, wind, windF, noiseBuf, palShot = 0, pinHit = 0;
  function audioOn() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(); noiseBuf = buf; s.buffer = buf; s.loop = true; f.type = 'bandpass'; windF = f; f.frequency.value = PLACE[map].wind; f.Q.value = 0.8;
        wind = ac.createGain(); wind.gain.value = 0; s.connect(f).connect(wind).connect(ac.destination); s.start();
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch (e) {}
  }
  function tone(f0, f1, len, type = 'sine', vol = 0.12, when = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.03);
  }
  // 一阵“呼——”或“咔嚓”：噪声加滤波
  function noise(f0, f1, len, vol, type = 'bandpass') {
    if (!ac || muted) return;
    const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf; f.type = type; f.Q.value = 0.7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f).connect(g).connect(ac.destination); n.start(t, Math.random() * 0.4, len + 0.02);
  }
  const SFX = {
    takeoff: () => tone(300, 900, 0.28, 'triangle', 0.14), land: () => tone(210, 90, 0.12, 'sine', 0.16), perch: () => { tone(520, 520, 0.1, 'triangle', 0.12); tone(780, 780, 0.16, 'triangle', 0.12, 0.09); },
    shoot: e => {
      if (e.pal) {   // 帮手的枪声小一点，也别全挤在一起
        if (!ac || ac.currentTime - palShot < 0.06) return;
        palShot = ac.currentTime; tone(e.how === 'ice' ? 1900 : e.how === 'bolt' ? 1400 : e.how === 'fire' ? 500 : 1300, e.how === 'ice' ? 2500 : 380, 0.08, 'triangle', 0.03); return;
      }
      if (e.how === 'ice') { tone(1500, 2300, 0.12, 'triangle', 0.07); tone(2100, 1500, 0.14, 'sine', 0.05, 0.05); }
      else if (e.how === 'bolt') { noise(5200, 700, 0.3, 0.16, 'highpass'); tone(1700, 90, 0.22, 'sawtooth', 0.05); }
      else if (e.how === 'fire') noise(420, 1500, 0.3, 0.24);
      else tone(1100, 320, 0.13, 'square', 0.045);
    },
    hit: e => { if (e.how === 'ice') [1800, 2400, 3000].forEach((f, i) => tone(f, f, 0.09, 'sine', 0.05, i * 0.04)); else if (e.how === 'fire') noise(300, 900, 0.5, 0.2); },
    join: () => [660, 990].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.12, i * 0.08)),
    pick: () => { tone(600, 900, 0.09, 'triangle', 0.12); },
    pop: e => { if (e.how === 'ice') { noise(3500, 6000, 0.22, 0.2, 'highpass'); tone(2600, 1500, 0.15, 'triangle', 0.07); } tone(260, 700, 0.12, 'triangle', 0.13); tone(900, 1300, 0.12, 'sine', 0.08, 0.1); },
    cure: () => [523, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.13, i * 0.08)),
    tag: () => { tone(620, 200, 0.4, 'triangle', 0.1); tone(140, 80, 0.7, 'sawtooth', 0.045, 0.3); },
    kick: () => tone(240, 110, 0.09, 'sine', 0.2),
    bounce: () => { tone(170, 760, 0.32, 'sine', 0.2); tone(340, 1100, 0.26, 'triangle', 0.06, 0.03); },
    burst: () => { noise(2600, 500, 0.09, 0.3); tone(700, 1250, 0.1, 'triangle', 0.1, 0.04); },
    knock: () => { if (!ac || ac.currentTime - pinHit < 0.05) return; pinHit = ac.currentTime; tone(620 + Math.random() * 260, 300, 0.07, 'triangle', 0.16); },
    goal: e => { if (e.c) [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.15, i * 0.09)); },
    strike: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.15, 0.2 + i * 0.08)),
    beep: () => tone(520, 520, 0.14, 'triangle', 0.15), go: () => tone(780, 1040, 0.35, 'triangle', 0.17),
    horde: () => [0, 0.22, 0.44].forEach(w => tone(150, 110, 0.2, 'sawtooth', 0.07, w)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.15, i * 0.13))
  };

  // ---------- 操作 ----------
  const keys = {}, touch = { x: 0, z: 0, id: null, fly: null, shoot: null };
  const WALK = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowLeft: 'a', ArrowRight: 'd', ArrowDown: 's', ArrowUp: 'w' };
  const FLY = { Enter: 1, NumpadEnter: 1, Space: 1 }, SHOOT = { KeyF: 1, KeyJ: 1 };
  let state = 'menu', gun = 0;
  const GUNKEY = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }, gunBs = [...document.querySelectorAll('#guns button')];
  function pick(i, sound) {
    gun = i; const id = Sim.GUNS[i].id;
    gunBs.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    $('shoot').style.setProperty('--g', GUN[id][1]); $('shootIcon').setAttribute('href', '#i-' + id); M.gem.set(GUN[id][0]);
    if (sound) SFX.pick();
  }
  gunBs.forEach((b, i) => { b.style.setProperty('--g', GUN[Sim.GUNS[i].id][1]); b.addEventListener('pointerdown', e => { e.preventDefault(); touchMode(e.pointerType !== 'mouse'); pick(i, true); }); });
  pick(0);
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((WALK[e.code] || FLY[e.code] || SHOOT[e.code]) && (state === 'play' || state === 'count')) { e.preventDefault(); keys[e.code] = true; touchMode(false); }
    if (e.repeat) return;
    if (e.code in GUNKEY && (state === 'play' || state === 'count')) pick(GUNKEY[e.code], true);
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause') resume(); }
    if (duo === null && typing && /^[0-9]$|^Backspace$/.test(e.key)) digit(e.key === 'Backspace' ? '' : e.key);
  });
  addEventListener('keyup', e => { delete keys[e.code]; });
  function release() {
    for (const k in keys) delete keys[k];
    touch.id = touch.fly = touch.shoot = null; touch.x = touch.z = 0; pad.style.transform = knob.style.transform = '';
  }
  const pad = $('pad'), knob = $('knob'), stick = $('stick'), flyB = $('fly');
  function touchMode(on) {
    if (document.body.classList.contains('touch') === on) return;
    document.body.classList.toggle('touch', on); measure();
    pad.querySelectorAll('i').forEach((k, i) => { k.textContent = '▲◀▼▶'[i]; });
  }
  let cx = 0, cy = 0, R = 1;
  function moveStick(e) {
    let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R; const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * R * 0.72}px,${y * R * 0.72}px)`;
    // 小朋友手指不准：稍微一推就全速，中间留一点死区
    const d = Math.min(1, l), s = d < 0.16 ? 0 : Math.min(1, d / 0.55) / (d || 1);
    touch.x = x * s; touch.z = y * s;
    const m = Math.hypot(touch.x, touch.z); if (m > 1) { touch.x /= m; touch.z /= m; }
  }
  stick.addEventListener('pointerdown', e => {
    if (touch.id !== null) return;
    e.preventDefault(); touchMode(e.pointerType !== 'mouse'); touch.id = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (err) {}
    pad.style.transform = '';
    const b = pad.getBoundingClientRect(); R = b.width / 2; cx = b.left + R; cy = b.top + R;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > R * 1.1) { pad.style.transform = `translate(${e.clientX - cx}px,${e.clientY - cy}px)`; cx = e.clientX; cy = e.clientY; }
    moveStick(e);
  });
  stick.addEventListener('pointermove', e => { if (e.pointerId === touch.id) moveStick(e); });
  const endStick = e => { if (e.pointerId !== touch.id) return; touch.id = null; touch.x = touch.z = 0; knob.style.transform = pad.style.transform = ''; };
  const shootB = $('shoot');
  for (const [b, k] of [[flyB, 'fly'], [shootB, 'shoot']]) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); touchMode(e.pointerType !== 'mouse'); touch[k] = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch (err) {} });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (e.pointerId === touch[k]) touch[k] = null; });
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, endStick);
  // iPad：不要缩放、不要长按菜单、不要滚动
  for (const n of ['gesturestart', 'contextmenu', 'selectstart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  function input() {
    let x = touch.x, z = touch.z, on = {};
    for (const k in keys) if (WALK[k]) on[WALK[k]] = 1;
    if (on.a || on.d || on.w || on.s) { x = (on.d || 0) - (on.a || 0); z = (on.s || 0) - (on.w || 0); const l = Math.hypot(x, z) || 1; x /= l; z /= l; }
    const lit = pad.children;
    lit[0].classList.toggle('on', z < -0.35); lit[1].classList.toggle('on', x < -0.35); lit[2].classList.toggle('on', z > 0.35); lit[3].classList.toggle('on', x > 0.35);
    const down = set => Object.keys(set).some(k => keys[k]), fly = touch.fly !== null || down(FLY), shoot = touch.shoot !== null || down(SHOOT);
    flyB.classList.toggle('on', fly); shootB.classList.toggle('on', shoot);
    return { x, z, fly, shoot, gun };
  }

  // ---------- 界面 ----------
  function rules() {
    const go = '<svg><use href="#i-arrow"/></svg>', img = n => `<img src="${pics[n]}" alt="">`;
    const pic = [img('fly'), img('kid') + img('kidz') + go + img('pal'), img('aim') + '<span class="els">' + ['ice', 'bolt', 'fire'].map(n => `<svg style="color:${GUN[n][1]}"><use href="#i-${n}"/></svg>`).join('') + '</span>', `<svg class="w cloud"><use href="#${PLACE[map].icon}"/></svg>`];
    const html = pic.map((p, i) => `<div class="rule${i === 1 ? ' two' : ''}"><div class="pic">${p}</div><span>${T('r' + (i + 1))}</span></div>`).join('');
    document.querySelectorAll('.rules').forEach(e => { e.innerHTML = html; });
  }
  function texts() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); });
    document.querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-label', T(e.dataset.l)));
    $('bLang').textContent = T('lang'); rules();
    document.querySelectorAll('.others').forEach(e => { e.innerHTML = Object.keys(Sim.MAPS).filter(m => m !== map).map(m => `<button class="lang other" data-map="${m}">${T('goTo_' + m)}</button>`).join(''); });
    if (!$('duo').hidden) lobby();
    document.querySelectorAll('#maps button').forEach(e => { const on = e.dataset.map === map; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); });
  }
  $('avatar').src = pics.me; $('zface').src = pics.zface;
  texts(); document.body.classList.toggle('mute', muted);
  touchMode(matchMedia('(pointer: coarse)').matches);

  let bannerT;
  function banner(text, ms = 1500, cls = '') {
    const b = $('banner'); b.textContent = text; b.className = 'on ' + cls; clearTimeout(bannerT);
    bannerT = setTimeout(() => { b.className = cls; }, ms);
  }
  let shown = {};
  function hud() {
    const sec = Math.ceil(game.time), e = Math.round(game.player.y / Sim.CFG.flyHeight * 100) / 100;
    if (shown.sec !== sec) {
      $('time').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      $('clock').classList.toggle('late', sec <= 10); if (state === 'play' && sec <= 5 && sec > 0) SFX.beep();
    }
    if (shown.z !== game.zombies) { const b = $('zn'); b.textContent = game.zombies; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (shown.s !== game.saved) $('sn').textContent = game.saved;
    if (shown.k !== game.kills) $('kn').textContent = game.kills;
    const t = game.team.length;
    if (shown.t !== t) { $('tm').hidden = !t; $('tmn').textContent = t; }
    if (shown.e !== e) flyB.style.setProperty('--e', e);
    shown = { sec, z: game.zombies, s: game.saved, k: game.kills, e, t };
  }

  // ---------- 小地图 ----------
  // 圆脸 = 小朋友，绿脸 = 僵尸，蓝点 = 帮手，大箭头 = 你。一秒画 10 次就够了
  const mini = $('mini'), mg = mini.getContext('2d'), guide = $('guide'), guideA = guide.querySelector('svg'), guideF = guide.querySelector('img'), guide2 = $('guide2'), guide2A = guide2.querySelector('svg'), guide2F = guide2.querySelector('img');
  let miniT = 0, lost = 0, goal = null, back = null, face = {}, mr = 5;
  function sizeMini() {
    const q = Math.min(devicePixelRatio || 1, 2); mini.width = Math.round(mini.clientWidth * q); mini.height = Math.round(mini.clientHeight * q); back = null;
  }
  const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; };
  const PAD = 1.5, mx = x => (THREE.MathUtils.clamp(x, Sim.FIELD.x0, Sim.FIELD.x1) - Sim.FIELD.x0 + PAD) / (Sim.FIELD.x1 - Sim.FIELD.x0 + PAD * 2) * mini.width;
  const mz = z => (THREE.MathUtils.clamp(z, Sim.FIELD.z0, Sim.FIELD.z1) - Sim.FIELD.z0 + PAD) / (Sim.FIELD.z1 - Sim.FIELD.z0 + PAD * 2) * mini.height;
  // 底图（障碍物淡淡的）和小脸先画好，之后直接贴
  function miniArt() {
    const { width: w, height: h } = mini, k = mx(1) - mx(0), dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    mr = Math.max(w * 0.031, 4.4 * w / mini.clientWidth);
    back = sheet(w, h, g => {
      const { TOYS: toys, OBST, GATE: q } = Sim.MAPS[map];
      if (q) {   // 实验室那一半淡淡的绿色：沿着大门和墙，一直到东边
        const b = Sim.FIELD; g.fillStyle = '#8dff5a26'; g.beginPath();
        for (const [x, z] of [[q.x0, b.z0], [q.x0, q.z0], [q.x1, q.z1], [q.x1, b.z1], [b.x1, b.z1], [b.x1, b.z0]]) g.lineTo(mx(x), mz(z));
        g.fill();
      }
      g.fillStyle = '#ffe45a99'; for (const p of toys.PADS) { g.beginPath(); g.arc(mx(p.x), mz(p.z), p.r * k, 0, 7); g.fill(); }   // 蹦床
      for (const o of OBST) { g.fillStyle = o.type === 'wall' ? '#ffffffb0' : '#ffffff24'; g.beginPath(); if (o.w) g.rect(mx(o.x - o.w / 2), mz(o.z - o.d / 2), o.w * k, o.d * k); else g.arc(mx(o.x), mz(o.z), Math.max(1, o.r * k), 0, 7); g.fill(); }
      if (q) { g.strokeStyle = g.shadowColor = '#8dff3c'; g.shadowBlur = k * 3; g.lineWidth = k * 1.8; g.lineCap = 'round'; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(mx(q.x0), mz(q.z0)); g.lineTo(mx(q.x1), mz(q.z1)); g.stroke(); } }   // 发光的绿线是大门，画两次更亮
    });
    const s = Math.ceil(mr * 2.6), c = s / 2, head = (skin, top, eye, line) => sheet(s, s, g => {
      dot(g, c, c, mr * 1.2, line); dot(g, c, c, mr, top);
      g.save(); g.beginPath(); g.arc(c, c, mr, 0, 7); g.clip(); dot(g, c, c + mr * 0.55, mr * 1.05, skin); g.restore();
      for (const q of [-1, 1]) dot(g, c + q * mr * 0.38, c + mr * 0.22, mr * (line === '#fff' ? 0.17 : 0.25), eye);
    });
    face = { kid: head('#ffd9b8', '#7a4426', '#3a2018', '#fff'), zombie: head('#8df03c', '#55b524', '#173300', '#0d2405') };
  }
  function drawMini() {
    if (!mini.width) return;
    if (!back) miniArt();
    const p = game.player, put = (c, f, r) => mg.drawImage(f, mx(c.x) - r, mz(c.z) - r, r * 2, r * 2), R = face.kid.width / 2;
    mg.clearRect(0, 0, mini.width, mini.height); mg.drawImage(back, 0, 0);
    mg.fillStyle = '#ffffff'; mg.beginPath();   // 白点是球
    for (const b of game.balls) { const x = mx(b.x), y = mz(b.z), r = mr * (b.kind === 'big' ? 0.5 : 0.32); mg.moveTo(x + r, y); mg.arc(x, y, r, 0, 7); }
    mg.fill(); mg.fillStyle = '#5cc8ff'; mg.beginPath();
    for (const c of game.team) { const x = mx(c.x), y = mz(c.z); mg.moveTo(x + mr * 0.45, y); mg.arc(x, y, mr * 0.45, 0, 7); }
    mg.fill();
    for (const c of game.chars) if ((c.kind === 'kid' && !c.team) || c.kind === 'turning') put(c, face.kid, R * 0.92);
    for (const c of game.chars) if (c.kind === 'zombie') put(c, face.zombie, R * 1.25);
    for (const q of [...game.players.filter(q => q !== p), p]) {   // 自己画在最上面
      mg.save(); mg.translate(mx(q.x), mz(q.z)); mg.rotate(Math.PI - q.face); mg.scale(mr, mr);
      mg.beginPath(); mg.moveTo(0, -2); mg.lineTo(1.45, 1.45); mg.lineTo(0, 0.75); mg.lineTo(-1.45, 1.45); mg.closePath();
      mg.lineJoin = 'round'; mg.lineWidth = 0.95; mg.strokeStyle = q === p ? '#fff' : '#22304f'; mg.stroke(); mg.fillStyle = isGirl(q) ? '#ff5f9e' : '#1f7bff'; mg.fill(); mg.restore();
    }
  }
  const isGirl = p => !!girls[game.players.indexOf(p)], friend = () => game.players.find(p => p !== game.player);
  // 小地图，加上“去哪儿找人”的箭头：镜头里好几秒一个人都没有，就指向最近的僵尸或小朋友
  function radar(dt) {
    if (state === 'menu') { guide.className = guide2.className = ''; return; }
    const p = game.player;
    miniT -= dt;
    if (miniT <= 0) {
      miniT = 0.1; drawMini();
      let d = 1e9, any = false; goal = null;
      if (state === 'play') for (const c of game.chars) {
        if (c.kind !== 'zombie' && (c.kind !== 'kid' || c.team)) continue;
        if (inView(c.x, c.y + 1, c.z, 0.5)) any = true;
        const e = Math.hypot(c.x - p.x, c.z - p.z); if (e < d) { d = e; goal = c; }
      }
      lost = goal && !any ? lost + 0.1 : 0;
      const on = lost > 2.5; if (on) { const f = pics[goal.kind === 'zombie' ? 'zface' : 'kid']; if (guideF.src !== f) guideF.src = f; }
      guide.className = on ? 'on' : '';
      // 两个人玩：小伙伴跑出画面了，也有一个箭头指着他
      const f = friend(), away = f && !inView(f.x, f.y + 1, f.z, 0.5); guide2.className = away ? 'on' : '';
      if (away) { const s = pics[isGirl(f) ? 'girl' : 'me']; if (guide2F.src !== s) guide2F.src = s; }
    }
    if (guide2.className) point(guide2, guide2A, friend(), 0.3, 0.13);   // 高一点，不会躲到枪按钮后面
    if (lost <= 2.5 || !goal) return;
    point(guide, guideA, goal, 0.25 + Math.sin(clockT * 5) * 0.008);
  }
  function point(box, arrow, to, far, up = 0) {
    const p = game.player; want.set(p.x, p.y + 1, p.z).project(cam);
    const a = Math.atan2((to.z - p.z) * 0.6, to.x - p.x), r = Math.min(innerWidth, innerHeight) * far;
    box.style.transform = `translate(${(want.x + 1) / 2 * innerWidth + Math.cos(a) * r}px,${(1 - want.y) / 2 * innerHeight + Math.sin(a) * r - up * Math.min(innerWidth, innerHeight)}px)`;
    arrow.style.transform = `rotate(${a}rad)`;
  }
  addEventListener('resize', resize); resize();

  // ---------- 流程 ----------
  let game, countT = 0, countN = 0, endT = 0, demo = 0;
  function newGame() {
    const two = duo && duo.on;
    game = Sim.createGame(Math.random, two ? 2 : 1); game.me = two && !duo.host ? 1 : 0; girls = two ? [duo.girl, !duo.girl] : [false]; shown = {}; arcs = [];
    $('avatar').src = pics[girls[game.me] ? 'girl' : 'me'];
    for (const c of game.chars) c.phase = Math.random() * 6;
  }
  let duo = null;   // 两个人玩时的情况，见下面“两个人玩”
  let tipDone = false, perchTips = 0, palTip = false;
  function begin() {
    audioOn(); release(); newGame(); hud(); palTip = false;
    document.body.className = document.body.className.replace(/\b(menu|help)\b/g, '').trim();
    $('end').hidden = $('paused').hidden = $('off').hidden = true;
    state = 'count'; countT = 0; countN = 4; snap = true; lost = miniT = 0;
    if (document.activeElement) document.activeElement.blur();
  }
  function pause(far) { if (state !== 'play') return; state = 'pause'; release(); $('paused').hidden = false; if (duo && !far) duo.link.send({ t: 'pause' }); }
  function resume(far) { if (state !== 'pause' || !$('off').hidden) return; audioOn(); release(); $('paused').hidden = true; state = 'play'; if (duo && !far) duo.link.send({ t: 'resume' }); }
  // 回到开头的画面
  function home() {
    leaveDuo(); release(); $('end').hidden = $('paused').hidden = $('off').hidden = $('duo').hidden = true; $('banner').className = '';
    document.body.classList.remove('lobby', 'help'); document.body.classList.add('menu'); state = 'menu'; demo = 0; snap = true; newGame();
  }
  function finish() {
    $('endFace').src = pics[girls[game.me] ? 'girl' : 'fly'];
    $('endTitle').textContent = T(game.allSaved ? 'winAll' : 'win');
    $('endText').textContent = T(duo && duo.on ? 'winDuo' : 'winText')(game.saved, game.kills, game.players.reduce((n, p) => n + p.pals.length, 0));
    $('end').hidden = false; $('banner').className = '';
  }
  function setMap(id) {
    if (id === map) return;
    map = id; back = null; save('zt-map', id); loadWorld(); warm(); texts(); newGame(); demo = 0; snap = true;
    if (windF) windF.frequency.value = PLACE[map].wind;
  }
  // 平板搭新场景要一会儿：先把“正在去海底…”画出来，再动手，不然像没点到
  let moving = false;
  function travel(id, then) {
    if (moving) { if (duo) setTimeout(() => travel(id, then), 100); return; }
    audioOn();
    if (id === map) { if (then) then(); return; }
    moving = true; $('moving').textContent = T('load_' + id); $('moving').hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {   // 等两帧，保证提示真的画出来了
      try { setMap(id); } finally { moving = false; $('moving').hidden = true; }
      if (then) then();
    })));
  }
  document.querySelectorAll('#maps button').forEach(e => { e.onclick = () => { travel(e.dataset.map, SFX.pick); e.blur(); }; });
  // 暂停和结束画面里“去别的地图”的按钮，换了地图会重新写，所以听外面那一层
  document.querySelectorAll('.others').forEach(e => { e.onclick = ev => { const b = ev.target.closest('.other'); if (b) duo ? round(b.dataset.map) : travel(b.dataset.map, begin); }; });
  $('bStart').onclick = begin; $('bAgain').onclick = $('bQuit').onclick = () => duo ? round(map) : begin();
  $('bResume').onclick = () => resume(); $('bPause').onclick = () => pause(); document.querySelectorAll('.home').forEach(e => { e.onclick = home; });
  $('bLang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; save('zt-lang', lang); texts(); };
  $('bSound').onclick = () => { muted = !muted; save('zt-mute', muted ? '1' : '0'); document.body.classList.toggle('mute', muted); audioOn(); $('bSound').blur(); };
  $('bHelp').onclick = () => {
    const small = matchMedia('(max-width:900px),(max-height:760px)').matches;
    tipDone = true; document.body.classList.toggle(small ? 'help' : 'nohow'); $('bHelp').blur();
  };
  // ---------- 两个人玩 ----------
  // 开房间的那台（host）算规则，加入的那台照着摆。连接在 link.js，传什么在 sync.js
  // duo：host 是不是我开的；code 号码；up 小伙伴在不在；map 下一局的地图；girl 开房间的人是不是女孩；on 两个人的一局已经开始了；wait 在等两边都准备好
  const VER = (((document.querySelector('script[src*="main.js"]') || {}).src || '').split('v=')[1] || ''), duoB = $('duo');
  let typing = false, typed = '', copied = false;
  const mineGirl = () => duo.host ? duo.girl : !duo.girl;
  function card(at, msg = '', bad) {   // at：pick 选开房间还是进房间，join 输入号码，wait 等一下，room 两个人准备
    duoB.dataset.at = at; duoB.hidden = false; document.body.classList.add('lobby'); typing = at === 'join'; if (typing) { typed = ''; cells(); }
    $('duoMsg').textContent = msg; $('duoMsg').classList.toggle('bad', !!bad); lobby();
  }
  function lobby() {
    const at = duoB.dataset.at; if (!at) return;
    $('duoTitle').textContent = T(at === 'room' ? (duo && duo.up ? 'found' : 'roomNo') : at === 'join' ? 'typeNo' : 'duo');
    document.querySelectorAll('#duo [data-map]').forEach(e => { const on = duo && e.dataset.map === duo.map; e.classList.toggle('on', !!on); e.setAttribute('aria-pressed', !!on); });
    if (!duo || at !== 'room') return;
    duoB.classList.toggle('full', duo.up); $('roomCode').textContent = duo.code;
    const g = mineGirl(); [['p1', g, T('you')], ['p2', !g, T('friend')]].forEach(([id, girl, who]) => {
      $(id).querySelector('img').src = pics[girl ? 'girlAll' : 'boyAll']; $(id).querySelector('b').textContent = who; $(id).querySelector('span').textContent = T(girl ? 'girl' : 'boy');
      $(id).className = (girl ? 'girl' : 'boy') + (id === 'p2' && !duo.up ? ' dim' : '');
    });
    if (!duo.up) $('p2').querySelector('span').textContent = T('coming');
    $('bShare').textContent = T(copied ? 'copied' : 'share');
  }
  function leaveDuo() { if (duo) { const l = duo.link; duo = null; l.close(); } typing = false; duoB.classList.remove('full'); address(''); }
  // 网址里记着房间号：刷新一下还能回到同一个房间
  function address(code) { try { history.replaceState(null, '', location.pathname + (code ? '?room=' + code : '')); } catch (e) {} }
  function duoError(why) { if (state === 'menu') leaveDuo(); else home(); card('pick', T('err_' + why), true); }

  function connect(code) {
    if (!Link.ok) return card('pick', T('err_no'), true);
    audioOn(); copied = false; const host = !code;
    duo = { host, code, up: false, map, girl: false, on: false, wait: false, mid: false, far: false, local: false, evs: [], t: 0, odd: 0 };
    card('wait', T(host ? 'opening' : 'finding'));
    const d = duo, on = f => (...a) => { if (duo === d) f(...a); };
    d.link = Link.create({
      code: on(c => { if (!d.code) { d.code = c; card('room'); } }),
      open: on(() => { if (!host) d.link.send({ t: 'hi', v: VER }); }),
      message: on(hear), data: on(b => { if (!d.on) return; if (host) d.hand.hear(b); else d.mir.hear(b); }),
      lost: on(lostFriend), error: on(duoError), ping: () => ({ s: state })
    });
    if (host) d.link.open(); else { d.link.join(code); address(code); }
  }
  const tell = m => duo.link.send(m), setup = t => ({ t, map: duo.map, girl: duo.girl, mid: duo.mid });
  function hear(m) {
    const d = duo;
    if (m.t === 'full') return duoError('full');
    if (m.t === 'old') return duoError('old');
    if (m.t === 'pause') return pause(true);
    if (m.t === 'resume') return resume(true);
    if (m.t === 'bye') { d.gone = true; if (d.on) off('bye'); else if (d.host) { d.up = false; lobby(); } if (!d.host) { const on = d.on; leaveDuo(); if (!on) card('pick', T('off_bye')); } return; }
    if (d.host) {
      if (m.t === 'hi') {
        if (m.v !== VER) { tell({ t: 'old' }); setTimeout(() => { if (duo === d) duoError('old'); }, 300); return; }
        d.up = true; d.gone = false; SFX.join();
        if (d.wait || d.on) { d.mid = d.on && !d.wait; d.far = false; tell(setup('start')); } else { tell(setup('room')); lobby(); }
      } else if (m.t === 'ready') {
        if (d.mid) { tell({ t: 'go', mid: true }); d.mid = false; d.evs = []; d.link.raw(Sync.pack(game)); if (!$('off').hidden) { $('off').hidden = true; if (state === 'pause') { $('paused').hidden = true; release(); state = 'play'; } } } else { d.far = true; both(); }
      } else if (m.t === 'want') { if (m.swap) swap(); if (Sim.MAPS[m.map]) { if (m.go) round(m.map); else chooseMap(m.map); } }
    } else {
      if (m.t === 'room' || m.t === 'start') { const was = d.up; d.up = true; d.map = Sim.MAPS[m.map] ? m.map : map; d.girl = !!m.girl; if (m.t === 'room') { if (!was) SFX.join(); card('room'); } }
      if (m.t === 'start') travel(d.map, () => { if (duo === d) { tell({ t: 'ready' }); if (!m.mid) waiting(true); } });
      if (m.t === 'go') beginDuo(m.mid);
      // 两边一个停了一个没停（消息刚好错开）：听开房间的
      if (m.t === 'ping') { d.odd = (m.s === 'pause' && state === 'play') || (m.s === 'play' && state === 'pause' && !$('paused').hidden) ? d.odd + 1 : 0; if (d.odd > 1) { d.odd = 0; if (m.s === 'pause') pause(true); else resume(true); } }
    }
  }
  const waiting = on => { $('moving').textContent = T('ready'); $('moving').hidden = !on; };
  function swap() { if (!duo.host) return tell({ t: 'want', swap: 1 }); duo.girl = !duo.girl; tell(setup('room')); lobby(); SFX.pick(); }
  function chooseMap(id) { if (!duo.host) return tell({ t: 'want', map: id }); duo.map = id; tell(setup('room')); lobby(); SFX.pick(); }
  // 开始一局：两边都去那张地图，都准备好了才倒数
  function round(id) {
    if (!duo.host) return tell({ t: 'want', map: id, go: 1 });
    if (duo.wait || !duo.up) return;
    const d = duo; Object.assign(d, { map: id, wait: true, mid: false, far: false, local: false }); tell(setup('start'));
    travel(id, () => { if (duo === d) { d.local = true; if (!d.far) waiting(true); both(); } });
  }
  function both() { if (!duo.wait || !duo.far || !duo.local) return; duo.wait = false; tell({ t: 'go' }); beginDuo(); }
  function beginDuo(mid) {
    waiting(false); duoB.hidden = true; document.body.classList.remove('lobby'); duo.on = true; duo.evs = []; duo.t = 0; duo.odd = 0;
    begin();
    if (duo.host) { duo.hand = Sync.farHand(); duo.link.raw(Sync.pack(game)); } else duo.mir = Sync.mirror(game);
    if (mid) state = 'play';
  }
  function duoStep(dt, i) {
    const d = duo; d.t += dt;
    if (d.host) {
      game.step(dt, [i, d.hand.get(dt)]); d.hand.done();
      if (d.up) d.evs.push(...game.events);
      if (game.over || (d.t >= 0.05 && !d.link.busy)) { d.link.raw(Sync.pack(game, d.evs)); d.evs = []; d.t = Math.min(0.05, Math.max(0, d.t - 0.05)); }
    } else {
      d.mir.step(dt, i); d.shot = d.shot || i.shoot;
      if (d.t >= 0.033 && d.mir.ready && !d.link.busy) { d.link.raw(Sync.packMe(game.player, { shoot: d.shot, gun: i.gun })); d.shot = false; d.t = Math.min(0.033, d.t - 0.033); }
      if (game.over && state === 'play' && !game.events.some(e => e.type === 'win')) { state = 'end'; endT = 0; release(); }   // 连回来时已经结束了
    }
  }
  // 小伙伴不见了：停下来等。why：lost 等对方回来，off 我这边正在重新连，bye 对方不玩了
  function off(why) {
    if (state === 'count' || state === 'play') state = 'pause';
    release(); waiting(false); $('paused').hidden = true; $('off').hidden = false; $('off').dataset.why = why;
    $('offTitle').textContent = T('off_' + why); $('offText').textContent = T('offp_' + why); $('bAlone').hidden = !duo.host || !duo.on || !!game.over;
  }
  function lostFriend() {
    const d = duo; d.up = false; d.evs = []; if (d.gone) return;
    if (d.on || d.wait) off(d.host ? 'lost' : 'off'); else if (d.host) lobby(); else card('wait', T('finding'));
  }
  $('bAlone').onclick = () => {
    leaveDuo(); game.leave(1); girls = [girls[0]]; shown = {}; $('off').hidden = true; release(); state = 'play'; audioOn();
  };
  function cells() { [...$('cells').children].forEach((e, i) => { e.textContent = typed[i] || ''; e.classList.toggle('at', i === typed.length); }); }
  function digit(k) { audioOn(); typed = k ? (typed + k).slice(0, 4) : typed.slice(0, -1); $('duoMsg').textContent = ''; cells(); SFX.pick(); if (typed.length === 4) { const c = typed; connect(c); } }
  $('nums').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button data-n="${n}">${n}</button>`).join('');
  document.querySelectorAll('#nums button').forEach(b => { b.onclick = () => { if (typing) digit(b.dataset.n); b.blur(); }; });
  $('bDel').onclick = () => digit('');
  $('bDuo').onclick = () => { audioOn(); card('pick', T('duoTip')); };
  $('bOpen').onclick = () => connect(''); $('bJoin').onclick = () => { audioOn(); card('join'); };
  $('bBack').onclick = () => { const at = duoB.dataset.at; leaveDuo(); if (at === 'pick') { duoB.hidden = true; document.body.classList.remove('lobby'); } else card('pick', T('duoTip')); };
  $('bSwap').onclick = swap; $('bGo').onclick = () => { audioOn(); round(duo.map); };
  document.querySelectorAll('#duo [data-map]').forEach(e => { e.onclick = () => chooseMap(e.dataset.map); });
  $('bShare').hidden = !/^http/.test(location.protocol);
  $('bShare').onclick = async () => {
    const url = location.origin + location.pathname + '?room=' + duo.code;
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: T('title'), url }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); copied = true; if (duo) lobby(); } catch (e) { $('duoMsg').textContent = url; }
  };
  // 点小伙伴发来的网址进来的：直接进房间
  function fromLink() { const c = (location.search.match(/[?&]room=(\d{4})\b/) || [])[1]; if (c) connect(c); }

  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (ac) ac.suspend(); } else if (ac && !muted) ac.resume().catch(() => {}); });
  addEventListener('blur', release);
  // 电脑上点一下画面也能开枪
  $('view').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && state === 'play') { touch.shoot = e.pointerId; $('view').setPointerCapture(e.pointerId); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('view').addEventListener(n, e => { if (e.pointerId === touch.shoot) touch.shoot = null; });

  function handle(ev) {
    const quiet = state === 'menu', c = ev.c, me = game.player, at = ev.x === undefined ? c : ev;
    const far = at && !inView(at.x, at.y + 1, at.z) && Math.hypot(at.x - me.x, at.z - me.z) > 14;   // 远处的僵尸抓人，不吵你
    if (!quiet && !far && SFX[ev.type]) SFX[ev.type](ev);
    if (ev.type === 'tag') puff(c.x, 1, c.z, ['#9dff4a', '#5fd62e', '#d8ff8a'], 18, { speed: 2.4, up: 2, size: 0.11 });
    if (ev.type === 'turned') puff(c.x, 1, c.z, ['#7bdc3a', '#4d9c2c'], 14, { speed: 3, up: 1.5, size: 0.14 });
    if (ev.type === 'takeoff') puff(c.x, 0.1, c.z, '#ffffff', 10, { speed: 2.6, up: 0.6, g: 0, size: 0.13, life: 0.45 });
    if (ev.type === 'land') puff(c.x, 0.1, c.z, '#e8e0ea', 8, { speed: 2.2, up: 0.4, g: 0, size: 0.11, life: 0.4 });
    if (ev.type === 'perch') puff(c.x, c.y + 0.1, c.z, ['#ffe45a', '#ffffff'], 10, { speed: 2.4, up: 1, g: 2, size: 0.1, life: 0.5 });
    if (ev.type === 'cure') puff(c.x, 1.2, c.z, ['#ffe45a', '#ffffff', '#ff9cc0', '#7fd4ff'], 24, { speed: 2.6, up: 3, size: 0.12, life: 0.9 });
    if (ev.type === 'join') puff(c.x, 1.3, c.z, ['#6fd0ff', '#ffe45a', '#ffffff'], 16, { speed: 2.2, up: 2.6, size: 0.11, life: 0.7 });
    if (ev.type === 'bounce') puff(c.x, 0.3, c.z, ['#ffe45a', '#ffffff', '#6fd0ff'], 14, { speed: 3, up: 1.6, size: 0.11, life: 0.5 });
    if (ev.type === 'burst') puff(ev.x, ev.y, ev.z, PLACE[map].burst, 20, { speed: 3.6, up: 1.6, g: 5, size: 0.12, life: 0.8 });
    if (ev.type === 'goal' && ev.c) puff(ev.x, ev.y + 0.6, ev.z, ['#ff6b8a', '#ffd54a', '#5cc4ff', '#8be04e', '#ffffff'], 40, { speed: 3.6, up: 5, g: 6, size: 0.14, life: 1.3, spread: 1 });
    if (ev.type === 'strike') puff(ev.x, 1.4, ev.z, ['#ff6b8a', '#ffd54a', '#5cc4ff', '#8be04e', '#ffffff'], 40, { speed: 3.6, up: 5, g: 6, size: 0.14, life: 1.3, spread: 2 });
    if (ev.type === 'bolt' && ev.pts.some(q => inView(...q))) {   // 你自己的闪电粗一点、排在最前面；帮手的细一点
      if (c === me) arcs.unshift({ pts: ev.pts, life: 0.32, next: 0.08, amp: 0.34, w: 0.11 });
      else arcs.push({ pts: ev.pts, life: 0.28, next: 0.1, amp: 0.45, w: 0.07 });
    }
    if (ev.type === 'hit' && ev.how === 'ice') puff(c.x, 1.2, c.z, ['#ffffff', '#bdeaff', '#7fdcff'], 12, { speed: 2.4, up: 1.6, size: 0.11 });
    if (ev.type === 'thaw') puff(c.x, 0.6, c.z, ['#7fdcff', '#d6f6ff'], 10, { speed: 1.6, up: 1, size: 0.1 });
    if (ev.type === 'pop') {
      if (ev.how === 'ice') puff(c.x, 1.2, c.z, ['#ffffff', '#bdeaff', '#7fdcff', '#4fb9f5'], 34, { speed: 4.2, up: 3, g: 9, size: 0.2, spread: 1.2, life: 0.9 });
      else if (ev.how === 'fire') { puff(c.x, 1, c.z, ['#6b625f', '#8f8783', '#4a4442'], 20, { speed: 1.2, up: 2.2, g: -1, size: 0.24, spread: 0.7, life: 1.1 }); puff(c.x, 0.8, c.z, ['#ffb12e', '#ff6a1f'], 10, { speed: 2.4, up: 2, size: 0.12 }); }
      else if (ev.how === 'bolt') puff(c.x, 1.1, c.z, ['#fff04a', '#ffffff', '#9a8cff'], 24, { speed: 4.4, up: 2.4, size: 0.12, life: 0.55 });
      else puff(c.x, 1.1, c.z, ['#a6f060', '#e4ffb8', '#ffe45a', '#ffffff'], 22, { speed: 3.4, up: 2.2, size: 0.15 });
    }
    if (ev.type === 'spawn') puff(c.x, 0.4, c.z, ['#7bdc3a', '#4d9c2c'], 10, { speed: 1.6, up: 2, size: 0.13 });
    if (quiet) return;
    const mine = c === me || (c && c.team && c.boss === game.me);
    if (!far && ((ev.type === 'goal' && c) || ev.type === 'strike')) banner(T(ev.type), 1400);
    if (ev.type === 'horde') banner(T('horde'), 2200, 'warn');
    if ((ev.type === 'join' || ev.type === 'cure') && mine && !palTip) { palTip = true; banner(T('pal'), 1700); }
    if (ev.type === 'perch' && c === me && perchTips < 2) { perchTips++; banner(T('perch'), 1300); }
    if (ev.type === 'win') { state = 'end'; endT = 0; release(); }
  }

  // ---------- 每一帧 ----------
  const look = new THREE.Vector3(), want = new THREE.Vector3(), eye = new THREE.Vector3();
  let snap = true, clockT = 0;
  function drawChars(dt) {
    let ri = 0, ices = 0, flames = 0, helms = 0, bangs = 0, pals = 0;
    shades = 0;
    const crowd = game.team.length > 14, pz = game.player.z;
    const trail = Math.min(7, 130 / (game.team.length + 1));   // 帮手越多，每人身后的小点越少
    for (const r of rings) r.visible = false;
    boy.kid.root.visible = girl.kid.root.visible = markF.boy.visible = markF.girl.visible = false;
    for (const c of game.chars) {
      const isP = c.kind === 'player', isMe = c === game.player, v = isP ? (isGirl(c) ? girl : boy) : view[c.look], undead = c.kind === 'zombie' || c.kind === 'gone' || (c.kind === 'turning' && c.turn < 0.55);
      const r = undead ? v.zombie : v.kid, other = undead ? v.kid : v.zombie;
      if (other) other.root.visible = false;
      c.air = (c.air || 0) + ((c.ground ? 0 : 1) - (c.air || 0)) * (1 - Math.exp(-9 * dt));
      const here = c.kind !== 'gone' || c.die > 0, seen = here && inView(c.x, c.y + 1.1, c.z);
      r.root.visible = seen;
      if (!seen && !(here && inView(c.x - c.y * 0.53 - 0.6, 0.3, c.z - c.y * 0.47 - 0.6))) continue;   // 人和影子都在镜头外面
      const fx = undead ? c.fx : null, sp = fx === 'ice' ? 0 : Math.hypot(c.vx, c.vz);
      if (undead) M.tint(r, fx); else if (!isP) r.gear(c.team);
      // 离镜头远的、挤在你身后的帮手用省一点的模型；留一点余量，免得来回换
      if (!isP) { const k = c.rough ? 1 : 0; c.rough = cam.position.distanceTo(r.root.position.set(c.x, c.y, c.z)) > 31 - k || (crowd && c.team && c.z < pz - 1.5 + k * 0.5); r.far(c.rough); }
      if (fx !== 'ice') c.phase += dt * (undead ? 2.2 + sp * 2.1 : 2 + sp * 2.7) * (sp > 0.15 || undead ? 1 : 0);
      const hop = isP || undead && (fx || c.kind === 'gone') || c.team ? 0 : world.toys.hop(c, clockT);   // 走过蹦床会蹦
      r.root.position.set(c.x, c.y + hop, c.z); r.root.rotation.y = c.face;
      if (fx !== 'ice') M.pose(r, undead ? 'zombie' : 'kid', clockT + (c.look + 2) * 1.7, dt, { phase: c.phase, speed: sp, air: undead ? 0 : c.air, reach: c.reach || fx === 'fire' || fx === 'bolt', scared: c.alarm > 0.3, wave: (isP && state === 'count') || ((isP || c.team) && state === 'end'), aim: c.aim > 0, aimY: c.aimY });
      let s = 1;
      if (fx === 'ice') {   // 快化开的时候会抖
        const k = c.fxT < 1 ? Math.sin(clockT * 45) * 0.05 : 0, up = Math.min(1, (Sim.GUNS[1].hold - c.fxT) * 7);
        r.root.position.x += k;
        aimAt.position.set(c.x + k, 0, c.z); aimAt.rotation.set(0, c.face, 0); aimAt.scale.set(1, 0.3 + up * 0.7, 1); aimAt.updateMatrix(); iceM.setMatrixAt(ices++, aimAt.matrix);
      } else if (fx === 'fire') {
        const g = Math.min(1, (Sim.GUNS[3].hold - c.fxT) * 5);
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4 + clockT * 1.5, h = i === 6 ? 1.95 : 0.15 + i * 0.24, w = i === 6 ? 0 : 0.42, f = (0.75 + Math.sin(clockT * 17 + i * 2.1 + c.look) * 0.25) * g;
          aimAt.position.set(c.x + Math.sin(a) * w, h, c.z + Math.cos(a) * w); aimAt.rotation.set(0, a, Math.sin(clockT * 11 + i) * 0.2); aimAt.scale.set(0.9 * g, f * 1.15, 0.9 * g); aimAt.updateMatrix(); flameM.setMatrixAt(flames++, aimAt.matrix);
        }
        if (Math.random() < dt * 14) puff(c.x, 1.9, c.z, ['#ffb12e', '#ff6a1f', '#6b625f'], 1, { speed: 0.6, up: 2, g: -1, size: 0.12, spread: 0.6 });
      } else if (fx === 'bolt') {
        r.root.position.y += Math.abs(Math.sin(clockT * 24)) * 0.14; r.root.position.x += Math.sin(clockT * 50) * 0.05;
        c.arc = (c.arc || 0) - dt;
        if (c.arc <= 0) {   // 身上绕着小电弧
          c.arc = 0.1; const a = Math.random() * 6.28, P2 = k => [c.x + Math.sin(a + k * 1.5) * 0.7, 0.4 + k * 0.65, c.z + Math.cos(a + k * 1.5) * 0.7];
          arcs.push({ pts: [P2(0), P2(1), P2(2)], life: 0.13, next: 9, amp: 0.13, w: 0.05 });
        }
      }
      if (c.kind === 'turning') {
        r.root.rotation.y += (1.3 - c.turn) * 9; s = 1 + Math.sin(c.turn * 22) * 0.07;
        const g = rings[ri++ % rings.length]; g.visible = true; g.position.set(c.x, 0, c.z); g.rotation.y = clockT * 7; g.scale.setScalar(0.85 + Math.sin(clockT * 12) * 0.08);
      }
      if (c.kind === 'gone') { s = c.die / 0.4; r.root.rotation.y += (0.4 - c.die) * 22; r.root.position.y = (0.4 - c.die) * 2; }
      r.root.scale.setScalar(s * (undead ? 1.05 : 1));
      r.root.updateMatrixWorld(true); shades = r.shade(shadeM, shades);
      if (!seen) continue;
      if (!undead && PLACE[map].water) { helmM.setMatrixAt(helms++, m4.multiplyMatrices(r.head.matrixWorld, helmAt)); }
      if (isP && !isMe) {
        const m = markF[isGirl(c) ? 'girl' : 'boy']; m.visible = true; m.position.set(c.x, c.y + 2.95 + Math.sin(clockT * 4 + 1) * 0.1, c.z); m.scale.setScalar(1.15);
      }
      if (isMe) {
        // 光圈画在脚下能站的地方；下面是房顶、云朵这类停靠点时变成金色
        const h = Sim.supportAt(c.x, c.z, c.y); spot.visible = h !== null;
        if (h !== null) { spot.position.set(c.x, h + 0.06, c.z); spot.material.color.set(h > 0.1 ? '#ffd22e' : '#4cc4ff'); spot.scale.setScalar(1 + Math.min(0.5, (c.y - h) * 0.05)); }
        const big = game.players.length > 1 ? 1 : Math.min(1, game.team.length / 5 - 0.6); mark.visible = big > 0 && state !== 'menu';
        if (mark.visible) { mark.position.set(c.x, c.y + 2.85 + Math.sin(clockT * 4) * 0.1, c.z); mark.scale.setScalar(0.95 * big); }
      }
      if (isP) {
        if (!c.ground && Math.random() < dt * 48) puff(c.x - Math.sin(c.face) * 0.5, c.y + 0.6, c.z - Math.cos(c.face) * 0.5, isGirl(c) ? ['#ffd3e6', '#ff9cc8', '#ffffff'] : ['#bff0ff', '#6fd0ff', '#ffffff'], 1, PLACE[map].water ? { speed: 0.4, up: 0.5, g: -3, size: 0.12, life: 0.9, spread: 0.5 } : { speed: 0.4, up: -0.6, g: 0, size: 0.12, life: 0.6, spread: 0.5 });
      } else {
        if (c.team && !c.ground && Math.random() < dt * trail) puff(c.x, c.y + 0.5, c.z, ['#bff0ff', '#ffffff'], 1, { speed: 0.3, up: PLACE[map].water ? 0.5 : -0.5, g: PLACE[map].water ? -3 : 0, size: 0.1, life: 0.6, spread: 0.5 });
        if (c.kind === 'kid' && c.alarm > 0.25) {
          aimAt.position.set(c.x, 2.75 + hop + Math.sin(clockT * 9 + c.look) * 0.08, c.z); aimAt.quaternion.copy(cam.quaternion); aimAt.scale.setScalar(0.95 * Math.min(1, c.alarm * 1.6)); aimAt.updateMatrix(); bangM.setMatrixAt(bangs++, aimAt.matrix);
        }
      }
    }
    let n = 0; const sparks = Math.min(60, 700 / (game.shots.length + 1));
    for (const s of game.shots) {
      if (n >= SHOTS || !inView(s.x, s.y, s.z, 0.6)) continue;
      const id = s.g.id; aimAt.position.set(s.x, s.y, s.z); aimAt.lookAt(s.x + s.dx, s.y + s.dy, s.z + s.dz);
      if (id === 'fire') aimAt.scale.set(0.24, 0.24, 0.34); else if (id === 'ice') aimAt.scale.set(0.17, 0.17, 0.4); else aimAt.scale.set(0.13, 0.13, 0.42);
      bolts.setColorAt(n, col.set(GUN[id][0])); aimAt.updateMatrix(); bolts.setMatrixAt(n++, aimAt.matrix);
      if (id !== 'star' && Math.random() < dt * sparks) puff(s.x, s.y, s.z, id === 'fire' ? ['#ffb12e', '#ff5a1f', '#ffe45a'] : ['#ffffff', '#bdeaff'], 1, { speed: 0.4, up: 0.4, g: 0, size: id === 'fire' ? 0.17 : 0.1, life: 0.35, spread: 0.2 });
    }
    bolts.count = n; bangM.count = bangs; bangM.instanceMatrix.needsUpdate = shadeM.instanceMatrix.needsUpdate = true;
    bolts.instanceMatrix.needsUpdate = bolts.instanceColor.needsUpdate = true;
    helmM.count = helms; helmM.instanceMatrix.needsUpdate = true;
    iceM.count = ices; flameM.count = flames; iceM.instanceMatrix.needsUpdate = flameM.instanceMatrix.needsUpdate = true;
    drawArcs(dt);
    world.toys.draw(game, clockT, dt, inView);
  }
  function drawCam(dt) {
    const p = game.player, a = cam.aspect, far = a > 1.25 ? 1 : Math.min(1.75, 1.25 / a), menu = state === 'menu';
    const { FIELD: F, SKY: K } = Sim, up = Math.min(1, p.y / 4);   // 飞高了，镜头能多往外走一点，也能看到操场外面
    // half：画面中间那一行，左右各能看到多宽。看到 SKY 的边就停，但你不能被左边的方向盘、右边的枪按钮盖住
    const half = 7.93 * a * far, lim = k => Math.max(0, K.x1 - half, F.x1 - half * k);
    want.set(THREE.MathUtils.clamp(p.x, -lim(0.4) - up * 8, lim(east) + up * 8), 0.6 + p.y * 0.85, THREE.MathUtils.clamp(p.z, F.z0 + 4.5 + (K.z0 - F.z0 + 0.4) * up, F.z1 - 2.4) - 2.6 + (menu ? 2.5 : 0));
    if (snap) look.copy(want); else look.lerp(want, 1 - Math.exp(-4.5 * dt));
    snap = false;
    eye.set(0, 11, 21.8).multiplyScalar((menu ? 1.02 : 1) * far);
    cam.position.copy(look).add(eye);
    scene.fog.near = world.fog[1] + 24 * (far - 1); scene.fog.far = world.fog[2] + 24 * (far - 1);   // 竖屏镜头拉得远，雾也跟着往后退
    if (menu && !calm) cam.position.x += Math.sin(clockT * 0.25) * 2.5;
    const end = world.sky === world.fog[0] ? scene.fog.far : 130;   // 雾和天一个颜色时，雾后面的东西反正看不见，不画
    if (cam.far !== end) { cam.far = end; cam.updateProjectionMatrix(); }
    cam.lookAt(look); cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(viewM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // 阴影只算镜头附近，跟着镜头走；按格子移动，影子边缘不会抖
    const q = 42 / 2048 * 8;
    sun.target.position.set(Math.round(look.x / q) * q, 0, Math.round((look.z - 1) / q) * q);
    sun.position.copy(sun.target.position).add(sunOff);
  }

  let last = performance.now(), slow = 0, frames = 0, lazy = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    if (state === 'pause') return;
    clockT += dt;
    if (state === 'menu') {
      demo += dt; game.step(dt, Sim.bot(game));
      if (demo > 70 || game.over) { demo = 0; newGame(); }
    } else if (state === 'count') {
      countT -= dt;
      if (countT <= 0) {
        countN--; countT = 0.75;
        if (countN > 0) { banner(countN, 600, 'num'); SFX.beep(); } else { banner(T('go'), 900); SFX.go(); state = 'play'; }
      }
    } else if (state === 'play') {
      const i = input();
      if (duo && duo.on) duoStep(dt, i); else game.step(dt, i);
      hud();
      if (!tipDone && game.t > 12) { tipDone = true; document.body.classList.add('nohow'); }   // 说明牌看完就收起来，点 ? 再打开
    }
    else if (state === 'end') {
      const before = endT; endT += dt;
      if (Math.random() < dt * 14) puff(look.x + (Math.random() - 0.5) * 16, look.y + 6.5, look.z + (Math.random() - 0.5) * 8, ['#ff6b8a', '#ffd54a', '#5cc4ff', '#8be04e'], 5, { speed: 1.5, up: -0.5, g: 2.5, size: 0.13, life: 2.4, spread: 3 });
      for (const c of game.chars) { c.vx *= 0.9; c.vz *= 0.9; if (c.kind === 'gone') c.die = Math.max(0, c.die - dt); }
      for (const pl of game.players) if (!pl.ground) { const h = Sim.supportAt(pl.x, pl.z, pl.y) || 0; pl.y = Math.max(h, pl.y - dt * 5); pl.ground = pl.y === h; }
      if (before < 1.3 && endT >= 1.3) finish();
    }
    drawCam(dt);
    for (const ev of game.events.splice(0)) handle(ev);
    if (wind) wind.gain.setTargetAtTime(!muted && state === 'play' && !game.player.ground ? 0.05 : 0, ac.currentTime, 0.12);
    if (world.tick) world.tick(clockT, game.player);   // game.player 是这台屏幕跟着的人：他走到 LAB 大门后面时，门会变透明
    drawChars(dt); drawDots(dt); radar(dt);
    renderer.shadowMap.needsUpdate = !lazy || frames % 2 === 0;
    renderer.info.reset(); renderer.render(scene, cam);
    // 平板太慢：先让影子隔一帧画一次，还慢就降一点清晰度，保证流畅
    if (raw < 0.25) { slow += raw; if (++frames === 90) { if (slow / 90 > 0.024 && !lazy) lazy = true; else if (slow / 90 > 0.024 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); resize(); } slow = frames = 0; } }
  }
  // 开始前把所有东西（云、枪、僵尸……）先画一遍，免得玩到一半第一次出现时卡一下
  function warm() {
    const all = [], packs = [iceM, flameM, glowM, coreM, helmM, bangM, dots, bolts], old = packs.map(m => m.count);
    ['ice', 'fire', 'bolt'].forEach((fx, i) => M.tint(view[i].zombie, fx));
    for (const m of packs) m.count = 1; shades = 1;
    for (const top of scene.children) if (!Object.values(built).some(w => w !== world && w.root === top)) top.traverse(o => { all.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    cam.position.set(0, 14, 24); cam.lookAt(0, 0, 0); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
    for (const [o, v, f] of all) { o.visible = v; o.frustumCulled = f; }
    for (let i = 0; i < 3; i++) M.tint(view[i].zombie, null);
    packs.forEach((m, i) => { m.count = old[i]; });
  }
  newGame(); hud(); warm(); fromLink();
  window.zombieTag = { get game() { return game; }, get duo() { return duo; }, get state() { return state; }, get map() { return map; }, get world() { return world; }, info: renderer.info };
  requestAnimationFrame(frame);
}
