const db = require('./db');

async function fixNewsCategory() {
  try {
    await db.backup('./data/bayaner-before-news-fix-2026-12-25.sqlite');

    const result = db.prepare(`
      UPDATE news
      SET category = ?
      WHERE id = ?
      AND title LIKE ?
    `).run('Events', 4, 'Iran Responds%');

    console.log('Rows corrected:', result.changes);

    console.log(
      db.prepare(
        'SELECT id, title, category FROM news ORDER BY id'
      ).all()
    );
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}

fixNewsCategory();