// 几种自动玩家，用来看难度。playAll() 同时用几个线程，各玩一批局，返回平均数
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { Sim, HZ, NO, game, dist } = require('./sim.js');
const { CFG } = Sim;

const go = (p, c) => { if (!c) return {}; const d = dist(p, c) || 1; return { x: (c.x - p.x) / d, z: (c.z - p.z) / d }; };
const nearest = (G, ok) => G.chars.filter(ok).sort((a, b) => dist(a, G.player) - dist(b, G.player))[0];
const freeKid = c => c.kind === 'kid' && !c.team, zombie = c => c.kind === 'zombie';

const BOTS = {
  '站着不动': () => NO,
  '小孩乱走': G => { const a = Math.floor(G.t / 1.5) * 2.4; return { x: Math.cos(a), z: Math.sin(a), fly: Math.floor(G.t / 4) % 3 === 0, shoot: Math.floor(G.t / 3) % 2 === 0, gun: Math.floor(G.t / 10) % 4 }; },
  '只找朋友': G => go(G.player, nearest(G, c => freeKid(c) || zombie(c))),
  '很会玩': G => ({ ...go(G.player, nearest(G, freeKid) || nearest(G, zombie)), shoot: true, gun: 2 }),
  '演示机器人': Sim.bot
};
const WHEN = [15, 30, 60, 100];   // 在第几秒数一数

function play(map, bot, games) {
  const o = { len: 0, shortest: Infinity, kills: 0, saved: 0, team: 0, left: 0, all: 0, most: 0, at: WHEN.map(() => [0, 0]) };
  for (let s = 1; s <= games; s++) {
    const G = game(map, s); let most = 0;
    while (!G.over) {
      G.step(1 / HZ, { ...NO, ...BOTS[bot](G) }); G.events.length = 0;
      most = Math.max(most, G.zombies);
      WHEN.forEach((t, i) => { if (Math.abs(G.t - t) < 0.5 / HZ) { o.at[i][0] += G.zombies / games; o.at[i][1] += G.team.length / games; } });
    }
    const add = { len: G.t, kills: G.kills, saved: G.saved, team: G.team.length, left: G.chars.filter(freeKid).length, all: +!!G.allSaved, most };
    for (const k in add) o[k] += add[k] / games;
    o.shortest = Math.min(o.shortest, G.t);
  }
  return o;
}

// jobs 是 [[地图, 玩法], …]，change 是要临时改的 CFG
async function playAll(jobs, games, change = {}) {
  const out = [], todo = jobs.map((j, i) => [i, ...j]);
  await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, async () => {
    for (let j; (j = todo.shift());) out[j[0]] = await new Promise((ok, bad) => new Worker(__filename, { workerData: [...j.slice(1), games, change] }).once('message', ok).once('error', bad));
  }));
  return out;
}
if (!isMainThread && workerData) { const [map, bot, games, change] = workerData; Object.assign(CFG, change); parentPort.postMessage(play(map, bot, games)); }

module.exports = { BOTS, WHEN, playAll };
