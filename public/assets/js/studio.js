/* Data Currents — Editor's desk (owner-only, browser -> GitHub Contents API) */
(() => {
  const shell = document.querySelector('[data-studio]');
  if (!shell) return;

  const STORAGE_KEY = 'dc-studio-token-v1';
  const repoFull = document.body.dataset.repo || '';
  const [owner, repoName] = repoFull.split('/');
  const branch = document.body.dataset.branch || 'main';
  const $ = (selector) => shell.querySelector(selector);
  const $$ = (selector) => [...shell.querySelectorAll(selector)];

  const connectPanel = $('[data-studio-connect-panel]');
  const app = $('[data-studio-app]');
  const connectForm = $('[data-studio-connect-form]');
  const connectStatus = $('[data-studio-connect-status]');
  const tokenInput = $('#studio-token');
  const rememberInput = $('#studio-remember');
  const connectBtn = $('[data-studio-connect-btn]');
  const userEl = $('[data-studio-user]');
  const postsEl = $('[data-studio-posts]');
  const statusEl = $('[data-studio-status]');
  const fieldsEl = $('[data-studio-fields]');
  const previewEl = $('[data-studio-preview]');
  const saveDraftBtn = $('[data-studio-save-draft]');
  const publishBtn = $('[data-studio-publish]');
  const modeEl = $('[data-studio-mode]');
  const formTitleEl = $('[data-studio-form-title]');

  const field = {
    title: $('#studio-title'), slug: $('#studio-slug'), category: $('#studio-category'), date: $('#studio-date'),
    author: $('#studio-author'), tags: $('#studio-tags'), featured: $('#studio-featured'), dek: $('#studio-dek'), body: $('#studio-body'),
  };

  let token = '';
  let user = null;
  let posts = [];
  let editing = null; // { name, sha, draft } when editing an existing file
  let activeName = null;
  let slugTouched = false;
  let busy = false;

  const esc = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const today = () => new Date().toISOString().slice(0, 10);
  const slugify = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'field-note';

  const setStatus = (message, kind = '') => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', kind === 'error');
  };
  const setConnectStatus = (message, kind = '') => {
    if (!connectStatus) return;
    connectStatus.textContent = message;
    connectStatus.classList.toggle('is-error', kind === 'error');
  };

  const toBase64 = (text) => {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return btoa(binary);
  };
  const fromBase64 = (encoded) => {
    const binary = atob(String(encoded || '').replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  };

  async function api(pathname, options = {}) {
    const res = await fetch(`https://api.github.com${pathname}`, {
      method: options.method || 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (!res.ok) {
      let detail = '';
      try { const payload = await res.json(); detail = payload.message || ''; } catch { /* ignore */ }
      const error = new Error(detail || `GitHub returned ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return res.status === 204 ? null : res.json();
  }

  /* ------------------------------ frontmatter ------------------------------ */

  function parseFrontmatter(raw) {
    const match = String(raw || '').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) return { data: {}, body: String(raw || '') };
    const data = {};
    let currentListKey = null;
    for (const line of match[1].split('\n')) {
      const listMatch = line.match(/^\s+-\s+(.*)$/);
      if (listMatch && currentListKey) {
        data[currentListKey] = Array.isArray(data[currentListKey]) ? data[currentListKey] : [];
        data[currentListKey].push(parseScalar(listMatch[1]));
        continue;
      }
      const keyMatch = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (!keyMatch) continue;
      const [, key, rawValue] = keyMatch;
      if (rawValue === '') {
        data[key] = [];
        currentListKey = key;
        continue;
      }
      currentListKey = null;
      data[key] = parseScalar(rawValue);
    }
    return { data, body: match[2] };
  }
  function parseScalar(value) {
    const text = String(value || '').trim();
    if (!text) return '';
    if (/^(true|false)$/i.test(text)) return text.toLowerCase() === 'true';
    if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
    if (/^\[.*\]$/.test(text)) {
      try { return JSON.parse(text); } catch { return text.replace(/^\[|\]$/g, '').split(',').map((part) => part.trim().replace(/^["']|["']$/g, '')).filter(Boolean); }
    }
    if (/^".*"$/.test(text)) {
      try { return JSON.parse(text); } catch { return text.slice(1, -1); }
    }
    if (/^'.*'$/.test(text)) return text.slice(1, -1).replace(/''/g, "'");
    return text;
  }

  function buildFrontmatter() {
    const title = field.title.value.trim();
    const dek = field.dek.value.trim();
    const date = field.date.value || today();
    const category = field.category.value;
    const author = field.author.value.trim() || user?.name || user?.login || 'Data Currents Editors';
    const tags = field.tags.value.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean).slice(0, 8);
    const featured = field.featured.value === 'true';
    return { title, dek, date, category, author, tags, featured };
  }
  function serialize(meta, body, isDraft) {
    const lines = [
      '---',
      `title: ${JSON.stringify(meta.title)}`,
      `dek: ${JSON.stringify(meta.dek)}`,
      `date: ${JSON.stringify(meta.date)}`,
      `category: ${JSON.stringify(meta.category)}`,
      `tags: ${JSON.stringify(meta.tags)}`,
      `author: ${JSON.stringify(meta.author)}`,
      'ai: false',
      `featured: ${meta.featured ? 'true' : 'false'}`,
    ];
    if (isDraft) lines.push('draft: true');
    lines.push('sources: []', '---', '', body.trim(), '');
    return lines.join('\n');
  }

  /* ------------------------------ post list ------------------------------- */

  async function loadPosts() {
    postsEl.innerHTML = '<p class="studio-empty">Loading posts…</p>';
    let entries = [];
    try {
      entries = await api(`/repos/${owner}/${repoName}/contents/content/posts?ref=${encodeURIComponent(branch)}`);
    } catch (error) {
      if (error.status === 404) entries = [];
      else {
        postsEl.innerHTML = `<p class="studio-empty">Could not load posts: ${esc(error.message)}. Check that the token can read this repository.</p>`;
        return;
      }
    }
    if (!Array.isArray(entries)) entries = [];
    const files = entries.filter((entry) => entry.type === 'file' && entry.name.endsWith('.md'));
    const loaded = await Promise.all(files.map(async (entry) => {
      try {
        const file = await api(`/repos/${owner}/${repoName}/contents/content/posts/${encodeURIComponent(entry.name)}?ref=${encodeURIComponent(branch)}`);
        const raw = fromBase64(file.content);
        const parsed = parseFrontmatter(raw);
        return {
          name: entry.name, sha: file.sha, raw,
          data: parsed.data, body: parsed.body,
          title: String(parsed.data.title || entry.name.replace(/\.md$/, '')),
          date: String(parsed.data.date || '').slice(0, 10),
          draft: parsed.data.draft === true,
          category: String(parsed.data.category || 'Field Notes'),
        };
      } catch { return null; }
    }));
    posts = loaded.filter(Boolean).sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
    renderPosts();
  }

  function renderPosts() {
    if (!posts.length) {
      postsEl.innerHTML = '<p class="studio-empty">No posts in the repository yet. Start with “New post”.</p>';
      return;
    }
    postsEl.innerHTML = posts.map((post) => `<button class="studio-post${post.name === activeName ? ' is-active' : ''}" type="button" data-studio-open="${esc(post.name)}">
      <span class="studio-post__status${post.draft ? ' is-draft' : ''}">${post.draft ? 'Draft' : `Published · ${esc(post.date || 'no date')}`}</span>
      <strong>${esc(post.title)}</strong>
      <span>${esc(post.category)}</span>
    </button>`).join('');
  }

  /* ------------------------------- editor UI ------------------------------- */

  function setTab(tab) {
    $$('[data-studio-tab]').forEach((button) => {
      const active = button.dataset.studioTab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const preview = tab === 'preview';
    fieldsEl.hidden = preview;
    previewEl.hidden = !preview;
    if (preview) previewEl.innerHTML = mdPreview(field.body.value);
  }

  async function refreshPostsKeepActive() {
    await loadPosts();
  }

  function resetForm() {
    editing = null;
    activeName = null;
    slugTouched = false;
    field.title.value = '';
    field.slug.value = '';
    field.slug.disabled = false;
    field.category.value = 'Architecture';
    field.date.value = today();
    field.author.value = user?.name || user?.login || '';
    field.tags.value = '';
    field.featured.value = 'false';
    field.dek.value = '';
    field.body.value = '';
    if (modeEl) modeEl.textContent = 'New post';
    if (formTitleEl) formTitleEl.textContent = 'Write a field note';
    saveDraftBtn.hidden = false;
    saveDraftBtn.textContent = 'Save draft';
    publishBtn.innerHTML = 'Publish to the site';
    setStatus('');
    setTab('write');
    renderPosts();
    field.title.focus();
  }

  function openPost(name) {
    const post = posts.find((item) => item.name === name);
    if (!post) return;
    editing = { name: post.name, sha: post.sha, draft: post.draft };
    activeName = post.name;
    slugTouched = true;
    field.title.value = post.title;
    field.slug.value = post.name.replace(/\.md$/, '');
    field.slug.disabled = true;
    field.category.value = ['Architecture', 'Career', 'AI & Data', 'Foundations', 'Field Notes'].includes(post.category) ? post.category : 'Architecture';
    field.date.value = post.date || today();
    field.author.value = String(post.data.author || '');
    field.tags.value = Array.isArray(post.data.tags) ? post.data.tags.join(', ') : '';
    field.featured.value = post.data.featured === true ? 'true' : 'false';
    field.dek.value = String(post.data.dek || '');
    field.body.value = String(post.body || '').trim();
    if (modeEl) modeEl.textContent = post.draft ? 'Editing draft' : 'Editing published post';
    if (formTitleEl) formTitleEl.textContent = post.draft ? 'Finish your draft' : 'Edit a live post';
    saveDraftBtn.hidden = !post.draft;
    saveDraftBtn.textContent = 'Save draft';
    publishBtn.innerHTML = post.draft ? 'Publish now' : 'Update live post';
    setStatus('');
    setTab('write');
    renderPosts();
    window.scrollTo({ top: shell.querySelector('.studio-workspace')?.offsetTop - 90 || 0, behavior: 'smooth' });
  }

  function validate(isDraft) {
    const meta = buildFrontmatter();
    const body = field.body.value.trim();
    const slug = editing ? editing.name.replace(/\.md$/, '') : (field.slug.value.trim() || slugify(meta.title));
    if (meta.title.length < 4) return { error: 'Add a title (at least 4 characters).' };
    if (meta.dek.length < 10) return { error: 'Add a dek — the one-sentence hook for cards and the top of the post.' };
    if (!isDraft && body.length < 100) return { error: 'The body is very short. Write at least a few paragraphs before publishing.' };
    if (!editing && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: 'The slug can only use lowercase letters, numbers, and single hyphens.' };
    if (!editing && posts.some((post) => post.name === `${slug}.md`)) return { error: `A post named "${slug}.md" already exists. Choose a different slug.` };
    return { meta, body, slug, filename: editing ? editing.name : `${slug}.md`, isDraft };
  }

  async function save(asDraft) {
    if (busy) return;
    const result = validate(asDraft);
    if (result.error) { setStatus(result.error, 'error'); return; }
    busy = true;
    saveDraftBtn.disabled = true;
    publishBtn.disabled = true;
    setStatus(asDraft ? 'Saving draft to GitHub…' : 'Publishing to GitHub…');
    const { meta, body, filename } = result;
    const content = serialize(meta, body, asDraft);
    const path = `/repos/${owner}/${repoName}/contents/content/posts/${encodeURIComponent(filename)}`;
    const payload = {
      message: asDraft ? `content: save draft "${meta.title}"` : editing && !editing.draft ? `content: update "${meta.title}"` : `content: publish "${meta.title}"`,
      content: toBase64(content),
      branch,
    };
    if (editing?.sha) payload.sha = editing.sha;
    try {
      const response = await api(path, { method: 'PUT', body: payload });
      const sha = response?.content?.sha || editing?.sha || '';
      editing = { name: filename, sha, draft: asDraft };
      activeName = filename;
      await refreshPostsKeepActive();
      const saved = posts.find((post) => post.name === filename);
      if (saved) openPost(filename);
      setStatus(asDraft
        ? 'Draft saved to GitHub. It stays hidden from the public site until you publish it.'
        : `Published. GitHub Pages will rebuild the site in about 1–2 minutes. ${editing ? 'Later edits should use “Update live post”.' : ''}`);
    } catch (error) {
      let message = `Could not save: ${error.message}`;
      if (error.status === 401) message = 'GitHub rejected the token. Disconnect, check that it is valid and not expired, then connect again.';
      if (error.status === 403) message = 'GitHub refused the write. Check that the token has Contents: Read and write for this repository.';
      if (error.status === 409 || error.status === 422) message = 'This file changed on GitHub or the request was rejected. Reload the posts list and try again.';
      setStatus(message, 'error');
    } finally {
      busy = false;
      saveDraftBtn.disabled = false;
      publishBtn.disabled = false;
    }
  }

  /* ------------------------------- connection ------------------------------ */

  async function connect(tokenValue, remember) {
    const clean = String(tokenValue || '').trim();
    if (!clean) { setConnectStatus('Paste a fine-grained token first.', 'error'); return; }
    if (!owner || !repoName) { setConnectStatus('Repository settings are missing from the site config.', 'error'); return; }
    connectBtn.disabled = true;
    setConnectStatus('Checking the token and repository access…');
    token = clean;
    try {
      const me = await api('/user');
      const repo = await api(`/repos/${owner}/${repoName}`);
      if (!repo.permissions?.push) {
        throw new Error(`The token can read ${repoFull}, but it does not have write access. Set Contents to Read and write for this repository.`);
      }
      user = me;
      if (remember) {
        try { window.localStorage.setItem(STORAGE_KEY, token); } catch { /* ignore */ }
      } else {
        try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      }
      connectPanel.hidden = true;
      app.hidden = false;
      if (userEl) userEl.textContent = me.name ? `${me.name} (@${me.login})` : `@${me.login}`;
      tokenInput.value = '';
      setConnectStatus('');
      setStatus('Connected. Loading posts…');
      await loadPosts();
      resetForm();
      setStatus(posts.length ? `Loaded ${posts.length} post${posts.length === 1 ? '' : 's'} from GitHub.` : 'No posts yet. Start with “New post”.');
    } catch (error) {
      token = '';
      user = null;
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      let message = error.message || 'Connection failed.';
      if (error.status === 401) message = 'GitHub rejected the token. Make sure it is valid, not expired, and created as a fine-grained token.';
      if (error.status === 404) message = `Could not find ${repoFull} with this token. Check the repository access setting and that ${repoFull} exists.`;
      if (error.status === 403) message = 'GitHub refused the request. Check token permissions or rate limits, then try again.';
      setConnectStatus(message, 'error');
    } finally {
      connectBtn.disabled = false;
    }
  }

  function disconnect() {
    token = '';
    user = null;
    posts = [];
    editing = null;
    activeName = null;
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    app.hidden = true;
    connectPanel.hidden = false;
    tokenInput.value = '';
    if (connectStatus) { connectStatus.textContent = 'Disconnected. The token was removed from this browser.'; connectStatus.classList.remove('is-error'); }
  }

  /* ------------------------------ markdown preview ------------------------- */

  function mdPreview(raw) {
    const text = String(raw || '').replace(/\r\n/g, '\n');
    const codeBlocks = [];
    let safe = esc(text).replace(/```([a-z0-9+-]*)\n([\s\S]*?)```/gi, (_, lang, code) => {
      codeBlocks.push(code.replace(/\n$/, ''));
      return `\u0000CODE${codeBlocks.length - 1}\u0000`;
    });
    const inline = (line) => line
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    const lines = safe.split('\n');
    const out = [];
    let listType = '';
    const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = ''; } };
    for (const line of lines) {
      const trimmed = line.trim();
      const code = trimmed.match(/^\u0000CODE(\d+)\u0000$/);
      if (code) { closeList(); out.push(`<pre><code>${codeBlocks[Number(code[1])] || ''}</code></pre>`); continue; }
      if (!trimmed) { closeList(); continue; }
      if (/^###\s+/.test(trimmed)) { closeList(); out.push(`<h3>${inline(trimmed.replace(/^###\s+/, ''))}</h3>`); continue; }
      if (/^##\s+/.test(trimmed)) { closeList(); out.push(`<h2>${inline(trimmed.replace(/^##\s+/, ''))}</h2>`); continue; }
      if (/^#\s+/.test(trimmed)) { closeList(); out.push(`<h2>${inline(trimmed.replace(/^#\s+/, ''))}</h2>`); continue; }
      if (/^&gt;\s?/.test(trimmed)) { closeList(); out.push(`<blockquote><p>${inline(trimmed.replace(/^&gt;\s?/, ''))}</p></blockquote>`); continue; }
      const bullet = trimmed.match(/^[-*]\s+(.*)$/);
      const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
      if (bullet) {
        if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
        out.push(`<li>${inline(bullet[1])}</li>`);
        continue;
      }
      if (numbered) {
        if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
        out.push(`<li>${inline(numbered[1])}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${inline(trimmed)}</p>`);
    }
    closeList();
    return out.join('') || '<p class="studio-empty">Nothing to preview yet.</p>';
  }

  /* --------------------------------- events -------------------------------- */

  connectForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    connect(tokenInput.value, Boolean(rememberInput?.checked));
  });
  $('[data-studio-disconnect]')?.addEventListener('click', disconnect);
  $('[data-studio-new]')?.addEventListener('click', resetForm);
  postsEl?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-studio-open]');
    if (button) openPost(button.dataset.studioOpen);
  });
  field.title?.addEventListener('input', () => {
    if (!editing && !slugTouched) field.slug.value = slugify(field.title.value);
  });
  field.slug?.addEventListener('input', () => { slugTouched = true; field.slug.value = slugify(field.slug.value); });
  $$('[data-studio-tab]').forEach((button) => button.addEventListener('click', () => setTab(button.dataset.studioTab)));
  saveDraftBtn?.addEventListener('click', () => save(true));
  publishBtn?.addEventListener('click', () => save(false));

  // Restore a remembered token, if present.
  let stored = '';
  try { stored = window.localStorage.getItem(STORAGE_KEY) || ''; } catch { stored = ''; }
  if (stored) {
    if (rememberInput) rememberInput.checked = true;
    connect(stored, true);
  } else {
    field.date.value = today();
  }
})();
