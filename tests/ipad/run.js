// 平板测试：在模拟器里建一台新 iPad，用真的 Safari 打开游戏，真的点屏幕。结束后（出错、按 Ctrl-C 也一样）把这台 iPad 删掉
// npm run test:ipad -- [--only=landscape|portrait|duo]
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { ROOT, MAP_IDS, openSpot } = require('../lib/sim.js'), { serve } = require('../lib/server.js'), { partner } = require('./partner.js');
const NAME = 'zombie-tag-test-', DEVICE = 'com.apple.CoreSimulator.SimDeviceType.iPad-A16', OUT = path.join(__dirname, '../out/ipad');
const only = (process.argv[2] || '').replace('--only=', ''), ways = ['landscape', 'portrait', 'duo'].filter(w => !only || w === only), LIMIT = 15 * 60e3;
const t0 = Date.now(), say = s => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(4)}秒  ${s}`);

const sh = (cmd, ...a) => { const r = spawnSync(cmd, a, { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') }; };
const sim = (...a) => sh('xcrun', 'simctl', ...a);
const devices = () => Object.values(JSON.parse(sim('list', 'devices', '-j').out).devices).flat();

// ---------- 收拾：只删自己建的那台 ----------
let udid, server, child, build, friend, cleaned = false;
function clean() {
  if (cleaned) return; cleaned = true;
  if (child && child.exitCode === null) try { process.kill(-child.pid, 'SIGKILL'); } catch (e) {}
  if (friend) friend.close();
  if (server) server.close();
  if (udid) { sim('shutdown', udid); const r = sim('delete', udid); say(r.ok ? '测试用的 iPad 已删除' : '没删掉测试用的 iPad，请手动运行：xcrun simctl delete ' + udid); }
  if (build) fs.rmSync(build, { recursive: true, force: true, maxRetries: 5 });
}
function stop(msg, code = 1) { if (msg) console.error(msg); clean(); process.exit(code); }
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => stop('\n停下来了，正在收拾…', 130));
process.on('uncaughtException', e => stop(e.stack)); process.on('unhandledRejection', e => stop(e && e.stack || String(e)));

// 跑一个命令，不挡住网页服务器；输出存进文件
function start(cmd, args, log, env) {
  return new Promise(ok => {
    const out = fs.openSync(log, 'w');
    child = spawn(cmd, args, { stdio: ['ignore', out, out], env: { ...process.env, ...env }, detached: true });   // detached：停下时能把它的孩子也一起停掉
    child.once('exit', code => { fs.closeSync(out); ok(code); }).once('error', () => ok(-1));
  });
}

(async () => {
  if (!ways.length) stop('可以用：--only=landscape、--only=portrait 或 --only=duo');
  if (process.platform !== 'darwin' || !sh('xcodebuild', '-version').ok || !sim('help').ok) stop('平板测试要用 Xcode。请在 App Store 装好 Xcode，打开一次，再运行：sudo xcode-select -s /Applications/Xcode.app');
  const runtimes = JSON.parse(sim('list', 'runtimes', '-j').out).runtimes.filter(r => r.isAvailable && r.platform === 'iOS' && (r.supportedDeviceTypes || []).some(d => d.identifier === DEVICE));
  const runtime = runtimes.find(r => r.version === '26.5') || runtimes.at(-1);
  if (!runtime) stop('Xcode 里没有 iOS 模拟器。请打开 Xcode → Settings → Components，下载一个 iOS');

  // 上次要是被强行关掉，会留下一台：名字里有进程号，那个进程没了才删
  for (const d of devices().filter(d => d.name.startsWith(NAME))) { let alive = true; try { process.kill(+d.name.slice(NAME.length), 0); } catch (e) { alive = e.code === 'EPERM'; } if (!alive) { sim('shutdown', d.udid); sim('delete', d.udid); } }
  const busy = devices().filter(d => d.state !== 'Shutdown');
  if (busy.length) stop(`已经开着别的模拟器（${busy.map(d => d.name)}）。两台一起开会很慢，结果不准，请先关掉它`);

  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  build = fs.mkdtempSync(path.join(os.tmpdir(), 'zombie-tag-build-'));

  // 网页服务器：给网页加上测试代码，收网页和点屏幕程序发来的消息
  const state = {}, lines = [], read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const spots = JSON.stringify(Object.fromEntries(MAP_IDS.map(m => [m, openSpot(m)])));
  const note = line => { lines.push(line); say(line); };
  server = await serve(ROOT, {
    edit: html => html.replace('<script', '<script src="/__test.js"></script>\n<script'),
    extra(req, res, url) {
      if (url.pathname === '/__test.js') { res.setHeader('content-type', 'text/javascript; charset=utf-8'); res.end(`window.SPOTS=${spots};\n` + read('../web/page.js') + read('inject.js')); return true; }
      if (url.pathname === '/state' && req.method === 'GET') { res.end(JSON.stringify(state[url.searchParams.get('id')] || {})); return true; }
      if (url.pathname !== '/state' && url.pathname !== '/log') return false;
      let body = ''; req.on('data', d => { body += d; }).on('end', () => { if (url.pathname === '/log') note(body); else state[url.searchParams.get('id')] = JSON.parse(body); res.end(); });
      return true;
    }
  });

  const made = sim('create', NAME + process.pid, DEVICE, runtime.identifier);
  if (!made.ok) stop('建不了 iPad：' + made.out);
  udid = made.out.trim().split('\n').pop(); say(`建好一台 iPad（iOS ${runtime.version}），正在开机…`);
  sim('boot', udid); await start('xcrun', ['simctl', 'bootstatus', udid, '-b'], path.join(OUT, 'boot.log'));
  // 新开机的模拟器会一直分析照片，把电脑占满，先关掉它（只关这一台里面的）
  for (const d of ['com.apple.mediaanalysisd', 'com.apple.photoanalysisd']) for (const where of ['system', 'user/' + os.userInfo().uid, 'user/foreground']) { sim('spawn', udid, 'launchctl', 'disable', `${where}/${d}`); sim('spawn', udid, 'launchctl', 'bootout', `${where}/${d}`); }

  say('开机好了，正在准备点屏幕的程序…');
  const project = ['-project', path.join(__dirname, 'ui/Tap.xcodeproj'), '-scheme', 'Tap', '-destination', 'id=' + udid, '-derivedDataPath', build, 'COMPILER_INDEX_STORE_ENABLE=NO'];
  if (await start('xcodebuild', ['build-for-testing', ...project], path.join(OUT, 'build.log'))) stop('点屏幕的程序没编译成功，请看 ' + path.join(OUT, 'build.log'));

  if (ways.includes('duo')) friend = await partner(server.url, state);   // 和 iPad 一起玩的另一个人：电脑上的 Chrome
  say('开始测试');
  const over = setTimeout(() => stop('太久了，停下来'), LIMIT); over.unref();
  const code = await start('xcodebuild', ['test-without-building', ...project, ...ways.map(w => '-only-testing:Tap/Tap/test' + w[0].toUpperCase() + w.slice(1))], path.join(OUT, 'test.log'), { TEST_RUNNER_ZT_URL: server.url, TEST_RUNNER_ZT_OUT: OUT });
  fs.writeFileSync(path.join(OUT, 'result.txt'), lines.join('\n') + '\n');

  const bad = lines.filter(l => /FAIL|ERROR/.test(l)), pass = lines.filter(l => l.includes('PASS')).length;
  for (const w of ways) for (const part of w === 'duo' ? ['join', 'host'] : ['taps', 'auto']) if (!lines.some(l => l === `${w}-${part} DONE`)) bad.push(`${w}-${part} 没有做完`);
  if (code && !bad.length) bad.push('xcodebuild 出错了，请看 ' + path.join(OUT, 'test.log'));
  console.log(`\n${bad.length ? 'FAIL' : 'PASS'}  通过 ${pass} 项，没通过 ${bad.length} 项。截图在 ${OUT}`);
  for (const b of bad) console.log('  ✖ ' + b);
  for (const l of lines.filter(l => l.includes('漏点'))) console.log('  ！' + l);   // 再点一次就好了的，也要说出来
  stop('', bad.length ? 1 : 0);
})();
