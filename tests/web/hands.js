// 两种“手”：键盘，和真的手指触摸（可以好几根手指一起按）。测试只管说“走、飞、打”
function keyboard(page) {
  const down = new Set();
  const key = async (k, on) => { if (on === down.has(k)) return; down[on ? 'add' : 'delete'](k); await page.keyboard[on ? 'down' : 'up'](k); };
  return {
    press: s => page.click(s),
    async walk(x, z, other) { const K = other ? ['KeyA', 'KeyD', 'KeyW', 'KeyS'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']; await key(K[0], x < 0); await key(K[1], x > 0); await key(K[2], z < 0); await key(K[3], z > 0); },
    fly: on => key('Enter', on), shoot: on => key('KeyF', on),
    gun: i => page.keyboard.press('Digit' + (i + 1)),
    async release() { for (const k of [...down]) await key(k, false); }
  };
}

async function fingers(page) {
  const cdp = await page.context().newCDPSession(page), on = new Map();   // 哪根手指在哪里
  const points = ids => ids.map(id => ({ id, x: on.get(id)[0], y: on.get(id)[1] })), send = (type, ids) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points(ids) });
  const mid = s => page.evaluate(s => { const b = T.box(s); return [(b.l + b.r) / 2, (b.t + b.b) / 2, (b.r - b.l) / 2]; }, s);
  const put = async (id, p) => { const had = on.has(id); on.set(id, p); await send(had ? 'touchMove' : 'touchStart', [...on.keys()]); };
  const lift = async id => { if (on.has(id)) { await send('touchEnd', [id]); on.delete(id); } };   // touchEnd 里写的是要抬起来的那根手指
  const hold = (id, s) => async yes => { if (yes) await put(id, (await mid(s)).slice(0, 2)); else await lift(id); };
  return {
    press: s => page.tap(s),
    async walk(x, z) { if (!x && !z) return lift(1); const [a, b, r] = await mid('#pad'); if (!on.has(1)) await put(1, [a, b]); await put(1, [a + x * r * 0.8, b + z * r * 0.8]); },
    fly: hold(2, '#fly'), shoot: hold(3, '#shoot'),
    async gun(i) { const s = `#guns button:nth-child(${i + 1})`; await hold(4, s)(true); await lift(4); },
    async release() { for (const id of [...on.keys()]) await lift(id); }
  };
}
module.exports = { keyboard, fingers };
