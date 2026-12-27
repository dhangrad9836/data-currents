/* Data Currents — Field Brief: ask the agent + recent public answers */
(() => {
  const form = document.querySelector('[data-ask-form]');
  const repo = document.body.dataset.repo || '';
  const qaPanel = document.querySelector('[data-qa-panel]');
  const qaList = document.querySelector('[data-qa-list]');
  const qaCount = document.querySelector('[data-qa-count]');
  const MARKER = '<!-- data-currents-agent -->';

  const esc = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const safeUrl = (value) => (/^https?:\/\//i.test(String(value || '')) ? String(value) : '#');

  // Ask form: opens a prefilled public GitHub issue. Nothing is sent from this page itself.
  if (form) {
    const input = form.querySelector('#ask-question');
    const status = form.querySelector('[data-ask-status]');
    const fallback = form.querySelector('[data-ask-fallback]');
    const setStatus = (message, isError = false) => {
      if (!status) return;
      status.textContent = message;
      status.classList.toggle('is-error', isError);
    };
    if (!repo) {
      setStatus('This site is not connected to a GitHub repository yet, so questions cannot be sent.', true);
    }
    form.querySelectorAll('[data-ask-prompt]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (!input) return;
        input.value = chip.dataset.askPrompt || '';
        input.focus();
        setStatus('');
      });
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const question = String(input?.value || '').replace(/\s+/g, ' ').trim();
      if (question.length < 8) {
        setStatus('Add a little more detail so the agent can research the right thing.', true);
        input?.focus();
        return;
      }
      if (!repo) {
        setStatus('This site is not connected to a GitHub repository yet.', true);
        return;
      }
      const title = `[Ask] ${question.slice(0, 240)}`;
      const body = `_Asked from the Data Currents research desk._\n\n${question}`;
      const url = `https://github.com/${repo}/issues/new?template=ask-the-agent.md&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
      const popup = window.open(url, '_blank', 'noopener');
      if (popup) {
        setStatus('Opened GitHub in a new tab. Press “Create” there to send it. The agent replies on the issue, usually within a minute.');
        if (fallback) fallback.hidden = true;
      } else {
        setStatus('Your browser blocked the new tab. Use the link below to open the question form.', true);
        if (fallback) {
          fallback.hidden = false;
          fallback.innerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener">Open the GitHub issue form ${'&rarr;'}</a>`;
        }
      }
    });
  }

  // Minimal, safe Markdown renderer for agent answers.
  const mdLite = (raw) => {
    let text = String(raw || '').replace(MARKER, '').trim();
    const cut = text.lastIndexOf('\n---\n');
    if (cut > 200) text = text.slice(0, cut).trim();
    text = text.replace(/^###\s+Field Agent answer\s*/i, '').trim();
    const lines = esc(text).split(/\r?\n/);
    const out = [];
    let listType = '';
    const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = ''; } };
    const inline = (line) => line
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) { closeList(); continue; }
      const bullet = trimmed.match(/^[-*]\s+(.*)$/);
      const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
      if (bullet) {
        if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
        out.push(`<li>${inline(bullet[1])}</li>`);
      } else if (numbered) {
        if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
        out.push(`<li>${inline(numbered[1])}</li>`);
      } else {
        closeList();
        out.push(`<p>${inline(trimmed)}</p>`);
      }
    }
    closeList();
    return out.join('');
  };

  const excerpt = (raw, max = 560) => {
    let text = String(raw || '').replace(MARKER, '').replace(/^###\s+Field Agent answer\s*/i, '').trim();
    const cut = text.lastIndexOf('\n---\n');
    if (cut > 200) text = text.slice(0, cut).trim();
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(/[*_`>#]/g, '');
    if (text.length <= max) return mdLite(text);
    let slice = text.slice(0, max);
    const lastBreak = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf('. '));
    if (lastBreak > max * 0.55) slice = slice.slice(0, lastBreak + 1);
    return `${mdLite(slice)}<p><a href="#qa-github" data-qa-full>…</a></p>`.replace(/<p><a href="#qa-github" data-qa-full>…<\/a><\/p>$/, '<span class="qa-item__more">…</span>');
  };

  const loadQA = async () => {
    if (!qaPanel || !qaList) return;
    if (!repo) {
      qaList.innerHTML = '<p class="qa-empty">Reader questions switch on when this site is connected to its GitHub repository.</p>';
      return;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/issues?state=all&labels=agent-question&per_page=8&sort=created&direction=desc`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (res.status === 404) {
        qaList.innerHTML = '<p class="qa-empty">The repository is not public yet. Answered questions will appear here once GitHub is connected.</p>';
        return;
      }
      if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
      const issues = await res.json();
      if (!Array.isArray(issues) || !issues.length) {
        qaList.innerHTML = '<p class="qa-empty">No answered questions yet. Be the first to ask above — the agent replies in public, usually within a minute.</p>';
        return;
      }
      const answered = (await Promise.all(issues.slice(0, 6).map(async (issue) => {
        try {
          const commentsRes = await fetch(`${issue.comments_url}?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
          if (!commentsRes.ok) return null;
          const comments = await commentsRes.json();
          const answer = Array.isArray(comments) ? [...comments].reverse().find((comment) => String(comment.body || '').includes(MARKER)) : null;
          if (!answer) return null;
          return { issue, answer };
        } catch { return null; }
      }))).filter(Boolean);
      if (!answered.length) {
        qaList.innerHTML = '<p class="qa-empty">A question is being researched right now. Check back in a minute.</p>';
        return;
      }
      if (qaCount) qaCount.textContent = `${answered.length} answered`;
      qaList.innerHTML = answered.map(({ issue, answer }, index) => {
        const question = String(issue.title || '').replace(/^\s*\[(?:ask|question)\]\s*/i, '').trim() || 'Reader question';
        const isAI = /AI-assisted answer/i.test(String(answer.body || ''));
        const date = new Date(answer.created_at || issue.created_at);
        const dateText = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
        return `<article class="qa-item" ${index === 0 ? 'id="qa-github"' : ''}>
          <p class="qa-item__q"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3l1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7L11 3Z"/></svg>${esc(question)}</p>
          <p class="qa-item__meta">${esc(dateText)} · ${isAI ? 'AI-assisted answer' : 'Source-first answer'}</p>
          <div class="qa-item__answer">${excerpt(answer.body)}</div>
          <a class="qa-item__link" href="${esc(safeUrl(issue.html_url))}" target="_blank" rel="noopener noreferrer">Read the full answer &amp; sources ${'&rarr;'}</a>
        </article>`;
      }).join('');
    } catch (error) {
      qaList.innerHTML = `<p class="qa-empty">Live questions could not load right now. <a href="https://github.com/${esc(repo)}/issues?q=label%3Aagent-question" target="_blank" rel="noopener noreferrer">View answered questions on GitHub ${'&rarr;'}</a></p>`;
    }
  };

  loadQA();
})();
