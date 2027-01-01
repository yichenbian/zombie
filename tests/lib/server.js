// 测试用的小网页服务器：端口自动挑，不缓存，只在这台电脑上能打开
const { introduce } = require('./introduce.js');
const http = require('http'), fs = require('fs'), path = require('path');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// extra(请求, 回答, 网址) 返回 true 表示它自己处理了；edit(网页) 可以改 index.html
function serve(root, { extra, edit } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (meet.extra(req, res, url) || (extra && extra(req, res, url))) return;
    if (url.pathname === '/favicon.ico') { res.statusCode = 204; return res.end(); }
    const f = path.join(root, path.normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    fs.readFile(f.startsWith(root) ? f : '', (e, data) => {
      if (e) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPE[path.extname(f)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-store');
      res.end(edit && f.endsWith('index.html') ? edit(String(data)) : data);
    });
  }), meet = introduce(server);
  return new Promise((ok, bad) => server.once('error', bad).listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); }
  })));
}
module.exports = { serve };
