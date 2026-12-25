/* Surah reader <-> account sync: bookmarks, reading progress, deep links (surah.html?id=2#ayah-255). */
(function () {
  var surahId = Number(new URLSearchParams(location.search).get('id')) || 1;
  var LOCAL_KEY = 'islamicWorldQuranBookmarks';

  var style = document.createElement('style');
  style.textContent = '@keyframes ayahFlash{from{background:#f0d58e88}to{background:transparent}}.ayah-flash{animation:ayahFlash 2.4s ease-out;border-radius:8px}@media (prefers-reduced-motion:reduce){.ayah-flash{animation:none;background:#f0d58e55}}';
  document.head.appendChild(style);

  // Scroll to the verse in the URL hash
  function jump() {
    var m = /^#ayah-(\d+)$/.exec(location.hash); if (!m) return;
    var item = document.getElementById('ayah-' + m[1]); if (!item) return;
    item.scrollIntoView({ block: 'center' }); item.classList.add('ayah-flash');
  }
  setTimeout(jump, 50);

  function mark(btn, on) {
    var n = btn.closest('.ayah-item').value;
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Ondoa alamisho' : 'Weka alamisho';
    btn.setAttribute('aria-label', (on ? 'Ondoa' : 'Weka') + ' alamisho kwenye aya ' + n);
    btn.innerHTML = '<i class="' + (on ? 'fa-solid' : 'fa-regular') + ' fa-bookmark" aria-hidden="true"></i>';
  }
  function localBookmarks() {
    try { var a = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  if (!window.Bayaner || !Bayaner.token) return;

  // 1) Pull server bookmarks, show them in this surah, and push local-only ones to the server.
  Bayaner.api('/bookmarks').then(function (data) {
    var server = data.bookmarks || [];
    server.filter(function (x) { return Number(x.surahId) === surahId; }).forEach(function (x) {
      var b = document.querySelector('#ayah-' + x.ayah + ' .bookmark-btn'); if (b) mark(b, true);
    });
    var have = {}; server.forEach(function (x) { have[x.surahId + ':' + x.ayah] = 1; });
    var missing = localBookmarks().filter(function (x) { return !have[x.surahId + ':' + x.ayah]; });
    if (missing.length) Bayaner.api('/bookmarks/bulk', { method: 'POST', body: { items: missing } }).catch(function () {});
    // local bookmarks should also show in the UI of the server-less state; the reader already does that.
  }).catch(function () {});

  // 2) The reader toggles the button first; by the time this runs aria-pressed holds the NEW state.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bookmark-btn'); if (!b) return;
    var item = b.closest('.ayah-item'); if (!item) return;
    var ayah = Number(item.value);
    var nowSaved = b.getAttribute('aria-pressed') === 'true';
    var req = nowSaved
      ? Bayaner.api('/bookmarks', { method: 'POST', body: { surahId: surahId, ayah: ayah } })
      : Bayaner.api('/bookmarks/' + surahId + '/' + ayah, { method: 'DELETE' });
    req.catch(function (err) { console.warn('Bookmark sync failed:', err.message); });
  });

  // 3) Save reading position when a verse is tapped.
  var last = 0;
  document.addEventListener('click', function (e) {
    var item = e.target.closest && e.target.closest('.ayah-item');
    if (!item || e.target.closest('button')) return;
    var ayah = Number(item.value); if (!ayah || ayah === last) return; last = ayah;
    Bayaner.api('/progress', { method: 'PUT', body: { surahId: surahId, ayah: ayah } }).catch(function () {});
  });
})();
