(() => {
  const form = document.getElementById('adminLoginForm');
  const message = document.getElementById('loginMessage');
  const button = document.getElementById('loginButton');
  document.getElementById('year').textContent = new Date().getFullYear();
  const token = localStorage.getItem('bayanerToken');
  if (token) {
    fetch('/api/admin/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => { if (r.ok) location.replace('/admin.html'); else localStorage.removeItem('bayanerToken'); })
      .catch(() => {});
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); message.textContent = ''; button.disabled = true; button.textContent = 'Signing in…';
    const formData = new FormData(form);
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: formData.get('email'), password: formData.get('password') }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Login failed.');
      if (data.user.role !== 'admin') throw new Error('Akaunti hii haina ruhusa ya Admin.');
      localStorage.setItem('bayanerToken', data.token);
      localStorage.setItem('bayanerUser', JSON.stringify(data.user));
      location.replace('/admin.html');
    } catch (error) { message.textContent = error.message; }
    finally { button.disabled = false; button.textContent = 'Sign in to dashboard'; }
  });
})();
