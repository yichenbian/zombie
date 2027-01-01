// 两个人一起玩：怎么连上。有两条路，同时试：
//   直连：两台设备用 WebRTC 直接连，最快。PeerJS 的公共服务器（0.peerjs.com）只介绍双方认识，游戏数据不经过它
//   中转：直连不通时（比如学校的 Wi-Fi 不让设备互相连），数据从我们自己的小服务器过，见 relay/
(function (root) {
  const RELAY = 'wss://zombie-relay.pumped-tablecloth.workers.dev';   // 只是一个网址，不是密码，公开没关系
  const NAME = 'zmbtag-v1-', QUIET = 7000;   // QUIET：多久没听到对方的声音，就当他掉线了
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  // 这次打开网页的记号：掉线、刷新以后再连回来，认得出是同一个人
  let myId = Math.random().toString(36).slice(2, 12);
  try { myId = sessionStorage.getItem('zt-id') || myId; sessionStorage.setItem('zt-id', myId); } catch (e) {}

  // 连到中转。on：{ ok(), no(原因), guest(连接, 记号) }。来的每个人都包成和 PeerJS 的连接一样的用法
  // 原因：none full taken 是中转说的；net 连不上中转，或者断了
  function relay(code, host, on) {
    const url = root.ZT_RELAY === undefined ? RELAY : root.ZT_RELAY;   // ZT_RELAY：测试时换成自己电脑上的，空的就是不用中转
    let ws, cur = null, over = false, beat = 0, heard = Date.now();
    const shut = () => { if (ws.readyState) ws.close(); else ws.onopen = () => ws.close(); };   // 还没连好就关，浏览器会报错，等连好再关
    const end = why => { if (over) return; over = true; clearInterval(beat); const c = cur; cur = null; if (c) c.fire('close'); shut(); on.no(why); };
    function seat() {
      const f = {}, c = { open: true, relay: true, dataChannel: ws, on(k, g) { (f[k] = f[k] || []).push(g); }, fire(k, x) { if (k === 'close') c.open = false; for (const g of (f[k] || []).slice()) g(x); }, send(d) { if (c.open && ws.readyState === 1) ws.send(d); } };
      c.close = () => { if (!c.open) return; c.open = false; if (c !== cur) return; cur = null; if (host) { if (ws.readyState === 1) ws.send('{"relay":"drop"}'); } else end('net'); };
      return cur = c;
    }
    if (!url) { setTimeout(end, 0, 'net'); return { close: () => { over = true; } }; }
    try { ws = new WebSocket(`${url}/room/${code}?role=${host ? 'host' : 'guest'}&id=${myId}`); } catch (e) { setTimeout(end, 0, 'net'); return { close: () => { over = true; } }; }
    ws.binaryType = 'arraybuffer';
    ws.onclose = ws.onerror = () => end('net');
    ws.onmessage = ({ data: d }) => {
      if (over) return; heard = Date.now(); if (d === 'pong') return;
      if (typeof d !== 'string' || !d.startsWith('{"relay"')) { if (cur) cur.fire('data', d); return; }
      const m = JSON.parse(d);
      if (m.relay === 'ok') on.ok(host ? null : seat());
      else if (m.relay === 'guest') { const old = cur; cur = null; if (old) old.fire('close'); on.guest(seat(), m.id); }
      else if (m.relay === 'gone' && host) { const c = cur; cur = null; if (c) c.fire('close'); }
      else end(m.relay);
    };
    // 没人说话太久，网络会把连接关掉，所以隔一会儿说一声
    beat = setInterval(() => { if (Date.now() - heard > 45000) end('net'); else if (ws.readyState === 1) ws.send('ping'); }, 20000);
    return { close() { over = true; clearInterval(beat); cur = null; shut(); } };
  }

  // on：{ code(号码), open(), message(对象), data(一串整数), lost(), error(原因) }
  // 原因：none 没有这个房间，full 房间满了，far 找到了但连不上，net 上不了网
  function create(on) {
    let peer = null, wire = null, conn = null, up = false, heard = 0, over = false, timer = 0, retry = 0, code = '', host = false, guest = '', tries = 0, round = 0, via = '';
    const call = (k, ...a) => { if (!over && on[k]) on[k](...a); };
    const make = id => new root.Peer(id, Object.assign({ debug: 0, config: ICE }, root.ZT_PEER));   // ZT_PEER：测试时换成自己电脑上的服务器

    function hold(c, first) {
      if (conn && conn !== c) { const old = conn; conn = null; old.close(); }
      conn = c; up = true; heard = Date.now(); clearTimeout(retry); tries = 0; round++; via = c.relay ? 'relay' : 'direct';
      const take = d => {
        if (c !== conn || over) return;
        heard = Date.now();
        if (typeof d !== 'string') return call('data', d);
        let m; try { m = JSON.parse(d); } catch (e) { return; }
        if (m && m.t) call('message', m);
      };
      c.on('data', take);
      const gone = () => { if (c === conn) lost(); };
      c.on('close', gone); c.on('error', gone);
      call('open'); if (first !== undefined) take(first);
    }
    function lost(quiet) {
      if (!up) return;
      up = false; const c = conn; conn = null; if (c) c.close();
      if (host && quiet && c && c.relay) listen();   // 也可能是我这边断了自己不知道：重新连一次中转
      call('lost'); if (!host && !over) again(500);
    }
    // 加入的那台掉线以后，自己一直试着连回去
    function again(ms) { clearTimeout(retry); retry = setTimeout(dial, ms); }

    // ---------- 开房间的 ----------
    // 有人来了：听到他说第一句话才算。加入的人两条路都在试，只会在选中的那条上说话
    function greet(c, who) {
      let met = false;
      c.on('data', d => {
        if (met || over) return; met = true;
        if (up && who !== guest) { c.send('{"t":"full"}'); setTimeout(() => c.close(), 800); return; }   // 只能两个人
        guest = who; hold(c, d);
      });
    }
    let told = false, late = false, direct = '', relayed = '', wait = 2500;   // direct、relayed：两条路的情况，空的是还不知道
    function settle() {
      if (over || told) return;
      const some = direct === 'ok' || relayed === 'ok';
      if (some && (late || (direct && relayed))) { told = true; call('code', code); } else if (!some && direct && relayed) call('error', 'net');
    }
    function open() {
      const mine = code = String(Math.floor(1000 + Math.random() * 9000)); host = true; direct = relayed = ''; late = false;
      setTimeout(() => { if (mine === code) { late = true; settle(); } }, 4000);
      setTimeout(() => { if (mine === code && !told) call('error', 'net'); }, 15000);
      answer(); listen();
    }
    function other() { if (peer) { const p = peer; peer = null; p.destroy(); } open(); }   // 号码有人用了，换一个
    function answer() {
      const p = peer = make(NAME + code);
      p.on('open', () => { if (p === peer) { direct = 'ok'; settle(); } });
      p.on('connection', c => { c.on('open', () => { if (over || p !== peer) c.close(); }); greet(c, c.metadata && c.metadata.id); });
      p.on('disconnected', () => { if (!over && p === peer) setTimeout(() => { if (!over && p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); });
      p.on('error', e => {
        if (over || p !== peer) return;
        if (e.type === 'unavailable-id') { if (!told) return other(); peer = null; p.destroy(); setTimeout(() => { if (!over && !peer) answer(); }, 5000); return; }   // 号码已经告诉小伙伴了，就不能换
        if (!p.open && direct !== 'ok') { direct = 'no'; settle(); }
      });
    }
    function listen() {
      if (wire) wire.close();
      const w = wire = relay(code, true, {
        ok() { if (w !== wire) return; wait = 2500; relayed = 'ok'; settle(); },
        guest: greet,
        no(why) {
          if (over || w !== wire) return; wire = null;
          if (why === 'taken' && !told) return other();
          if (!told) { relayed = 'no'; settle(); }
          if (why !== 'again') { setTimeout(() => { if (!over && !wire) listen(); }, wait); wait = Math.min(wait * 2, 60000); }
        }
      });
    }

    // ---------- 加入的 ----------
    function clear() { if (peer) { const p = peer; peer = null; p.destroy(); } if (wire) { const w = wire; wire = null; w.close(); } }
    function dial() {
      if (over) return; clear();
      const first = !tries++ && !heard, turn = ++round, out = () => over || turn !== round || up;
      let a = '', b = '', far = false, seat = null, soon = via === 'relay';   // a、b：直连和中转为什么不行，空的是还在试；soon：不用再等直连了
      const fail = () => {
        if (out()) return; clearTimeout(retry); round++; clear();
        const why = b === 'full' ? 'full' : a === 'far' || (!a && far) ? 'far' : a === 'none' || b === 'none' ? 'none' : 'net';
        if (first) call('error', why); else again(2500);
      };
      const pick = () => {
        if (out()) return;
        if (seat && (soon || a)) { const p = peer; peer = null; if (p) p.destroy(); hold(seat); return; }
        if ((a && b) || (b === 'full' && first) || (b && via === 'relay')) fail();
      };
      const hurry = ms => setTimeout(() => { soon = true; pick(); }, ms);
      retry = setTimeout(fail, 15000); hurry(5000);
      const w = wire = relay(code, false, { ok(c) { if (out()) return; seat = c; pick(); }, no(why) { if (w !== wire) return; seat = null; b = why; pick(); } });
      const p = peer = make(undefined);
      p.on('open', () => {
        if (out() || p !== peer) return; far = true; hurry(3000);
        const c = p.connect(NAME + code, { reliable: true, serialization: 'raw', metadata: { id: myId } });
        c.on('open', () => { if (out() || p !== peer) return c.close(); const w = wire; wire = null; if (w) w.close(); hold(c); });
      });
      p.on('error', e => { if (out() || p !== peer) return; a = e.type === 'peer-unavailable' ? 'none' : e.type === 'webrtc' || e.type === 'browser-incompatible' ? 'far' : 'net'; pick(); });
    }

    timer = setInterval(() => {
      if (!up) return;
      if (Date.now() - heard > QUIET) return lost(true);
      send(Object.assign({ t: 'ping' }, on.ping && on.ping()));
    }, 1000);
    const raw = d => { if (up && conn && conn.open) try { conn.send(d); } catch (e) {} };
    function send(m) { raw(JSON.stringify(m)); }
    return {
      open, join(c) { code = c; dial(); }, send, raw,
      get up() { return up; }, get code() { return code; }, get via() { return up ? via : ''; },   // via：direct 直连，relay 中转
      // 网络堵住了：先别发新的，等前面的送完
      get busy() { const d = conn && conn.dataChannel; return !!d && d.bufferedAmount > 30000; },
      close() {
        if (over) return; send({ t: 'bye' }); over = true; clearInterval(timer); clearTimeout(retry);
        setTimeout(clear, 300);   // 等“再见”发出去
      }
    };
  }
  root.Link = { create, get ok() { return !!(root.Peer && root.RTCPeerConnection); } };
})(window);
