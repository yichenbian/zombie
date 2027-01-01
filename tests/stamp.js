// 版本号：npm run stamp
// 按所有 js、css 的内容算出一个短号码，写进 index.html 的每个 ?v=。
// 平板会记住旧文件。号码一变，它才会去拿新的；有一次旧 js 配新网页，海底就打不开了。
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const list = (root, dir, ext) => fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)).filter(f => ext.test(f)).map(f => path.posix.join(dir, f)) : [];
function version(root) {
  const h = crypto.createHash('sha1');
  for (const f of [...list(root, '.', /\.css$/), ...list(root, 'js', /\.js$/), ...list(root, 'vendor', /\.js$/)].sort()) h.update(f + '\0').update(fs.readFileSync(path.join(root, f)));
  return h.digest('hex').slice(0, 8);
}
// 网页里用到的本地 js、css：[{ file, v }]
function assets(html) {
  return [...html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="(?!https?:|\/\/|data:)([^"?]+\.(?:js|css))(?:\?v=([^"]*))?"/g)].map(m => ({ file: m[1], v: m[2] }));
}
const stamped = (html, v) => html.replace(/(<(?:script|link)\b[^>]*?\s(?:src|href)=")(?!https?:|\/\/|data:)([^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g, `$1$2?v=${v}"`);

module.exports = { version, assets, stamped };

if (require.main === module) {
  const root = process.env.ROOT ? path.resolve(process.env.ROOT) : path.join(__dirname, '..'), page = path.join(root, 'index.html');
  const old = fs.readFileSync(page, 'utf8'), v = version(root), now = stamped(old, v);
  if (now === old) console.log('版本号已经是最新的：' + v);
  else { fs.writeFileSync(page, now); console.log('版本号换成了 ' + v); }
}
