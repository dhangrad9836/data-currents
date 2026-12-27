/* Data Currents — journal filters */
(() => {
  const grid = document.querySelector('[data-journal-grid]');
  if (!grid) return;
  const items = [...grid.querySelectorAll('[data-journal-item]')];
  const chips = [...document.querySelectorAll('[data-journal-cat]')];
  const search = document.querySelector('[data-journal-search]');
  const count = document.querySelector('[data-journal-count]');
  const empty = document.querySelector('[data-journal-empty]');
  const clearButtons = [...document.querySelectorAll('[data-journal-clear]')];
  const state = { category: 'all', query: '' };

  const apply = () => {
    let shown = 0;
    const needle = state.query.trim().toLowerCase();
    items.forEach((item) => {
      const categoryOk = state.category === 'all' || item.dataset.category === state.category;
      const searchOk = !needle || (item.dataset.search || '').includes(needle);
      const visible = categoryOk && searchOk;
      item.classList.toggle('is-hidden', !visible);
      if (visible) shown += 1;
    });
    chips.forEach((chip) => {
      const active = chip.dataset.journalCat === state.category;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    if (count) count.textContent = `Showing ${shown} of ${items.length} note${items.length === 1 ? '' : 's'}`;
    if (empty) empty.hidden = shown !== 0;
    grid.hidden = shown === 0;
  };

  const clear = () => {
    state.category = 'all';
    state.query = '';
    if (search) search.value = '';
    apply();
  };

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.category = chip.dataset.journalCat || 'all';
      apply();
    });
  });
  if (search) {
    let timer;
    search.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        state.query = search.value || '';
        apply();
      }, 120);
    });
  }
  clearButtons.forEach((button) => button.addEventListener('click', clear));
  apply();
})();
