# Bayaner Full-Stack

Islamic education website: homepage, Mushaf-style Quran reader (all 114 surahs), articles, news and research,
with a Node.js/Express API and SQLite database (accounts, bookmarks, reading progress, newsletter).

## Run

```bash
npm install
cp .env.example .env      # optional in development; REQUIRED in production (set JWT_SECRET)
npm start                 # http://localhost:3000
npm test                  # end-to-end API check (uses the same code, cleans up after itself)
```

Requires Node.js 20+. Without `JWT_SECRET` the dev server uses a temporary secret (logins reset on restart);
in production (`NODE_ENV=production`) it refuses to start without one.

## Pages

| Page | What it does |
|---|---|
| `/` (`index.html`) | Homepage, language switcher, Hijri calendar, sign in / sign up modals (talk to the API) |
| `/quran.html` | Surah list with Meccan/Medinan filter and search (`?q=`) |
| `/surah.html?id=N` | Mushaf reader, audio, translations, bookmarks (synced with your account), deep links `#ayah-N` |
| `/account.html` | Login/register, continue reading, bookmark list, rename, change password |
| `/admin-login.html` | Secure administrator sign-in |
| `/admin.html` | Admin dashboard (requires an admin account) |
| `/news.html`, `/research.html`, `/article.html` | Content loaded from the API (`?category=` filters) |
| `/library.html`, `/tutorials.html` | Topic cards linking to `article.html?category=...` |

Old URLs such as `Bayaner.html`, `Community.html`, `Research.html` redirect to the lowercase pages.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API/database status |
| GET | `/api/surahs?q=&revelation=` | Surah list (includes Swahili `summary`) |
| GET | `/api/surahs/:id` | One surah with Arabic ayahs |
| POST | `/api/auth/register`, `/api/auth/login` | Create account / sign in (bcrypt + JWT) |
| GET | `/api/admin/me`, `/api/admin/stats` | Admin-only identity and dashboard statistics |
| GET/PATCH | `/api/auth/me` | Current account / change name |
| POST | `/api/auth/password` | Change password |
| GET/POST | `/api/bookmarks` | List / add bookmark |
| POST | `/api/bookmarks/bulk` | Merge many bookmarks (used to sync local ones after login) |
| DELETE | `/api/bookmarks/:surahId/:ayah` | Remove bookmark |
| GET/PUT | `/api/progress` | Reading position |
| GET | `/api/articles?category=&q=`, `/api/articles/:idOrSlug` | Articles |
| GET | `/api/news?category=` | News |
| GET | `/api/research` | Research items |
| POST | `/api/newsletter` | Footer newsletter signup |

## Structure

```text
server/   index.js (API + static), db.js (schema), seed.js (sample content), smoke-test.js
public/   all pages, Style.css, pages.css, auth.js, surah-sync.js, sw.js, quran-data.js, quran-text.js
data/     bayaner.sqlite is created here at runtime
```

The server reads `public/quran-data.js` and `public/quran-text.js` directly, so the browser and API always use the same data.

## Create the first administrator

1. Copy `.env.example` to `.env`.
2. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` (at least 12 characters) in `.env`.
3. Run `node server/create-admin.js` once. This creates or promotes that account to the `admin` role and stores a bcrypt password hash.
4. Remove `ADMIN_PASSWORD` from `.env` after the command succeeds.
5. Run `npm start`, then open `http://localhost:3000/admin-login.html`.

The admin dashboard verifies the account with the server. Admin API routes independently check the current database role; a normal registered user receives HTTP 403. Never share the `.env` file or commit it to source control.

## Before going live

- Add your media (not in the upload): `bayaner.jpg`, `quran.jpg`, `Education.jpg`, `Research.jpg`, `news-wallpaper.jpg`,
  `b.jpg`, `k.jpg`, `hb.jpg`, `ot.jpg`, `br2.jpg`, `my books.jpg`, `br1 (4).jpg`, the `.mp4` files used on the homepage
  and in research. Put them in `public/`.
- Sample articles, news and research entries in `server/seed.js` are placeholders: replace them with reviewed content.
  They are only inserted when the tables are empty.
- Use HTTPS, set `JWT_SECRET`, `TRUST_PROXY=1` behind a proxy, and back up `data/bayaner.sqlite`.
- Still to add for public registration: email verification, password reset, privacy/terms pages.
- Verify transliterations and Meccan/Medinan labels against your preferred authoritative source.
