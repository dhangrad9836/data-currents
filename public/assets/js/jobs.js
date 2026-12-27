/* Data Currents — job board */
(() => {
  const root = document.body.dataset.root || '../';
  const listEl = document.querySelector('[data-jobs-list]');
  if (!listEl) return;

  const toolbar = document.querySelector('[data-jobs-toolbar]');
  const q = {
    search: document.querySelector('[data-jobs-search]'),
    family: document.querySelector('[data-jobs-family]'),
    region: document.querySelector('[data-jobs-region]'),
    level: document.querySelector('[data-jobs-level]'),
    type: document.querySelector('[data-jobs-type]'),
    sort: document.querySelector('[data-jobs-sort]'),
    remote: document.querySelector('[data-jobs-remote]'),
    fresh: document.querySelector('[data-jobs-new]'),
    saved: document.querySelector('[data-jobs-saved]'),
    reset: document.querySelector('[data-jobs-reset]'),
    count: document.querySelector('[data-jobs-count]'),
    note: document.querySelector('[data-jobs-note]'),
    showing: document.querySelector('[data-jobs-showing]'),
    empty: document.querySelector('[data-jobs-empty]'),
    emptyReset: document.querySelector('[data-jobs-empty-reset]'),
    more: document.querySelector('[data-jobs-more]'),
    savedCount: [...document.querySelectorAll('[data-saved-count]')],
  };
  const SAVED_KEY = 'dc-saved-jobs-v1';

  const ICONS = {
    pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    bookmark: '<path d="M6 4h12v17l-6-4-6 4V4Z"/>',
    arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  const esc = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const safeUrl = (value) => (/^https?:\/\//i.test(String(value || '')) ? String(value) : '#');

  const state = { search: '', family: 'all', region: 'all', level: 'all', type: 'all', sort: 'newest', remoteOnly: false, newOnly: false, savedOnly: false, visible: 12 };
  const PAGE = 12;
  let data = null;
  let jobs = [];
  let sourceMap = new Map();
  let generatedMs = Date.now();
  let saved = new Set();
  try {
    const stored = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
    if (Array.isArray(stored)) saved = new Set(stored.filter((id) => typeof id === 'string'));
  } catch { saved = new Set(); }

  const persistSaved = () => {
    try { window.localStorage.setItem(SAVED_KEY, JSON.stringify([...saved])); } catch { /* ignore */ }
  };

  const initials = (company) => {
    const words = String(company || '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length) return 'DC';
    return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  };
  const isNew = (job) => new Date(job.firstSeen || job.postedAt || 0).getTime() >= generatedMs - 86_400_000;
  const fmtShort = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  };
  const fmtYear = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (date.getUTCFullYear() !== new Date(generatedMs).getUTCFullYear()) opts.year = 'numeric';
    return date.toLocaleDateString('en-US', opts);
  };
  const ago = (value) => {
    const diff = generatedMs - new Date(value || 0).getTime();
    if (!Number.isFinite(diff) || diff < 0) return 'just added';
    const hours = Math.floor(diff / 3_600_000);
    if (hours < 1) return 'added under an hour ago';
    if (hours < 24) return `added ${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `added ${days}d ago`;
  };

  const updateSavedUI = () => {
    q.savedCount.forEach((el) => { el.textContent = String(saved.size); });
    q.saved?.setAttribute('aria-pressed', String(state.savedOnly));
  };

  const filtered = () => {
    const needle = state.search.trim().toLowerCase();
    const result = jobs.filter((job) => {
      if (state.family !== 'all' && job.family !== state.family) return false;
      if (state.region !== 'all' && job.region !== state.region) return false;
      if (state.level !== 'all' && job.level !== state.level) return false;
      if (state.type !== 'all' && job.jobType !== state.type) return false;
      if (state.remoteOnly && !job.remote) return false;
      if (state.newOnly && !isNew(job)) return false;
      if (state.savedOnly && !saved.has(job.id)) return false;
      if (needle) {
        const hay = `${job.title} ${job.company} ${job.location} ${job.family} ${job.level} ${job.sourceName} ${(job.skills || []).join(' ')} ${(job.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const time = (job) => new Date(job.postedAt || job.firstSeen || 0).getTime();
    const byNewest = (a, b) => time(b) - time(a) || new Date(b.firstSeen || 0) - new Date(a.firstSeen || 0);
    result.sort((a, b) => {
      if (state.sort === 'oldest') return -byNewest(a, b);
      if (state.sort === 'company') return a.company.localeCompare(b.company) || byNewest(a, b);
      if (state.sort === 'title') return a.title.localeCompare(b.title) || byNewest(a, b);
      return byNewest(a, b);
    });
    return result;
  };

  const jobCard = (job) => {
    const fresh = isNew(job);
    const isSaved = saved.has(job.id);
    const source = sourceMap.get(job.source) || { name: job.sourceName || 'Source', url: '#' };
    const salary = job.salary ? `<span class="job-pill job-pill--salary">${esc(job.salary)}</span>` : '';
    const skills = (job.skills || []).slice(0, 7).map((skill) => `<span class="job-skill">${esc(skill)}</span>`).join('');
    return `<article class="job-card${fresh ? ' is-new' : ''}" data-job-id="${esc(job.id)}">
      <div class="job-card__top">
        <div class="job-card__company">
          <span class="job-card__logo" aria-hidden="true">${esc(initials(job.company))}</span>
          <div class="job-card__company-text">
            <span class="job-card__company-name">${esc(job.company)}</span>
            <span class="job-card__posted">${esc(source.name)} · ${esc(ago(job.firstSeen))}</span>
          </div>
        </div>
        <div class="job-card__badges">
          ${fresh ? '<span class="job-card__new">New</span>' : ''}
          <button class="job-card__save" type="button" data-save-job="${esc(job.id)}" aria-pressed="${isSaved}" aria-label="${isSaved ? 'Remove from saved roles' : 'Save this role'}">${icon('bookmark')}</button>
        </div>
      </div>
      <h3 class="job-card__title"><a href="${esc(safeUrl(job.url))}" target="_blank" rel="noopener noreferrer">${esc(job.title)}</a></h3>
      <div class="job-card__meta">
        <span class="job-pill">${icon('pin')}${esc(job.location)}</span>
        <span class="job-pill${job.remote ? ' job-pill--remote' : ''}">${esc(job.remote ? 'Remote' : 'On-site / hybrid')}</span>
        <span class="job-pill">${esc(job.family)}</span>
        <span class="job-pill">${esc(job.level)} · ${esc(job.jobType)}</span>
        ${salary}
      </div>
      ${job.snippet ? `<p class="job-card__snippet">${esc(job.snippet)}</p>` : ''}
      ${skills ? `<div class="job-card__skills">${skills}</div>` : ''}
      <div class="job-card__foot">
        <span class="job-card__source">Posted ${esc(fmtYear(job.postedAt))} · via <a href="${esc(safeUrl(source.url))}" target="_blank" rel="noopener noreferrer">${esc(source.name)}</a></span>
        <a class="job-card__apply" href="${esc(safeUrl(job.url))}" target="_blank" rel="noopener noreferrer">View role &amp; apply ${icon('arrow')}</a>
      </div>
    </article>`;
  };

  const render = () => {
    const result = filtered();
    const total = result.length;
    state.visible = Math.min(Math.max(state.visible, PAGE), Math.max(total, PAGE));
    const shown = result.slice(0, state.visible);
    listEl.innerHTML = shown.map(jobCard).join('');
    listEl.hidden = total === 0;
    q.empty.hidden = total !== 0;
    if (q.more) q.more.hidden = shown.length >= total;
    if (q.count) q.count.textContent = `${total} role${total === 1 ? '' : 's'}`;
    if (q.note) q.note.textContent = total === jobs.length ? 'on the board right now' : `match your filters (of ${jobs.length} tracked)`;
    if (q.showing) q.showing.textContent = total ? `Showing ${shown.length} of ${total}` : '';
    updateSavedUI();
  };

  const resetFilters = () => {
    state.search = '';
    state.family = 'all'; state.region = 'all'; state.level = 'all'; state.type = 'all';
    state.sort = 'newest'; state.remoteOnly = false; state.newOnly = false; state.savedOnly = false;
    state.visible = PAGE;
    if (q.search) q.search.value = '';
    if (q.family) q.family.value = 'all';
    if (q.region) q.region.value = 'all';
    if (q.level) q.level.value = 'all';
    if (q.type) q.type.value = 'all';
    if (q.sort) q.sort.value = 'newest';
    if (q.remote) q.remote.checked = false;
    if (q.fresh) q.fresh.checked = false;
    updateSavedUI();
    render();
  };

  if (toolbar) {
    let timer;
    q.search?.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { state.search = q.search.value || ''; state.visible = PAGE; render(); }, 120);
    });
    q.family?.addEventListener('change', () => { state.family = q.family.value; state.visible = PAGE; render(); });
    q.region?.addEventListener('change', () => { state.region = q.region.value; state.visible = PAGE; render(); });
    q.level?.addEventListener('change', () => { state.level = q.level.value; state.visible = PAGE; render(); });
    q.type?.addEventListener('change', () => { state.type = q.type.value; state.visible = PAGE; render(); });
    q.sort?.addEventListener('change', () => { state.sort = q.sort.value; render(); });
    q.remote?.addEventListener('change', () => { state.remoteOnly = q.remote.checked; state.visible = PAGE; render(); });
    q.fresh?.addEventListener('change', () => { state.newOnly = q.fresh.checked; state.visible = PAGE; render(); });
    q.saved?.addEventListener('click', () => { state.savedOnly = !state.savedOnly; state.visible = PAGE; updateSavedUI(); render(); });
    q.reset?.addEventListener('click', resetFilters);
  }
  q.emptyReset?.addEventListener('click', resetFilters);
  q.more?.addEventListener('click', () => { state.visible += PAGE; render(); });
  listEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-save-job]');
    if (!button) return;
    const id = button.dataset.saveJob;
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    persistSaved();
    render();
  });

  fetch(`${root}data/jobs.json`, { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      data = payload;
      jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
      generatedMs = new Date(payload.generatedAt || Date.now()).getTime();
      sourceMap = new Map((payload.meta?.sources || []).map((source) => [source.id, source]));
      const validIds = new Set(jobs.map((job) => job.id));
      saved = new Set([...saved].filter((id) => validIds.has(id)));
      persistSaved();
      render();
    })
    .catch((error) => {
      listEl.innerHTML = `<div class="jobs-loading"><p>The board could not load (${esc(error.message)}). Refresh the page, or read <a href="${esc(root)}data/jobs.json">the job data</a> directly.</p></div>`;
      if (q.count) q.count.textContent = 'Board unavailable';
      if (q.more) q.more.hidden = true;
    });
})();
