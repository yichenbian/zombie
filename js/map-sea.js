// 海底地图
// 只有数据，不碰画面：sim.js 用它算碰撞和停靠，画面按同一份数据摆放。能走的范围是 Sim.FIELD，能飞到的范围是 Sim.SKY。
(function (root) {
  const OBST = [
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
    { type: 'table', x: -13.5, z: 10.8, r: 1.1, h: 1.1 }
  ];
  const ROCKS = [[-25.6, -10, 2, 5.5], [-26, -2, 1.8, 7], [-26.2, 7, 2.2, 4.6], [26, -9, 2, 6.6], [26.4, -1, 1.8, 4.8]];   // [x, z, 粗细, 高度]
  const FLOAT = { whale: [-11, 12, -3], turtle: [9, 13.5, -5], jelly: [[-1, 15.5, -9], [19, 11, 4]] };   // [x, 高度, z]
  const SHIP = { x: -4, z: -17.6 }, SUB = { x: 17.5, z: -16.6 };
  const PERCH = [
    { name: 'deck', x: SHIP.x + 2, z: SHIP.z, w: 15, d: 4.6, top: 4.7 },
    { name: 'castle', x: SHIP.x - 9.3, z: SHIP.z, w: 5.4, d: 5.4, top: 7.7 },
    { name: 'nest', x: SHIP.x + 1.5, z: SHIP.z, w: 1.9, d: 1.9, top: 11.2 },
    { name: 'sub', x: SUB.x, z: SUB.z, w: 6.4, d: 1.8, top: 4.2 },
    { name: 'hatch', x: SUB.x - 0.4, z: SUB.z, w: 2, d: 1.5, top: 5.9 },
    { name: 'temple', x: -17.4, z: -5.5, w: 6.4, d: 1.7, top: 5.2 },
    { name: 'stump', x: -12, z: -9.2, w: 1.3, d: 1.3, top: 1.95 },
    { name: 'tower', x: -16.5, z: 4.5, w: 2.6, d: 2.6, top: 3.22 },
    { name: 'chest', x: 14.5, z: -5.5, w: 2.2, d: 1.3, top: 1.45 },
    { name: 'clam', x: 13, z: 6.6, w: 2, d: 1.6, top: 0.82 },
    { name: 'ledge', x: 29.4, z: 9.5, w: 8, d: 9, top: 3.7 },
    ...OBST.filter(o => o.type === 'coral').map(o => ({ name: 'coral', x: o.x, z: o.z, w: 1.8, d: 1.8, top: 1.45 })),
    ...OBST.filter(o => o.type === 'table').map(o => ({ name: 'table', x: o.x, z: o.z, w: 2.2, d: 2.2, top: 1.2 })),
    ...ROCKS.map(k => ({ name: 'rock', x: k[0], z: k[1], w: k[2] * 1.3, d: k[2] * 1.3, top: k[3] })),
    { name: 'whale', x: FLOAT.whale[0], z: FLOAT.whale[2], w: 4.6, d: 1.9, top: FLOAT.whale[1] },
    { name: 'turtle', x: FLOAT.turtle[0], z: FLOAT.turtle[2], w: 2.4, d: 1.9, top: FLOAT.turtle[1] },
    ...FLOAT.jelly.map(c => ({ name: 'jelly', x: c[0], z: c[2], w: 2.2, d: 2.2, top: c[1] }))
  ];
  const SOLID = [{ x: SHIP.x + 0.5, z: SHIP.z, w: 23, d: 5.4, h: 4.6 }, { x: SHIP.x - 9.3, z: SHIP.z, w: 5.2, d: 5.4, h: 7.6 }, { x: SUB.x, z: SUB.z, w: 9, d: 3.4, h: 3.9 }, { x: 29.4, z: 9.5, w: 8, d: 9, h: 3.6 }];
  const STOPS = [[0, 5, 0], [-1, -17.6, 4.7], [8, 6, 0], [9, -5, 13.5], [17.5, -16.6, 4.2], [-8, 8, 0], [-16.5, 4.5, 3.22], [-11, -3, 12]];
  const map = { OBST, ROCKS, FLOAT, SHIP, SUB, PERCH, SOLID, STOPS, rise: 6.8, fall: 4 };
  if (typeof module !== 'undefined') module.exports = map; else (root.MapData = root.MapData || {}).sea = map;
})(this);
