# 测试说明

游戏本身不用安装任何东西，双击 `index.html` 就能玩。这个文件夹只给改游戏的人用。

## 什么时候跑哪个

| 命令 | 什么时候 | 大约多久 | 要准备什么 |
|---|---|---|---|
| `npm test` | 每次改完都跑 | 15 秒 | 只要 Node 22 以上 |
| `npm run stamp` | 改了 js 或 css，交出去之前 | 一下子 | 无 |
| `npm run test:web` | 准备交出去之前 | 两三分钟 | 先运行一次 `npm install`，电脑上有 Chrome |
| `npm run test:ipad` | 发布到网上之前 | 十多分钟 | Mac、Xcode 和它的 iOS 模拟器 |
| `npm run balance` | 想调难度时 | 一分钟 | 无 |

顺序：改代码 → `npm test` → `npm run stamp` → `npm run test:web` → `npm run test:ipad` → 发布。

`npm test` 里有一项“版本号是最新的”。它红了就运行 `npm run stamp`：平板会记住旧文件，版本号不变，旧 js 就会配上新网页，游戏可能打不开。

## 每种测试查什么

**`tests/unit/`（`npm test`）** 不开浏览器，只跑规则。随机数是固定的，每次结果一样。

- `fly` 走、飞、落下、每个停靠点、从外面回来、不穿墙
- `tag` 谁碰到谁会怎样，一局怎么结束
- `guns` 四种枪
- `helpers` 帮手跟着走、飞、停、打
- `toys` 球、球门、投篮、蹦床、球瓶、气球
- `duo` 两个人玩：规则，还有两台设备看到的一不一样（模拟网络延迟，不用联网）
- `relay` 中转的规则：谁能进房间，话传给谁
- `spawn` 开局和新僵尸出现的位置、人数
- `maps` 地图数据。改地图先看它
- `lab` 实验室中间的墙：大门和洞走得过去，墙穿不过去，僵尸和帮手会绕路
- `soak-*` 乱按玩很多局，看有没有人卡住、出界、坏数字
- `balance` 难度，范围很宽
- `page` 中英文文字、`index.html`、版本号

**`tests/web/`（`npm run test:web`）** 真的 Chrome，五种屏幕、三张地图，从菜单玩到结束。会查界面有没有重叠、走到哪都看得见自己、画面会不会太重。

- `npm run test:web -- --size=ipad --map=sea` 只跑一种（地图有 `school` `sea` `lab`）。大小有 `desktop` `ipad` `ipad-tall` `phone` `phone-tall`
- `--duo` 只测两个人玩：开两个网页，真的连起来，开房间、加入、掉线再回来、一个人离开。名字里有“中转”的，挡住了直连
- `--shots` 每一步都截图；不加就只在出错时截图。图在 `tests/out/web`
- `--fonts` 用网上的字体（平时不上网，用电脑自带的字）
- `--pages=1` 电脑忙的时候，一次只开一个网页（平时三个）
- `--times` 显示每一步用了几秒

**`tests/ipad/`（`npm run test:ipad`）** 新建一台模拟 iPad，用真的 Safari，真的点屏幕，横屏竖屏都跑，最后把这台 iPad 删掉。图和记录在 `tests/out/ipad`。最后再和电脑上的 Chrome 两个人玩一次（所以也要先 `npm install`）。加 `-- --only=landscape` 只跑横屏，`-- --only=duo` 只跑两个人玩。跑的时候别开别的模拟器。

**`npm run balance`** 让几种自动玩家各玩很多局，打印一张表。`npm run balance -- 10 '{"zombieSlow":2}'` 可以临时改一个数字试试，不会改到游戏。

想测另一份游戏：在命令前面加 `ROOT=那个文件夹`。

## 怎么加一个测试

1. 在 `tests/unit/` 里找最像的文件，加一段：

   ```js
   test('冻住的僵尸不会动', () => {
     const G = arena(map), p = G.player;              // 空场地，只有玩家
     const z = put(G, 'zombie', p.x + 4, p.z);        // 放一个僵尸
     run(G, 0.02, { shoot: true, gun: 1 });           // 开一枪冰枪
     run(G, 0.6);                                     // 等 0.6 秒
     assert.equal(z.fx, 'ice');
   });
   ```

   小工具都在 `tests/lib/sim.js`。
2. 数字从 `Sim.CFG`、`Sim.FIELD`、`Sim.MAPS` 里拿，别抄一份，这样以后调数字不会弄红测试。
3. 先故意把游戏弄坏，看它会不会红，再改回来。
4. 网页的检查加在 `tests/web/play.js`，写一个 `step`。等东西用 `when(条件)`，不要猜时间。

新地图：在 `js/` 里加好数据以后，大多数测试会自动带上它；再照着 `tests/unit/soak-sea.test.js` 加一个文件。其他要改的地方见 `CLAUDE.md` 的“加地图”。

## 没有查到的

- 真的 iPad：速度、发热、手感。模拟器里的快慢只能用来前后比较
- 声音
- 两个人玩时真的网络：测试用的是自己电脑上的“介绍服务器”和中转（`tests/lib/introduce.js`）。真的游戏用 PeerJS 的公共服务器，还有 Cloudflare 上的中转
- 好不好看、好不好玩
