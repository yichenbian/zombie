// 平板测试里的“小伙伴”（网页里的测试代码由 run.js 的服务器加上）：电脑上的 Chrome。先开房间等 iPad 来；之后 iPad 开了房间，就去加入
async function partner(url, state) {
  const { chromium } = require('playwright-core'), browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage(); let done = false, joined = false;
  const go = async q => { await page.goto(url + '?id=partner' + q); await page.waitForFunction(() => window.zombieTag); };
  await go(''); await page.click('#bDuo'); await page.click('#bOpen'); await page.waitForFunction(() => zombieTag.duo && zombieTag.duo.code);
  (async () => {
    for (let n = 0; !done; n++) {
      const host = state['duo-host'];
      if (!joined && host && host.code) { joined = true; await go('&room=' + host.code); }   // 第二次：换 iPad 开房间
      const s = state.partner || {};
      if (s.up && s.state === 'menu' && !joined) await page.click('#bGo', { timeout: 1000 }).catch(() => {});
      await page.keyboard[n % 8 < 4 ? 'down' : 'up']('Enter');   // 一会儿飞，一会儿落
      await new Promise(r => setTimeout(r, 500));
    }
  })().catch(e => { if (!done) console.error('小伙伴出错了：' + e.message); });
  return { close() { done = true; browser.close().catch(() => {}); } };
}
module.exports = { partner };
