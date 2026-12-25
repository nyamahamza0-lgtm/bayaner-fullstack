// End-to-end API check. Usage: npm test   (starts the app on a temporary port and a temporary database file)
const fs = require('fs');
const path = require('path');
process.env.NODE_ENV = 'test';
process.env.PORT = '0';
const dbFile = path.join(__dirname, '..', 'data', 'bayaner.sqlite');
const existed = fs.existsSync(dbFile);
const app = require('./index');
const db = require('./db');

const server = app.listen(0, async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  let failed = 0;
  const check = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) failed++; };
  const call = async (p, o = {}) => {
    const r = await fetch(base + p, { ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) }, body: o.body && JSON.stringify(o.body) });
    let j = null; try { j = await r.json(); } catch {}
    return { s: r.status, j, r };
  };
  const email = 'test' + Date.now() + '@example.com';
  try {
    check('health', (await call('/api/health')).j.status === 'ok');
    const list = await call('/api/surahs');
    check('114 surahs', list.j.count === 114 && list.j.surahs[0].summary);
    check('search surahs', (await call('/api/surahs?q=yasin')).j.count === 0 && (await call('/api/surahs?q=ya-sin')).j.count === 1);
    const s2 = await call('/api/surahs/2');
    check('surah 2 has 286 ayahs', s2.j.ayahs.length === 286);
    check('bad surah id -> 400', (await call('/api/surahs/115')).s === 400);
    check('articles', (await call('/api/articles')).j.count >= 8 && (await call('/api/articles/science-of-hadith')).s === 200 && (await call('/api/articles/9999')).s === 404);
    check('news + category', (await call('/api/news')).j.count === 3 && (await call('/api/news?category=events')).j.count === 1);
    check('research', (await call('/api/research')).j.count === 5);
    check('bookmarks need auth', (await call('/api/bookmarks')).s === 401);
    check('weak password rejected', (await call('/api/auth/register', { method: 'POST', body: { name: 'Ali', email, password: '123' } })).s === 400);
    const reg = await call('/api/auth/register', { method: 'POST', body: { name: 'Ali Test', email, password: 'password123' } });
    check('register', reg.s === 201 && !!reg.j.token);
    check('duplicate email -> 409', (await call('/api/auth/register', { method: 'POST', body: { name: 'Ali Test', email: email.toUpperCase(), password: 'password123' } })).s === 409);
    check('wrong password -> 401', (await call('/api/auth/login', { method: 'POST', body: { email, password: 'nope-nope' } })).s === 401);
    const login = await call('/api/auth/login', { method: 'POST', body: { email, password: 'password123' } });
    check('login', login.s === 200);
    const H = { Authorization: 'Bearer ' + login.j.token };
    check('me', (await call('/api/auth/me', { headers: H })).j.user.email === email);
    check('bookmark add', (await call('/api/bookmarks', { method: 'POST', headers: H, body: { surahId: 2, ayah: 255 } })).s === 201);
    check('bookmark invalid ayah', (await call('/api/bookmarks', { method: 'POST', headers: H, body: { surahId: 1, ayah: 8 } })).s === 400);
    check('bulk merge', (await call('/api/bookmarks/bulk', { method: 'POST', headers: H, body: { items: [{ surahId: 2, ayah: 255 }, { surahId: 36, ayah: 1 }, { surahId: 999, ayah: 1 }] } })).j.added === 1);
    const bms = (await call('/api/bookmarks', { headers: H })).j.bookmarks;
    check('bookmark list', bms.length === 2 && bms.some(b => b.surahName === 'Al-Baqarah'));
    check('bookmark delete', (await call('/api/bookmarks/36/1', { method: 'DELETE', headers: H })).s === 200 && (await call('/api/bookmarks', { headers: H })).j.bookmarks.length === 1);
    check('progress', (await call('/api/progress', { method: 'PUT', headers: H, body: { surahId: 18, ayah: 10 } })).s === 200 && (await call('/api/progress', { headers: H })).j.progress.surahName === 'Al-Kahf');
    check('rename', (await call('/api/auth/me', { method: 'PATCH', headers: H, body: { name: 'Ali Renamed' } })).j.user.name === 'Ali Renamed');
    check('change password', (await call('/api/auth/password', { method: 'POST', headers: H, body: { currentPassword: 'password123', newPassword: 'newpassword456' } })).s === 200
      && (await call('/api/auth/login', { method: 'POST', body: { email, password: 'newpassword456' } })).s === 200);
    check('newsletter', (await call('/api/newsletter', { method: 'POST', body: { email: 'sub@example.com' } })).s >= 200 && (await call('/api/newsletter', { method: 'POST', body: { email: 'bad' } })).s === 400);
    const bad = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    check('invalid JSON -> 400 JSON', bad.status === 400 && (await bad.json()).error);
    check('unknown api -> 404 json', (await call('/api/nothing')).s === 404);
    check('legacy redirects', (await fetch(base + '/Bayaner.html', { redirect: 'manual' })).status === 301 && (await fetch(base + '/Community.html', { redirect: 'manual' })).headers.get('location') === '/news.html?category=Community');
    const page = await fetch(base + '/quran.html'); check('static page', page.status === 200 && (await page.text()).includes('surahGrid'));
    check('missing asset -> 404', (await fetch(base + '/missing.jpg')).status === 404);
    for (const f of ['/sw.js', '/manifest.webmanifest', '/auth.js', '/surah-sync.js', '/index.html', '/account.html', '/news.html', '/research.html', '/article.html', '/library.html', '/tutorials.html', '/surah.html?id=2'])
      check('serves ' + f, (await fetch(base + f)).status === 200);
    db.prepare('DELETE FROM users WHERE email=?').run(email);
    db.prepare("DELETE FROM subscribers WHERE email='sub@example.com'").run();
  } catch (e) { console.error(e); failed++; }
  server.close();
  db.close();
  if (!existed) for (const x of ['', '-wal', '-shm']) fs.rmSync(dbFile + x, { force: true });
  console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
  process.exit(failed ? 1 : 0);
});
