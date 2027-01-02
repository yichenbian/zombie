// 海底地图
// 只有数据，不碰画面：sim.js 用它算碰撞和停靠，画面按同一份数据摆放。能走的范围是 Sim.FIELD，能飞到的范围是 Sim.SKY。
// 分成六块：北边中间是沉船和潜水艇，西北是神庙花园，东北是大珊瑚礁，西南是贝壳小屋，南边中间是贝壳广场，东南是藏宝沙滩。
(function (root) {
  const OBST = [
    // 中间
    { type: 'coral', x: -8, z: 4, r: 1.7, h: 1.3 },
    { type: 'coral', x: 3.5, z: -4.5, r: 1.7, h: 1.3 },
    { type: 'tower', x: -16.5, z: 4.5, w: 2.6, d: 2.6, h: 3.2 },
    { type: 'column', x: -19.6, z: -5.5, r: 0.75, h: 4.3 },
    { type: 'column', x: -15.2, z: -5.5, r: 0.75, h: 4.3 },
    { type: 'stump', x: -12, z: -9.2, r: 0.8, h: 1.9 },
    { type: 'chest', x: 14.5, z: -5.5, w: 2.6, d: 1.7, h: 1.3 },
    { type: 'clam', x: 13, z: 6.5, r: 1.6, h: 0.75 },
    { type: 'table', x: 8.5, z: -9.6, r: 1.1, h: 1.1 },
    { type: 'table', x: 19, z: 10.5, r: 1.1, h: 1.1 },
    { type: 'table', x: -13.5, z: 10.8, r: 1.1, h: 1.1 },
    // 西北：神庙花园
    { type: 'column', x: -35.2, z: -8, r: 0.75, h: 4.3 },
    { type: 'column', x: -30.8, z: -8, r: 0.75, h: 4.3 },
    { type: 'statue', x: -31, z: 1.5, r: 1.6, h: 2.65 },
    { type: 'stump', x: -38.8, z: -2.5, r: 0.8, h: 1.9 },
    { type: 'fallen', x: -38, z: 7, w: 4.6, d: 1.3, h: 1.2 },
    { type: 'vases', x: -24.6, z: 7, r: 1.1, h: 1.5 },
    // 东北：大珊瑚礁
    { type: 'brain', x: 31, z: -5, r: 2.3, h: 2 },
    { type: 'plate', x: 38.3, z: 1.5, r: 1.5, h: 2.25 },
    { type: 'garden', x: 26, z: 3, r: 1.6, h: 1.2 },
    { type: 'clam', x: 33, z: 8.5, r: 1.6, h: 0.75 },
    { type: 'sponge', x: 24, z: -8, r: 1.3, h: 2.15 },
    { type: 'fan', x: 39, z: 11.5, w: 3.2, d: 0.8, h: 2.4 },
    // 西南：贝壳小屋
    { type: 'house', x: -35, z: 17, r: 2, h: 2.45 },
    { type: 'house', x: -24.5, z: 21, r: 2, h: 2.45 },
    { type: 'house', x: -33, z: 29.5, r: 2, h: 2.45 },
    // 南边中间：贝壳广场
    { type: 'throne', x: 0, z: 15.8, r: 1.5, h: 1.1 },
    { type: 'fountain', x: 0, z: 25, r: 2.2, h: 1.2 },
    ...[[-8, 19.5], [8, 19.5], [-8, 31], [8, 31]].map(([x, z]) => ({ type: 'lamp', x, z, r: 0.4, h: 3 })),
    // 东南：藏宝沙滩
    { type: 'anchor', x: 23, z: 18, w: 3, d: 1, h: 2.7 },
    { type: 'chest', x: 31.5, z: 23.5, w: 2.6, d: 1.7, h: 1.3 },
    { type: 'cannon', x: 38, z: 19, w: 3.4, d: 1.5, h: 1.35 },
    { type: 'barrels', x: 19.5, z: 28, r: 1.35, h: 1.3 },
    { type: 'boat', x: 28.5, z: 32, w: 5, d: 2.2, h: 1.1 }
  ];
  const ROCKS = [   // 边上的高石头 [x, z, 粗细, 高度]
    [-47.4, -8, 2, 5.5], [-47.2, 4, 1.8, 7], [-47.6, 16, 2.2, 4.6], [-47.2, 28, 1.9, 6],
    [47.4, -9, 2, 6.6], [47.2, 3, 1.8, 4.8], [47.6, 15, 2.1, 6.2], [47.2, 27, 2, 5], [-23.4, -17.5, 1.9, 5.2], [24.6, -20.5, 1.7, 6.4]
  ];
  // 浮在水里的动物 [x, 背的高度, z]。南边的要高一点，不挡镜头
  const FLOAT = {
    whale: [[-11, 12, -3], [29, 14.6, 15]], turtle: [[9, 13.5, -5], [-21, 14.5, 16], [18, 15, 25]], ray: [[-32, 13.5, 6], [-2, 14.8, 29]],
    jelly: [[-1, 15.5, -9], [19, 11, 4], [-36, 15, 24], [35, 13, -4], [38, 15, 31], [-26, 12.5, -9], [-15, 15.2, 32], [9, 14.6, 19]]
  };
  const SHIP = { x: -4, z: -17.6 }, SUB = { x: 17.5, z: -16.6 };
  const GATES = [[-17.4, -5.5], [-33, -8]];                          // 两根柱子上面架横梁
  const TEMPLE = { x: -36, z: -18.2, w: 15, d: 5.6, h: 6.4 }, LEDGE = { x: 34, z: -17.6, w: 9, d: 7, h: 4.5 };
  const of = (...t) => OBST.filter(o => t.includes(o.type));
  const on = (type, w, d, up = 0.05) => of(type).map(o => ({ name: type, x: o.x, z: o.z, w, d, top: o.h + up }));
  const PERCH = [
    { name: 'deck', x: SHIP.x + 2, z: SHIP.z, w: 15, d: 4.6, top: 4.7 },
    { name: 'castle', x: SHIP.x - 9.3, z: SHIP.z, w: 5.4, d: 5.4, top: 7.7 },
    { name: 'nest', x: SHIP.x + 1.5, z: SHIP.z, w: 1.9, d: 1.9, top: 11.2 },
    { name: 'sub', x: SUB.x, z: SUB.z, w: 6.4, d: 1.8, top: 4.2 },
    { name: 'hatch', x: SUB.x - 0.4, z: SUB.z, w: 2, d: 1.5, top: 5.9 },
    { name: 'temple', x: TEMPLE.x, z: TEMPLE.z, w: TEMPLE.w, d: TEMPLE.d, top: TEMPLE.h + 0.1 },
    { name: 'ledge', x: LEDGE.x, z: LEDGE.z, w: LEDGE.w, d: LEDGE.d, top: LEDGE.h + 0.1 },
    ...GATES.map(([x, z]) => ({ name: 'gate', x, z, w: 6.4, d: 1.7, top: 5.2 })),
    ...on('stump', 1.3, 1.3), ...on('tower', 2.6, 2.6, 0.02), ...on('chest', 2.2, 1.3, 0.15),
    ...of('clam').map(o => ({ name: 'clam', x: o.x, z: o.z + 0.1, w: 2, d: 1.6, top: 0.82 })),
    ...on('coral', 1.8, 1.8, 0.15), ...on('table', 2.2, 2.2, 0.1),
    ...on('statue', 1.3, 1.3), ...on('fallen', 4, 0.7), ...on('brain', 2.2, 2.2), ...on('plate', 3.4, 3.4), ...on('sponge', 1.8, 1.8),
    ...on('house', 2.2, 2.2), ...on('throne', 1.7, 1.3), ...on('fountain', 3, 3), ...on('cannon', 2.2, 0.6), ...on('barrels', 1.7, 1.5), ...on('boat', 3.4, 1.5),
    ...ROCKS.map(k => ({ name: 'rock', x: k[0], z: k[1], w: k[2] * 1.3, d: k[2] * 1.3, top: k[3] })),
    ...FLOAT.whale.map(c => ({ name: 'whale', x: c[0], z: c[2], w: 4.6, d: 1.9, top: c[1] })),
    ...FLOAT.turtle.map(c => ({ name: 'turtle', x: c[0], z: c[2], w: 2.4, d: 1.9, top: c[1] })),
    ...FLOAT.ray.map(c => ({ name: 'ray', x: c[0], z: c[2], w: 2.6, d: 2.2, top: c[1] })),
    ...FLOAT.jelly.map(c => ({ name: 'jelly', x: c[0], z: c[2], w: 2.2, d: 2.2, top: c[1] }))
  ];
  const SOLID = [
    { x: SHIP.x + 0.5, z: SHIP.z, w: 23, d: 5.4, h: 4.6 }, { x: SHIP.x - 9.3, z: SHIP.z, w: 5.2, d: 5.4, h: 7.6 }, { x: SUB.x, z: SUB.z, w: 9, d: 3.4, h: 3.9 }, TEMPLE, LEDGE,
    ...ROCKS.map(k => ({ x: k[0], z: k[1], w: k[2] * 1.5, d: k[2] * 1.5, h: k[3] - 0.1 }))
  ];
  // 演示时转一圈，把每一块都看到
  const STOPS = [[0, 5, 0], [-1, -17.6, 4.7], [-11, -3, 12], [-31, 1.5, 2.7], [-35, 17, 2.5], [-24.5, 21, 2.5], [0, 25, 1.25], [18, 25, 15], [31.5, 23.5, 1.45], [33, 8.5, 0.82], [31, -5, 2.05], [17.5, -16.6, 4.2], [9, -5, 13.5]];
  // 能玩的东西：说明见 map-school.js
  const TOYS = {
    g: 8,
    BALLS: [{ kind: 'soccer', x: 11, z: 1.5, r: 0.32 }, { kind: 'soccer', x: -17.4, z: 0.3, r: 0.32 }, { kind: 'hoop', x: 9, z: 9.5, r: 0.36 }, { kind: 'big', x: 11.8, z: 15.5, r: 1.1 }],
    GOALS: GATES.map(([x, z]) => ({ x, z, w: 2.9, h: 4, nx: 0, nz: 1 })),   // 从两根柱子中间踢过去
    AIM: { x: 13, z: 6.5, y: 0.8, keep: true },   // 珍珠投进大贝壳；keep：进了就留在里面一会儿
    PADS: [{ x: -3.5, z: -2.5, r: 1.5 }, { x: -24, z: 1, r: 1.5 }, { x: 27.5, z: 14.5, r: 1.5 }, { x: -38.5, z: 24, r: 1.5 }],
    PINS: { x: 12, z: 23.5 },
    AIR: [[4.5, 5, 1], [-7, 7, 0.5], [9, 8.5, 8], [-3.5, 9, -3], [19, 6, 0], [31, 6.5, -4], [37, 9, 6], [-24, 8.5, 1], [-33, 7.5, -7], [-31, 6, 22], [-22, 7, 30], [-4, 6, 26], [16.5, 6.5, 20], [30, 7, 27]]
  };
  const map = { TOYS, OBST, ROCKS, FLOAT, SHIP, SUB, GATES, TEMPLE, LEDGE, PERCH, SOLID, STOPS, rise: 6.8, fall: 4 };
  if (typeof module !== 'undefined') module.exports = map; else (root.MapData = root.MapData || {}).sea = map;
})(this);
