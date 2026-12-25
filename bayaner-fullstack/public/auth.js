/* Shared client for the Bayaner API: session handling, nav state, auth forms, newsletter, search. */
(function () {
  var TOKEN = 'bayanerToken', USER = 'bayanerUser';
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  var B = window.Bayaner = {
    get token() { return read(TOKEN); },
    get user() { try { return JSON.parse(read(USER) || 'null'); } catch (e) { return null; } },
    save: function (token, user) { write(TOKEN, token); write(USER, JSON.stringify(user)); },
    clear: function () { drop(TOKEN); drop(USER); },
    api: function (path, options) {
      options = options || {};
      var headers = Object.assign({}, options.headers || {});
      if (B.token) headers.Authorization = 'Bearer ' + B.token;
      var init = { method: options.method || 'GET', headers: headers };
      if (options.body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(options.body); }
      return fetch('/api' + path, init).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.status === 401 && B.token && !/^\/auth\/(login|password)/.test(path)) B.clear();
          if (!res.ok) throw new Error(data.error || 'Ombi halikufanikiwa.');
          return data;
        });
      });
    }
  };

  function updateNav() {
    var user = B.user;
    if (!user || !B.token) return;
    var toggle = document.getElementById('signInToggle');
    if (toggle) {
      toggle.removeAttribute('data-en'); toggle.removeAttribute('data-ar');
      toggle.textContent = String(user.name || 'Account').split(' ')[0];
      toggle.setAttribute('href', 'account.html');
    }
    var card = document.getElementById('signInPreview'); if (card) card.style.display = 'none';
    var started = document.getElementById('Started'); if (started) started.style.display = 'none';
  }

  // When signed in, the "Sign in" link opens the account page instead of the modal.
  document.addEventListener('click', function (e) {
    if (B.token && e.target.closest && e.target.closest('#signInToggle')) {
      e.preventDefault(); e.stopImmediatePropagation(); location.href = 'account.html';
    }
  }, true);

  function notice(form, message, ok) {
    var p = form.querySelector('.api-form-message');
    if (!p) { p = document.createElement('p'); p.className = 'api-form-message'; p.setAttribute('role', 'status'); p.style.cssText = 'margin:10px 0 0;font-size:14px'; form.appendChild(p); }
    p.textContent = message; p.style.color = ok ? '#087f23' : '#a12929';
  }

  function wireForm(selector, endpoint, mapper, overlayId) {
    var form = document.querySelector(selector);
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
      var raw = {}; new FormData(form).forEach(function (v, k) { raw[k] = v; });
      B.api('/auth/' + endpoint, { method: 'POST', body: mapper(raw) }).then(function (d) {
        B.save(d.token, d.user);
        notice(form, d.message + ' Karibu, ' + d.user.name + '.', true);
        form.reset(); updateNav();
        setTimeout(function () { var o = document.getElementById(overlayId); if (o) o.hidden = true; }, 900);
      }).catch(function (err) { notice(form, err.message, false); })
        .then(function () { if (btn) btn.disabled = false; });
    });
  }
  wireForm('.signup-form', 'register', function (x) { return { name: x.fullname, email: x.email, password: x.password }; }, 'signupOverlay');
  wireForm('.sign-in-form', 'login', function (x) { return { email: x.email, password: x.password }; }, 'signInOverlay');

  // Newsletter box in the footer
  var box = document.getElementById('end4');
  if (box) {
    var input = box.querySelector('input[type="email"]'), button = box.querySelector('button');
    if (input && button) button.addEventListener('click', function () {
      var out = box.querySelector('.api-form-message');
      if (!out) { out = document.createElement('p'); out.className = 'api-form-message'; out.setAttribute('role', 'status'); out.style.cssText = 'margin:8px 0 0;font-size:13px'; box.appendChild(out); }
      B.api('/newsletter', { method: 'POST', body: { email: input.value } })
        .then(function (d) { out.style.color = '#7ee2a0'; out.textContent = d.message; input.value = ''; })
        .catch(function (err) { out.style.color = '#ff9b9b'; out.textContent = err.message; });
    });
  }

  // Header search sends visitors to the surah list (quran.html filters locally instead)
  var search = document.getElementById('searchInput');
  if (search && !document.body.hasAttribute('data-local-search')) {
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && search.value.trim()) location.href = 'quran.html?q=' + encodeURIComponent(search.value.trim());
    });
  }

  updateNav();
})();
