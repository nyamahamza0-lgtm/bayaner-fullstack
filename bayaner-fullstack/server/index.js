require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
require('./seed')();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  if (isProd) {
    console.error('Set JWT_SECRET in .env to a random secret of at least 32 characters.');
    process.exit(1);
  }
  JWT_SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('[dev] JWT_SECRET missing or short: using a temporary secret. Logins reset on every restart. Set JWT_SECRET in .env.');
}

// ---- Quran data: one source of truth in public/ (the same files the browser loads) ----
const publicDir = path.join(__dirname, '..', 'public');
function loadWindowAssignment(file, name) {
  const raw = fs.readFileSync(path.join(publicDir, file), 'utf8');
  return JSON.parse(raw.replace(new RegExp('^\\s*window\\.' + name + '\\s*=\\s*'), '').replace(/;?\s*$/, ''));
}
const surahs = loadWindowAssignment('quran-data.js', 'quranData');
const quranText = loadWindowAssignment('quran-text.js', 'quranText');
const ayahsById = new Map(quranText.surahs.map(s => [s.id, s.ayahs]));
if (surahs.length !== 114 || ayahsById.size !== 114) {
  console.error('Quran data files are incomplete (expected 114 surahs).');
  process.exit(1);
}

// ---- Middleware ----
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(compression());
const extraOrigins = String(process.env.CORS_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
app.use('/api', cors({ origin: extraOrigins.length ? extraOrigins : false }));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Majaribio mengi sana. Jaribu tena baadaye.' } }));

// Legacy / capitalised URLs from the original site -> canonical lowercase pages
const newsCategories = { community: 'Community', culture: 'Culture', events: 'Events' };
app.get(/^\/([A-Za-z-]+)\.html$/, (req, res, next) => {
  const name = req.params[0], lower = name.toLowerCase();
  const qs = req.url.includes('?') ? '&' + req.url.split('?')[1] : '';
  if (lower === 'bayaner') return res.redirect(301, '/index.html');
  if (newsCategories[lower]) return res.redirect(301, '/news.html?category=' + newsCategories[lower]);
  if (name !== lower) return res.redirect(301, '/' + lower + '.html' + (qs ? '?' + qs.slice(1) : ''));
  next();
});

app.use(express.static(publicDir, {
  extensions: ['html'],
  setHeaders(res, file) {
    if (/\.html$/.test(file) || /sw\.js$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
    else res.setHeader('Cache-Control', 'public, max-age=86400');
  }
}));

// ---- Helpers ----
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const tokenFor = user => jwt.sign({ sub: String(user.id), email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
const validSurah = id => Number.isInteger(id) && id >= 1 && id <= 114;
const validAyah = (surahId, ayah) => validSurah(surahId) && Number.isInteger(ayah) && ayah >= 1 && ayah <= surahs[surahId - 1].verses;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Tafadhali ingia kwenye akaunti yako.' });
  let payload;
  try { payload = jwt.verify(token, JWT_SECRET); }
  catch { return res.status(401).json({ error: 'Session imeisha au si sahihi. Ingia tena.' }); }
  const user = db.prepare('SELECT id,email,role FROM users WHERE id=?').get(Number(payload.sub));
  if (!user) return res.status(401).json({ error: 'Akaunti haipo tena. Ingia upya.' });
  req.user = { id: user.id, sub: user.id, email: user.email, role: user.role };
  next();
}

// ---- TEMPORARY ADMIN SETUP ----
app.post('/api/admin/setup-once', async (req, res) => {
  try {
    const supplied = String(req.get('x-admin-setup-secret') || '');
    const expected = String(process.env.ADMIN_SETUP_SECRET || '');

    if (
      !expected ||
      supplied.length !== expected.length ||
      !crypto.timingSafeEqual(
        Buffer.from(supplied),
        Buffer.from(expected)
      )
    ) {
      return res.status(404).json({ error: 'Not found.' });
    }

    const name = String(req.body.name || 'Bayaner Administrator').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Jina si sahihi.' });
    }

    if (!EMAIL_RE.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Email si sahihi.' });
    }

    if (password.length < 12 || password.length > 128) {
      return res.status(400).json({
        error: 'Password lazima iwe na herufi angalau 12.'
      });
    }

    const existingAdmin = db.prepare(
      "SELECT id FROM users WHERE role='admin' LIMIT 1"
    ).get();

    if (existingAdmin) {
      return res.status(409).json({
        error: 'Admin tayari yupo.'
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const existingUser = db.prepare(
      'SELECT id FROM users WHERE email=?'
    ).get(email);

    if (existingUser) {
      db.prepare(
        "UPDATE users SET name=?, password_hash=?, role='admin' WHERE id=?"
      ).run(name, hash, existingUser.id);
    } else {
      db.prepare(
        "INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')"
      ).run(name, email, hash);
    }

    return res.json({
      message: 'Akaunti ya Admin imetengenezwa kikamilifu.',
      email
    });

  } catch (error) {
    console.error('Admin setup error:', error);
    return res.status(500).json({
      error: 'Imeshindikana kutengeneza Admin.'
    });
  }
});
// ---- END TEMPORARY ADMIN SETUP ----

function adminOnly(req, res, next) {
  auth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Huna ruhusa ya kufungua eneo la Admin.' });
    next();
  });
}

// ---- Health ----
app.get('/api/health', (_req, res) => {
  try { db.prepare('SELECT 1').get(); res.json({ status: 'ok', service: 'Bayaner API', database: 'connected' }); }
  catch { res.status(503).json({ status: 'error', database: 'unavailable' }); }
});


// =====================================
// BAYANER PUBLIC FOOTER STATISTICS
// =====================================

app.get('/api/public/stats', (_req, res) => {
  try {
    // Hesabu videos kutoka Research
    const researchVideos = db.prepare(`
      SELECT COUNT(*) AS total
      FROM research
      WHERE type = 'video'
    `).get().total;

    // Hesabu videos kutoka Education
    const educationVideos = db.prepare(`
      SELECT COUNT(*) AS total
      FROM education
      WHERE video_url IS NOT NULL
      AND TRIM(video_url) != ''
    `).get().total;

    // Hesabu videos kutoka News
    const newsVideos = db.prepare(`
      SELECT COUNT(*) AS total
      FROM news
      WHERE video_id IS NOT NULL
      AND TRIM(video_id) != ''
    `).get().total;

    // Jumla ya videos zote
    const videosCount =
      researchVideos + educationVideos + newsVideos;

    // Hesabu learners pekee, bila admins
    const learnersCount = db.prepare(`
      SELECT COUNT(*) AS total
      FROM users
      WHERE role = 'user'
    `).get().total;

    res.setHeader('Cache-Control', 'no-store');

    res.json({
      surahsCount: 114,
      versesCount: 6236,
      videosCount,
      learnersCount
    });

  } catch (error) {
    console.error('Footer statistics error:', error);

    res.status(500).json({
      error: 'Failed to load Bayaner statistics.'
    });
  }
});

// =====================================
// END BAYANER PUBLIC FOOTER STATISTICS
// =====================================



// ---- Quran ----
app.get('/api/surahs', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const rev = String(req.query.revelation || '').trim().toLowerCase();
  let result = surahs;
  if (q) result = result.filter(s => `${s.id} ${s.english} ${s.arabic} ${s.revelation}`.toLowerCase().includes(q));
  if (rev) result = result.filter(s => s.revelation.toLowerCase() === rev);
  res.json({ count: result.length, surahs: result });
});
app.get('/api/surahs/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!validSurah(id)) return res.status(400).json({ error: 'Namba ya sura lazima iwe kati ya 1 na 114.' });
  res.json({ ...surahs[id - 1], ayahs: ayahsById.get(id) });
});

// ---- Auth ----
app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Jina liwe na herufi 2 hadi 80.' });
  if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: 'Barua pepe si sahihi.' });
  if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Password iwe na herufi 8 hadi 128.' });
  try {
    const hash = await bcrypt.hash(password, 12);
    const info = db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name, email, hash);
    const user = { id: Number(info.lastInsertRowid), name, email, role: 'user' };
    res.status(201).json({ message: 'Akaunti imetengenezwa.', token: tokenFor(user), user });
  } catch (e) {
    if (String(e.code).includes('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'Barua pepe hii tayari imesajiliwa.' });
    console.error(e);
    res.status(500).json({ error: 'Imeshindikana kutengeneza akaunti.' });
  }
});
app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT id,name,email,password_hash,role FROM users WHERE email=?').get(email);
  const ok = await bcrypt.compare(password.slice(0, 128), user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: 'Email au password si sahihi.' });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ message: 'Umeingia kikamilifu.', token: tokenFor(safeUser), user: safeUser });
});
app.get('/api/auth/me', auth, (req, res) => {
  const user = db.prepare('SELECT id,name,email,role,created_at AS createdAt FROM users WHERE id=?').get(req.user.id);
  res.json({ user });
});

// ---- Admin-only endpoints ----
app.get('/api/admin/me', adminOnly, (req, res) => {
  const user = db.prepare('SELECT id,name,email,role,created_at AS createdAt FROM users WHERE id=?').get(req.user.id);
  res.json({ user });
});
app.get('/api/admin/stats', adminOnly, (_req, res) => {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total;
  res.json({ articles: count('articles'), news: count('news'), research: count('research'), users: count('users') });
});



// =====================================
// BAYANER SETTINGS API
// =====================================

// GET SETTINGS
app.get('/api/admin/settings', adminOnly, (_req, res) => {
  try {
    let settings = db.prepare(
      'SELECT * FROM site_settings WHERE id = 1'
    ).get();

    if (!settings) {
      db.prepare(`
        INSERT INTO site_settings (id, site_name)
        VALUES (1, 'Bayaner')
      `).run();

      settings = db.prepare(
        'SELECT * FROM site_settings WHERE id = 1'
      ).get();
    }

    let socialLinks = {};
    try {
      socialLinks = JSON.parse(settings.social_links || '{}');
    } catch {
      socialLinks = {};
    }

    res.json({
      siteName: settings.site_name,
      siteDescription: settings.site_description,
      logoUrl: settings.logo_url,
      faviconUrl: settings.favicon_url,
      socialLinks,
      seoTitle: settings.seo_title,
      seoDescription: settings.seo_description
    });
  } catch (error) {
    console.error('Settings GET error:', error);
    res.status(500).json({ error: 'Failed to load settings.' });
  }
});

// UPDATE SETTINGS
app.put('/api/admin/settings', adminOnly, (req, res) => {
  try {
    const body = req.body || {};

    const siteName = String(body.siteName || '').trim();
    const siteDescription = String(body.siteDescription || '').trim();
    const logoUrl = String(body.logoUrl || '').trim();
    const faviconUrl = String(body.faviconUrl || '').trim();
    const seoTitle = String(body.seoTitle || '').trim();
    const seoDescription = String(body.seoDescription || '').trim();
    const socialLinks = body.socialLinks || {};

    if (!siteName || siteName.length > 100) {
      return res.status(400).json({
        error: 'Site name is required and must not exceed 100 characters.'
      });
    }

    if (
      siteDescription.length > 1000 ||
      logoUrl.length > 2000 ||
      faviconUrl.length > 2000 ||
      seoTitle.length > 200 ||
      seoDescription.length > 500
    ) {
      return res.status(400).json({
        error: 'Some settings fields are too long.'
      });
    }

    if (
      !socialLinks ||
      typeof socialLinks !== 'object' ||
      Array.isArray(socialLinks)
    ) {
      return res.status(400).json({
        error: 'Social links must be an object.'
      });
    }

    db.prepare(`
      INSERT INTO site_settings (
        id, site_name, site_description, logo_url,
        favicon_url, social_links, seo_title, seo_description
      )
      VALUES (1, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        site_name = excluded.site_name,
        site_description = excluded.site_description,
        logo_url = excluded.logo_url,
        favicon_url = excluded.favicon_url,
        social_links = excluded.social_links,
        seo_title = excluded.seo_title,
        seo_description = excluded.seo_description,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      siteName,
      siteDescription,
      logoUrl,
      faviconUrl,
      JSON.stringify(socialLinks),
      seoTitle,
      seoDescription
    );

    res.json({ message: 'Bayaner settings saved successfully.' });
  } catch (error) {
    console.error('Settings UPDATE error:', error);
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

// =====================================
// END BAYANER SETTINGS API
// =====================================



 // =====================================
 // BAYANER AI ASSISTANT API
 // =====================================

 const OpenAI = require('openai');

 const aiLimiter = rateLimit({
   windowMs: 60 * 1000,
   limit: 10,
   standardHeaders: 'draft-7',
   legacyHeaders: false,
   message: {
     error: 'Maombi ni mengi. Jaribu tena baada ya dakika moja.'
   }
 });

 app.post('/api/admin/ai', adminOnly, aiLimiter, async (req, res) => {
   const message = typeof req.body?.message === 'string'
     ? req.body.message.trim()
     : '';

   if (!message || message.length > 8000) {
     return res.status(400).json({
       error: 'Andika ujumbe usiozidi herufi 8000.'
     });
   }

   if (!process.env.OPENAI_API_KEY) {
     return res.status(503).json({
       error: 'OpenAI API key haijawekwa kwenye server.'
     });
   }

   try {
     const client = new OpenAI({
       apiKey: process.env.OPENAI_API_KEY
     });

     const response = await client.responses.create({
       model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
       instructions: `
         You are Bayaner AI, an intelligent assistant
         for the Bayaner platform.

         Help the administrator with:
         - Writing news and articles
         - Educational content
         - Research summaries
         - English and Swahili translation
         - SEO titles and descriptions
         - Grammar correction

         Respond in the language used by the user.
         Do not invent facts or sources.
         Clearly state when information is uncertain.
       `,
       input: message,
       max_output_tokens: 1500,
       store: false
     });

     res.json({
       success: true,
       reply: response.output_text || 'Hakuna jibu lililopatikana.'
     });

   } catch (error) {
     console.error('Bayaner AI error:', error.status || 'unknown');

     res.status(502).json({
       error: 'Bayaner AI imeshindwa kujibu. Hakikisha API key na billing.'
     });
   }
 });

 // =====================================
 // END BAYANER AI ASSISTANT API
 // =====================================



// =====================================
// ADMIN USERS MANAGEMENT
// =====================================

// KUONA USERS WOTE
app.get('/api/admin/users', adminOnly, (req, res) => {
  try {
    const users = db.prepare(`
      SELECT
        id,
        name,
        email,
        role,
        created_at AS createdAt
      FROM users
      ORDER BY id DESC
    `).all();

    res.json({
      count: users.length,
      users
    });

  } catch (error) {
    console.error('Load users error:', error);

    res.status(500).json({
      error: 'Failed to load users.'
    });
  }
});


// KUBADILISHA ROLE YA USER
app.patch('/api/admin/users/:id/role', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const role = String(req.body.role || '').trim();

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({
      error: 'Invalid user ID.'
    });
  }

  if (!['admin', 'user'].includes(role)) {
    return res.status(400).json({
      error: 'Invalid user role.'
    });
  }

  if (id === req.user.id) {
    return res.status(400).json({
      error: 'You cannot change your own role.'
    });
  }

  try {
    const target = db.prepare(
      'SELECT id, role FROM users WHERE id = ?'
    ).get(id);

    if (!target) {
      return res.status(404).json({
        error: 'User not found.'
      });
    }

    if (target.role === 'admin' && role !== 'admin') {
      const admins = db.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'admin'"
      ).get().total;

      if (admins <= 1) {
        return res.status(400).json({
          error: 'Cannot remove the last admin.'
        });
      }
    }

    db.prepare(
      'UPDATE users SET role = ? WHERE id = ?'
    ).run(role, id);

    res.json({
      message: 'User role updated successfully.'
    });

  } catch (error) {
    console.error('Update user role error:', error);

    res.status(500).json({
      error: 'Failed to update user role.'
    });
  }
});


// KUFUTA USER
app.delete('/api/admin/users/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({
      error: 'Invalid user ID.'
    });
  }

  if (id === req.user.id) {
    return res.status(400).json({
      error: 'You cannot delete your own account.'
    });
  }

  try {
    const target = db.prepare(
      'SELECT id, role FROM users WHERE id = ?'
    ).get(id);

    if (!target) {
      return res.status(404).json({
        error: 'User not found.'
      });
    }

    if (target.role === 'admin') {
      const admins = db.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'admin'"
      ).get().total;

      if (admins <= 1) {
        return res.status(400).json({
          error: 'Cannot delete the last admin.'
        });
      }
    }

    db.prepare(
      'DELETE FROM users WHERE id = ?'
    ).run(id);

    res.json({
      message: 'User deleted successfully.'
    });

  } catch (error) {
    console.error('Delete user error:', error);

    res.status(500).json({
      error: 'Failed to delete user.'
    });
  }
});

// =====================================
// END ADMIN USERS MANAGEMENT
// =====================================



// ---- Admin News Management ----

function validateNewsInput(body) {
  const title = String(body.title || '').trim();
  const category = String(body.category || '').trim();
  const source = String(body.source || '').trim();
  const videoId = String(body.videoId || body.video_id || '').trim();
  const publishedAt = String(body.publishedAt || body.published_at || new Date().toISOString()).trim();

  if (!title || title.length > 200) {
    return { error: 'Title inahitajika (herufi zisizozidi 200).' };
  }

  if (!category || category.length > 80) {
    return { error: 'Category inahitajika (herufi zisizozidi 80).' };
  }

  if (!source || source.length > 120) {
    return { error: 'Source inahitajika (herufi zisizozidi 120).' };
  }

  if (!videoId || videoId.length > 300) {
    return { error: 'Video ID inahitajika.' };
  }

  if (!Number.isFinite(Date.parse(publishedAt))) {
    return { error: 'Tarehe ya kuchapisha si sahihi.' };
  }

  return {
    data: { title, category, source, videoId, publishedAt }
  };
}

// Kuona habari zote kwenye Admin
app.get('/api/admin/news', adminOnly, (_req, res) => {
  const news = db.prepare(`
    SELECT id, title, category, source,
    video_id AS videoId,
    published_at AS publishedAt
    FROM news
    ORDER BY published_at DESC, id DESC
  `).all();

  res.json({ count: news.length, news });
});

// Kuongeza habari mpya
app.post('/api/admin/news', adminOnly, (req, res) => {
  const result = validateNewsInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const { title, category, source, videoId, publishedAt } = result.data;

  const info = db.prepare(`
    INSERT INTO news (title, category, source, video_id, published_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(title, category, source, videoId, publishedAt);

  res.status(201).json({
    message: 'Habari imeongezwa kikamilifu.',
    id: Number(info.lastInsertRowid)
  });
});

// Kuhariri habari
app.put('/api/admin/news/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID ya habari si sahihi.' });
  }

  const result = validateNewsInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const { title, category, source, videoId, publishedAt } = result.data;

  const info = db.prepare(`
    UPDATE news
    SET title = ?, category = ?, source = ?,
        video_id = ?, published_at = ?
    WHERE id = ?
  `).run(title, category, source, videoId, publishedAt, id);

  if (!info.changes) {
    return res.status(404).json({ error: 'Habari haijapatikana.' });
  }

  res.json({ message: 'Habari imehaririwa kikamilifu.' });
});

// Kufuta habari
app.delete('/api/admin/news/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID ya habari si sahihi.' });
  }

  const info = db.prepare('DELETE FROM news WHERE id = ?').run(id);

  if (!info.changes) {
    return res.status(404).json({ error: 'Habari haijapatikana.' });
  }

  res.json({ message: 'Habari imefutwa kikamilifu.' });
});



// ---- Admin Articles Management ----

// Kupata makala zote
app.get('/api/admin/articles', adminOnly, (_req, res) => {
  const articles = db.prepare(`
    SELECT id, slug, title, category, author, summary,
           body, read_minutes AS readMinutes,
           published_at AS publishedAt
    FROM articles
    ORDER BY published_at DESC, id DESC
  `).all();

  res.json({ count: articles.length, articles });
});

// Kuthibitisha taarifa za makala
function validateArticleInput(body) {
  const slug = String(body.slug || '').trim().toLowerCase();
  const title = String(body.title || '').trim();
  const category = String(body.category || '').trim();
  const author = String(body.author || '').trim();
  const summary = String(body.summary || '').trim();
  const content = String(body.body || '').trim();
  const readMinutes = Number(body.readMinutes);
  const publishedAt = String(
    body.publishedAt || new Date().toISOString()
  ).trim();

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) {
    return { error: 'Slug iwe herufi ndogo, namba na alama ya hyphen pekee.' };
  }

  if (!title || title.length > 200) {
    return { error: 'Title inahitajika (zisizozidi herufi 200).' };
  }

  if (!category || category.length > 80) {
    return { error: 'Category inahitajika.' };
  }

  if (!author || author.length > 100) {
    return { error: 'Author inahitajika.' };
  }

  if (!summary || summary.length > 1000) {
    return { error: 'Summary inahitajika (zisizozidi herufi 1000).' };
  }

  if (!content || content.length > 100000) {
    return { error: 'Article body inahitajika.' };
  }

  if (!Number.isInteger(readMinutes) || readMinutes < 1 || readMinutes > 120) {
    return { error: 'Read minutes iwe namba kati ya 1 na 120.' };
  }

  if (!Number.isFinite(Date.parse(publishedAt))) {
    return { error: 'Publication date si sahihi.' };
  }

  return {
    data: {
      slug,
      title,
      category,
      author,
      summary,
      body: content,
      readMinutes,
      publishedAt
    }
  };
}

// Kuongeza makala mpya
app.post('/api/admin/articles', adminOnly, (req, res) => {
  const result = validateArticleInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const a = result.data;

  try {
    const info = db.prepare(`
      INSERT INTO articles
      (slug, title, category, author, summary, body, read_minutes, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      a.slug, a.title, a.category, a.author,
      a.summary, a.body, a.readMinutes, a.publishedAt
    );

    res.status(201).json({
      message: 'Makala imeongezwa kikamilifu.',
      id: Number(info.lastInsertRowid)
    });
  } catch (error) {
    if (String(error.code).includes('SQLITE_CONSTRAINT')) {
      return res.status(409).json({ error: 'Slug hii tayari inatumika. Tumia slug nyingine.' });
    }
    throw error;
  }
});

// Kuhariri makala
app.put('/api/admin/articles/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID ya makala si sahihi.' });
  }

  const result = validateArticleInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const a = result.data;

  try {
    const info = db.prepare(`
      UPDATE articles
      SET slug = ?, title = ?, category = ?, author = ?,
          summary = ?, body = ?, read_minutes = ?, published_at = ?
      WHERE id = ?
    `).run(
      a.slug, a.title, a.category, a.author,
      a.summary, a.body, a.readMinutes, a.publishedAt, id
    );

    if (!info.changes) {
      return res.status(404).json({ error: 'Makala haijapatikana.' });
    }

    res.json({ message: 'Makala imehaririwa kikamilifu.' });

  } catch (error) {
    if (String(error.code).includes('SQLITE_CONSTRAINT')) {
      return res.status(409).json({ error: 'Slug hii tayari inatumika.' });
    }
    throw error;
  }
});

// Kufuta makala
app.delete('/api/admin/articles/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID ya makala si sahihi.' });
  }

  const info = db.prepare('DELETE FROM articles WHERE id = ?').run(id);

  if (!info.changes) {
    return res.status(404).json({ error: 'Makala haijapatikana.' });
  }

  res.json({ message: 'Makala imefutwa kikamilifu.' });
});

// ---- Admin Education Management ----

function validateEducationInput(body = {}) {
  const title = String(body.title || '').trim();
  const category = String(body.category || '').trim();
  const description = String(body.description || '').trim();
  const content = String(body.content || '').trim();
  const imageUrl = String(body.imageUrl || '').trim();
  const videoUrl = String(body.videoUrl || '').trim();
  const level = String(body.level || 'Beginner').trim();

  if (!title || title.length > 200) {
    return { error: 'Title inahitajika, hadi herufi 200.' };
  }

  if (!category || category.length > 80) {
    return { error: 'Category inahitajika, hadi herufi 80.' };
  }

  if (!description || description.length > 1000) {
    return { error: 'Description inahitajika, hadi herufi 1000.' };
  }

  if (!content || content.length > 100000) {
    return { error: 'Content inahitajika, hadi herufi 100000.' };
  }

  if (!['Beginner', 'Intermediate', 'Advanced'].includes(level)) {
    return { error: 'Level si sahihi.' };
  }

  if (imageUrl.length > 2000 || videoUrl.length > 2000) {
    return { error: 'Kiungo ni kirefu mno.' };
  }

  return {
    data: { title, category, description, content, imageUrl, videoUrl, level }
  };
}

// Kuona masomo yote
app.get('/api/admin/education', adminOnly, (_req, res) => {
  const education = db.prepare(`
    SELECT id, title, category, description, content,
           image_url AS imageUrl, video_url AS videoUrl,
           level, created_at AS createdAt
    FROM education
    ORDER BY id DESC
  `).all();

  res.json({ count: education.length, education });
});

// Kuongeza somo
app.post('/api/admin/education', adminOnly, (req, res) => {
  const result = validateEducationInput(req.body || {});
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const e = result.data;
  const info = db.prepare(`
    INSERT INTO education
    (title, category, description, content, image_url, video_url, level)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(e.title, e.category, e.description, e.content,
         e.imageUrl, e.videoUrl, e.level);

  res.status(201).json({
    message: 'Somo limeongezwa.',
    id: Number(info.lastInsertRowid)
  });
});

// Kuhariri somo
app.put('/api/admin/education/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID si sahihi.' });
  }

  const result = validateEducationInput(req.body || {});
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const e = result.data;
  const info = db.prepare(`
    UPDATE education
    SET title = ?, category = ?, description = ?, content = ?,
        image_url = ?, video_url = ?, level = ?
    WHERE id = ?
  `).run(e.title, e.category, e.description, e.content,
         e.imageUrl, e.videoUrl, e.level, id);

  if (!info.changes) {
    return res.status(404).json({ error: 'Somo halijapatikana.' });
  }

  res.json({ message: 'Somo limehaririwa.' });
});

// Kufuta somo
app.delete('/api/admin/education/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'ID si sahihi.' });
  }

  const info = db.prepare('DELETE FROM education WHERE id = ?').run(id);
  if (!info.changes) {
    return res.status(404).json({ error: 'Somo halijapatikana.' });
  }

  res.json({ message: 'Somo limefutwa.' });
});


function validateResearchInput(body) {
  const type = String(body.type || '').trim();
  const title = String(body.title || '').trim();
  const author = String(body.author || '').trim();
  const duration = String(body.duration || '').trim();

  if (!['video', 'article'].includes(type)) {
    return { error: 'Invalid research type.' };
  }

  if (!title || !author || !duration) {
    return { error: 'Title, author and duration are required.' };
  }

  return {
    data: {
      type,
      title,
      author,
      duration,
      youtubeId: String(body.youtubeId || '').trim(),
      videoSrc: String(body.videoSrc || '').trim(),
      poster: String(body.poster || '').trim(),
      articleSlug: String(body.articleSlug || '').trim(),
      sortOrder: Number.isInteger(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : 0
    }
  };
}


// GET ALL RESEARCH
app.get('/api/admin/research', auth, adminOnly, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM research
      ORDER BY sort_order ASC, id DESC
    `).all();

    res.json(rows);

  } catch (error) {
    console.error('Research GET error:', error);

    res.status(500).json({
      error: 'Failed to load research.'
    });
  }
});


// ADD RESEARCH
app.post('/api/admin/research', auth, adminOnly, (req, res) => {
  const result = validateResearchInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const r = result.data;

  db.run(
    `INSERT INTO research
    (type, title, author, duration, youtube_id, video_src, poster, article_slug, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      r.type, r.title, r.author, r.duration,
      r.youtubeId, r.videoSrc, r.poster,
      r.articleSlug, r.sortOrder
    ],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to save research.' });
      }

      res.status(201).json({
        message: 'Research added successfully.',
        id: this.lastID
      });
    }
  );
});

// UPDATE RESEARCH
app.put('/api/admin/research/:id', auth, adminOnly, (req, res) => {
  const result = validateResearchInput(req.body);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  const r = result.data;

  db.run(
    `UPDATE research SET
      type = ?, title = ?, author = ?, duration = ?,
      youtube_id = ?, video_src = ?, poster = ?,
      article_slug = ?, sort_order = ?
     WHERE id = ?`,
    [
      r.type, r.title, r.author, r.duration,
      r.youtubeId, r.videoSrc, r.poster,
      r.articleSlug, r.sortOrder,
      req.params.id
    ],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to update research.' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Research not found.' });
      }

      res.json({ message: 'Research updated successfully.' });
    }
  );
});

// DELETE RESEARCH
app.delete('/api/admin/research/:id', auth, adminOnly, (req, res) => {
  db.run(
    'DELETE FROM research WHERE id = ?',
    [req.params.id],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to delete research.' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Research not found.' });
      }

      res.json({ message: 'Research deleted successfully.' });
    }
  );
});


app.patch('/api/auth/me', auth, (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Jina liwe na herufi 2 hadi 80.' });
  db.prepare('UPDATE users SET name=? WHERE id=?').run(name, req.user.id);
  const user = db.prepare('SELECT id,name,email,role,created_at AS createdAt FROM users WHERE id=?').get(req.user.id);
  res.json({ message: 'Jina limebadilishwa.', user });
});
app.post('/api/auth/password', auth, async (req, res) => {
  const current = String(req.body.currentPassword || '');
  const next = String(req.body.newPassword || '');
  if (next.length < 8 || next.length > 128) return res.status(400).json({ error: 'Password mpya iwe na herufi 8 hadi 128.' });
  const row = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
  if (!(await bcrypt.compare(current.slice(0, 128), row.password_hash))) return res.status(401).json({ error: 'Password ya sasa si sahihi.' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(await bcrypt.hash(next, 12), req.user.id);
  res.json({ message: 'Password imebadilishwa.' });
});

// ---- Bookmarks & progress ----
app.get('/api/bookmarks', auth, (req, res) => {
  const rows = db.prepare('SELECT surah_id AS surahId, ayah_number AS ayah, created_at AS createdAt FROM bookmarks WHERE user_id=? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json({ bookmarks: rows.map(r => ({ ...r, surahName: surahs[r.surahId - 1].english })) });
});
app.post('/api/bookmarks', auth, (req, res) => {
  const surahId = Number(req.body.surahId), ayah = Number(req.body.ayah);
  if (!validAyah(surahId, ayah)) return res.status(400).json({ error: 'Sura au namba ya aya si sahihi.' });
  db.prepare('INSERT OR IGNORE INTO bookmarks(user_id,surah_id,ayah_number) VALUES(?,?,?)').run(req.user.id, surahId, ayah);
  res.status(201).json({ message: 'Alamisho limehifadhiwa.' });
});
app.post('/api/bookmarks/bulk', auth, (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 500) : [];
  const ins = db.prepare('INSERT OR IGNORE INTO bookmarks(user_id,surah_id,ayah_number) VALUES(?,?,?)');
  let added = 0;
  db.transaction(() => {
    for (const it of items) {
      const s = Number(it && it.surahId), a = Number(it && it.ayah);
      if (validAyah(s, a)) added += ins.run(req.user.id, s, a).changes;
    }
  })();
  res.json({ message: 'Alamisho zimeunganishwa.', added });
});
app.delete('/api/bookmarks/:surahId/:ayah', auth, (req, res) => {
  const surahId = Number(req.params.surahId), ayah = Number(req.params.ayah);
  if (!validAyah(surahId, ayah)) return res.status(400).json({ error: 'Sura au namba ya aya si sahihi.' });
  db.prepare('DELETE FROM bookmarks WHERE user_id=? AND surah_id=? AND ayah_number=?').run(req.user.id, surahId, ayah);
  res.json({ message: 'Alamisho limeondolewa.' });
});
app.put('/api/progress', auth, (req, res) => {
  const surahId = Number(req.body.surahId), ayah = Number(req.body.ayah);
  if (!validAyah(surahId, ayah)) return res.status(400).json({ error: 'Sura au aya si sahihi.' });
  db.prepare(`INSERT INTO reading_progress(user_id,surah_id,ayah_number) VALUES(?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET surah_id=excluded.surah_id, ayah_number=excluded.ayah_number, updated_at=CURRENT_TIMESTAMP`).run(req.user.id, surahId, ayah);
  res.json({ message: 'Maendeleo ya usomaji yamehifadhiwa.' });
});
app.get('/api/progress', auth, (req, res) => {
  const p = db.prepare('SELECT surah_id AS surahId, ayah_number AS ayah, updated_at AS updatedAt FROM reading_progress WHERE user_id=?').get(req.user.id) || null;
  res.json({ progress: p && { ...p, surahName: surahs[p.surahId - 1].english } });
});

// ---- Content: articles, news, research ----
app.get('/api/articles', (req, res) => {
  const category = String(req.query.category || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();
  let rows = db.prepare('SELECT id,slug,title,category,author,summary,read_minutes AS readMinutes,published_at AS publishedAt FROM articles ORDER BY id').all();
  if (category) rows = rows.filter(r => r.category.toLowerCase() === category.toLowerCase());
  if (q) rows = rows.filter(r => `${r.title} ${r.summary} ${r.category}`.toLowerCase().includes(q));
  res.json({ count: rows.length, categories: db.prepare('SELECT DISTINCT category FROM articles ORDER BY category').all().map(r => r.category), articles: rows });
});
app.get('/api/articles/:idOrSlug', (req, res) => {
  const key = req.params.idOrSlug;
  const row = db.prepare('SELECT id,slug,title,category,author,summary,body,read_minutes AS readMinutes,published_at AS publishedAt FROM articles WHERE slug=? OR id=?').get(key, /^\d+$/.test(key) ? Number(key) : -1);
  if (!row) return res.status(404).json({ error: 'Makala haijapatikana.' });
  res.json({ article: row });
});
app.get('/api/news', (req, res) => {
  const category = String(req.query.category || '').trim().toLowerCase();
  let rows = db.prepare('SELECT id,title,category,source,video_id AS videoId,published_at AS publishedAt FROM news ORDER BY published_at DESC, id DESC').all();
  if (category) rows = rows.filter(r => r.category.toLowerCase() === category);
  res.json({ count: rows.length, categories: db.prepare('SELECT DISTINCT category FROM news ORDER BY category').all().map(r => r.category), news: rows });
});
app.get('/api/research', (_req, res) => {
  const rows = db.prepare('SELECT id,type,title,author,duration,youtube_id AS youtubeId,video_src AS videoSrc,poster,article_slug AS articleSlug FROM research ORDER BY sort_order, id').all();
  res.json({ count: rows.length, items: rows });
});

// ---- Newsletter ----
app.post('/api/newsletter', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: 'Barua pepe si sahihi.' });
  const info = db.prepare('INSERT OR IGNORE INTO subscribers(email) VALUES(?)').run(email);
  res.status(info.changes ? 201 : 200).json({ message: info.changes ? 'Asante! Umejiunga na jarida letu.' : 'Barua pepe hii tayari imejiunga.' });
});

// ---- Fallbacks ----
app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint haipo.' }));
app.get('*', (req, res) => {
  if (path.extname(req.path)) return res.status(404).type('text/plain').send('Not found');
  res.sendFile(path.join(publicDir, 'index.html'));
});
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Data iliyotumwa si JSON sahihi.' });
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Data ni kubwa mno.' });
  console.error(err);
  res.status(500).json({ error: 'Hitilafu ya seva.' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Bayaner running at http://localhost:${PORT}`));
}
module.exports = app;
