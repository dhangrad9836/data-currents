import {
  esc,
  attr,
  fmtDate,
  fmtDateTime,
  isoDay,
  icon,
  coverArt,
  categoryClass,
  categoryPill,
  provenanceBadge,
  postCard,
  featuredCard,
  sectionHead,
  tickerStrip,
} from './ui.mjs';
import { truncate } from './config.mjs';

function href(url) {
  return /^https?:\/\//i.test(String(url || '')) ? attr(url) : '#';
}

function briefReadMinutes(brief) {
  const chunks = [
    brief.shortRead,
    brief.hiringSignal?.body,
    brief.transitionMove?.body,
    brief.transitionMove?.exercise,
    ...(brief.currents || []).flatMap((c) => [c.title, c.whatChanged, c.whyItMatters, c.action]),
  ];
  const words = chunks.join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round(words / 200));
}

function briefModeLabel(brief) {
  if (brief.mode === 'ai') return `<span class="badge badge-ai">${icon('sparkles')} AI-written</span>`;
  return `<span class="badge badge-digest">${icon('refresh')} Live digest</span>`;
}

function modeNote(brief) {
  if (brief.mode === 'ai') {
    const provider = brief.provider === 'gemini' ? 'Gemini' : brief.provider === 'groq' ? 'Groq' : 'a free AI model';
    return `Written by Field Agent with ${provider} (${esc(brief.model || 'free tier')}) from the numbered sources below. The model was not allowed to browse freely or invent facts; check the sources before acting.`;
  }
  return brief.note || 'This edition is a live-source digest. The AI writer is not switched on yet, so the cards are source headlines and excerpts with no synthesis added.';
}

/* ---------------------------------- HOME ---------------------------------- */

export function homePage({ site, posts, course, brief, jobsData }) {
  const root = '';
  const featured = posts.find((post) => post.featured) || posts[0];
  const sidePosts = posts.filter((post) => post.slug !== featured?.slug).slice(0, 3);
  const meta = jobsData.meta || {};
  const recentJobs = (jobsData.jobs || []).slice(0, 3);
  const lessonCount = course.lessons.length;
  const totalMinutes = course.totalMinutes;
  const latestBriefs = brief ? [brief] : [];

  const hero = `<section class="hero">
    <div class="hero__contours" aria-hidden="true">
      <svg viewBox="0 0 1440 760" fill="none" preserveAspectRatio="xMidYMid slice">
        <path d="M-60 560C160 560 180 444 388 444s250 190 474 190 248-232 426-232 216 136 380 136" stroke="#123b33" stroke-opacity=".10" stroke-width="1.5"/>
        <path d="M-60 612C160 612 180 496 388 496s250 190 474 190 248-232 426-232 216 136 380 136" stroke="#123b33" stroke-opacity=".08" stroke-width="1.5"/>
        <path d="M-60 664C160 664 180 548 388 548s250 190 474 190 248-232 426-232 216 136 380 136" stroke="#123b33" stroke-opacity=".06" stroke-width="1.5"/>
        <circle cx="878" cy="84" r="180" fill="#d8f06a" fill-opacity=".22"/>
        <circle cx="1284" cy="470" r="98" fill="#f26b4a" fill-opacity=".10"/>
      </svg>
    </div>
    <div class="container hero__grid">
      <div class="hero__copy">
        <p class="eyebrow hero__eyebrow hero__in hero__in--1"><span class="eyebrow__line"></span>A field guide to data engineering</p>
        <h1 class="hero__title hero__in hero__in--2">Follow the <em>current.</em><br>Build what flows next.</h1>
        <p class="hero__lede hero__in hero__in--3">Practical field notes, a daily research brief, and a live job board for the people who move data. Read the signal. Skip the noise.</p>
        <div class="hero__actions hero__in hero__in--4">
          <a class="btn btn--accent btn--large" href="${root}brief/">Read today's brief ${icon('arrow-right')}</a>
          <a class="btn btn--outline btn--large" href="${root}course/">Start the free course ${icon('book')}</a>
        </div>
        <div class="hero__proof hero__in hero__in--5">
          <div><strong>${posts.length}</strong><span>field notes</span></div>
          <div><strong>${meta.total || 0}</strong><span>open roles</span></div>
          <div><strong>${lessonCount}</strong><span>free lessons</span></div>
          <div><strong>Daily</strong><span>refresh</span></div>
        </div>
      </div>
      <aside class="signal-card hero__in hero__in--3" aria-label="Today's Field Brief preview">
        <svg class="signal-card__lines" viewBox="0 0 460 560" fill="none" aria-hidden="true">
          <path d="M-20 470c92 0 98-76 190-76s104 116 198 116 110-140 198-140" stroke="#d8f06a" stroke-width="2" opacity=".42"/>
          <path d="M-20 500c92 0 98-76 190-76s104 116 198 116 110-140 198-140" stroke="#9fd8c4" stroke-width="2" opacity=".28"/>
          <path d="M-20 530c92 0 98-76 190-76s104 116 198 116 110-140 198-140" stroke="#f4f0e6" stroke-width="2" opacity=".14"/>
        </svg>
        <div class="signal-card__top">
          <span class="live-pill"><i></i> Live signal</span>
          <span class="mono">${fmtDate(brief?.date || new Date())}</span>
        </div>
        <div class="signal-card__main">
          <p class="signal-card__kicker">Today's Field Brief</p>
          <h2>${esc(brief?.title || 'The daily signal is warming up')}</h2>
          <p>${esc(truncate(brief?.shortRead || 'The agent scans live sources every morning. This is where the short read lands.', 205))}</p>
        </div>
        <div class="signal-card__currents">
          ${(brief?.currents || []).slice(0, 3).map((current, index) => `<a href="${root}brief/#current-${index + 1}" class="signal-current"><span>${String(index + 1).padStart(2, '0')}</span><strong>${esc(truncate(current.title, 64))}</strong>${icon('arrow-up-right')}</a>`).join('')}
        </div>
        <div class="signal-card__stats">
          <div><strong>${meta.newCount ?? 0}</strong><span>new roles</span></div>
          <div><strong>${brief?.sources?.length ?? 0}</strong><span>sources</span></div>
          <div><strong>${brief?.mode === 'ai' ? 'AI' : 'Live'}</strong><span>${brief?.mode === 'ai' ? 'written' : 'digest'}</span></div>
        </div>
        <a class="signal-card__cta" href="${root}brief/">Read the full brief ${icon('arrow-right')}</a>
      </aside>
    </div>
  </section>
  ${tickerStrip(site)}`;

  const journalSection = `<section class="section home-journal">
    <div class="container">
      ${sectionHead({
        eyebrow: 'The journal',
        title: 'Notes from the <em>field.</em>',
        intro: 'Practical essays on pipelines, modeling, and making the move into data engineering. Editorial work is marked; so is anything written by the agent.',
        link: `${root}journal/`,
        linkLabel: 'All field notes',
      })}
      <div class="home-journal__grid">
        ${featured ? featuredCard(featured, { root }) : ''}
        <div class="home-journal__side">
          ${sidePosts.map((post, index) => postCard(post, { root, compact: true, index })).join('')}
          <a class="side-more" href="${root}journal/">Open the full journal ${icon('arrow-right')}</a>
        </div>
      </div>
    </div>
  </section>`;

  const agentSection = `<section class="section section--dark home-agent">
    <div class="container">
      <div class="agent-panel">
        <div class="agent-panel__copy">
          <p class="eyebrow eyebrow--light"><span class="eyebrow__line"></span>The agent's desk</p>
          <h2>It reads the field<br><em>while you sleep.</em></h2>
          <p class="agent-panel__lede">Every morning a research agent scans live data engineering sources, reads the refreshed job board, and writes a short brief. Every Monday it publishes a longer field note. You can ask it a question too.</p>
          <ul class="agent-list">
            <li>${icon('search')}<div><strong>Search first, write second.</strong><span>It reads RSS feeds, Google News, Hacker News, and the job board before a word is written.</span></div></li>
            <li>${icon('link')}<div><strong>Numbered sources, no invented headlines.</strong><span>Current-event claims must trace back to the list at the bottom of each brief.</span></div></li>
            <li>${icon('bot')}<div><strong>Public answers to reader questions.</strong><span>Ask in one line. The agent researches and replies in a GitHub issue, usually within a minute.</span></div></li>
          </ul>
          <div class="agent-panel__actions">
            <a class="btn btn--accent" href="${root}brief/">Read today's brief ${icon('arrow-right')}</a>
            <a class="btn btn--ghost-light" href="${root}brief/#ask">Ask the agent ${icon('sparkles')}</a>
          </div>
        </div>
        <div class="agent-schedule">
          <div class="agent-schedule__top"><span class="mono">Agent schedule · UTC</span><span class="live-pill live-pill--dark"><i></i> Automated</span></div>
          <ol class="agent-steps">
            <li><span class="agent-steps__time">06:17</span><div><strong>Refresh the board</strong><p>Fetch public job feeds, keep data roles, dedupe, and remember when each role was first seen.</p></div></li>
            <li><span class="agent-steps__time">06:20</span><div><strong>Scan the field</strong><p>Collect fresh items from live sources and hand the writer a numbered source list.</p></div></li>
            <li><span class="agent-steps__time">06:21</span><div><strong>Write the Field Brief</strong><p>Three currents, a hiring signal, one transition move, and the sources behind them.</p></div></li>
            <li><span class="agent-steps__time">Mon 08:31</span><div><strong>Publish a field note</strong><p>Turn the week's signal into a longer, source-linked article in the journal.</p></div></li>
          </ol>
          <div class="agent-schedule__note">${icon('shield')}<p>AI is used only where labelled. With no free AI key, the site still refreshes as a live-source digest.</p></div>
        </div>
      </div>
    </div>
  </section>`;

  const nextMoveSection = `<section class="section home-next">
    <div class="container">
      ${sectionHead({
        eyebrow: 'Your next move',
        title: 'Learn it. Then <em>prove it.</em>',
        intro: 'A free course that ends with a portfolio artifact, and a board that updates while you study.',
      })}
      <div class="next-grid">
        <article class="course-promo">
          <div class="course-promo__art">${coverArt('Foundations', 'course-promo')}</div>
          <div class="course-promo__body">
            <div class="promo-meta"><span class="pill pill--lime">Free mini course</span><span class="mono">${lessonCount} lessons · ${totalMinutes} min</span></div>
            <h3>The First Pipeline</h3>
            <p>Go from scattered tutorials to one small pipeline you can explain, test, and put in a portfolio. Written for analysts, backend developers, and career switchers.</p>
            <ul class="check-list">
              <li>${icon('check')} Design tables that hold up under reruns and late data</li>
              <li>${icon('check')} Build and orchestrate a tiny end-to-end pipeline</li>
              <li>${icon('check')} Write the README and interview walkthrough that prove it</li>
            </ul>
            <div class="promo-lessons">${course.lessons.map((lesson) => `<span title="${attr(lesson.title)}">${String(lesson.number).padStart(2, '0')}</span>`).join('')}</div>
            <div class="promo-foot">
              <a class="btn btn--dark" href="${root}course/">Start lesson one ${icon('arrow-right')}</a>
              <a class="text-link" href="${root}course/#syllabus">See the syllabus</a>
            </div>
          </div>
        </article>
        <article class="jobs-promo">
          <div class="promo-meta"><span class="pill pill--coral"><i class="live-dot"></i> Refreshed daily</span><span class="mono">${meta.total || 0} roles</span></div>
          <h3>${meta.newCount ?? 0} roles new to the board.<br><em>${meta.companyCount ?? 0} companies.</em></h3>
          <p class="jobs-promo__lede">Data engineering and adjacent remote-friendly roles, pulled from public feeds, deduped, and linked straight to the source.</p>
          <div class="jobs-promo__list">
            ${recentJobs.map((job) => `<a class="mini-job" href="${root}jobs/">
              <span class="mini-job__main"><strong>${esc(truncate(job.title, 54))}</strong><span>${esc(job.company)} · ${esc(job.location)}</span></span>
              <span class="mini-job__side"><span>${esc(job.level)}</span>${icon('arrow-up-right')}</span>
            </a>`).join('')}
          </div>
          <div class="jobs-promo__foot">
            <div class="mini-stats"><div><strong>${meta.remoteShare ?? 0}%</strong><span>remote</span></div><div><strong>${Object.keys(meta.familyCounts || {}).length}</strong><span>role families</span></div></div>
            <a class="btn btn--dark" href="${root}jobs/">Browse the board ${icon('arrow-right')}</a>
          </div>
        </article>
      </div>
    </div>
  </section>`;

  const pathways = [
    {
      label: 'From analytics or BI',
      title: 'You know the questions.<br><em>Add the plumbing.</em>',
      body: 'Your SQL and business sense are an advantage. Build one reliable pipeline and learn to talk about freshness, tests, and ownership.',
      tone: 'career',
      links: [
        ['The 90-day transition map', `${root}journal/ninety-day-transition-map/`],
        ['Start the mini course', `${root}course/`],
      ],
    },
    {
      label: 'From software engineering',
      title: 'You ship code.<br><em>Learn the data failure modes.</em>',
      body: 'Move from request paths to data paths: idempotency, late arrivals, schema change, query cost, and the people who depend on the table.',
      tone: 'architecture',
      links: [
        ['The pipeline is not the product', `${root}journal/pipeline-is-not-the-product/`],
        ['Batch, streaming, or both?', `${root}journal/batch-streaming-or-both/`],
      ],
    },
    {
      label: 'From scratch',
      title: 'Start with the system.<br><em>Not a tool list.</em>',
      body: 'Skip the stack debates. Learn the five stages every pipeline shares, then build the smallest complete one that works.',
      tone: 'foundations',
      links: [
        ['See the system — lesson 01', `${root}course/see-the-system/`],
        ['SQL is the quiet superpower', `${root}journal/sql-is-the-quiet-superpower/`],
      ],
    },
  ];

  const pathwaySection = `<section class="section home-paths">
    <div class="container">
      ${sectionHead({
        eyebrow: 'Choose your entry point',
        title: 'Wherever you start, <em>start here.</em>',
        intro: 'Three common routes into data engineering, with the most useful next read for each.',
      })}
      <div class="path-grid">
        ${pathways.map((path, index) => `<article class="path-card cat-${path.tone}">
          <div class="path-card__top"><span class="path-card__num">${String(index + 1).padStart(2, '0')}</span><span class="mono">${esc(path.label)}</span></div>
          <h3>${path.title}</h3>
          <p>${esc(path.body)}</p>
          <div class="path-card__links">${path.links.map(([label, url]) => `<a class="text-link" href="${url}">${esc(label)} ${icon('arrow-right')}</a>`).join('')}</div>
        </article>`).join('')}
      </div>
    </div>
  </section>`;

  return hero + journalSection + agentSection + nextMoveSection + pathwaySection;
}

/* --------------------------------- JOURNAL -------------------------------- */

export function journalPage({ posts }) {
  const root = '../';
  const categories = [...new Set(posts.map((post) => post.category))];
  return `<section class="page-hero page-hero--journal">
      <div class="container">
        <p class="eyebrow"><span class="eyebrow__line"></span>The journal</p>
        <h1>Field notes for the people<br>who <em>move data.</em></h1>
        <p class="page-hero__lede">Essays on pipelines, modeling, career moves, and where AI actually helps. Editorial work and agent-written notes are labelled so you always know what you are reading.</p>
        <div class="page-hero__meta"><span>${posts.length} notes</span><span class="dot"></span><span>Updated weekly</span><span class="dot"></span><a class="text-link" href="../feed.xml">${icon('rss')} RSS feed</a></div>
      </div>
    </section>
    <section class="section section--flush-top">
      <div class="container">
        <div class="journal-toolbar" data-journal-toolbar>
          <div class="chip-row" role="group" aria-label="Filter by topic">
            <button class="chip is-active" type="button" data-journal-cat="all" aria-pressed="true">All notes <span>${posts.length}</span></button>
            ${categories.map((category) => `<button class="chip" type="button" data-journal-cat="${attr(category)}" aria-pressed="false">${esc(category)} <span>${posts.filter((post) => post.category === category).length}</span></button>`).join('')}
          </div>
          <label class="search-field search-field--small">
            <span class="sr-only">Search notes</span>
            ${icon('search')}
            <input type="search" placeholder="Search notes…" data-journal-search autocomplete="off">
          </label>
        </div>
        <p class="journal-count" data-journal-count aria-live="polite">Showing ${posts.length} notes</p>
        <div class="journal-grid" data-journal-grid>
          ${posts.map((post) => {
            const search = `${post.title} ${post.dek} ${post.category} ${(post.tags || []).join(' ')} ${post.author}`.toLowerCase();
            return `<div class="journal-item" data-journal-item data-category="${attr(post.category)}" data-search="${attr(search)}">${postCard(post, { root, showBadge: true })}</div>`;
          }).join('')}
        </div>
        <div class="empty-state" data-journal-empty hidden>
          <span class="empty-state__icon">${icon('search')}</span>
          <h2>No notes match that search.</h2>
          <p>Try a shorter phrase or clear the filters.</p>
          <button class="btn btn--dark" type="button" data-journal-clear>Clear filters</button>
        </div>
      </div>
    </section>`;
}

export function postPage({ post, posts }) {
  const root = '../../';
  const related = posts.filter((item) => item.slug !== post.slug).slice(0, 3);
  const isAi = post.ai;
  const isDigest = post.mode === 'digest';
  const sources = Array.isArray(post.sources) ? post.sources.filter((source) => source && source.url) : [];
  const monogram = (post.author || 'DC').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

  return `<article class="post">
      <header class="post-hero">
        <div class="container post-hero__inner">
          <a class="back-link" href="../">${icon('arrow-left')} All field notes</a>
          <div class="post-hero__meta">${categoryPill(post.category)}${provenanceBadge(post)}<span>${fmtDate(post.date)}</span><span class="dot"></span><span>${post.readMinutes} min read</span></div>
          <h1>${esc(post.title)}</h1>
          <p class="post-hero__dek">${esc(post.dek)}</p>
          <div class="post-hero__byline">
            <div class="author-chip"><span class="author-chip__avatar">${esc(monogram)}</span><span><strong>${esc(post.author || 'Data Currents Editors')}</strong><small>${isAi ? 'Field Agent · AI-assisted, source-linked' : isDigest ? 'Automated live-source digest' : 'Data Currents editorial'}</small></span></div>
            <div class="post-hero__tools">
              <button class="icon-button" type="button" data-copy-link aria-label="Copy link to this article">${icon('link')}<span>Copy link</span></button>
            </div>
          </div>
        </div>
      </header>
      <div class="post-layout container">
        <aside class="post-aside">
          <div class="post-aside__sticky">
            ${post.toc?.length ? `<p class="toc-title">In this note</p><nav class="toc" aria-label="Table of contents">${post.toc.map((item) => `<a href="#${attr(item.id)}">${esc(item.text)}</a>`).join('')}</nav>` : ''}
            <div class="aside-meta">
              <span class="mono">Published</span><strong>${fmtDate(post.date)}</strong>
              <span class="mono">Reading time</span><strong>${post.readMinutes} minutes</strong>
              <span class="mono">Filed under</span><strong>${esc(post.category)}</strong>
            </div>
            <a class="aside-back" href="../">${icon('arrow-left')} Back to the journal</a>
          </div>
        </aside>
        <div class="post-main">
          ${post.toc?.length ? `<details class="mobile-toc"><summary>${icon('layers')} In this note ${icon('chevron-down')}</summary><nav>${post.toc.map((item) => `<a href="#${attr(item.id)}">${esc(item.text)}</a>`).join('')}</nav></details>` : ''}
          <div class="post-prose prose">${post.html}</div>
          ${sources.length ? `<section class="post-sources">
            <p class="eyebrow"><span class="eyebrow__line"></span>Sources &amp; further reading</p>
            <ol>${sources.map((source) => `<li><a href="${href(source.url)}" target="_blank" rel="noopener">${esc(source.title || source.url)} ${icon('arrow-up-right')}</a>${source.source ? `<span>${esc(source.source)}</span>` : ''}</li>`).join('')}</ol>
          </section>` : ''}
          ${isAi ? `<div class="ai-note"><span class="ai-note__icon">${icon('sparkles')}</span><div><strong>How this note was made</strong><p>Field Agent wrote this from the live sources linked above using a free AI model. It was told to avoid claims the sources do not support, but it can still make mistakes. Check the sources before you rely on a detail.</p></div></div>` : ''}
          ${isDigest ? `<div class="ai-note ai-note--digest"><span class="ai-note__icon">${icon('refresh')}</span><div><strong>About this digest</strong><p>This post was assembled from live source headlines and excerpts. No AI synthesis was applied. Once a free AI key is added to the repository, weekly notes become AI-written and will carry an "AI-written" badge.</p></div></div>` : ''}
          <div class="post-tags">
            ${(post.tags || []).map((tag) => `<span class="tag">#${esc(tag)}</span>`).join('')}
            <button class="icon-button icon-button--inline" type="button" data-copy-link>${icon('link')}<span>Copy link</span></button>
          </div>
          <div class="post-cta">
            <div><p class="eyebrow"><span class="eyebrow__line"></span>The next useful thing</p><h2>Turn the idea into a pipeline you can show.</h2><p>The First Pipeline is a free six-lesson course that ends with one tested, documented project.</p></div>
            <a class="btn btn--accent" href="../../course/">Start the course ${icon('arrow-right')}</a>
          </div>
        </div>
      </div>
    </article>
    <section class="section related-section">
      <div class="container">
        ${sectionHead({ eyebrow: 'Keep reading', title: 'More from the <em>journal.</em>', link: '../', linkLabel: 'All field notes' })}
        <div class="journal-grid journal-grid--related">${related.map((item) => `<div class="journal-item">${postCard(item, { root, showBadge: true })}</div>`).join('')}</div>
      </div>
    </section>`;
}

/* ---------------------------------- BRIEF --------------------------------- */

function currentSourceChips(current, sources) {
  const refs = current.sourceIds || [];
  const mapped = refs.map((ref) => sources.find((source) => Number(source.ref) === Number(ref))).filter(Boolean);
  if (!mapped.length) return '';
  return `<div class="current-card__sources"><span class="mono">Sources</span>${mapped.map((source) => `<a href="#source-${attr(source.ref)}">${esc(truncate(source.title, 54))} ${icon('arrow-up-right')}</a>`).join('')}</div>`;
}

function askPanel() {
  const prompts = [
    'Which skills show up most in data engineering roles right now?',
    'How do I move from analyst to data engineer?',
    'What is the most practical way to learn orchestration?',
  ];
  return `<div class="rail-card rail-card--ask" id="ask">
    <p class="eyebrow"><span class="eyebrow__line"></span>Ask the Field Agent</p>
    <h2>What do you want to know?</h2>
    <p class="rail-card__intro">Ask about a trend, a hiring signal, a skill, or a move into data engineering. The agent searches live sources before it answers.</p>
    <form class="ask-form" data-ask-form novalidate>
      <label class="sr-only" for="ask-question">Your question</label>
      <textarea id="ask-question" name="question" rows="3" maxlength="280" placeholder="e.g. What should I learn first to become a data engineer?" required></textarea>
      <div class="ask-chips" aria-label="Example questions">
        ${prompts.map((prompt) => `<button type="button" class="ask-chip" data-ask-prompt="${attr(prompt)}">${esc(prompt)}</button>`).join('')}
      </div>
      <button class="btn btn--dark btn--wide" type="submit">Send to the agent ${icon('arrow-up-right')}</button>
      <p class="ask-form__hint">${icon('info')} Opens a public GitHub issue. The agent replies there, usually within a minute, and the answer appears below after a reload.</p>
      <div class="ask-form__status" data-ask-status role="status" aria-live="polite"></div>
      <div class="ask-form__fallback" data-ask-fallback hidden></div>
    </form>
  </div>`;
}

function qaPanel() {
  return `<div class="rail-card rail-card--qa" data-qa-panel>
    <div class="rail-card__head"><p class="eyebrow"><span class="eyebrow__line"></span>Research desk</p><span class="mono" data-qa-count></span></div>
    <h3>Recent questions</h3>
    <div class="qa-list" data-qa-list>
      <p class="qa-empty">Loading answered questions…</p>
    </div>
    <p class="rail-card__fine">Questions and answers are public GitHub issues. Answers are AI-assisted and may be wrong; check their sources.</p>
  </div>`;
}

export function briefPage({ brief, briefs, jobsData }) {
  const root = '../../';
  const meta = jobsData.meta || {};
  const sources = Array.isArray(brief.sources) ? brief.sources : [];
  const skills = (brief.jobStats?.topSkills?.length ? brief.jobStats.topSkills : meta.skills || []).slice(0, 6);
  const maxSkill = Math.max(1, ...skills.map((skill) => skill.count || 0));
  const stats = brief.jobStats || meta;
  const minutes = briefReadMinutes(brief);
  const topFamilyCount = meta.familyCounts?.[stats.topFamily] || 0;
  const recentBriefs = briefs.filter((item) => item.date !== brief.date).slice(0, 4);

  const header = `<section class="brief-hero">
    <div class="container">
      <div class="brief-hero__top">
        <div>
          <p class="eyebrow"><span class="eyebrow__line"></span>The Field Brief · ${fmtDate(brief.date, 'long')}</p>
          <h1>${esc(brief.title)}</h1>
        </div>
        <div class="brief-stamp" aria-hidden="true">
          <span class="brief-stamp__day">${new Date(`${brief.date}T00:00:00Z`).toLocaleDateString('en-US', { day: '2-digit', timeZone: 'UTC' })}</span>
          <span class="brief-stamp__month">${new Date(`${brief.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}</span>
          <span class="brief-stamp__year">${new Date(`${brief.date}T00:00:00Z`).getUTCFullYear()}</span>
        </div>
      </div>
      <div class="brief-hero__meta">
        ${briefModeLabel(brief)}
        <span>${icon('clock')} ${minutes} min read</span>
        <span>${icon('refresh')} Generated ${fmtDateTime(brief.generatedAt)}</span>
        <span>${icon('layers')} ${brief.scanned || 8} sources scanned</span>
        <a class="text-link" href="${root}brief/archive/">Browse the archive ${icon('arrow-right')}</a>
      </div>
    </div>
  </section>`;

  const notice = brief.mode === 'ai' ? '' : `<div class="container"><div class="notice notice--digest">${icon('info')}<div><strong>This edition is a live-source digest.</strong><p>${esc(brief.note || 'The AI writer is not switched on yet, so the cards below are source headlines and excerpts. No synthesis has been added.')} <a href="${root}about/#ai">How the AI writer works ${icon('arrow-right')}</a></p></div></div></div>`;

  const currents = `<section class="brief-block" aria-labelledby="currents-title">
    <div class="brief-block__head"><p class="eyebrow"><span class="eyebrow__line"></span>Three currents</p><h2 id="currents-title">What is moving today</h2></div>
    <div class="current-list">
      ${(brief.currents || []).map((current, index) => `<article class="current-card" id="current-${index + 1}">
        <div class="current-card__num">${String(index + 1).padStart(2, '0')}</div>
        <div class="current-card__body">
          <h3>${esc(current.title)}</h3>
          <div class="current-card__row"><span class="current-card__label">What changed</span><p>${esc(current.whatChanged)}</p></div>
          <div class="current-card__row"><span class="current-card__label">Why it matters</span><p>${esc(current.whyItMatters)}</p></div>
          <div class="current-card__move">${icon('arrow-right')}<div><span class="current-card__label">Your move</span><p>${esc(current.action)}</p></div></div>
          ${currentSourceChips(current, sources)}
        </div>
      </article>`).join('')}
    </div>
  </section>`;

  const hiring = `<section class="brief-block brief-hiring" aria-labelledby="hiring-title">
    <div class="brief-block__head"><p class="eyebrow"><span class="eyebrow__line"></span>Hiring signal</p><h2 id="hiring-title">${esc(brief.hiringSignal?.headline || 'What the board says today')}</h2></div>
    <p class="brief-hiring__body">${esc(brief.hiringSignal?.body || '')}</p>
    <div class="hiring-stats">
      <div><strong>${stats.total ?? meta.total ?? 0}</strong><span>roles tracked</span></div>
      <div><strong>${stats.newCount ?? meta.newCount ?? 0}</strong><span>new to the board</span></div>
      <div><strong>${stats.remoteShare ?? meta.remoteShare ?? 0}%</strong><span>marked remote</span></div>
      <div><strong>${esc(stats.topFamily || 'Data Engineering')}</strong><span>largest family · ${topFamilyCount}</span></div>
    </div>
    ${skills.length ? `<div class="skill-bars">
      <div class="skill-bars__head"><span class="mono">Most-mentioned skills</span><span class="mono">Roles mentioning</span></div>
      ${skills.map((skill) => `<div class="skill-bar"><span class="skill-bar__name">${esc(skill.name)}</span><span class="skill-bar__track"><i style="width:${Math.max(6, Math.round((skill.count / maxSkill) * 100))}%"></i></span><span class="skill-bar__count">${skill.count}</span></div>`).join('')}
      <p class="skill-bars__note">Counted from titles, tags, and descriptions on the board. A signal, not a census.</p>
    </div>` : ''}
    <a class="text-link" href="${root}jobs/">See the live board ${icon('arrow-right')}</a>
  </section>`;

  const move = brief.transitionMove || {};
  const transition = `<section class="brief-move" aria-labelledby="move-title">
    <div class="brief-move__top"><span class="pill pill--dark">${icon('zap')} Transition move</span><span class="mono">One action for this week</span></div>
    <h2 id="move-title">${esc(move.title || 'Make one load safe to run twice')}</h2>
    <p>${esc(move.body || '')}</p>
    <div class="brief-move__exercise"><span class="mono">Try it today</span><p>${esc(move.exercise || '')}</p></div>
  </section>`;

  const thing = `<section class="brief-try">
    <span class="brief-try__icon">${icon('terminal')}</span>
    <div><span class="mono">One thing to try</span><p>${esc(brief.oneThingToTry || '')}</p></div>
  </section>`;

  const sourceList = `<section class="brief-block brief-sources" id="sources" aria-labelledby="sources-title">
    <div class="brief-block__head"><p class="eyebrow"><span class="eyebrow__line"></span>Sources</p><h2 id="sources-title">Where today's signal came from</h2></div>
    ${sources.length ? `<ol class="source-list">${sources.map((source) => `<li id="source-${attr(source.ref)}"><span class="source-list__num">${String(source.ref).padStart(2, '0')}</span><div><a href="${href(source.url)}" target="_blank" rel="noopener">${esc(source.title)} ${icon('arrow-up-right')}</a><p>${esc(source.source || '')}${source.via ? ` via ${esc(source.via)}` : ''}${source.publishedAt ? ` · ${fmtDate(source.publishedAt)}` : ''}</p></div></li>`).join('')}</ol>` : '<p class="brief-hiring__body">No source items were available for this edition.</p>'}
    <p class="source-list__note">${icon('shield')} The agent may only cite these sources for current-event claims. Feeds can be incomplete or wrong; open the original before acting.</p>
  </section>`;

  const rail = `<aside class="brief-rail" aria-label="Research desk and archive">
    ${askPanel()}
    ${qaPanel()}
    <div class="rail-card rail-card--archive">
      <p class="eyebrow"><span class="eyebrow__line"></span>Earlier editions</p>
      <div class="archive-mini">
        ${recentBriefs.length ? recentBriefs.map((item) => `<a href="${root}brief/${attr(item.date)}/"><span class="mono">${fmtDate(item.date, 'short')}</span><strong>${esc(truncate(item.title, 54))}</strong>${icon('arrow-up-right')}</a>`).join('') : '<p class="rail-card__fine">This is the first edition. Tomorrow brings another.</p>'}
      </div>
      <a class="text-link" href="${root}brief/archive/">Full archive ${icon('arrow-right')}</a>
    </div>
    <div class="rail-card rail-card--legend">
      <p class="eyebrow"><span class="eyebrow__line"></span>How to read this</p>
      <ul class="legend-list">
        <li>${icon('sparkles')}<span><strong>AI-written</strong> means the agent synthesized the numbered sources.</span></li>
        <li>${icon('refresh')}<span><strong>Live digest</strong> means headlines and excerpts only, with no AI synthesis.</span></li>
        <li>${icon('link')}<span><strong>Sources</strong> link to the original pages. Always check them.</span></li>
      </ul>
    </div>
  </aside>`;

  return `${header}
    ${notice}
    <div class="container brief-read">
      <div class="brief-read__inner">
        <p class="eyebrow"><span class="eyebrow__line"></span>The short read</p>
        <p class="brief-read__text">${esc(brief.shortRead)}</p>
        <p class="brief-read__byline">${briefModeLabel(brief)} ${brief.mode === 'ai' ? `By Field Agent${brief.provider ? ` with ${esc(brief.provider === 'gemini' ? 'Gemini' : 'Groq')}` : ''}` : 'By the live feeds, with no AI synthesis'}${brief.mode === 'ai' ? '' : ` · ${esc(brief.note || '')}`}</p>
      </div>
    </div>
    <div class="container brief-layout">
      <article class="brief-main">
        ${currents}
        ${hiring}
        ${transition}
        ${thing}
        ${sourceList}
        <div class="ai-note ${brief.mode === 'ai' ? '' : 'ai-note--digest'}">
          <span class="ai-note__icon">${brief.mode === 'ai' ? icon('sparkles') : icon('refresh')}</span>
          <div><strong>${brief.mode === 'ai' ? 'How this brief was made' : 'About this edition'}</strong><p>${esc(modeNote(brief))}</p></div>
        </div>
      </article>
      ${rail}
    </div>`;
}

export function briefArchivePage({ briefs }) {
  const root = '../../';
  return `<section class="page-hero page-hero--archive">
      <div class="container">
        <a class="back-link" href="../">${icon('arrow-left')} Latest brief</a>
        <p class="eyebrow"><span class="eyebrow__line"></span>The Field Brief archive</p>
        <h1>Every morning, <em>on the record.</em></h1>
        <p class="page-hero__lede">Each edition scans live data engineering sources, adds the job-market signal, and keeps its receipts. Newest first.</p>
      </div>
    </section>
    <section class="section section--flush-top">
      <div class="container archive-page">
        ${briefs.length ? briefs.map((brief) => `<article class="archive-card">
          <div class="archive-card__date"><span class="archive-card__day">${new Date(`${brief.date}T00:00:00Z`).toLocaleDateString('en-US', { day: '2-digit', timeZone: 'UTC' })}</span><span>${new Date(`${brief.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })}</span></div>
          <div class="archive-card__body">
            <div class="archive-card__meta">${briefModeLabel(brief)}<span>${briefReadMinutes(brief)} min read</span><span>${brief.sources?.length || 0} sources</span></div>
            <h2><a href="${root}brief/${attr(brief.date)}/">${esc(brief.title)}</a></h2>
            <p>${esc(truncate(brief.shortRead, 260))}</p>
            <div class="archive-card__currents">${(brief.currents || []).map((current) => `<span>${esc(truncate(current.title, 44))}</span>`).join('')}</div>
          </div>
          <a class="archive-card__go" href="${root}brief/${attr(brief.date)}/" aria-label="Read the brief for ${attr(brief.date)}">${icon('arrow-up-right')}</a>
        </article>`).join('') : `<div class="empty-state"><span class="empty-state__icon">${icon('book')}</span><h2>The first brief is on its way.</h2><p>The daily workflow writes it each morning at 06:17 UTC.</p></div>`}
      </div>
    </section>`;
}

/* ---------------------------------- JOBS ---------------------------------- */

export function jobsPage({ site, jobsData }) {
  const root = '../';
  const meta = jobsData.meta || {};
  const jobs = jobsData.jobs || [];
  const sourceMap = new Map((meta.sources || []).map((source) => [source.id, source]));
  const families = Object.entries(meta.familyCounts || {}).sort((a, b) => b[1] - a[1]);
  const regions = ['Worldwide', 'North America', 'Europe', 'Asia-Pacific', 'Latin America', 'Middle East & Africa', 'Other'].filter((region) => meta.regionCounts?.[region]);
  const levels = ['Internship', 'Junior', 'Mid', 'Senior', 'Lead'].filter((level) => meta.levelCounts?.[level]);
  const types = ['Full-time', 'Contract', 'Part-time', 'Internship'].filter((type) => meta.typeCounts?.[type]);
  const topSources = (meta.sources || []).filter((source) => source.count > 0);
  const emptySources = (meta.sources || []).filter((source) => !source.count);

  return `<section class="jobs-hero">
      <div class="jobs-hero__bg" aria-hidden="true">${coverArt('Foundations', 'jobs-hero')}</div>
      <div class="container jobs-hero__inner">
        <p class="eyebrow"><span class="eyebrow__line"></span>The board · refreshed daily</p>
        <h1>Data roles,<br><em>minus the noise.</em></h1>
        <p class="page-hero__lede">Data engineering, analytics engineering, and platform roles pulled from public feeds every morning. Deduped, tagged, and linked to the source. No account, no reposting.</p>
        <div class="jobs-hero__meta">
          <span class="live-pill"><i></i> Last refreshed</span>
          <span>${fmtDateTime(jobsData.generatedAt)}</span>
          <span class="dot"></span>
          <a class="text-link" href="#how">How the board works ${icon('arrow-down')}</a>
        </div>
      </div>
    </section>
    <section class="jobs-section">
      <div class="container">
        <div class="jobs-stats" aria-label="Job board summary">
          <div class="job-stat job-stat--ink"><span class="mono">Tracked roles</span><strong>${meta.total ?? jobs.length}</strong><p>across ${Object.keys(meta.sourceCounts || {}).length} live sources</p></div>
          <div class="job-stat job-stat--lime"><span class="mono">New in 24h</span><strong>${meta.newCount ?? 0}</strong><p>first seen on this board recently</p></div>
          <div class="job-stat job-stat--coral"><span class="mono">Companies</span><strong>${meta.companyCount ?? 0}</strong><p>${meta.remoteShare ?? 0}% of roles marked remote</p></div>
          <div class="job-stat job-stat--paper"><span class="mono">Largest family</span><strong class="job-stat__word">${esc(Object.entries(meta.familyCounts || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Data Engineering')}</strong><p>${families[0]?.[1] ?? 0} of ${meta.total ?? jobs.length} roles</p></div>
        </div>

        <div class="jobs-toolbar" data-jobs-toolbar>
          <label class="search-field jobs-search">
            <span class="sr-only">Search roles by title, company, or skill</span>
            ${icon('search')}
            <input type="search" placeholder="Search title, company, or skill…" data-jobs-search autocomplete="off">
          </label>
          <div class="jobs-filters">
            <label class="select-field"><span>Role family</span><select data-jobs-family><option value="all">All families</option>${families.map(([name, count]) => `<option value="${attr(name)}">${esc(name)} (${count})</option>`).join('')}</select></label>
            <label class="select-field"><span>Region</span><select data-jobs-region><option value="all">All regions</option>${regions.map((region) => `<option value="${attr(region)}">${esc(region)} (${meta.regionCounts[region]})</option>`).join('')}</select></label>
            <label class="select-field"><span>Level</span><select data-jobs-level><option value="all">All levels</option>${levels.map((level) => `<option value="${attr(level)}">${esc(level)} (${meta.levelCounts[level]})</option>`).join('')}</select></label>
            <label class="select-field"><span>Type</span><select data-jobs-type><option value="all">All types</option>${types.map((type) => `<option value="${attr(type)}">${esc(type)} (${meta.typeCounts[type]})</option>`).join('')}</select></label>
            <label class="select-field"><span>Sort</span><select data-jobs-sort><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="company">Company A–Z</option><option value="title">Title A–Z</option></select></label>
          </div>
          <div class="jobs-toggles">
            <label class="toggle"><input type="checkbox" data-jobs-remote><span class="toggle__box">${icon('check')}</span><span>Remote only</span></label>
            <label class="toggle"><input type="checkbox" data-jobs-new><span class="toggle__box">${icon('check')}</span><span>New in last 24h</span></label>
            <button class="toggle toggle--button" type="button" data-jobs-saved aria-pressed="false" aria-label="Show saved roles">${icon('bookmark')}<span>Saved</span><span class="toggle__count" data-saved-count>0</span></button>
            <button class="text-button" type="button" data-jobs-reset>Reset filters</button>
          </div>
        </div>

        <div class="jobs-results-head">
          <p><strong data-jobs-count>Loading roles…</strong> <span data-jobs-note></span></p>
          <span class="jobs-results-head__sort mono" data-jobs-showing></span>
        </div>
        <div class="jobs-list" data-jobs-list aria-live="polite">
          <div class="jobs-loading"><span class="loader"></span><p>Loading the board…</p></div>
        </div>
        <div class="empty-state jobs-empty" data-jobs-empty hidden>
          <span class="empty-state__icon">${icon('search')}</span>
          <h2>No roles match those filters.</h2>
          <p>Try a shorter search, widen the region, or reset the filters.</p>
          <button class="btn btn--dark" type="button" data-jobs-empty-reset>Reset filters</button>
        </div>
        <div class="jobs-more"><button class="btn btn--outline" type="button" data-jobs-more hidden>Show more roles</button></div>
        <noscript>
          <div class="noscript-list"><h2>Roles on the board</h2><ul>${jobs.slice(0, 20).map((job) => `<li><a href="${href(job.url)}">${esc(job.title)}</a> — ${esc(job.company)} (${esc(job.location)})</li>`).join('')}</ul><p>Enable JavaScript to search, filter, and save roles.</p></div>
        </noscript>

        <section class="jobs-info-grid" id="how">
          <div><span class="info-num">01</span><h2>How it refreshes</h2><p>Every day at 06:17 UTC, a GitHub Action fetches public job feeds, keeps roles that match data engineering or closely adjacent titles, merges duplicates, and records the first time it saw each role. The site rebuilds only when something changes.</p></div>
          <div><span class="info-num">02</span><h2>What “new” means</h2><p>“New in 24h” means the role was first added to this board in the last 24 hours, not necessarily that the employer posted it yesterday. Each card also shows its original posting date when the source provides one.</p></div>
          <div><span class="info-num">03</span><h2>Check before you apply</h2><p>Listings change or close without notice. Pay, location, and remote rules come from the source text and are only as accurate as that feed. We link to the original listing and credit every source. Always confirm details there.</p></div>
        </section>

        <section class="jobs-sources" id="sources">
          <div class="jobs-sources__head">
            <div><p class="eyebrow"><span class="eyebrow__line"></span>Sources &amp; credit</p><h2>The feeds behind the board</h2></div>
            <p>Each source is fetched at most daily and credited with a link. If you run one of these boards and want a change, open an issue on GitHub.</p>
          </div>
          <div class="source-credit-grid">
            ${topSources.map((source) => `<a class="source-credit" href="${href(source.url)}" target="_blank" rel="noopener">${icon('link')}<div><strong>${esc(source.name)}</strong><span>${source.count} active role${source.count === 1 ? '' : 's'} on the board</span><p>${esc(source.note || '')}</p></div>${icon('arrow-up-right')}</a>`).join('')}
          </div>
          ${emptySources.length ? `<p class="source-credit-note">Connected but no matching role today: ${emptySources.map((source) => `<a href="${href(source.url)}" target="_blank" rel="noopener">${esc(source.name)}</a>`).join(', ')}.</p>` : ''}
          <p class="source-credit-note">Attribution: ${esc(meta.attribution || '')}</p>
        </section>
      </div>
    </section>`;
}

/* --------------------------------- COURSE --------------------------------- */

function progressRing(percent = 0) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);
  return `<svg class="progress-ring" viewBox="0 0 132 132" aria-hidden="true">
    <circle cx="66" cy="66" r="${radius}" class="progress-ring__track"/>
    <circle cx="66" cy="66" r="${radius}" class="progress-ring__bar" data-ring-bar stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
  </svg>`;
}

export function coursePage({ site, course }) {
  const root = '../';
  const lessons = course.lessons;
  const first = lessons[0];
  return `<section class="course-hero">
      <div class="course-hero__bg" aria-hidden="true"><svg viewBox="0 0 1440 700" fill="none" preserveAspectRatio="xMidYMid slice"><path d="M-20 560c180 0 180-150 360-150s180 180 360 180 200-240 380-240 200 130 380 130" stroke="#123b33" stroke-opacity=".10" stroke-width="1.5"/><path d="M-20 620c180 0 180-150 360-150s180 180 360 180 200-240 380-240 200 130 380 130" stroke="#123b33" stroke-opacity=".07" stroke-width="1.5"/><circle cx="1130" cy="150" r="150" fill="#f26b4a" fill-opacity=".08"/></svg></div>
      <div class="container course-hero__grid">
        <div class="course-hero__copy">
          <p class="eyebrow"><span class="eyebrow__line"></span>Free mini course · No signup</p>
          <h1>From curious to<br><em>pipeline builder.</em></h1>
          <p class="page-hero__lede">Six short lessons that take you from “what does a data engineer actually do?” to one small, tested pipeline you can walk through in an interview.</p>
          <div class="hero__actions">
            <a class="btn btn--accent btn--large" href="${root}course/${attr(first?.slug || 'see-the-system')}/">Start lesson one ${icon('arrow-right')}</a>
            <a class="btn btn--outline btn--large" href="#syllabus">See the syllabus ${icon('arrow-down')}</a>
          </div>
          <div class="course-facts">
            <span>${icon('book')} ${lessons.length} lessons</span>
            <span>${icon('clock')} ${course.totalMinutes} minutes</span>
            <span>${icon('terminal')} Hands-on exercises</span>
            <span>${icon('shield')} Progress stays in your browser</span>
          </div>
        </div>
        <aside class="progress-card" data-course-progress aria-label="Course progress">
          <div class="progress-card__top"><span class="mono">Your progress</span><span class="pill pill--lime" data-progress-count>0 of ${lessons.length}</span></div>
          <div class="progress-card__main">
            <div class="progress-card__ring">${progressRing(0)}<div class="progress-card__ring-label"><strong data-progress-percent>0%</strong><span>complete</span></div></div>
            <div><h2 data-progress-title>Ready when you are.</h2><p data-progress-copy>Work through the lessons in order. Each one ends with a small move and a quiz, and your progress is saved on this device.</p></div>
          </div>
          <ol class="progress-lessons" data-progress-lessons>
            ${lessons.map((lesson) => `<li data-progress-lesson="${attr(lesson.slug)}"><span class="progress-lessons__dot">${icon('check')}</span><span class="progress-lessons__num">${String(lesson.number).padStart(2, '0')}</span><span class="progress-lessons__title">${esc(lesson.title)}</span><span class="progress-lessons__meta">${lesson.minutes} min</span></li>`).join('')}
          </ol>
          <div class="progress-card__foot" data-progress-complete hidden>${icon('sparkles')} All six lessons complete. Your capstone checklist is in Lesson 06.</div>
        </aside>
      </div>
    </section>

    <section class="section course-outcome">
      <div class="container">
        ${sectionHead({ eyebrow: 'The outcome', title: 'One small pipeline. <em>Real proof.</em>', intro: 'You do not need a sprawling platform to prove you can do the job. You need one pipeline that runs reliably, handles reruns, tests its output, and comes with a clear explanation of its trade-offs.' })}
        <div class="outcome-grid">
          <div class="outcome-copy">
            <div class="outcome-item"><span class="outcome-item__icon">${icon('layers')}</span><div><h3>See the whole system</h3><p>Learn the five stages every pipeline shares and the questions that matter at each one: grain, freshness, failure, and ownership.</p></div></div>
            <div class="outcome-item"><span class="outcome-item__icon">${icon('terminal')}</span><div><h3>Build the smallest complete version</h3><p>Extract from a real source, land it raw, transform it with SQL, and load it idempotently. No toy notebooks that only work once.</p></div></div>
            <div class="outcome-item"><span class="outcome-item__icon">${icon('shield')}</span><div><h3>Harden it enough to talk about</h3><p>Add orchestration, tests, alerts, a runbook, and a README that lets a hiring manager understand your judgment in five minutes.</p></div></div>
          </div>
          <div class="pipeline-board" aria-label="The pipeline you will build">
            <div class="pipeline-board__top"><span class="mono">Capstone blueprint</span><span class="pill pill--dark">Portfolio-ready</span></div>
            <div class="pipeline-board__flow">
              ${[['01', 'Source', 'Public API or export', 'book'], ['02', 'Raw', 'Land exactly as received', 'layers'], ['03', 'Model', 'Clean, typed, tested tables', 'sliders'], ['04', 'Tests & alerts', 'Fail loudly when data lies', 'shield'], ['05', 'Serve + prove', 'A mart, a README, a walkthrough', 'zap']].map(([num, title, desc, ic], index) => `<div class="pipeline-step"><span class="pipeline-step__num">${num}</span><div><strong>${icon(ic)} ${title}</strong><p>${desc}</p></div>${index < 4 ? `<span class="pipeline-step__arrow">${icon('arrow-right')}</span>` : ''}</div>`).join('')}
            </div>
            <div class="pipeline-board__foot"><span>${icon('check')} Runs on a schedule</span><span>${icon('check')} Safe to rerun</span><span>${icon('check')} Tested output</span><span>${icon('check')} Clear trade-offs</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--paper" id="syllabus">
      <div class="container">
        ${sectionHead({ eyebrow: 'The syllabus', title: 'Six lessons, <em>one throughline.</em>', intro: 'Each lesson takes 25–45 minutes, including a short exercise and a three-question check. The whole course is about 3.5 hours of focused work, best spread over four weeks.' })}
        <div class="syllabus">
          ${lessons.map((lesson) => `<a class="syllabus-row" href="${root}course/${attr(lesson.slug)}/" data-lesson-row="${attr(lesson.slug)}">
            <span class="syllabus-row__num">${String(lesson.number).padStart(2, '0')}</span>
            <span class="syllabus-row__week mono">Week ${lesson.week}</span>
            <span class="syllabus-row__body"><strong>${esc(lesson.title)}</strong><span>${esc(lesson.summary)}</span></span>
            <span class="syllabus-row__meta">${icon('clock')} ${lesson.minutes} min</span>
            <span class="syllabus-row__state" data-lesson-state>Start ${icon('arrow-up-right')}</span>
          </a>`).join('')}
        </div>
        <div class="syllabus-foot">
          <p>${icon('info')} This is a learning course, not a certification. Completing it does not guarantee a job. It gives you a concrete artifact and the vocabulary to discuss it.</p>
          <button class="text-button" type="button" data-course-reset>Reset my progress</button>
        </div>
      </div>
    </section>

    <section class="section course-how">
      <div class="container">
        ${sectionHead({ eyebrow: 'How to take it', title: 'Read a little. <em>Build a little.</em>', align: 'center' })}
        <div class="how-grid">
          <article class="how-card"><span class="how-card__num">01</span><span class="how-card__icon">${icon('book')}</span><h3>Learn the idea</h3><p>Each lesson starts with the concept in plain language, then shows the SQL, Python, or design pattern that makes it concrete.</p></article>
          <article class="how-card"><span class="how-card__num">02</span><span class="how-card__icon">${icon('terminal')}</span><h3>Make your move</h3><p>Every lesson ends with a 15–30 minute exercise tied to the same capstone project, so the course builds one artifact instead of six throwaway demos.</p></article>
          <article class="how-card"><span class="how-card__num">03</span><span class="how-card__icon">${icon('shield')}</span><h3>Prove and explain</h3><p>Check your understanding with a short quiz, add the result to your README, and practice explaining the trade-off out loud.</p></article>
        </div>
        <div class="course-audience"><strong>Built for:</strong> analysts and BI developers moving toward engineering, backend developers moving toward data, career switchers, and new grads who want a project that is more than a tutorial. <strong>You will need:</strong> comfort with basic SQL and the willingness to run code locally or in a free notebook. No paid tools required.</div>
      </div>
    </section>`;
}

export function lessonPage({ lesson, lessons, index }) {
  const root = '../../';
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  return `<article class="lesson">
      <header class="lesson-hero">
        <div class="container">
          <a class="back-link" href="../">${icon('arrow-left')} The First Pipeline · all lessons</a>
          <div class="lesson-hero__grid">
            <div>
              <p class="eyebrow"><span class="eyebrow__line"></span>Lesson ${String(lesson.number).padStart(2, '0')} · Week ${lesson.week} · ${lesson.minutes} min</p>
              <h1>${esc(lesson.title)}</h1>
              <p class="lesson-hero__summary">${esc(lesson.summary)}</p>
            </div>
            <aside class="lesson-mini" aria-label="Lesson progress">
              <div class="lesson-mini__top"><span class="mono">Lesson ${index + 1} of ${lessons.length}</span><span class="mono" data-lesson-mini-percent>0%</span></div>
              <div class="lesson-mini__bar"><i data-lesson-mini-bar style="width:0%"></i></div>
              <div class="lesson-dots" aria-hidden="true">${lessons.map((item) => `<span class="lesson-dot ${item.slug === lesson.slug ? 'is-current' : ''}" data-lesson-dot="${attr(item.slug)}">${icon('check')}</span>`).join('')}</div>
              <p data-lesson-mini-note>Finish the lesson to mark it complete. Progress is saved in this browser.</p>
            </aside>
          </div>
        </div>
      </header>
      <div class="container lesson-layout">
        <aside class="lesson-nav" aria-label="Lessons">
          <p class="mono">The First Pipeline</p>
          <ol>
            ${lessons.map((item) => `<li><a class="${item.slug === lesson.slug ? 'is-current' : ''}" href="${root}course/${attr(item.slug)}/" data-lesson-nav="${attr(item.slug)}"><span>${String(item.number).padStart(2, '0')}</span><strong>${esc(item.title)}</strong><i>${icon('check')}</i></a></li>`).join('')}
          </ol>
          <a class="lesson-nav__all" href="${root}course/">Course overview ${icon('arrow-up-right')}</a>
        </aside>
        <div class="lesson-main">
          <div class="post-prose prose lesson-prose">${lesson.html}</div>

          <section class="quiz" data-quiz aria-labelledby="quiz-title">
            <div class="quiz__head">
              <p class="eyebrow"><span class="eyebrow__line"></span>Check yourself</p>
              <h2 id="quiz-title">Three quick questions</h2>
              <p>Pick one answer for each. Nothing is sent anywhere; the check happens in this browser.</p>
            </div>
            <div class="quiz__questions">
              ${lesson.quiz.map((question, qIndex) => `<fieldset class="quiz-q" data-quiz-q data-answer="${question.answer}">
                <legend><span>${String(qIndex + 1).padStart(2, '0')}</span>${esc(question.question)}</legend>
                <div class="quiz-options">
                  ${question.options.map((option, oIndex) => `<label class="quiz-option"><input type="radio" name="q-${attr(lesson.slug)}-${qIndex}" value="${oIndex}"><span class="quiz-option__letter">${String.fromCharCode(65 + oIndex)}</span><span class="quiz-option__text">${esc(option)}</span><span class="quiz-option__mark">${icon('check')}</span></label>`).join('')}
                </div>
                <p class="quiz-explain" data-quiz-explain hidden>${esc(question.explanation)}</p>
              </fieldset>`).join('')}
            </div>
            <div class="quiz__actions">
              <button class="btn btn--dark" type="button" data-quiz-check>Check answers ${icon('check')}</button>
              <span class="quiz__score" data-quiz-score role="status" aria-live="polite"></span>
            </div>
          </section>

          <section class="lesson-complete">
            <div>
              <p class="eyebrow"><span class="eyebrow__line"></span>Done with the lesson?</p>
              <h2 data-complete-title>Mark it complete and keep moving.</h2>
              <p data-complete-copy>Progress is stored only in this browser. No account, no email, no tracking.</p>
            </div>
            <button class="btn btn--accent btn--large" type="button" data-lesson-complete="${attr(lesson.slug)}" aria-pressed="false">${icon('check')} <span>Mark lesson complete</span></button>
          </section>

          <nav class="lesson-pager" aria-label="Lesson navigation">
            ${prev ? `<a class="lesson-pager__link" href="${root}course/${attr(prev.slug)}/"><span class="mono">${icon('arrow-left')} Previous</span><strong>${esc(prev.title)}</strong></a>` : `<a class="lesson-pager__link" href="${root}course/"><span class="mono">${icon('arrow-left')} Back to</span><strong>Course overview</strong></a>`}
            ${next ? `<a class="lesson-pager__link lesson-pager__link--next" href="${root}course/${attr(next.slug)}/"><span class="mono">Next ${icon('arrow-right')}</span><strong>${esc(next.title)}</strong></a>` : `<a class="lesson-pager__link lesson-pager__link--next" href="${root}course/"><span class="mono">Finish ${icon('arrow-right')}</span><strong>Course overview &amp; capstone checklist</strong></a>`}
          </nav>
        </div>
      </div>
    </article>`;
}

/* ---------------------------------- ABOUT --------------------------------- */

export function aboutPage({ site, posts, jobsData, course }) {
  const root = '../';
  return `<section class="page-hero page-hero--about">
      <div class="container">
        <p class="eyebrow"><span class="eyebrow__line"></span>About Data Currents</p>
        <h1>A field guide,<br><em>not a firehose.</em></h1>
        <p class="page-hero__lede">Data Currents is a small, source-linked publication for people who build and move data. It combines human editorial notes, a free research agent, a daily job board, and a mini course — and it tells you which is which.</p>
      </div>
    </section>

    <section class="section section--flush-top">
      <div class="container about-grid">
        <article class="about-main">
          <section class="about-block">
            <p class="eyebrow"><span class="eyebrow__line"></span>What you will find</p>
            <h2>Four useful things, <em>one standard.</em></h2>
            <div class="about-links-grid">
              <a href="${root}journal/"><span>${icon('pen')}</span><strong>The journal</strong><p>Editorial essays and clearly labelled agent-written notes on architecture, careers, and AI in data.</p></a>
              <a href="${root}brief/"><span>${icon('sparkles')}</span><strong>The Field Brief</strong><p>A daily read of three currents, a hiring signal, and one transition move, with sources at the bottom.</p></a>
              <a href="${root}jobs/"><span>${icon('briefcase')}</span><strong>The board</strong><p>${jobsData.meta?.total || 0} data roles refreshed every morning from public feeds, deduped and credited.</p></a>
              <a href="${root}course/"><span>${icon('book')}</span><strong>The First Pipeline</strong><p>A free six-lesson course that ends with one tested, documented project you can present.</p></a>
            </div>
          </section>

          <section class="about-block" id="ai">
            <p class="eyebrow"><span class="eyebrow__line"></span>How the AI works</p>
            <h2>The agent searches first.<br><em>Then it writes.</em></h2>
            <p>There is no magic feed reader with an AI sticker on it. Every run follows the same sequence, and the source list travels with the output.</p>
            <div class="how-diagram">
              <div class="how-node"><span class="mono">01 · Search</span><strong>Live public sources</strong><p>RSS feeds, Google News, Hacker News, and the site's own job board are collected first. The model receives a numbered list.</p></div>
              <span class="how-diagram__arrow">${icon('arrow-right')}</span>
              <div class="how-node"><span class="mono">02 · Write</span><strong>Free AI model</strong><p>Gemini or Groq turns the numbered sources into structured JSON. It is told to cite only those sources and never invent statistics.</p></div>
              <span class="how-diagram__arrow">${icon('arrow-right')}</span>
              <div class="how-node"><span class="mono">03 · Check</span><strong>Schema + fallback</strong><p>The script validates the shape, citations, length, and links. If the call fails, the site publishes a clearly labelled live-source digest instead.</p></div>
              <span class="how-diagram__arrow">${icon('arrow-right')}</span>
              <div class="how-node"><span class="mono">04 · Publish</span><strong>GitHub Pages</strong><p>The result is committed as Markdown or JSON, rebuilt as static HTML, and deployed. No AI key ever reaches a browser.</p></div>
            </div>
            <div class="about-callout">${icon('shield')}<p><strong>AI labels are not decoration.</strong> “AI-written” means a model synthesized the numbered sources. “Auto digest” means headlines and excerpts only, with no synthesis. “Editorial” means a person wrote and edited it.</p></div>
            <h3>What the agent is not allowed to do</h3>
            <ul class="about-rules">
              <li>It cannot cite a source that is not in the numbered list for that run.</li>
              <li>It cannot invent current events, salaries, studies, or quotes. Job counts come from the board, not from the model.</li>
              <li>It cannot see repository secrets or private data. Reader questions are treated as untrusted input.</li>
              <li>It does not publish unchecked. The scripts reject malformed or uncited generations and fall back to a digest.</li>
            </ul>
            <p class="about-small">The free AI tier is optional. Without a key, the daily brief and weekly note still publish from live feeds as labelled digests. With a free Gemini or Groq key, the same workflows write the analysis. Free tiers have rate limits and may change; the model names are configuration, not hard-coded facts.</p>
          </section>

          <section class="about-block">
            <p class="eyebrow"><span class="eyebrow__line"></span>Editorial standards</p>
            <h2>Short list. <em>Kept.</em></h2>
            <ol class="standard-list">
              <li><span class="mono">01</span><div><strong>Show the receipts.</strong><p>Current-event claims link to their sources. If a claim cannot be traced, it does not belong in a brief.</p></div></li>
              <li><span class="mono">02</span><div><strong>Separate fact from interpretation.</strong><p>“What changed” comes from a source. “Why it matters” is analysis and is labelled as such.</p></div></li>
              <li><span class="mono">03</span><div><strong>Label the author.</strong><p>Every post says whether it is editorial, AI-written, or an automatic digest. No ghostwriting.</p></div></li>
              <li><span class="mono">04</span><div><strong>Correct in public.</strong><p>Found a mistake? Open an issue on GitHub. We fix the record and note the change instead of quietly editing it away.</p></div></li>
              <li><span class="mono">05</span><div><strong>No career guarantees.</strong><p>Course lessons and agent answers are general information. They can help you build evidence; they cannot promise a job.</p></div></li>
            </ol>
          </section>

          <section class="about-block" id="credits">
            <p class="eyebrow"><span class="eyebrow__line"></span>Sources &amp; credits</p>
            <h2>Standing on public feeds.</h2>
            <p>Job listings remain the property of their sources and employers. We link to the original listing and credit each source with a link. Job feeds are read at most daily; terms and attribution notes are listed on the <a class="text-link" href="${root}jobs/#sources">job board</a>.</p>
            <div class="credits-grid">
              <div><h3>Job feeds</h3><ul>${(site.jobSources || []).map((source) => `<li><a href="${href(source.url)}" target="_blank" rel="noopener">${esc(source.name)} ${icon('arrow-up-right')}</a></li>`).join('')}</ul></div>
              <div><h3>Research feeds</h3><ul>
                <li><a href="https://www.startdataengineering.com/" target="_blank" rel="noopener">Start Data Engineering ${icon('arrow-up-right')}</a></li>
                <li><a href="https://roundup.getdbt.com/" target="_blank" rel="noopener">Analytics Engineering Roundup ${icon('arrow-up-right')}</a></li>
                <li><a href="https://seattledataguy.substack.com/" target="_blank" rel="noopener">Seattle Data Guy ${icon('arrow-up-right')}</a></li>
                <li><a href="https://dataengineerhub.blog/" target="_blank" rel="noopener">DataEngineer Hub ${icon('arrow-up-right')}</a></li>
                <li><a href="https://datastacksignals.com/" target="_blank" rel="noopener">DataStackSignals ${icon('arrow-up-right')}</a></li>
                <li><a href="https://dataengineeringweekly.com/" target="_blank" rel="noopener">Data Engineering Weekly ${icon('arrow-up-right')}</a></li>
              </ul></div>
            </div>
            <p class="about-small">Google News RSS and the Hacker News Algolia API are used for discovery. Headlines and excerpts remain the work of their original publishers.</p>
          </section>

          <section class="about-block">
            <p class="eyebrow"><span class="eyebrow__line"></span>Questions</p>
            <h2>Before you ask.</h2>
            <div class="faq">
              <details><summary>Does the AI write the news? ${icon('chevron-down')}</summary><p>No. A script gathers live items first. The model synthesizes them and may only cite numbers from that list. Every brief shows its sources, and AI-written work is labelled. If the sources do not support a claim, the prompt requires the model to say less.</p></details>
              <details><summary>How fresh is the job board? ${icon('chevron-down')}</summary><p>The daily workflow runs at 06:17 UTC. Some feeds update hourly, others daily, and Remotive adds a 24-hour delay. A role marked “new” was new to this board in the last 24 hours; the source post date is shown when available.</p></details>
              <details><summary>Can the owner publish their own posts? ${icon('chevron-down')}</summary><p>Yes. The <a class="text-link" href="${root}studio/">Editor's desk</a> lets the repository owner connect a fine-grained GitHub token in the browser, write or edit Markdown, save drafts, and publish straight to the repository. The token stays in that browser and only talks to github.com. You can also edit files in <code>content/posts</code> directly on GitHub.</p></details>
              <details><summary>What does it cost to run? ${icon('chevron-down')}</summary><p>GitHub Pages and scheduled Actions are free for public repositories within GitHub's usage limits. Job feeds and RSS feeds need no key. The AI writer runs on a free Gemini or Groq tier. If you exceed free limits, the workflows fall back to a digest; no paid service is required.</p></details>
              <details><summary>Who can ask the Field Agent a question? ${icon('chevron-down')}</summary><p>Anyone with a GitHub account. The question becomes a public issue. The agent replies there and the answer appears on the <a class="text-link" href="${root}brief/#ask">Field Brief</a> page. Do not include private or sensitive information.</p></details>
              <details><summary>How do I report a correction?</summary><p>Type <code>[Ask]</code> in a new GitHub issue with the correction, or open a normal issue with the page link. For a source-feed problem, include the listing URL so it can be checked.</p></details>
            </div>
          </section>
        </article>

        <aside class="about-aside">
          <div class="rail-card">
            <p class="eyebrow"><span class="eyebrow__line"></span>At a glance</p>
            <dl class="fact-list">
              <div><dt>Launched</dt><dd>December 2026</dd></div>
              <div><dt>Notes</dt><dd>${posts.length} published</dd></div>
              <div><dt>Jobs</dt><dd>${jobsData.meta?.total || 0} tracked</dd></div>
              <div><dt>Course</dt><dd>${course.lessons.length} lessons · ${course.totalMinutes} min</dd></div>
              <div><dt>Brief</dt><dd>Daily at 06:17 UTC</dd></div>
              <div><dt>Weekly note</dt><dd>Mondays at 08:31 UTC</dd></div>
            </dl>
          </div>
          <div class="rail-card rail-card--owner">
            <p class="eyebrow"><span class="eyebrow__line"></span>Owner tools</p>
            <h3>Write your own notes.</h3>
            <p>Publish from the browser with a fine-grained GitHub token. Drafts stay hidden until you publish them.</p>
            <a class="btn btn--dark btn--wide" href="${root}studio/">Open the Editor's desk ${icon('arrow-right')}</a>
            <a class="text-link" href="https://github.com/${attr(site.repo || `${site.owner}/${site.repoName}`)}" target="_blank" rel="noopener">${icon('github')} Repository &amp; setup guide</a>
          </div>
          <div class="rail-card rail-card--note">
            <p class="eyebrow"><span class="eyebrow__line"></span>No tracking</p>
            <p>This site has no analytics script, no ad pixels, no email capture, and no cookies. Course progress and saved jobs live in your browser's local storage.</p>
          </div>
        </aside>
      </div>
    </section>`;
}

/* --------------------------------- STUDIO --------------------------------- */

export function studioPage({ site }) {
  const root = '../';
  return `<section class="studio-hero">
      <div class="container">
        <p class="eyebrow"><span class="eyebrow__line"></span>Owner tools · Not indexed</p>
        <h1>The editor's desk.</h1>
        <p class="page-hero__lede">Write and publish your own field notes from this browser. Posts are saved as Markdown in <code>content/posts</code> on GitHub, then GitHub Pages rebuilds the site in about a minute or two.</p>
      </div>
    </section>
    <section class="studio-section">
      <div class="container studio-shell" data-studio>
        <div class="studio-connect" data-studio-connect-panel>
          <div class="studio-connect__copy">
            <span class="studio-step mono">01</span>
            <h2>Connect this browser to your repository</h2>
            <p>Use a <strong>fine-grained GitHub personal access token</strong> that can write only to <code>${esc(site.repo || `${site.owner}/${site.repoName}`)}</code>. It is stored in this browser and sent only to <code>api.github.com</code>.</p>
            <ol class="studio-steps">
              <li>Open GitHub → Settings → Developer settings → Personal access tokens → <strong>Fine-grained tokens</strong> and choose <strong>Generate new token</strong>.</li>
              <li>Set <strong>Repository access</strong> to "Only select repositories" and pick <code>${esc(site.repo || `${site.owner}/${site.repoName}`)}</code>.</li>
              <li>Under <strong>Permissions → Repository permissions</strong>, set <strong>Contents</strong> to <em>Read and write</em>. Leave Metadata at its automatic <em>Read-only</em> setting. Everything else can stay "No access".</li>
              <li>Generate the token, copy it once, and paste it below.</li>
            </ol>
            <div class="studio-connect__links">
              <a class="btn btn--dark" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Open token settings ${icon('arrow-up-right')}</a>
              <a class="text-link" href="https://github.com/${esc(site.repo || `${site.owner}/${site.repoName}`)}" target="_blank" rel="noopener">${icon('github')} Open the repository</a>
            </div>
          </div>
          <form class="studio-login" data-studio-connect-form novalidate>
            <span class="studio-step mono">02</span>
            <h2>Paste the token</h2>
            <label class="field"><span>Fine-grained token</span><input type="password" id="studio-token" name="token" placeholder="github_pat_…" autocomplete="off" spellcheck="false" required></label>
            <label class="checkbox"><input type="checkbox" id="studio-remember"><span>Remember on this device</span></label>
            <button class="btn btn--accent btn--wide btn--large" type="submit" data-studio-connect-btn>Connect to GitHub ${icon('arrow-right')}</button>
            <p class="studio-login__status" data-studio-connect-status role="status" aria-live="polite"></p>
            <p class="studio-login__fine">${icon('shield')} If you leave "Remember" unchecked, the token is kept in memory only and is gone when you close this tab. Disconnect clears it from this browser. Never paste a token into a public issue or commit.</p>
          </form>
        </div>

        <div class="studio-app" data-studio-app hidden>
          <div class="studio-bar">
            <div class="studio-bar__who">${icon('user')}<span>Connected as <strong data-studio-user>—</strong></span><span class="dot"></span><span>Repo: <code>${esc(site.repo || `${site.owner}/${site.repoName}`)}</code></span></div>
            <div class="studio-bar__actions">
              <a class="text-link" href="${esc(site.url)}" target="_blank" rel="noopener">View live site ${icon('arrow-up-right')}</a>
              <button class="btn btn--small btn--outline" type="button" data-studio-disconnect>${icon('logout')} Disconnect</button>
            </div>
          </div>
          <div class="studio-workspace">
            <aside class="studio-sidebar">
              <div class="studio-sidebar__head"><h2>Posts</h2><button class="btn btn--small btn--accent" type="button" data-studio-new>+ New post</button></div>
              <div class="studio-posts" data-studio-posts><p class="studio-empty">Loading posts…</p></div>
              <p class="studio-sidebar__hint">Drafts are saved in the repository with <code>draft: true</code> and do not appear on the public site until published.</p>
            </aside>
            <div class="studio-editor">
              <div class="studio-editor__head">
                <div><p class="eyebrow"><span class="eyebrow__line"></span><span data-studio-mode>New post</span></p><h2 data-studio-form-title>Write a field note</h2></div>
                <div class="studio-view-toggle" role="tablist" aria-label="Editor view">
                  <button type="button" class="is-active" role="tab" aria-selected="true" data-studio-tab="write">Write</button>
                  <button type="button" role="tab" aria-selected="false" data-studio-tab="preview">Preview</button>
                </div>
              </div>
              <div class="studio-form" data-studio-fields>
                <div class="field-row">
                  <label class="field field--grow"><span>Title</span><input type="text" id="studio-title" name="title" placeholder="A clear, specific headline" maxlength="120" required></label>
                  <label class="field"><span>Slug <small>(URL)</small></span><input type="text" id="studio-slug" name="slug" placeholder="my-field-note" pattern="[a-z0-9-]+" maxlength="80"></label>
                </div>
                <div class="field-row field-row--three">
                  <label class="field"><span>Category</span><select id="studio-category" name="category"><option>Architecture</option><option>Career</option><option>AI &amp; Data</option><option>Foundations</option><option>Field Notes</option></select></label>
                  <label class="field"><span>Date</span><input type="date" id="studio-date" name="date" required></label>
                  <label class="field"><span>Author</span><input type="text" id="studio-author" name="author" placeholder="Your name" maxlength="60"></label>
                </div>
                <div class="field-row">
                  <label class="field field--grow"><span>Tags <small>(comma separated)</small></span><input type="text" id="studio-tags" name="tags" placeholder="career, pipelines, sql"></label>
                  <label class="field field--grow"><span>Featured on the homepage?</span><select id="studio-featured" name="featured"><option value="false">No</option><option value="true">Yes — use this as the featured story</option></select></label>
                </div>
                <label class="field"><span>Dek <small>(one-sentence hook shown on cards and at the top of the post)</small></span><textarea id="studio-dek" name="dek" rows="2" maxlength="220" placeholder="What will the reader get from this note?" required></textarea></label>
                <label class="field"><span>Body <small>(Markdown — use ## for section headings)</small></span><textarea id="studio-body" name="body" rows="18" placeholder="Open with a concrete observation…" spellcheck="true" required></textarea></label>
                <p class="studio-hint">${icon('info')} New posts are editorial (<code>ai: false</code>) unless you say otherwise in the body. Publish commits straight to the default branch. GitHub Pages then rebuilds the site.</p>
              </div>
              <div class="studio-preview prose" data-studio-preview hidden></div>
              <div class="studio-editor__actions">
                <p class="studio-status" data-studio-status role="status" aria-live="polite"></p>
                <div class="studio-editor__buttons">
                  <button class="btn btn--outline" type="button" data-studio-save-draft>Save draft</button>
                  <button class="btn btn--dark" type="button" data-studio-publish>Publish to the site ${icon('arrow-up-right')}</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

/* ---------------------------------- 404 ----------------------------------- */

export function notFoundPage() {
  const root = '/data-currents/';
  return `<section class="not-found">
      <div class="container">
        <p class="eyebrow"><span class="eyebrow__line"></span>404 · Off the map</p>
        <h1>This current took<br>a <em>wrong turn.</em></h1>
        <p class="page-hero__lede">The page you wanted is not here. It may have moved, or the link may be older than the site.</p>
        <div class="hero__actions">
          <a class="btn btn--accent btn--large" href="${root}">Back to the homepage ${icon('arrow-right')}</a>
          <a class="btn btn--outline btn--large" href="${root}journal/">Read the journal</a>
        </div>
      </div>
    </section>`;
}
