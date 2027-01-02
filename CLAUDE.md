# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

“僵尸抓人”：给小朋友玩的 3D 网页游戏（Three.js），电脑浏览器和 iPad Safari 都要能玩。没有打包步骤，双击 `index.html` 就能运行。代码注释、测试名和说明都用中文，界面文字有中英两种。

## 命令

```bash
npm install                  # test:web 和 test:ipad 需要（playwright-core，用电脑上装好的 Chrome）
npm test                     # 规则和页面检查，约 15 秒，每次改完都跑
npm run stamp                # 改了任何 js/css 之后必须跑，否则 npm test 会红
npm run test:web             # 真的 Chrome，五种屏幕 × 三张地图
npm run test:ipad            # 模拟 iPad + 真的 Safari，真的点屏幕；要 Mac 和 Xcode
npm run relay:deploy         # 改了 relay/ 之后，把中转发布到 Cloudflare
npm run balance              # 自动玩家玩很多局，打印难度表

node --test tests/unit/guns.test.js                                # 只跑一个文件
node --test --test-name-pattern='冰' tests/unit/guns.test.js       # 只跑名字里有“冰”的
npm run test:web -- --size=ipad --map=sea                          # 只跑一种屏幕、一张地图
npm run test:ipad -- --only=landscape                              # 只跑横屏（还有 portrait、duo）
npm run test:web -- --duo                                          # 只测两个人玩
```

改完的顺序：`npm test` → `npm run stamp` → `npm run test:web` → `npm run test:ipad` → 发布。其他选项和怎么加测试见 `tests/README.md`。

## 发布

GitHub Pages 直接用 `main` 分支的根目录，推到 `main` 就马上上线。没做完的东西不要留在 `main` 上。

`index.html` 里每个本地 js/css 都带 `?v=`，值是所有 js/css 内容的哈希，由 `npm run stamp` 写入，不要手改。平板会缓存旧文件；号码不变，旧 js 会配上新网页，游戏可能打不开。

## 结构

普通 `<script>`，没有模块系统，靠全局变量连接，所以 `index.html` 里的先后顺序很重要：

`three.min.js`、`peerjs.min.js` → `map-*.js`（`MapData`）→ `sim.js`（`Sim`）→ `sync.js`、`link.js`→ `models.js`（`Models`）→ `world.js`（`Worlds`，学校）→ `sea.js`（`Worlds.sea`）→ `lab-yard.js`、`lab-room.js`（`LabParts`）→ `lab.js`（`Worlds.lab`）→ `toys.js`（`Toys`）→ `main.js`

- **规则和画面分开。** `js/sim.js` 是全部规则：走、飞、碰撞、僵尸、枪、帮手、人数。它不碰 DOM 和 Three.js，也能在 Node 里 `require`，单元测试就靠这一点。调难度改 `Sim.CFG` / `Sim.GUNS`。
- **规则怎么告诉画面。** `Sim.createGame(rand, 人数)` 返回一局 `G`，主程序每帧调用 `G.step(dt, input)`，再读 `G.chars` 摆角色、读 `G.events` 播放特效和声音。新加一种效果：规则里 `emit`，`main.js` 里处理。随机数从外面传进来，测试才能重现。
- **地图是一份数据、两处使用。** `js/map-*.js` 里的障碍物、停靠点等，`sim.js` 用来算碰撞和停靠，`world.js` / `sea.js` / `lab*.js` 按同一份数据摆模型。只改一边，看到的和碰到的就对不上。`Sim.use(id)` 切换的是全局当前地图，要在 `createGame` 之前调用。
- **玩具（球、球门、投篮、蹦床、球瓶、气球）。** 位置在 `map-*.js` 的 `TOYS`，规则在 `sim.js` 的“玩具”那一段，样子在 `toys.js`。蹦床写在 `updatePlayer` 里，加入的那台才能马上弹；其他的由开房间的那台算。球瓶和气球传过去时一个占一位，各最多 15 个。
- **僵尸实验室（`lab`）。** 一张连着的大地图，没有加载：西边是夜里的操场（`lab-yard.js`），东边是没有屋顶的实验室（`lab-room.js`），两个都放在 `LabParts` 里，拿到同一个 `kit`（合并用的 `b`、贴画 `stickers`、`seen` 等），各自返回一个 `tick` 或 null；`lab.js` 把它们拼起来，再画灯光、墙和 LAB 大门。进实验室有两条路：北边斜着的大门（数据里的 `GATE`）和南边墙上的洞。`OBST` 里 `type: 'wall'` 的每一段墙必须是一整块，切成小段，僵尸绕路会变慢、会卡住；改了墙、门、洞先跑 `tests/unit/lab.test.js`。
- **加地图**：新的 `map-*.js`，加进 `sim.js` 的 `MAPS`、`Worlds[id]`、`toys.js` 的 `WEAR`、`main.js` 的 `PLACE`（图标、风声、颜色），`index.html`（脚本、图标，开始画面和两个人房间里各一个按钮），两种语言的文字（`id`、`goTo_id`、`load_id`；别的文字加上 `_id` 就是这张地图专用的），再照 `tests/unit/soak-sea.test.js` 加一个文件。暂停和结束画面里“去别的地图”的按钮是自动的。
- **`js/main.js`** 管其余的：中英文字（`TEXT`）、操作、界面、小地图、声音（全部现场合成，没有音频文件）、流程和每帧绘制。`window.zombieTag` 是留给测试看的入口。
- **两个人玩。** `js/link.js` 管连接，两条路同时试：先用 WebRTC 直连（PeerJS 的公共服务器只介绍双方认识），几秒钟还不通就走我们自己的中转；`js/sync.js` 管传什么，不碰画面，能在 Node 里测。开房间的那台算全部规则，每秒发 20 次全场情况；加入的那台只算自己的走和飞（`G.move`），其他人晚 0.1 秒照着摆。规则里新加的事件要写进 `sync.js` 的 `EVENT`，新加的角色状态也要一起传，否则加入的那台看不到。两边的版本号必须一样才能一起玩。
- **中转在 `relay/`。** 放在 Cloudflare 免费账号上（Worker + Durable Object），只把一个人的话原样交给另一个人。规则在 `relay/room.mjs`，测试用的服务器用同一份；地址写在 `js/link.js` 的 `RELAY`。改了 `relay/` 要另外运行 `npm run relay:deploy`（先 `npx wrangler login`），推到 `main` 不会更新它。
- **性能靠合并。** 场上有几十个角色，要在平板上流畅：每个角色合并成一个带骨头的网格，不动的景物按位置一格一格合并，镜头外的不画。加东西时用现有的 `Batch` / `ZoneBatch` / `Cells`，不要一件一件加 Mesh；`test:web` 会检查绘制次数和三角形数。

## 测试里要知道的

- `tests/unit/page.test.js` 检查中英文字条数一致、`js/` 里的文件都被用上、脚本顺序能装起来、版本号最新。
- 测试里的数字从 `Sim.CFG`、`Sim.FIELD`、`Sim.MAPS` 拿，不要抄。
- 在命令前加 `ROOT=那个文件夹`，可以测另一份游戏。
- `test:ipad` 自己新建并删除一台模拟 iPad，跑的时候不能开着别的模拟器，也不要同时跑别的重活，否则结果不准。
- 模拟器不能代表真 iPad 的速度和手感。
