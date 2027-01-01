// 学校地图
// 只有数据，不碰画面：sim.js 用它算碰撞和停靠，画面按同一份数据摆放。能走的范围是 Sim.FIELD，能飞到的范围是 Sim.SKY。
(function (root) {
  // 障碍物：圆形 {x,z,r,h} 或方形 {x,z,w,d,h}。画面按同一份数据摆放。
  const OBST = [
    { type: 'planter', x: -8, z: 4, r: 1.7, h: 1.3 },
    { type: 'planter', x: 3.5, z: -4.5, r: 1.7, h: 1.3 },
    { type: 'tower', x: -16.5, z: 4, w: 2.6, d: 2.6, h: 3.2 },
    { type: 'slide', x: -16.5, z: 6.6, w: 1.2, d: 2.8, h: 1.6 },
    { type: 'goal', x: -20.6, z: -3, w: 2, d: 6.4, h: 2.4 },
    { type: 'hoop', x: 15, z: -10.2, r: 0.55, h: 3.2 },
    { type: 'bench', x: -10.5, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: 7, z: -10.4, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: 13.5, z: 7.5, w: 3.4, d: 1, h: 0.58 },
    { type: 'bench', x: -16, z: 10, w: 3.4, d: 1, h: 0.58 }
  ];

  // 树 [x, z, 大小]
  const TREES = [[-25.5, -11, 1.25], [-26, -4.5, 1.1], [-26.5, 2.5, 1.25], [-25.8, 9, 1.05], [25.8, -11, 1.25], [26.6, -5, 1.1], [27, 1, 1.0], [-8.2, -14.6, 0.85], [20, -14.6, 0.9], [-19, -14.8, 0.9]];
  const CLOUDS = [[-11, 12, -3], [9, 13.5, -5], [-1, 15.5, -9], [19, 11, 4]];   // [x, 高度, z]

  // 可以停的地方：飞到上面松手，就会站住。slope 是斜屋顶的坡度
  const PERCH = [
    { name: 'roof', x: 0, z: -20.4, w: 46.6, d: 6.6, top: 7.27 },
    { name: 'gable', x: 0, z: -16.8, w: 14, d: 3.1, top: 10.9, slope: 0.405 },
    { name: 'canopy', x: 0, z: -14.85, w: 7.6, d: 1.5, top: 4.36 },
    { name: 'house', x: 29.4, z: 9.5, w: 8.6, d: 9.6, top: 3.72 },
    { name: 'board', x: 15, z: -9.65, w: 3, d: 0.8, top: 5.42 },
    { name: 'rim', x: 15, z: -8.95, w: 1.2, d: 1.1, top: 3.86 },
    { name: 'goal', x: -20.2, z: -3, w: 1.4, d: 6.4, top: 2.48 },
    { name: 'tower', x: -16.5, z: 4, w: 2.8, d: 2.8, top: 3.22 },
    ...OBST.filter(o => o.type === 'bench').map(o => ({ name: 'bench', x: o.x, z: o.z, w: 3.2, d: 0.9, top: 0.6 })),
    ...OBST.filter(o => o.type === 'planter').map(o => ({ name: 'planter', x: o.x, z: o.z, w: 1.8, d: 1.8, top: 1.45 })),
    ...TREES.map(t => ({ name: 'tree', x: t[0] + 0.3 * t[2], z: t[1], w: 2 * t[2], d: 1.8 * t[2], top: 6.35 * t[2] })),
    ...CLOUDS.map(c => ({ name: 'cloud', x: c[0], z: c[2], w: 4.2, d: 2.4, top: c[1] }))
  ];
  // 实心的楼，不能穿过去
  const SOLID = [{ x: 0, z: -20.4, w: 46, d: 6, h: 7.2 }, { x: 0, z: -16.8, w: 12, d: 2.4, h: 8.2 }, { x: 29.4, z: 9.5, w: 8, d: 9, h: 3.6 }];
  const STOPS = [[0, 5, 0], [15, -9.3, 5.42], [8, 6, 0], [9, -5, 13.5], [0, -15, 4.36], [-8, 8, 0], [-16.5, 4, 3.22], [-6, -20, 7.27]];   // 演示时飞去哪些地方 [x, z, 高度]
  const map = { OBST, TREES, CLOUDS, PERCH, SOLID, STOPS, rise: 7.5, fall: 5 };
  if (typeof module !== 'undefined') module.exports = map; else (root.MapData = root.MapData || {}).school = map;
})(this);
