// 两个人一起玩：怎么连上。两台设备用 WebRTC 直接连，游戏数据不经过别人的服务器；
// 只有刚开始互相找到对方时，要请 PeerJS 的公共服务器（0.peerjs.com）介绍一下
(function (root) {
  const NAME = 'zmbtag-v1-', QUIET = 7000;   // QUIET：多久没听到对方的声音，就当他掉线了
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  // 这次打开网页的记号：掉线、刷新以后再连回来，认得出是同一个人
  let myId = Math.random().toString(36).slice(2, 12);
  try { myId = sessionStorage.getItem('zt-id') || myId; sessionStorage.setItem('zt-id', myId); } catch (e) {}

  // on：{ code(号码), open(), message(对象), data(一串整数), lost(), error(原因) }
  // 原因：none 没有这个房间，full 房间满了，far 找到了但连不上，net 上不了网
  function create(on) {
    let peer = null, conn = null, up = false, heard = 0, over = false, timer = 0, retry = 0, code = '', host = false, guest = '', tries = 0;
    const call = (k, ...a) => { if (!over && on[k]) on[k](...a); };
    const make = id => new root.Peer(id, Object.assign({ debug: 0, config: ICE }, root.ZT_PEER));   // ZT_PEER：测试时换成自己电脑上的服务器

    function hold(c) {
      if (conn && conn !== c) { const old = conn; conn = null; old.close(); }
      conn = c; up = true; heard = Date.now(); clearTimeout(retry); tries = 0;
      c.on('data', d => {
        if (c !== conn || over) return;
        heard = Date.now();
        if (typeof d !== 'string') return call('data', d);
        let m; try { m = JSON.parse(d); } catch (e) { return; }
        if (m && m.t) call('message', m);
      });
      const gone = () => { if (c === conn) lost(); };
      c.on('close', gone); c.on('error', gone);
      call('open');
    }
    function lost() {
      if (!up) return;
      up = false; const c = conn; conn = null; if (c) c.close();
      call('lost'); if (!host && !over) again(500);
    }
    // 加入的那台掉线以后，自己一直试着连回去
    function again(ms) { clearTimeout(retry); retry = setTimeout(dial, ms); }

    function open() {
      code = String(Math.floor(1000 + Math.random() * 9000)); host = true;
      const p = peer = make(NAME + code);
      p.on('open', () => call('code', code));
      p.on('connection', c => {
        const who = c.metadata && c.metadata.id;
        c.on('open', () => {
          if (over || p !== peer) return c.close();
          if (up && who !== guest) { c.send('{"t":"full"}'); setTimeout(() => c.close(), 800); return; }   // 只能两个人
          guest = who; hold(c);
        });
      });
      p.on('disconnected', () => { if (!over && p === peer) setTimeout(() => { if (!over && p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); });
      p.on('error', e => {
        if (over || p !== peer) return;
        if (e.type === 'unavailable-id' && !guest) { p.destroy(); return open(); }   // 号码有人用了，换一个
        if (!p.open && !up && !guest) call('error', 'net');
      });
    }
    function dial() {
      if (over) return;
      if (peer) { const old = peer; peer = null; old.destroy(); }
      const first = !tries++ && !heard, p = peer = make(undefined); let why = 'net';
      const fail = w => {
        if (over || p !== peer || up) return;
        clearTimeout(retry);
        if (first) { peer = null; p.destroy(); call('error', w); } else again(2500);
      };
      retry = setTimeout(() => fail(why), 15000);
      p.on('open', () => {
        why = 'far';
        const c = p.connect(NAME + code, { reliable: true, serialization: 'raw', metadata: { id: myId } });
        c.on('open', () => { if (over || p !== peer) c.close(); else hold(c); });
      });
      p.on('error', e => fail(e.type === 'peer-unavailable' ? 'none' : e.type === 'webrtc' || e.type === 'browser-incompatible' ? 'far' : 'net'));
    }

    timer = setInterval(() => {
      if (!up) return;
      if (Date.now() - heard > QUIET) return lost();
      send(Object.assign({ t: 'ping' }, on.ping && on.ping()));
    }, 1000);
    const raw = d => { if (up && conn && conn.open) try { conn.send(d); } catch (e) {} };
    function send(m) { raw(JSON.stringify(m)); }
    return {
      open, join(c) { code = c; dial(); }, send, raw,
      get up() { return up; }, get code() { return code; },
      // 网络堵住了：先别发新的，等前面的送完
      get busy() { const d = conn && conn.dataChannel; return !!d && d.bufferedAmount > 30000; },
      close() {
        if (over) return; send({ t: 'bye' }); over = true; clearInterval(timer); clearTimeout(retry);
        const p = peer; peer = null; setTimeout(() => { if (p) p.destroy(); }, 300);   // 等“再见”发出去
      }
    };
  }
  root.Link = { create, get ok() { return !!(root.Peer && root.RTCPeerConnection); } };
})(window);
