require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

(async () => {
  const name = String(process.env.ADMIN_NAME || 'Bayaner Administrator').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Weka ADMIN_EMAIL sahihi ndani ya .env kisha ujaribu tena.'); process.exit(1);
  }
  if (password.length < 12 || password.length > 128) {
    console.error('ADMIN_PASSWORD lazima iwe na herufi angalau 12 (kiwango cha juu 128).'); process.exit(1);
  }
  const hash = await bcrypt.hash(password, 12);
  const existing = db.prepare('SELECT id FROM users WHERE email=?').get(email);
  if (existing) {
    db.prepare("UPDATE users SET name=?, password_hash=?, role='admin' WHERE id=?").run(name, hash, existing.id);
    console.log(`Akaunti iliyokuwepo imepewa ruhusa ya Admin: ${email}`);
  } else {
    db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')").run(name, email, hash);
    console.log(`Akaunti mpya ya Admin imetengenezwa: ${email}`);
  }
  console.log('Muhimu: futa ADMIN_PASSWORD kutoka .env baada ya hatua hii.');
  db.close();
})().catch((error) => { console.error('Imeshindikana kutengeneza Admin:', error.message); process.exit(1); });
