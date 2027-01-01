// 学校地图
// 只有数据，不碰画面：sim.js 用它算碰撞和停靠，画面按同一份数据摆放。能走的范围是 Sim.FIELD，能飞到的范围是 Sim.SKY。
// 北边中间是教学楼和操场，西北是游乐场，东北是跑道和足球场，南边中间是花园，西南是交通小镇，东南是小农场。
(function (root) {
  // 障碍物：圆形 {x,z,r,h} 或方形 {x,z,w,d,h}。画面按同一份数据摆放。
  const OBST = [
    // 操场
    { type: 'planter', x: -8, z: 4, r: 1.7, h: 1.3 },
    { type: 'planter', x: 3.5, z: -4.5, r: 1.7, h: 1.3 },
    { type: 'tower', x: -16.5, z: 4, w: 2.6, d: 2.6, h: 3.2 },
    { type: 'slide', x: -16.5, z: 6.6, w: 1.2, d: 2.8, h: 1.6 },
    { type: 'goal', x: -20.6, z: -3, w: 2, d: 6.4, h: 2.4 },
    { type: 'hoop', x: 15, z: -10.2, r: 0.55, h: 3.2 },
    { type: 'bench', x: -10.5, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: 7, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: 13.5, z: 7.5, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: -16, z: 10, w: 3.4, d: 1, h: 0.58 },
    // 游乐场
    { type: 'swing', x: -35, z: -6.3, w: 6, d: 1.6, h: 2.4 },
    { type: 'dome', x: -27.3, z: -5.5, r: 1.9, h: 1.8 },
    { type: 'fort', x: -37.2, z: 2.2, w: 7, d: 2.6, h: 2.2 },
    { type: 'fortslide', x: -39.4, z: 4.9, w: 1.2, d: 2.6, h: 1.1 },
    { type: 'seesaw', x: -28.8, z: 1.6, w: 4.2, d: 0.8, h: 0.7 },
    { type: 'spinner', x: -29, z: 8.6, r: 1.5, h: 0.35 },
    { type: 'castle', x: -37.6, z: 11, r: 1.1, h: 1 },
    // 跑道和足球场
    { type: 'pitchgoal', x: 33.7, z: -5.3, w: 5, d: 1.6, h: 2.2, face: 1 },
    { type: 'pitchgoal', x: 33.7, z: 14.3, w: 5, d: 1.6, h: 2.2, face: -1 },
    { type: 'hurdle', x: 26.4, z: -0.8, w: 1.8, d: 0.3, h: 0.8 },
    { type: 'hurdle', x: 26.4, z: 5, w: 1.8, d: 0.3, h: 0.8 },
    { type: 'podium', x: 24.6, z: 20.6, w: 1.2, d: 1.2, h: 0.6, n: 2 },
    { type: 'podium', x: 25.8, z: 20.6, w: 1.2, d: 1.2, h: 0.9, n: 1 },
    { type: 'podium', x: 27, z: 20.6, w: 1.2, d: 1.2, h: 0.4, n: 3 },
    // 花园
    { type: 'pool', x: 0, z: 27, r: 3.5, h: 0.2 },
    { type: 'fountain', x: 0, z: 27, r: 0.9, h: 2 },
    { type: 'hedge', x: -8.6, z: 21.2, w: 4.4, d: 0.9, h: 0.95 },
    { type: 'hedge', x: 8.6, z: 21.2, w: 4.4, d: 0.9, h: 0.95 },
    { type: 'hedge', x: -8.6, z: 32.8, w: 4.4, d: 0.9, h: 0.95 },
    { type: 'hedge', x: 8.6, z: 32.8, w: 4.4, d: 0.9, h: 0.95 },
    { type: 'picnic', x: -15.5, z: 22.5, r: 1.3, h: 2.4 },
    { type: 'picnic', x: 15.5, z: 22.5, r: 1.3, h: 2.4 },
    // 交通小镇
    { type: 'bus', x: -39.7, z: 27, w: 2.4, d: 6.4, h: 2.4 },
    { type: 'car', x: -32.5, z: 18.7, w: 2.5, d: 1.3, h: 1.05, c: 0 },
    { type: 'car', x: -29, z: 34.2, w: 2.5, d: 1.3, h: 1.05, c: 1 },
    { type: 'light', x: -33.5, z: 26.5, r: 0.45, h: 3.2 },
    // 小农场
    { type: 'coop', x: 39, z: 25, w: 3, d: 2.2, h: 1.3 },
    { type: 'hay', x: 31.6, z: 23.6, w: 2.4, d: 1.2, h: 1.2 },
    { type: 'pumpkin', x: 29.4, z: 33.4, r: 1.1, h: 1.3 },
    { type: 'pumpkin', x: 38.6, z: 33.2, r: 0.9, h: 1.05 },
    { type: 'scarecrow', x: 34.2, z: 29.6, r: 0.4, h: 2.2 }
  ];

  // 树 [x, z, 大小, 颜色：0 绿 1 粉 2 黄]，都种在围栏外面
  const TREES = [[-8.2, -14.6, 0.85, 0], [20, -14.6, 0.9, 0], [-19, -14.8, 0.9, 1], [-25.6, -15.4, 1.15, 0], [25.4, -15.4, 1.1, 0], [-45.4, -14.6, 1.15, 0], [45.6, -14.4, 1.2, 0],
    [-47, -5.5, 1.05, 0], [-47.2, 3.5, 1.15, 1], [-47, 12.5, 1, 0], [-47.2, 21.5, 1.1, 2], [-47, 30.5, 1.05, 0], [47.2, -6.5, 1, 1], [47, 16, 1.1, 0], [47.2, 25, 1.05, 2], [47, 34, 1.1, 0]];
  const CLOUDS = [[-11, 12, -3], [9, 13.5, -5], [-1, 15.5, -9], [19, 11, 4], [-33, 12.5, -3], [-24, 14.5, 12], [-36, 12, 21], [-12, 13, 18], [3, 15, 14], [20, 14, 19], [34, 12, 9], [36, 14, 25], [-22, 12.5, 32], [8, 12.5, 32]];   // [x, 高度, z]

  const on = (type, name, w, d, up = 0.05) => OBST.filter(o => o.type === type).map(o => ({ name, x: o.x, z: o.z, w: w || o.w, d: d || o.d, top: o.h + up }));
  // 可以停的地方：飞到上面松手，就会站住。slope 是斜屋顶的坡度
  const PERCH = [
    { name: 'roof', x: 0, z: -20.4, w: 46.6, d: 6.6, top: 7.27 },
    { name: 'gable', x: 0, z: -16.8, w: 14, d: 3.1, top: 10.9, slope: 0.405 },
    { name: 'canopy', x: 0, z: -14.85, w: 7.6, d: 1.5, top: 4.36 },
    { name: 'library', x: -35.5, z: -19.6, w: 15.6, d: 6.6, top: 5.47 },
    { name: 'house', x: 35.5, z: -19.6, w: 13.6, d: 6.6, top: 4.72 },
    { name: 'score', x: 34, z: -13.2, w: 5, d: 0.7, top: 4.95 },
    { name: 'board', x: 15, z: -9.65, w: 3, d: 0.8, top: 5.42 },
    { name: 'rim', x: 15, z: -8.95, w: 1.2, d: 1.1, top: 3.86 },
    { name: 'goal', x: -20.2, z: -3, w: 1.4, d: 6.4, top: 2.48 },
    { name: 'tower', x: -16.5, z: 4, w: 2.8, d: 2.8, top: 3.22 },
    ...on('bench', 'bench', 3.2, 0.9, 0.02),
    ...on('planter', 'planter', 1.8, 1.8, 0.15),
    ...on('swing', 'swing', 6, 0.5, 0.15), ...on('dome', 'dome', 1.6, 1.6), ...on('fort', 'fort', 0, 0, 0.02), ...on('seesaw', 'seesaw', 3.8, 0.6), ...on('spinner', 'spinner', 2.3, 2.3, 0.03), ...on('castle', 'castle', 1.3, 1.3),
    ...OBST.filter(o => o.type === 'pitchgoal').map(o => ({ name: 'goal', x: o.x, z: o.z + o.face * 0.3, w: 5, d: 1.1, top: 2.28 })),
    ...on('podium', 'podium', 0, 0, 0.02),
    // 水池很浅，可以站进去踩水
    { name: 'pool', x: 0, z: 27, w: 6.6, d: 2.4, top: 0.2 }, { name: 'pool', x: 0, z: 27, w: 5, d: 5, top: 0.2 }, { name: 'pool', x: 0, z: 27, w: 2.4, d: 6.6, top: 0.2 },
    ...on('fountain', 'fountain', 1.2, 1.2), ...on('hedge', 'hedge', 4.2, 0.8), ...on('picnic', 'umbrella', 1.7, 1.7, 0.12),
    ...on('bus', 'bus', 2.2, 5.6, 0.06), ...on('car', 'car', 1.3, 1.1, 0.05),
    { name: 'coop', x: 39, z: 25, w: 3.4, d: 2.5, top: 2.1, slope: 0.45 }, ...on('hay', 'hay', 0, 0, 0.02), ...on('pumpkin', 'pumpkin', 1.1, 1.1, 0.08),
    ...[0.6, 1.2, 1.8].map((h, i) => ({ name: 'stand', x: 45.7 + i * 1.2, z: 5, w: 1.2, d: 12, top: h })),
    ...TREES.map(t => ({ name: 'tree', x: t[0] + 0.3 * t[2], z: t[1], w: 2 * t[2], d: 1.8 * t[2], top: 6.35 * t[2] })),
    ...CLOUDS.map(c => ({ name: 'cloud', x: c[0], z: c[2], w: 4.2, d: 2.4, top: c[1] }))
  ];
  // 实心的楼，不能穿过去（都在能走的范围外面）
  const SOLID = [{ x: 0, z: -20.4, w: 46, d: 6, h: 7.2 }, { x: 0, z: -16.8, w: 12, d: 2.4, h: 8.2 }, { x: -35.5, z: -19.6, w: 15, d: 6, h: 5.4 }, { x: 35.5, z: -19.6, w: 13, d: 6, h: 4.65 },
    ...[0.6, 1.2, 1.8].map((h, i) => ({ x: 45.7 + i * 1.2, z: 5, w: 1.2, d: 12, h }))];
  // 演示时飞去哪些地方 [x, z, 高度]：绕整个学校一圈
  const STOPS = [[0, 5, 0], [15, -9.3, 5.42], [33.7, -5, 2.28], [34, 9, 12], [29.4, 33.4, 1.38], [15.5, 22.5, 2.52], [0, 27, 2.05], [-15.5, 22.5, 2.52], [-39.7, 27, 2.46], [-37.2, 2.2, 2.22], [-16.5, 4, 3.22], [-1.5, -15, 4.36]];
  const map = { OBST, TREES, CLOUDS, PERCH, SOLID, STOPS, rise: 7.5, fall: 5 };
  if (typeof module !== 'undefined') module.exports = map; else (root.MapData = root.MapData || {}).school = map;
})(this);
