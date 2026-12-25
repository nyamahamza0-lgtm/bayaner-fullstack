
const $ = (selector) => document.querySelector(selector);


const labels = {
  overview: ['Overview', 'Your platform at a glance.'],
  education: ['Education', 'Manage educational resources and learning materials.'],
  research: ['Research', 'Manage research papers, videos and resources.'],
  news: ['News', 'Create and organise Bayaner news updates.'],
  articles: ['Articles', 'Manage articles and knowledge content.'],
  users: ['Users', 'View and manage registered platform users.'],
  settings: ['Settings', 'Configure your Bayaner platform preferences.'],
  ai: ['Bayaner AI', 'Your intelligent AI assistant for Bayaner.']
};


const token = () => localStorage.getItem('bayanerToken');

let newsItems = [];
let userItems = [];
let currentAdminId = null;

function logout() {
  localStorage.removeItem('bayanerToken');
  localStorage.removeItem('bayanerUser');
  location.replace('/admin-login.html');
}

async function adminRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token()}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Ombi halikufanikiwa.');
  }

  return data;
}

async function startAdmin() {
  if (!token()) return location.replace('/admin-login.html');

  try {
    const { user } = await adminRequest('/api/admin/me');
    currentAdminId = Number(user.id);
    document.body.hidden = false;
    $('.profile-copy strong').textContent = user.name;
    $('.profile-copy small').textContent = 'Admin account';
    $('.avatar').textContent = (user.name || 'A').charAt(0).toUpperCase();
    $('.top-avatar').textContent = (user.name || 'A').charAt(0).toUpperCase();

    $('#profileButton').addEventListener('click', logout);

    await loadOverview();
  } catch {
    logout();
  }
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function localDateTime(value = new Date()) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 16);
}



function showSection(section) {
  const key = labels[section] ? section : 'overview';

  document.querySelectorAll('[data-section]').forEach(item => {
    item.classList.toggle(
      'active',
      item.dataset.section === key &&
      item.classList.contains('nav-link')
    );
  });

  $('#breadcrumbCurrent').textContent = labels[key][0];

  $('#overview').hidden = key !== 'overview';
  $('#placeholderPage').hidden = key === 'overview';

  if (key === 'news') {
    renderNewsPage();
    loadNews();

  } else if (key === 'articles') {
    renderArticlesPage();
    loadArticles();

  } else if (key === 'education') {
    renderEducationPage();
    loadEducation();

  } else if (key === 'research') {
    renderResearchPage();
    loadResearch();

  } else if (key === 'users') {
    renderUsersPage();
    loadUsers();

  } else if (key === 'ai') {
    renderBayanerAI();

} else if (key === 'settings') {
  renderSettingsPage();


  } else if (key !== 'overview') {
    $('#placeholderPage').innerHTML = `
      <h1>${escapeHTML(labels[key][0])}</h1>
      <p>${escapeHTML(labels[key][1])}</p>
    `;
  }

  $('#sidebar').classList.remove('open');
}



function renderNewsPage() {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1100px;margin:auto;text-align:left;">
      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>News Management</h1>
      <p>Manage your Bayaner news updates.</p>

      <div style="padding:20px;border:1px solid #ddd;border-radius:12px;margin:20px 0;">
        <h2 id="newsFormTitle">Add New News</h2>

        <form id="newsForm">
          <input type="hidden" id="newsId">

          <label for="newsTitle">News Title</label>
          <input id="newsTitle" type="text" maxlength="200"
            placeholder="Enter news title" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="newsCategory">Category</label>
          <input id="newsCategory" type="text" maxlength="80"
            placeholder="e.g. Community, Culture, Events" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="newsSource">Source</label>
          <input id="newsSource" type="text" maxlength="120"
            placeholder="News source" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="newsVideoId">Video ID</label>
          <input id="newsVideoId" type="text" maxlength="300"
            placeholder="YouTube video ID" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="newsDate">Publication Date</label>
          <input id="newsDate" type="datetime-local" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <button type="submit" id="saveNewsButton">Publish News</button>
          <button type="button" id="cancelNewsEdit" hidden>Cancel Edit</button>

          <p id="newsMessage" role="status" aria-live="polite"></p>
        </form>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h2>All News</h2>
        <button type="button" id="refreshNewsButton">Refresh News</button>
      </div>

      <div id="newsList" style="margin-top:15px;">
        Loading news...
      </div>

      <button class="outline-button" id="backOverview" type="button"
        style="margin-top:25px;">
        ← Back to overview
      </button>
    </div>
  `;

  $('#newsDate').value = localDateTime();
}

async function loadNews() {
  const list = $('#newsList');
  if (!list) return;

  list.textContent = 'Loading news...';

  try {
    const data = await adminRequest('/api/admin/news');
    newsItems = data.news || [];

    if (!newsItems.length) {
      list.innerHTML = '<p>No news found. Add your first news update above.</p>';
      return;
    }

    list.innerHTML = newsItems.map(item => `
      <div style="padding:16px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px;">
        <h3>${escapeHTML(item.title)}</h3>
        <p><strong>Category:</strong> ${escapeHTML(item.category)}</p>
        <p><strong>Source:</strong> ${escapeHTML(item.source)}</p>
        <p><strong>Video ID:</strong> ${escapeHTML(item.videoId)}</p>
        <p><strong>Published:</strong> ${escapeHTML(item.publishedAt)}</p>

        <button type="button" data-edit-news="${item.id}">Edit</button>
        <button type="button" data-delete-news="${item.id}">Delete</button>
      </div>
    `).join('');

  } catch (error) {
    list.textContent = error.message;
  }
}

function resetNewsForm() {
  $('#newsForm').reset();
  $('#newsId').value = '';
  $('#newsDate').value = localDateTime();
  $('#newsFormTitle').textContent = 'Add New News';
  $('#saveNewsButton').textContent = 'Publish News';
  $('#cancelNewsEdit').hidden = true;
  $('#newsMessage').textContent = '';
}

function editNews(id) {
  const item = newsItems.find(news => news.id === id);
  if (!item) return;

  $('#newsId').value = item.id;
  $('#newsTitle').value = item.title;
  $('#newsCategory').value = item.category;
  $('#newsSource').value = item.source;
  $('#newsVideoId').value = item.videoId;
  $('#newsDate').value = localDateTime(item.publishedAt);

  $('#newsFormTitle').textContent = 'Edit News';
  $('#saveNewsButton').textContent = 'Save Changes';
  $('#cancelNewsEdit').hidden = false;

  $('#newsForm').scrollIntoView({ behavior: 'smooth' });
}

async function saveNews(event) {
  event.preventDefault();

  const id = $('#newsId').value;

  const news = {
    title: $('#newsTitle').value.trim(),
    category: $('#newsCategory').value.trim(),
    source: $('#newsSource').value.trim(),
    videoId: $('#newsVideoId').value.trim(),
    publishedAt: new Date($('#newsDate').value).toISOString()
  };

  const button = $('#saveNewsButton');
  const message = $('#newsMessage');

  button.disabled = true;
  message.textContent = 'Saving...';

  try {
    const path = id
      ? `/api/admin/news/${encodeURIComponent(id)}`
      : '/api/admin/news';

    const result = await adminRequest(path, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(news)
    });

    message.textContent = result.message || 'News saved successfully.';

    resetNewsForm();
    await loadNews();
    await loadOverview();

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function deleteNews(id) {
  const item = newsItems.find(news => news.id === id);
  if (!item) return;

  if (!confirm(`Are you sure you want to delete "${item.title}"?`)) {
    return;
  }

  try {
    const result = await adminRequest(`/api/admin/news/${id}`, {
      method: 'DELETE'
    });

    alert(result.message || 'News deleted.');
    await loadNews();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}


// =====================================
// ARTICLES MANAGEMENT
// =====================================

let articleItems = [];

function renderArticlesPage() {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1100px;margin:auto;text-align:left;">
      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>Articles Management</h1>
      <p>Manage your educational articles and knowledge content.</p>

      <div style="padding:20px;border:1px solid #ddd;border-radius:12px;margin:20px 0;">
        <h2 id="articleFormTitle">Add New Article</h2>

        <form id="articleForm">
          <input type="hidden" id="articleId">

          <label>Article Title</label>
          <input id="articleTitle" maxlength="200" required
            placeholder="Enter article title"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label>Slug</label>
          <input id="articleSlug" maxlength="180" required
            placeholder="example-article-title"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label>Category</label>
          <input id="articleCategory" maxlength="80" required
            placeholder="Education, Research, Islam..."
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label>Author</label>
          <input id="articleAuthor" maxlength="100" required
            placeholder="Author name"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label>Summary</label>
          <textarea id="articleSummary" maxlength="1000" required
            placeholder="Short article summary"
            style="display:block;width:100%;min-height:90px;padding:12px;margin:8px 0 16px;"></textarea>

          <label>Article Content</label>
          <textarea id="articleBody" maxlength="100000" required
            placeholder="Write your full article here..."
            style="display:block;width:100%;min-height:220px;padding:12px;margin:8px 0 16px;"></textarea>

          <label>Reading Time (Minutes)</label>
          <input id="articleReadMinutes" type="number"
            min="1" max="120" value="3" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label>Publication Date</label>
          <input id="articleDate" type="datetime-local" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <button type="submit" id="saveArticleButton">Publish Article</button>
          <button type="button" id="cancelArticleEdit" hidden>Cancel Edit</button>

          <p id="articleMessage" role="status" aria-live="polite"></p>
        </form>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h2>All Articles</h2>
        <button type="button" id="refreshArticlesButton">Refresh Articles</button>
      </div>

      <div id="articleList" style="margin-top:15px;">
        Loading articles...
      </div>

      <button class="outline-button" id="backOverview" type="button"
        style="margin-top:25px;">
        ← Back to overview
      </button>
    </div>
  `;

  $('#articleDate').value = localDateTime();
}

async function loadArticles() {
  const list = $('#articleList');
  if (!list) return;

  list.textContent = 'Loading articles...';

  try {
    const data = await adminRequest('/api/admin/articles');
    articleItems = data.articles || [];

    if (!articleItems.length) {
      list.innerHTML = '<p>No articles found. Add your first article above.</p>';
      return;
    }

    list.innerHTML = articleItems.map(item => `
      <div style="padding:16px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px;">
        <h3>${escapeHTML(item.title)}</h3>
        <p><strong>Category:</strong> ${escapeHTML(item.category)}</p>
        <p><strong>Author:</strong> ${escapeHTML(item.author)}</p>
        <p><strong>Summary:</strong> ${escapeHTML(item.summary)}</p>
        <p><strong>Slug:</strong> ${escapeHTML(item.slug)}</p>
        <p><strong>Reading time:</strong> ${escapeHTML(item.readMinutes)} minutes</p>
        <p><strong>Published:</strong> ${escapeHTML(item.publishedAt)}</p>

        <button type="button" data-edit-article="${item.id}">Edit</button>
        <button type="button" data-delete-article="${item.id}">Delete</button>
      </div>
    `).join('');

  } catch (error) {
    list.textContent = error.message;
  }
}

function resetArticleForm() {
  $('#articleForm').reset();
  $('#articleId').value = '';
  $('#articleReadMinutes').value = 3;
  $('#articleDate').value = localDateTime();
  $('#articleFormTitle').textContent = 'Add New Article';
  $('#saveArticleButton').textContent = 'Publish Article';
  $('#cancelArticleEdit').hidden = true;
  $('#articleMessage').textContent = '';
}

function editArticle(id) {
  const item = articleItems.find(article => article.id === id);
  if (!item) return;

  $('#articleId').value = item.id;
  $('#articleTitle').value = item.title;
  $('#articleSlug').value = item.slug;
  $('#articleCategory').value = item.category;
  $('#articleAuthor').value = item.author;
  $('#articleSummary').value = item.summary;
  $('#articleBody').value = item.body;
  $('#articleReadMinutes').value = item.readMinutes;
  $('#articleDate').value = localDateTime(item.publishedAt);

  $('#articleFormTitle').textContent = 'Edit Article';
  $('#saveArticleButton').textContent = 'Save Changes';
  $('#cancelArticleEdit').hidden = false;

  $('#articleForm').scrollIntoView({ behavior: 'smooth' });
}

async function saveArticle(event) {
  event.preventDefault();

  const id = $('#articleId').value;
  const dateValue = $('#articleDate').value;

  if (!dateValue || !Number.isFinite(Date.parse(dateValue))) {
    $('#articleMessage').textContent = 'Publication date si sahihi.';
    return;
  }

  const article = {
    title: $('#articleTitle').value.trim(),
    slug: $('#articleSlug').value.trim().toLowerCase(),
    category: $('#articleCategory').value.trim(),
    author: $('#articleAuthor').value.trim(),
    summary: $('#articleSummary').value.trim(),
    body: $('#articleBody').value.trim(),
    readMinutes: Number($('#articleReadMinutes').value),
    publishedAt: new Date(dateValue).toISOString()
  };

  const button = $('#saveArticleButton');
  const message = $('#articleMessage');

  button.disabled = true;
  message.textContent = 'Saving...';

  try {
    const path = id
      ? `/api/admin/articles/${encodeURIComponent(id)}`
      : '/api/admin/articles';

    const result = await adminRequest(path, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(article)
    });

    resetArticleForm();
    await loadArticles();
    await loadOverview();

    $('#articleMessage').textContent =
      result.message || 'Article saved successfully.';

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function deleteArticle(id) {
  const item = articleItems.find(article => article.id === id);
  if (!item) return;

  if (!confirm(`Are you sure you want to delete "${item.title}"?`)) {
    return;
  }

  try {
    const result = await adminRequest(`/api/admin/articles/${id}`, {
      method: 'DELETE'
    });

    alert(result.message || 'Article deleted.');

    await loadArticles();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}


window.renderResearchPage = function () {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1100px;margin:auto;text-align:left;">
      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>Research Management</h1>
      <p>Manage research videos and articles.</p>

      <div style="padding:20px;border:1px solid #ddd;border-radius:12px;margin:20px 0;">
        <h2 id="researchFormTitle">Add New Research</h2>

        <form id="researchForm">
          <input type="hidden" id="researchId">

          <label for="researchType">Research Type</label>
          <select id="researchType" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">
            <option value="video">Video</option>
            <option value="article">Article</option>
          </select>

          <label for="researchTitle">Title</label>
          <input id="researchTitle" required maxlength="200"
            placeholder="Enter research title"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchAuthor">Author</label>
          <input id="researchAuthor" required maxlength="150"
            placeholder="Enter author name"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchDuration">Duration</label>
          <input id="researchDuration" required
            placeholder="e.g. 10 min"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchYoutubeId">YouTube ID</label>
          <input id="researchYoutubeId"
            placeholder="Enter YouTube video ID"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchVideoSrc">Video URL</label>
          <input id="researchVideoSrc" type="url"
            placeholder="https://example.com/video.mp4"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchPoster">Poster Image URL</label>
          <input id="researchPoster" type="url"
            placeholder="https://example.com/image.jpg"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchArticleSlug">Article Slug</label>
          <input id="researchArticleSlug"
            placeholder="e.g. artificial-intelligence"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="researchSortOrder">Sort Order</label>
          <input id="researchSortOrder" type="number" value="0"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <button type="submit" id="saveResearchButton">
            Save Research
          </button>

          <button type="button" id="cancelResearchEdit" hidden>
            Cancel Edit
          </button>

          <p id="researchMessage" role="status"></p>
        </form>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h2>All Research</h2>
        <button type="button" id="refreshResearchButton">
          Refresh Research
        </button>
      </div>

      <div id="researchList" style="margin-top:15px;">
        Loading research...
      </div>

      <button class="outline-button" id="backOverview" type="button"
        style="margin-top:25px;">
        ← Back to overview
      </button>
    </div>
  `;
};


// =====================================
// RESEARCH MANAGEMENT
// =====================================

let researchItems = [];

async function loadResearch() {
  const list = $('#researchList');
  if (!list) return;

  list.textContent = 'Loading research...';

  try {
    const data = await adminRequest('/api/admin/research');

    researchItems = Array.isArray(data) ? data : [];

    if (!researchItems.length) {
      list.innerHTML = '<p>No research found. Add your first research above.</p>';
      return;
    }

    list.innerHTML = researchItems.map(item => `
      <div style="padding:16px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px;">
        <h3>${escapeHTML(item.title)}</h3>
        <p><strong>Type:</strong> ${escapeHTML(item.type)}</p>
        <p><strong>Author:</strong> ${escapeHTML(item.author)}</p>
        <p><strong>Duration:</strong> ${escapeHTML(item.duration)}</p>
        <p><strong>YouTube ID:</strong> ${escapeHTML(item.youtube_id || '')}</p>
        <p><strong>Article Slug:</strong> ${escapeHTML(item.article_slug || '')}</p>

        <button type="button" data-edit-research="${item.id}">
          Edit
        </button>

        <button type="button" data-delete-research="${item.id}">
          Delete
        </button>
      </div>
    `).join('');

  } catch (error) {
    list.textContent = error.message;
  }
}

function resetResearchForm() {
  $('#researchForm').reset();

  $('#researchId').value = '';
  $('#researchSortOrder').value = 0;
  $('#researchFormTitle').textContent = 'Add New Research';
  $('#saveResearchButton').textContent = 'Save Research';
  $('#cancelResearchEdit').hidden = true;
  $('#researchMessage').textContent = '';
}

function editResearch(id) {
  const item = researchItems.find(
    research => Number(research.id) === Number(id)
  );

  if (!item) {
    alert('Research not found.');
    return;
  }

  $('#researchId').value = item.id;
  $('#researchType').value = item.type;
  $('#researchTitle').value = item.title;
  $('#researchAuthor').value = item.author;
  $('#researchDuration').value = item.duration;
  $('#researchYoutubeId').value = item.youtube_id || '';
  $('#researchVideoSrc').value = item.video_src || '';
  $('#researchPoster').value = item.poster || '';
  $('#researchArticleSlug').value = item.article_slug || '';
  $('#researchSortOrder').value = item.sort_order ?? 0;

  $('#researchFormTitle').textContent = 'Edit Research';
  $('#saveResearchButton').textContent = 'Update Research';
  $('#cancelResearchEdit').hidden = false;

  $('#researchForm').scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

async function saveResearch(event) {
  event.preventDefault();

  const id = $('#researchId').value;
  const message = $('#researchMessage');
  const button = $('#saveResearchButton');

  const research = {
    type: $('#researchType').value,
    title: $('#researchTitle').value.trim(),
    author: $('#researchAuthor').value.trim(),
    duration: $('#researchDuration').value.trim(),
    youtubeId: $('#researchYoutubeId').value.trim(),
    videoSrc: $('#researchVideoSrc').value.trim(),
    poster: $('#researchPoster').value.trim(),
    articleSlug: $('#researchArticleSlug').value.trim(),
    sortOrder: Number($('#researchSortOrder').value)
  };

  button.disabled = true;
  message.textContent = 'Saving research...';

  try {
    const result = await adminRequest(
      id
        ? `/api/admin/research/${encodeURIComponent(id)}`
        : '/api/admin/research',
      {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(research)
      }
    );

    resetResearchForm();

    await loadResearch();
    await loadOverview();

    $('#researchMessage').textContent =
      result.message || 'Research saved successfully.';

  } catch (error) {
    message.textContent = error.message;

  } finally {
    button.disabled = false;
  }
}

async function deleteResearch(id) {
  const item = researchItems.find(
    research => Number(research.id) === Number(id)
  );

  if (!item) return;

  if (!confirm(`Are you sure you want to delete "${item.title}"?`)) {
    return;
  }

  try {
    const result = await adminRequest(
      `/api/admin/research/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );

    alert(result.message || 'Research deleted successfully.');

    await loadResearch();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}


// =====================================
// USERS MANAGEMENT
// =====================================

function renderUsersPage() {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1100px;margin:auto;text-align:left;">

      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>Users Management</h1>
      <p>View and manage registered platform users.</p>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:20px 0;">
        <h2>All Users</h2>
        <button type="button" id="refreshUsersButton">
          Refresh Users
        </button>
      </div>

      <input
        type="search"
        id="userSearch"
        placeholder="Search by name or email..."
        style="display:block;width:100%;padding:12px;margin:12px 0 20px;"
      >

      <div id="usersList">
        Loading users...
      </div>

      <button class="outline-button" id="backOverview" type="button"
        style="margin-top:25px;">
        ← Back to overview
      </button>

    </div>
  `;
}

async function loadUsers() {
  const list = $('#usersList');
  if (!list) return;

  list.textContent = 'Loading users...';

  try {
    const data = await adminRequest('/api/admin/users');

    userItems = data.users || [];

    renderUsersList();

  } catch (error) {
    list.textContent = error.message;
  }
}

function renderUsersList() {
  const list = $('#usersList');
  if (!list) return;

  const search = ($('#userSearch')?.value || '').trim().toLowerCase();

  const filteredUsers = userItems.filter(user =>
    `${user.name} ${user.email} ${user.role}`
      .toLowerCase()
      .includes(search)
  );

  if (!filteredUsers.length) {
    list.innerHTML = '<p>No users found.</p>';
    return;
  }

  list.innerHTML = filteredUsers.map(user => {
    const isCurrentAdmin =
      Number(user.id) === Number(currentAdminId);

    return `
      <div style="padding:16px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px;">

        <h3>${escapeHTML(user.name)}</h3>

        <p>
          <strong>Email:</strong>
          ${escapeHTML(user.email)}
        </p>

        <p>
          <strong>Role:</strong>
          ${escapeHTML(user.role)}
        </p>

        <p>
          <strong>Registered:</strong>
          ${escapeHTML(user.createdAt || '')}
        </p>

        ${
          isCurrentAdmin
            ? '<p><strong>Your Admin Account</strong></p>'
            : `
              <label for="userRole${user.id}">Change Role</label>

              <select
                id="userRole${user.id}"
                data-user-role="${user.id}"
                style="padding:10px;margin:8px 8px 8px 0;"
              >
                <option value="user" ${user.role === 'user' ? 'selected' : ''}>
                  User
                </option>

                <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>
                  Admin
                </option>
              </select>

              <button
                type="button"
                data-save-user-role="${user.id}"
              >
                Save Role
              </button>

              <button
                type="button"
                data-delete-user="${user.id}"
              >
                Delete User
              </button>
            `
        }

      </div>
    `;
  }).join('');
}

async function updateUserRole(id) {
  const select = $(`[data-user-role="${id}"]`);
  if (!select) return;

  const role = select.value;

  if (!confirm(`Change this user's role to ${role}?`)) {
    return;
  }

  try {
    const result = await adminRequest(
      `/api/admin/users/${encodeURIComponent(id)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role })
      }
    );

    alert(result.message || 'User role updated.');

    await loadUsers();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}

async function deleteUser(id) {
  const user = userItems.find(
    item => Number(item.id) === Number(id)
  );

  if (!user) return;

  if (!confirm(`Are you sure you want to delete "${user.name}"?`)) {
    return;
  }

  try {
    const result = await adminRequest(
      `/api/admin/users/${encodeURIComponent(id)}`,
      {
        method: 'DELETE'
      }
    );

    alert(result.message || 'User deleted successfully.');

    await loadUsers();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}

// =====================================
// END USERS MANAGEMENT
// =====================================


// =====================================
// EDUCATION MANAGEMENT
// =====================================

let educationItems = [];

function renderEducationPage() {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1100px;margin:auto;text-align:left;">
      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>Education Management</h1>
      <p>Manage your courses and educational resources.</p>

      <div style="padding:20px;border:1px solid #ddd;border-radius:12px;margin:20px 0;">
        <h2 id="educationFormTitle">Add New Education</h2>

        <form id="educationForm">
          <input type="hidden" id="educationId">

          <label for="educationTitle">Title</label>
          <input id="educationTitle" maxlength="200" required
            placeholder="Enter lesson title"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="educationCategory">Category</label>
          <input id="educationCategory" maxlength="80" required
            placeholder="e.g. Technology, Islamic Studies"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="educationDescription">Description</label>
          <textarea id="educationDescription" maxlength="1000" required
            style="display:block;width:100%;min-height:90px;padding:12px;margin:8px 0 16px;"></textarea>

          <label for="educationContent">Learning Content</label>
          <textarea id="educationContent" maxlength="100000" required
            placeholder="Write your lesson content..."
            style="display:block;width:100%;min-height:220px;padding:12px;margin:8px 0 16px;"></textarea>

          <label for="educationImageUrl">Image URL (optional)</label>
          <input id="educationImageUrl" type="url" maxlength="2000"
            placeholder="https://example.com/image.jpg"
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="educationVideoUrl">Video URL (optional)</label>
          <input id="educationVideoUrl" type="url" maxlength="2000"
            placeholder="https://youtube.com/watch?v=..."
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">

          <label for="educationLevel">Learning Level</label>
          <select id="educationLevel" required
            style="display:block;width:100%;padding:12px;margin:8px 0 16px;">
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>

          <button type="submit" id="saveEducationButton">Save Education</button>
          <button type="button" id="cancelEducationEdit" hidden>Cancel Edit</button>

          <p id="educationMessage" role="status"></p>
        </form>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h2>All Education</h2>
        <button type="button" id="refreshEducationButton">Refresh Education</button>
      </div>

      <div id="educationList" style="margin-top:15px;">
        Loading education...
      </div>

      <button class="outline-button" id="backOverview" type="button"
        style="margin-top:25px;">
        ← Back to overview
      </button>
    </div>
  `;
}

async function loadEducation() {
  const list = $('#educationList');
  if (!list) return;

  list.textContent = 'Loading education...';

  try {
    const data = await adminRequest('/api/admin/education');
    educationItems = data.education || [];

    if (!educationItems.length) {
      list.innerHTML = '<p>No education found. Add your first lesson above.</p>';
      return;
    }

    list.innerHTML = educationItems.map(item => `
      <div style="padding:16px;border:1px solid #ddd;border-radius:10px;margin-bottom:12px;">
        <h3>${escapeHTML(item.title)}</h3>
        <p><strong>Category:</strong> ${escapeHTML(item.category)}</p>
        <p><strong>Description:</strong> ${escapeHTML(item.description)}</p>
        <p><strong>Level:</strong> ${escapeHTML(item.level)}</p>
        ${item.imageUrl ? `<p><strong>Image:</strong> <a href="${escapeHTML(item.imageUrl)}" target="_blank" rel="noopener noreferrer">View image</a></p>` : ''}
        ${item.videoUrl ? `<p><strong>Video:</strong> <a href="${escapeHTML(item.videoUrl)}" target="_blank" rel="noopener noreferrer">Open video</a></p>` : ''}
        <button type="button" data-edit-education="${item.id}">Edit</button>
        <button type="button" data-delete-education="${item.id}">Delete</button>
      </div>
    `).join('');

  } catch (error) {
    list.textContent = error.message;
  }
}

function resetEducationForm() {
  $('#educationForm').reset();
  $('#educationId').value = '';
  $('#educationLevel').value = 'Beginner';
  $('#educationFormTitle').textContent = 'Add New Education';
  $('#saveEducationButton').textContent = 'Save Education';
  $('#cancelEducationEdit').hidden = true;
  $('#educationMessage').textContent = '';
}

function editEducation(id) {
  const item = educationItems.find(education => education.id === id);
  if (!item) return;

  $('#educationId').value = item.id;
  $('#educationTitle').value = item.title;
  $('#educationCategory').value = item.category;
  $('#educationDescription').value = item.description;
  $('#educationContent').value = item.content;
  $('#educationImageUrl').value = item.imageUrl || '';
  $('#educationVideoUrl').value = item.videoUrl || '';
  $('#educationLevel').value = item.level;

  $('#educationFormTitle').textContent = 'Edit Education';
  $('#saveEducationButton').textContent = 'Save Changes';
  $('#cancelEducationEdit').hidden = false;

  $('#educationForm').scrollIntoView({ behavior: 'smooth' });
}

async function saveEducation(event) {
  event.preventDefault();

  const id = $('#educationId').value;

  const education = {
    title: $('#educationTitle').value.trim(),
    category: $('#educationCategory').value.trim(),
    description: $('#educationDescription').value.trim(),
    content: $('#educationContent').value.trim(),
    imageUrl: $('#educationImageUrl').value.trim(),
    videoUrl: $('#educationVideoUrl').value.trim(),
    level: $('#educationLevel').value
  };

  const button = $('#saveEducationButton');
  const message = $('#educationMessage');

  button.disabled = true;
  message.textContent = 'Saving...';

  try {
    const url = id
      ? `/api/admin/education/${encodeURIComponent(id)}`
      : '/api/admin/education';

    const result = await adminRequest(url, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(education)
    });

    resetEducationForm();
    await loadEducation();
    await loadOverview();

    $('#educationMessage').textContent =
      result.message || 'Education saved successfully.';

  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function deleteEducation(id) {
  const item = educationItems.find(education => education.id === id);
  if (!item) return;

  if (!confirm(`Are you sure you want to delete "${item.title}"?`)) {
    return;
  }

  try {
    const result = await adminRequest(`/api/admin/education/${id}`, {
      method: 'DELETE'
    });

    alert(result.message || 'Education deleted.');

    await loadEducation();
    await loadOverview();

  } catch (error) {
    alert(error.message);
  }
}



// Event listeners
document.querySelectorAll('[data-section]').forEach(item => {
  item.addEventListener('click', event => {
    event.preventDefault();

    const section = item.dataset.section;
    history.replaceState(null, '', `#${section}`);
    showSection(section);
  });
});


$('#placeholderPage').addEventListener('submit', event => {
  if (event.target.id === 'newsForm') saveNews(event);
  if (event.target.id === 'articleForm') saveArticle(event);
  if (event.target.id === 'educationForm') saveEducation(event);
  if (event.target.id === 'researchForm') saveResearch(event);
  if (event.target.id === 'settingsForm') { saveSettings(event);
}

});


$('#placeholderPage').addEventListener('input', event => {
  if (event.target.id === 'userSearch') {
    renderUsersList();
  }
});

$('#placeholderPage').addEventListener('click', event => {
  const editNewsButton = event.target.closest('[data-edit-news]');
  const deleteNewsButton = event.target.closest('[data-delete-news]');
  const editArticleButton = event.target.closest('[data-edit-article]');
  const deleteArticleButton = event.target.closest('[data-delete-article]');

  if (editNewsButton) editNews(Number(editNewsButton.dataset.editNews));
  if (deleteNewsButton) deleteNews(Number(deleteNewsButton.dataset.deleteNews));

  if (editArticleButton) editArticle(Number(editArticleButton.dataset.editArticle));
  if (deleteArticleButton) deleteArticle(Number(deleteArticleButton.dataset.deleteArticle));

  if (event.target.closest('#backOverview')) {
    history.replaceState(null, '', '#overview');
    showSection('overview');
  }

  if (event.target.closest('#cancelNewsEdit')) resetNewsForm();
  if (event.target.closest('#cancelArticleEdit')) resetArticleForm();

  if (event.target.closest('#refreshNewsButton')) loadNews();
  if (event.target.closest('#refreshArticlesButton')) loadArticles();

  // Education buttons
const editEducationButton = event.target.closest('[data-edit-education]');
const deleteEducationButton = event.target.closest('[data-delete-education]');

if (editEducationButton) {
  editEducation(Number(editEducationButton.dataset.editEducation));
}

if (deleteEducationButton) {
  deleteEducation(Number(deleteEducationButton.dataset.deleteEducation));
}

if (event.target.closest('#cancelEducationEdit')) {
  resetEducationForm();
}

if (event.target.closest('#refreshEducationButton')) {
  loadEducation();
}

  // Research buttons
  const editResearchButton = event.target.closest('[data-edit-research]');
  const deleteResearchButton = event.target.closest('[data-delete-research]');

  if (editResearchButton) {
    editResearch(Number(editResearchButton.dataset.editResearch));
  }

  if (deleteResearchButton) {
    deleteResearch(Number(deleteResearchButton.dataset.deleteResearch));
  }

  if (event.target.closest('#cancelResearchEdit')) {
    resetResearchForm();
  }

  if (event.target.closest('#refreshResearchButton')) {
    loadResearch();
  }

  // Users buttons
  const saveUserRoleButton = event.target.closest('[data-save-user-role]');
  const deleteUserButton = event.target.closest('[data-delete-user]');

  if (saveUserRoleButton) {
    updateUserRole(Number(saveUserRoleButton.dataset.saveUserRole));
  }

  if (deleteUserButton) {
    deleteUser(Number(deleteUserButton.dataset.deleteUser));
  }

  if (event.target.closest('#refreshUsersButton')) {
    loadUsers();
  }

});



$('#mobileMenu').addEventListener('click', () => {
  $('#sidebar').classList.toggle('open');
});

$('#year').textContent = new Date().getFullYear();

$('#todayDate').textContent =
  new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date());

async function loadOverview() {
  $('#apiStatus').textContent = 'Checking...';

  try {
    const data = await adminRequest('/api/admin/stats');

    $('#articleCount').textContent = data.articles.toLocaleString();
    $('#newsCount').textContent = data.news.toLocaleString();
    $('#researchCount').textContent = data.research.toLocaleString();
    $('#userCount').textContent = data.users.toLocaleString();

    $('#apiStatus').textContent = 'Online';

  } catch (error) {
    $('#apiStatus').textContent = 'Unavailable';

    if (/ruhusa|Session|ingia/i.test(error.message)) {
      logout();
    }
  }
}

$('#refreshButton').addEventListener('click', loadOverview);

showSection(location.hash.slice(1) || 'overview');
startAdmin();

// Make management functions available globally
window.renderResearchPage = renderResearchPage;
window.showSection = showSection;

// =====================================
// BAYANER AI ASSISTANT
// =====================================

function renderBayanerAI() {
  $('#placeholderPage').innerHTML = `
    <div style="width:100%;max-width:1000px;margin:auto;text-align:left;">

      <p class="eyebrow">BAYANER INTELLIGENCE</p>

      <h1>🤖 Bayaner AI Assistant</h1>

      <p>Your intelligent assistant for education, research and content creation.</p>

      <div style="
        border:1px solid #ccc;
        border-radius:15px;
        padding:20px;
        margin-top:20px;
      ">

        <div id="aiMessages" style="
          height:400px;
          overflow-y:auto;
          padding:15px;
          border:1px solid #ddd;
          border-radius:10px;
          margin-bottom:15px;
        ">

          <div style="
            background:#e8f0fe;
            color:#172554;
            padding:15px;
            border-radius:12px;
            margin-bottom:12px;
          ">
            <strong>🤖 Bayaner AI</strong>
            <p>Hello! How can I help you today?</p>
          </div>

        </div>

        <form id="aiChatForm">

          <textarea
            id="aiPrompt"
            placeholder="Ask Bayaner AI anything..."
            maxlength="8000"
            required
            style="
              width:100%;
              min-height:100px;
              padding:12px;
              border:1px solid #ccc;
              border-radius:10px;
              resize:vertical;
              box-sizing:border-box;
            "
          ></textarea>

          <button
            type="submit"
            id="sendAIButton"
            style="margin-top:12px;padding:12px 25px;"
          >
            Send Message
          </button>

          <p id="aiStatus" role="status"></p>

        </form>

      </div>
    </div>
  `;
}


// DISPLAY CHAT MESSAGE

function addAIMessage(sender, message) {
  const container = $('#aiMessages');
  if (!container) return;

  const bubble = document.createElement('div');

  bubble.style.cssText = `
    padding:15px;
    border-radius:12px;
    margin-bottom:12px;
    white-space:pre-wrap;
    overflow-wrap:anywhere;
    background:${sender === 'You' ? '#dcfce7' : '#e8f0fe'};
    color:#172554;
  `;

  const name = document.createElement('strong');
  name.textContent = sender === 'You' ? 'You' : '🤖 Bayaner AI';

  const content = document.createElement('p');
  content.textContent = message;

  bubble.append(name, content);
  container.appendChild(bubble);

  container.scrollTop = container.scrollHeight;
}


// SEND MESSAGE TO BACKEND

async function sendAIMessage(event) {
  event.preventDefault();

  const input = $('#aiPrompt');
  const button = $('#sendAIButton');
  const status = $('#aiStatus');

  const message = input.value.trim();

  if (!message || button.disabled) return;

  addAIMessage('You', message);

  input.value = '';
  button.disabled = true;
  status.textContent = 'Bayaner AI is thinking...';

  try {
    const result = await adminRequest('/api/admin/ai', {
      method: 'POST',
      body: JSON.stringify({ message })
    });

    addAIMessage(
      'Bayaner AI',
      result.reply || result.answer || result.output || 'No response received.'
    );

    status.textContent = 'Ready';

  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}


// AI FORM EVENT

$('#placeholderPage').addEventListener('submit', event => {
  if (event.target.id === 'aiChatForm') {
    sendAIMessage(event);
  }
});



function renderSettingsPage() {
  $('#placeholderPage').innerHTML = `
    <div class="management-page">
      <p class="eyebrow">BAYANER MANAGEMENT</p>
      <h1>Website Settings</h1>
      <p>Manage your website information and preferences.</p>

      <form id="settingsForm">

        <section class="admin-card">
          <h2>General Settings</h2>

          <label>Website Name</label>
          <input id="settingSiteName" maxlength="100"
            placeholder="Bayaner" required>

          <label>Website Description</label>
          <textarea id="settingSiteDescription"
            maxlength="1000" rows="3"
            placeholder="About Bayaner"></textarea>
        </section>

        <section class="admin-card">
          <h2>Branding Settings</h2>

          <label>Logo URL</label>
          <input id="settingLogoUrl" type="url"
            placeholder="https://example.com/logo.png">

          <label>Favicon URL</label>
          <input id="settingFaviconUrl" type="url"
            placeholder="https://example.com/favicon.ico">
        </section>

        <section class="admin-card">
          <h2>SEO Settings</h2>

          <label>SEO Title</label>
          <input id="settingSeoTitle" maxlength="200"
            placeholder="Bayaner - Education and Knowledge">

          <label>SEO Description</label>
          <textarea id="settingSeoDescription"
            maxlength="500" rows="3"
            placeholder="Website description for search engines"></textarea>
        </section>

        <section class="admin-card">
          <h2>Social Media Links</h2>

          <label>Facebook</label>
          <input id="settingFacebook" type="url"
            placeholder="https://facebook.com/...">

          <label>Instagram</label>
          <input id="settingInstagram" type="url"
            placeholder="https://instagram.com/...">

          <label>YouTube</label>
          <input id="settingYoutube" type="url"
            placeholder="https://youtube.com/...">

          <label>X / Twitter</label>
          <input id="settingTwitter" type="url"
            placeholder="https://x.com/...">
        </section>

        <section class="admin-card">
  <h2>Appearance Settings</h2>
  <p>Choose your preferred dashboard appearance.</p>

  <div class="theme-options">
    <button type="button"
      class="theme-choice"
      data-theme-choice="light">
      ☀ Light Mode
    </button>

    <button type="button"
      class="theme-choice"
      data-theme-choice="dark">
      ☾ Dark Mode
    </button>
  </div>
</section>

        <p id="settingsStatus" role="status"></p>

        <button type="submit" id="saveSettingsButton">
          Save Settings
        </button>

      </form>
    </div>
  `;

  loadSettingsPage();
}

async function loadSettingsPage() {
  const status = $('#settingsStatus');

  try {
    status.textContent = 'Loading settings...';

    const data = await adminRequest('/api/admin/settings');

    $('#settingSiteName').value = data.siteName || '';
    $('#settingSiteDescription').value = data.siteDescription || '';
    $('#settingLogoUrl').value = data.logoUrl || '';
    $('#settingFaviconUrl').value = data.faviconUrl || '';
    $('#settingSeoTitle').value = data.seoTitle || '';
    $('#settingSeoDescription').value = data.seoDescription || '';

    const social = data.socialLinks || {};

    $('#settingFacebook').value = social.facebook || '';
    $('#settingInstagram').value = social.instagram || '';
    $('#settingYoutube').value = social.youtube || '';
    $('#settingTwitter').value = social.twitter || '';

    status.textContent = 'Settings loaded successfully.';

  } catch (error) {
    status.textContent = error.message || 'Failed to load settings.';
  }
}

async function saveSettings(event) {
  event.preventDefault();

  const button = $('#saveSettingsButton');
  const status = $('#settingsStatus');

  const settings = {
    siteName: $('#settingSiteName').value.trim(),
    siteDescription: $('#settingSiteDescription').value.trim(),
    logoUrl: $('#settingLogoUrl').value.trim(),
    faviconUrl: $('#settingFaviconUrl').value.trim(),
    seoTitle: $('#settingSeoTitle').value.trim(),
    seoDescription: $('#settingSeoDescription').value.trim(),

    socialLinks: {
      facebook: $('#settingFacebook').value.trim(),
      instagram: $('#settingInstagram').value.trim(),
      youtube: $('#settingYoutube').value.trim(),
      twitter: $('#settingTwitter').value.trim()
    }
  };

  try {
    button.disabled = true;
    button.textContent = 'Saving...';
    status.textContent = '';

    const result = await adminRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    });

    status.textContent =
      result.message || 'Settings saved successfully.';

  } catch (error) {
    status.textContent =
      error.message || 'Failed to save settings.';

  } finally {
    button.disabled = false;
    button.textContent = 'Save Settings';
  }
}


function applyBayanerTheme(theme) {
  const selectedTheme = theme === 'dark' ? 'dark' : 'light';

  document.body.dataset.theme = selectedTheme;

  localStorage.setItem('bayanerTheme', selectedTheme);

  document.querySelectorAll('[data-theme-choice]').forEach(button => {
    const active = button.dataset.themeChoice === selectedTheme;

    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

// Restore saved theme
(function initializeBayanerTheme() {
  const savedTheme = localStorage.getItem('bayanerTheme') || 'light';
  applyBayanerTheme(savedTheme);
})();

// Theme buttons
document.addEventListener('click', event => {
  const button = event.target.closest('[data-theme-choice]');

  if (!button) return;

  applyBayanerTheme(button.dataset.themeChoice);
});
