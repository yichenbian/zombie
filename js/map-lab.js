// 僵尸实验室地图：西边是夜里的操场，东边是没有屋顶的地下实验室，中间隔一道墙
// 只有数据，不碰画面：sim.js 用它算碰撞和停靠，画面按同一份数据摆放（lab-yard.js 画操场，lab-room.js 画实验室，lab.js 画墙和 LAB 大门）
// 从操场进实验室有两条路：北边斜着的 LAB 大门，南边墙上的大洞
(function (root) {
  // 障碍物：圆形 {x,z,r,h} 或方形 {x,z,w,d,h}。画面按同一份数据摆放。
  const OBST = [
    // 中间的墙。一段就是一整块，僵尸才知道从哪头绕过去。LAB 大门架在第一段的南头和第二段的北头之间
    { type: 'wall', x: 7, z: -9.25, w: 2, d: 4.5, h: 3.4 },
    { type: 'wall', x: 14.5, z: 10.5, w: 2, d: 23, h: 3.4 },
    { type: 'wall', x: 14.5, z: 33.5, w: 2, d: 9, h: 3.4 },
    // 操场
    { type: 'goal', x: -24.6, z: -2, w: 2, d: 6.4, h: 2.4 },
    { type: 'hoop', x: 1, z: -10.2, r: 0.55, h: 3.2 },
    { type: 'bench', x: -18, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: -6, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'planter', x: -7, z: 6, r: 1.7, h: 1.3 },
    { type: 'jack', x: 8.6, z: 8.5, r: 1.6, h: 2.2 },
    { type: 'bin', x: -13.5, z: 10.5, r: 0.85, h: 1.5 },
    { type: 'slimebarrel', x: 4.1, z: -10.1, r: 0.6, h: 1.3 },
    { type: 'barrier', x: -20, z: 8.5, w: 2.6, d: 0.5, h: 1 },
    { type: 'barrier', x: 5.5, z: 13.8, w: 2.6, d: 0.5, h: 1 },
    // 旧游乐场
    { type: 'swing', x: -36, z: -6.5, w: 6, d: 1.6, h: 2.4 },
    { type: 'webdome', x: -30, z: 8, r: 1.9, h: 1.8 },
    { type: 'fort', x: -37.5, z: 3, w: 7, d: 2.6, h: 2.2 },
    { type: 'spinner', x: -30.5, z: -0.5, r: 1.5, h: 0.35 },
    // 小墓园
    { type: 'tomb', x: -39, z: 15, w: 1.2, d: 0.5, h: 1.2, n: 0 },
    { type: 'tomb', x: -35, z: 15.6, w: 1.2, d: 0.5, h: 1.2, n: 1 },
    { type: 'tomb', x: -31, z: 15, w: 1.2, d: 0.5, h: 1.2, n: 2 },
    { type: 'tomb', x: -39, z: 20, w: 1.2, d: 0.5, h: 1.2, n: 1 },
    { type: 'tomb', x: -35, z: 20.6, w: 1.2, d: 0.5, h: 1.2, n: 2 },
    { type: 'tomb', x: -31, z: 20, w: 1.2, d: 0.5, h: 1.2, n: 0 },
    { type: 'tomb', x: -27, z: 17.6, w: 1.2, d: 0.5, h: 1.2, n: 1 },
    { type: 'tomb', x: -29.5, z: 25.5, w: 1.2, d: 0.5, h: 1.2, n: 2 },
    { type: 'crypt', x: -36.5, z: 32, w: 5, d: 3, h: 2.6 },
    { type: 'deadtree', x: -40.5, z: 26, r: 0.5, h: 3.4 },
    { type: 'post', x: -24.5, z: 24, r: 0.4, h: 2.6 },
    { type: 'post', x: -24.5, z: 29, r: 0.4, h: 2.6 },
    // 南瓜地
    { type: 'cauldron', x: -5, z: 24, r: 1.5, h: 1.3 },
    { type: 'log', x: -9.4, z: 24, w: 0.8, d: 2.6, h: 0.5 },
    { type: 'log', x: -0.6, z: 24, w: 0.8, d: 2.6, h: 0.5 },
    { type: 'hay', x: -14, z: 33, w: 2.4, d: 1.2, h: 1.2 },
    { type: 'pumpkin', x: -17, z: 18.5, r: 1.1, h: 1.3 },
    { type: 'pumpkin', x: -12.6, z: 17.2, r: 0.8, h: 1 },
    { type: 'pumpkin', x: 3.4, z: 18.6, r: 0.9, h: 1.1 },
    { type: 'pumpkin', x: -18.4, z: 30.5, r: 0.9, h: 1.1 },
    { type: 'scarecrow', x: -14.5, z: 23.4, r: 0.4, h: 2.2 },
    { type: 'bus', x: 3.5, z: 32.6, w: 6.4, d: 2.4, h: 2.4 },
    { type: 'crate', x: 9.4, z: 21, w: 1.5, d: 1.5, h: 1.3 },
    // 实验室
    { type: 'deck', x: 36.5, z: 1, w: 9, d: 4.5, h: 1 },
    { type: 'step', x: 31.4, z: 1, w: 1.2, d: 2.6, h: 0.5 },
    { type: 'brain', x: 38.6, z: 0.6, r: 1.5, h: 3.9 },
    { type: 'rack', x: 20.5, z: 3.6, w: 3.2, d: 1.4, h: 1.1 },
    { type: 'pod', x: 17.7, z: 9, r: 0.95, h: 2.2, n: 0 },
    { type: 'pod', x: 17.7, z: 13.2, r: 0.95, h: 2.2, n: 1 },
    { type: 'pod', x: 17.7, z: 17.4, r: 0.95, h: 2.2, n: 2 },
    { type: 'tesla', x: 27.5, z: 9, r: 1.1, h: 3.8 },
    { type: 'labcrate', x: 31.5, z: -9.9, w: 1.7, d: 1.7, h: 1.4 },
    { type: 'labcrate', x: 23.4, z: -9.9, w: 1.7, d: 1.7, h: 1.4 },
    { type: 'arm', x: 32.5, z: 13.4, r: 1, h: 1.4 },
    { type: 'belt', x: 32.5, z: 16.8, w: 9, d: 1.6, h: 0.9 },
    { type: 'chute', x: 42.2, z: 9, w: 2, d: 5.5, h: 2.4 },
    { type: 'server', x: 41.8, z: 21, w: 1.6, d: 3, h: 2.6 },
    { type: 'server', x: 41.8, z: 33, w: 1.6, d: 3, h: 2.6 },
    { type: 'desk', x: 36.4, z: 24.4, w: 3, d: 1.2, h: 1.2 },
    { type: 'desk', x: 36.4, z: 30, w: 3, d: 1.2, h: 1.2 },
    { type: 'pool', x: 23, z: 31.4, r: 3.2, h: 0.2 },
    { type: 'pump', x: 23, z: 31.4, r: 0.8, h: 2 },
    { type: 'toxic', x: 30.4, z: 35, r: 0.6, h: 1.3 },
    { type: 'toxic', x: 32.8, z: 35.2, r: 0.6, h: 1.3 },
    { type: 'toxic', x: 18.6, z: -9.9, r: 0.6, h: 1.3 }
  ];

  // 枯树 [x, z, 大小]，树杈上有个平平的鸟窝，能停
  const TREES = [[-33.6, -14.8, 1.1], [-39.6, -15.6, 1.2], [-45.6, -14.5, 1.1], [-47, -5, 1], [-47.2, 5, 1.1], [-47, 15, 1], [-47.2, 25, 1.1], [-47, 34, 1], [-40.5, 26, 0.75]];
  const CLOUDS = [[-11, 12, -3], [2, 14, -6], [-33, 12.5, -3], [-24, 14.5, 12], [-36, 12, 24], [-10, 13, 18], [4, 12.5, 30], [-20, 12.5, 33]];   // 操场上空的云 [x, 高度, z]
  const DRONES = [[20, 11, 3], [33, 12.5, -4], [38, 11.5, 14], [25, 13, 19], [34, 12, 29]];   // 实验室上空的飞碟，也能停 [x, 高度, z]

  const on = (type, name, w, d, up = 0.05) => OBST.filter(o => o.type === type).map(o => ({ name, x: o.x, z: o.z, w: w || o.w, d: d || o.d, top: o.h + up }));
  // LAB 大门：从 (x0,z0) 到 (x1,z1) 斜着架在两段墙的头上，clear 是门洞多高，top 是最上面多高
  const GATE = { x0: 7, z0: -7, x1: 14.5, z1: -1, clear: 4.6, top: 6.95 };
  // 可以停的地方：飞到上面松手，就会站住。slope 是斜屋顶的坡度
  const PERCH = [
    { name: 'roof', x: -12, z: -20.4, w: 36.6, d: 6.6, top: 7.27 },
    { name: 'gable', x: -12, z: -16.8, w: 14, d: 3.1, top: 10.9, slope: 0.405 },
    { name: 'canopy', x: -12, z: -14.85, w: 7.6, d: 1.5, top: 4.36 },
    { name: 'board', x: 1, z: -9.65, w: 3, d: 0.8, top: 5.42 },
    { name: 'rim', x: 1, z: -8.95, w: 1.2, d: 1.1, top: 3.86 },
    { name: 'goal', x: -24.2, z: -2, w: 1.4, d: 6.4, top: 2.48 },
    // 斜着的门顶，用几个小方块拼
    ...[0.2, 0.5, 0.8].map(k => ({ name: 'gate', x: GATE.x0 + (GATE.x1 - GATE.x0) * k, z: GATE.z0 + (GATE.z1 - GATE.z0) * k, w: 2.6, d: 2.2, top: GATE.top })),
    ...on('wall', 'wall', 1.8, 0),
    ...on('bench', 'bench', 3.2, 0.9, 0.02), ...on('planter', 'planter', 1.8, 1.8, 0.15), ...on('jack', 'jack', 1.5, 1.5), ...on('bin', 'bin', 1.1, 1.1),
    ...on('swing', 'swing', 6, 0.5, 0.15), ...on('webdome', 'dome', 1.6, 1.6), ...on('fort', 'fort', 0, 0, 0.02), ...on('spinner', 'spinner', 2.3, 2.3, 0.03),
    ...on('crypt', 'crypt', 4.6, 2.6), ...on('tomb', 'tomb', 1, 0.5), ...on('log', 'log', 0.7, 2.4, 0.03), ...on('hay', 'hay', 0, 0, 0.02), ...on('pumpkin', 'pumpkin', 1, 1, 0.08), ...on('bus', 'bus', 5.6, 2.2, 0.06), ...on('crate', 'crate', 0, 0, 0.02),
    { name: 'labwall', x: 26.5, z: -16.5, w: 40.6, d: 3, top: 6.45 }, { name: 'sidewall', x: 45.4, z: 13, w: 2, d: 50, top: 4.05 },
    { name: 'tank', x: 19.5, z: -13.1, w: 4.4, d: 3.2, top: 6.65 }, { name: 'console', x: 27, z: -13.2, w: 6, d: 2.6, top: 3.65 }, { name: 'silo', x: 41, z: -13.1, w: 3.6, d: 3.2, top: 5.55 },
    ...on('deck', 'deck', 0, 0, 0.02), ...on('step', 'step', 0, 0, 0.02), ...on('brain', 'brain', 2, 2), ...on('rack', 'rack', 0, 0, 0.02), ...on('pod', 'pod', 1.2, 1.2), ...on('tesla', 'tesla', 1.3, 1.3),
    ...on('labcrate', 'labcrate', 0, 0, 0.02), ...on('belt', 'belt', 0, 0, 0.02), ...on('chute', 'chute', 1.8, 5.5), ...on('server', 'server', 0, 0, 0.02), ...on('desk', 'desk', 0, 0, 0.02),
    // 粘液池很浅，可以站进去踩
    { name: 'pool', x: 23, z: 31.4, w: 6, d: 2.2, top: 0.2 }, { name: 'pool', x: 23, z: 31.4, w: 4.5, d: 4.5, top: 0.2 }, { name: 'pool', x: 23, z: 31.4, w: 2.2, d: 6, top: 0.2 }, ...on('pump', 'pump', 1.1, 1.1),
    ...TREES.map(t => ({ name: 'tree', x: t[0], z: t[1], w: 1.8 * t[2], d: 1.6 * t[2], top: 5.2 * t[2] })),
    ...CLOUDS.map(c => ({ name: 'cloud', x: c[0], z: c[2], w: 4.2, d: 2.4, top: c[1] })), ...DRONES.map(c => ({ name: 'drone', x: c[0], z: c[2], w: 3.2, d: 2.4, top: c[1] }))
  ];
  // 实心的楼和大机器，不能穿过去（都在能走的范围外面）
  const SOLID = [{ x: -12, z: -20.4, w: 36, d: 6, h: 7.2 }, { x: -12, z: -16.8, w: 12, d: 2.4, h: 8.2 }, { x: 7, z: -13.4, w: 2, d: 3.2, h: 3.4 },
    { x: 26.5, z: -16.5, w: 41, d: 3, h: 6.4 }, { x: 45.4, z: 13, w: 2, d: 50, h: 4 }, { x: 19.5, z: -13.1, w: 4.8, d: 3.6, h: 6.6 }, { x: 27, z: -13.2, w: 6, d: 2.8, h: 3.6 }, { x: 41, z: -13.1, w: 4, d: 3.6, h: 5.5 }];
  // 演示时飞去哪些地方 [x, z, 高度]：绕一圈，操场和实验室都去
  const STOPS = [[0, 4, 0], [1, -9.3, 5.42], [10.75, -4, 6.95], [19.5, -13.1, 6.65], [38.6, 0.6, 3.95], [38, 14, 11.5], [23, 31.4, 2.05], [3.5, 32.6, 2.46], [-36.5, 32, 2.65], [-37.5, 3, 2.22], [-24, -2, 2.48], [-12, -15, 4.36]];
  // 能玩的东西，规则在 sim.js 的“玩具”那一段，样子在 toys.js
  const TOYS = {
    g: 14,   // 球落下来有多快
    BALLS: [{ kind: 'soccer', x: -15.5, z: -2, r: 0.32 }, { kind: 'soccer', x: 34.5, z: 9, r: 0.32 }, { kind: 'hoop', x: 1, z: -3.5, r: 0.36 }, { kind: 'big', x: 23.2, z: 15.4, r: 1.1 }],
    GOALS: [{ x: -23.6, z: -2, w: 6.4, h: 2.4, nx: 1, nz: 0, net: true }, { x: 41.2, z: 9, w: 5.5, h: 2.4, nx: -1, nz: 0, net: true }],   // 第二个是实验室的大嘴机器
    AIM: { x: 1, z: -8.95, y: 3.75 },   // 篮筐
    PADS: [{ x: -13, z: 2, r: 1.5 }, { x: -19.5, z: 25, r: 1.5 }, { x: 26.5, z: 2.5, r: 1.5 }, { x: 29.5, z: 27, r: 1.5 }],   // 蹦床
    PINS: { x: 23.2, z: 21 },   // 保龄球瓶最前面的那个，后面三排往南摆
    AIR: [[4.5, 5, 1], [-7, 7, 1], [-12, 8.5, 8], [2, 6.5, 10], [-28, 6, -1], [-36, 7.5, 9], [-33, 6, 19], [-25, 7, 27], [-8, 6.5, 21], [5, 7, 26], [22, 6, -3], [31, 7.5, 6], [36, 6, 19], [27, 7, 31]]   // 气球 [x, 高度, z]
  };
  const map = { TOYS, OBST, TREES, CLOUDS, DRONES, GATE, PERCH, SOLID, STOPS, rise: 7.5, fall: 5 };
  if (typeof module !== 'undefined') module.exports = map; else (root.MapData = root.MapData || {}).lab = map;
})(this);
