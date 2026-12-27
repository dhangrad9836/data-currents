import { truncate } from './config.mjs';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const attr = esc;

function toDate(value) {
  if (!value) return null;
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00Z`) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function fmtDate(value, style = 'long') {
  const date = toDate(value);
  if (!date) return '';
  const opts = style === 'short'
    ? { month: 'short', day: 'numeric', timeZone: 'UTC' }
    : style === 'month'
      ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
  return date.toLocaleDateString('en-US', opts);
}

export function fmtDateTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });
}

export function isoDay(value) {
  const date = toDate(value);
  return date ? date.toISOString().slice(0, 10) : '';
}

const ICONS = {
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  'arrow-up-right': '<path d="M7 17 17 7M8 7h9v9"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  sparkles: '<path d="M11 3l1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7L11 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4V4Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  external: '<path d="M14 5h5v5M19 5l-8 8M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
  pen: '<path d="m4 20 4.5-1 10-10-3.5-3.5-10 10L4 20Z"/><path d="m13.5 7 3.5 3.5"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M8 14h.01M16 14h.01M9 17h6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5M3 17l9 5 9-5"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 0 2 2h13"/>',
  terminal: '<path d="m5 7 5 5-5 5M13 17h6"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  rss: '<path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14"/><circle cx="6" cy="18" r="1.5" fill="currentColor" stroke="none"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  logout: '<path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};

export function icon(name, className = '') {
  if (name === 'github') {
    return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>`;
  }
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.circle}</svg>`;
}

const CATEGORY_KEYS = {
  Architecture: 'architecture',
  Career: 'career',
  'AI & Data': 'ai',
  Foundations: 'foundations',
  'Field Notes': 'field',
};

export function categoryClass(category) {
  return `cat-${CATEGORY_KEYS[category] || 'field'}`;
}

export function logoMark(className = '') {
  return `<svg class="brand-mark ${className}" viewBox="0 0 44 44" aria-hidden="true">
    <rect width="44" height="44" rx="13" fill="#123b33"/>
    <path d="M9 15.5c5.2 0 6.1-4 12-4s6.8 4 14 4" fill="none" stroke="#f4f0e6" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M9 22c5.2 0 6.1-4 12-4s6.8 4 14 4" fill="none" stroke="#9fd8c4" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M9 28.5c5.2 0 6.1-4 12-4s6.8 4 14 4" fill="none" stroke="#d8f06a" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="31" cy="15.5" r="3.2" fill="#f26b4a" stroke="#123b33" stroke-width="1.6"/>
  </svg>`;
}

export function coverArt(category, seed = '', compact = false) {
  const variant = [...String(seed)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3;
  const rotate = variant === 0 ? 0 : variant === 1 ? 2.5 : -2.5;
  let art = '';
  if (category === 'Architecture') {
    art = `
      <rect x="38" y="46" width="564" height="288" rx="26" class="soft" opacity=".55"/>
      <g class="ink-stroke" stroke-width="1.4" opacity=".28">
        <path d="M70 98h500M70 146h500M70 194h500M70 242h500"/>
        <path d="M140 76v230M230 76v230M320 76v230M410 76v230M500 76v230"/>
      </g>
      <rect x="70" y="118" width="92" height="62" rx="12" class="ink"/>
      <rect x="70" y="196" width="92" height="62" rx="12" class="ink" opacity=".55"/>
      <rect x="264" y="86" width="108" height="188" rx="16" class="accent"/>
      <rect x="286" y="108" width="64" height="10" rx="5" class="paper" opacity=".85"/>
      <rect x="286" y="130" width="44" height="10" rx="5" class="paper" opacity=".55"/>
      <rect x="286" y="232" width="64" height="20" rx="10" class="paper" opacity=".85"/>
      <rect x="472" y="96" width="96" height="76" rx="14" class="ink"/>
      <rect x="472" y="196" width="96" height="70" rx="14" class="ink" opacity=".55"/>
      <path d="M162 149h50c26 0 26-24 52-24M162 227h50c26 0 26 18 52 18M372 150h50c28 0 24 22 50 22M372 244h50c28 0 24-22 50-22" class="accent-stroke" stroke-width="4" stroke-linecap="round" />
      <circle cx="162" cy="149" r="7" class="accent"/><circle cx="162" cy="227" r="7" class="accent"/>
      <circle cx="372" cy="150" r="7" class="ink"/><circle cx="372" cy="244" r="7" class="ink"/>
      <circle cx="520" cy="74" r="22" class="accent"/><path d="m510 74 7 7 13-14" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  } else if (category === 'Career') {
    art = `
      <circle cx="510" cy="96" r="58" class="soft" opacity=".9"/>
      <g transform="rotate(${rotate} 320 190)">
        <rect x="66" y="244" width="118" height="82" rx="14" class="ink" opacity=".62"/>
        <rect x="194" y="200" width="118" height="126" rx="14" class="ink" opacity=".82"/>
        <rect x="322" y="150" width="118" height="176" rx="14" class="ink"/>
        <rect x="450" y="94" width="118" height="232" rx="14" class="accent"/>
        <path d="M90 218c122-6 138-106 250-84 86 17 112-62 210-66" fill="none" stroke="var(--art-ink)" stroke-width="3.5" stroke-dasharray="2 12" stroke-linecap="round" opacity=".8"/>
        <path d="m522 50 34 15-24 26" fill="none" stroke="var(--art-ink)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>
        <circle cx="509" cy="162" r="24" class="paper"/><circle cx="509" cy="162" r="12" class="accent"/>
        <path d="M220 236h66M220 256h44M348 188h66M348 208h44" stroke="var(--art-soft)" stroke-width="7" stroke-linecap="round" opacity=".85"/>
      </g>
    `;
  } else if (category === 'AI & Data') {
    const nodes = [
      [104, 104], [178, 224], [120, 304], [256, 150], [274, 272], [394, 100], [420, 228], [530, 160], [512, 304], [334, 332],
    ];
    const lines = [[0, 3], [1, 3], [1, 4], [2, 4], [3, 5], [3, 6], [4, 6], [4, 9], [5, 7], [6, 7], [6, 8], [6, 9], [4, 7]];
    art = `
      <circle cx="392" cy="198" r="106" class="soft" opacity=".85"/>
      ${lines.map(([a, b]) => `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" class="ink-stroke" stroke-width="1.8" opacity=".34"/>`).join('')}
      ${nodes.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 7 ? 22 : i === 3 || i === 6 ? 14 : 9}" class="${i === 7 ? 'accent' : i % 3 === 0 ? 'ink' : 'soft'}" ${i % 3 !== 0 && i !== 7 ? 'stroke="var(--art-ink)" stroke-width="3"' : ''}/>`).join('')}
      <circle cx="392" cy="198" r="56" fill="none" class="ink-stroke" stroke-width="2.5" stroke-dasharray="5 10"/>
      <circle cx="392" cy="198" r="32" class="ink"/>
      <path d="M392 178l5.4 14.6L412 198l-14.6 5.4L392 218l-5.4-14.6L372 198l14.6-5.4L392 178Z" class="paper"/>
      <path d="M486 72l4 11 11 4-11 4-4 11-4-11-11-4 11-4 4-11Z" class="accent"/>
      <circle cx="154" cy="68" r="10" fill="none" class="ink-stroke" stroke-width="2.4"/>
    `;
  } else if (category === 'Foundations') {
    art = `
      <g transform="rotate(${rotate} 320 190)">
        <rect x="78" y="70" width="484" height="252" rx="22" class="soft"/>
        <rect x="78" y="70" width="484" height="56" rx="22" class="ink"/>
        <rect x="78" y="104" width="484" height="22" class="ink"/>
        <g class="ink-stroke" stroke-width="1.5" opacity=".3">
          <path d="M78 180h484M78 234h484M78 288h484M196 126v196M316 126v196M436 126v196"/>
        </g>
        <rect x="316" y="180" width="120" height="54" class="accent" opacity=".95"/>
        <rect x="78" y="234" width="118" height="54" class="ink" opacity=".18"/>
        <rect x="436" y="234" width="126" height="54" class="ink" opacity=".18"/>
        <circle cx="124" cy="98" r="6" class="paper"/><circle cx="146" cy="98" r="6" class="paper" opacity=".65"/><circle cx="168" cy="98" r="6" class="paper" opacity=".4"/>
        <path d="M114 160h52M114 206h54M114 260h42M232 158h54M232 212h44M232 266h54M472 160h48M472 212h40" stroke="var(--art-soft)" stroke-width="7" stroke-linecap="round" opacity=".95"/>
        <path d="m350 207 8 8 15-16" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <rect x="464" y="40" width="112" height="42" rx="21" class="ink"/>
      <path d="M486 61h20M496 51v20" stroke="var(--art-soft)" stroke-width="3" stroke-linecap="round"/>
    `;
  } else {
    art = `
      <circle cx="488" cy="106" r="62" class="soft" opacity=".95"/>
      <g fill="none" stroke-linecap="round">
        <path d="M46 118c76 0 78-58 154-58s84 84 162 84 88-96 168-96 78 60 144 60" class="ink-stroke" stroke-width="4" opacity=".85"/>
        <path d="M46 164c76 0 78-58 154-58s84 84 162 84 88-96 168-96 78 60 144 60" class="ink-stroke" stroke-width="4" opacity=".55"/>
        <path d="M46 210c76 0 78-58 154-58s84 84 162 84 88-96 168-96 78 60 144 60" class="ink-stroke" stroke-width="4" opacity=".32"/>
        <path d="M46 256c76 0 78-58 154-58s84 84 162 84 88-96 168-96 78 60 144 60" class="accent-stroke" stroke-width="5"/>
        <path d="M46 302c76 0 78-58 154-58s84 84 162 84 88-96 168-96 78 60 144 60" class="ink-stroke" stroke-width="4" opacity=".45"/>
      </g>
      <circle cx="360" cy="144" r="13" class="accent"/>
      <circle cx="216" cy="120" r="8" class="ink"/>
      <circle cx="512" cy="256" r="9" class="ink"/>
    `;
  }
  return `<div class="cover-art ${categoryClass(category)} ${compact ? 'is-compact' : ''}" aria-hidden="true">
    <svg viewBox="0 0 640 380" role="presentation">${art}</svg>
  </div>`;
}

export function categoryPill(category) {
  return `<span class="pill pill-category ${categoryClass(category)}">${esc(category)}</span>`;
}

export function provenanceBadge(item) {
  if (item.ai) return `<span class="badge badge-ai">${icon('sparkles')} AI-written</span>`;
  if (item.mode === 'digest') return `<span class="badge badge-digest">${icon('refresh')} Auto digest</span>`;
  return `<span class="badge badge-human">${icon('pen')} Editorial</span>`;
}

export function postCard(post, { root = '', compact = false, index = 0, showBadge = true } = {}) {
  const href = `${root}journal/${post.slug}/`;
  if (compact) {
    return `<article class="story-row" data-category="${attr(post.category)}">
      <span class="story-row__index">${String(index + 1).padStart(2, '0')}</span>
      <div class="story-row__body">
        <div class="story-row__meta">${categoryPill(post.category)}${post.ai || post.mode === 'digest' ? provenanceBadge(post) : ''}</div>
        <h3><a href="${href}">${esc(post.title)}</a></h3>
        <p class="story-row__meta-text">${fmtDate(post.date)} · ${post.readMinutes} min read</p>
      </div>
      <a class="story-row__go" href="${href}" aria-label="Read ${attr(post.title)}">${icon('arrow-up-right')}</a>
    </article>`;
  }
  return `<article class="story-card ${categoryClass(post.category)}" data-category="${attr(post.category)}">
    <a class="story-card__art" href="${href}" tabindex="-1" aria-hidden="true">${coverArt(post.category, post.slug)}</a>
    <div class="story-card__body">
      <div class="story-card__meta">${categoryPill(post.category)}${showBadge ? provenanceBadge(post) : ''}</div>
      <h3><a href="${href}">${esc(post.title)}</a></h3>
      <p class="story-card__dek">${esc(post.dek)}</p>
      <div class="story-card__foot">
        <span>${fmtDate(post.date)}</span><span class="dot"></span><span>${post.readMinutes} min read</span>
        <span class="story-card__arrow">${icon('arrow-up-right')}</span>
      </div>
    </div>
  </article>`;
}

export function featuredCard(post, { root = '' } = {}) {
  const href = `${root}journal/${post.slug}/`;
  return `<article class="featured-story ${categoryClass(post.category)}">
    <a class="featured-story__art" href="${href}" tabindex="-1" aria-hidden="true">${coverArt(post.category, post.slug)}</a>
    <div class="featured-story__body">
      <div class="featured-story__meta">${categoryPill(post.category)}${provenanceBadge(post)}<span class="featured-story__flag">${icon('zap')} Featured</span></div>
      <h3><a href="${href}">${esc(post.title)}</a></h3>
      <p class="featured-story__dek">${esc(post.dek)}</p>
      <div class="featured-story__foot">
        <div class="byline"><span class="byline__dot"></span><span>${esc(post.author || 'Data Currents Editors')}</span><span class="dot"></span><span>${fmtDate(post.date)}</span><span class="dot"></span><span>${post.readMinutes} min read</span></div>
        <a class="text-link" href="${href}">Read the story ${icon('arrow-right')}</a>
      </div>
    </div>
  </article>`;
}

export function sectionHead({ eyebrow, title, intro = '', link = '', linkLabel = '', align = 'left', id = '' }) {
  return `<div class="section-head ${align === 'center' ? 'is-center' : ''}">
    <div class="section-head__text">
      <p class="eyebrow"><span class="eyebrow__line"></span>${esc(eyebrow)}</p>
      <h2 ${id ? `id="${attr(id)}"` : ''}>${title}</h2>
      ${intro ? `<p class="section-head__intro">${intro}</p>` : ''}
    </div>
    ${link ? `<a class="text-link section-head__link" href="${link}">${esc(linkLabel || 'View all')} ${icon('arrow-right')}</a>` : ''}
  </div>`;
}

export function tickerStrip(site) {
  const items = [
    'Daily field brief',
    'Live job board',
    'Free six-lesson course',
    'Weekly field notes',
    'Source-linked AI',
  ];
  const row = items.map((item) => `<span class="ticker__item">${esc(item)}</span><span class="ticker__star">✦</span>`).join('');
  return `<div class="ticker" aria-hidden="true"><div class="ticker__track">${row}${row}</div></div>`;
}

const NAV = [
  ['journal/', 'Journal', 'journal'],
  ['brief/', 'Field Brief', 'brief'],
  ['jobs/', 'Jobs', 'jobs'],
  ['course/', 'Course', 'course'],
  ['about/', 'About', 'about'],
];

export function layout({
  site,
  title,
  description,
  root = '',
  current = '',
  body = '',
  bodyClass = '',
  pageClass = '',
  canonical = '',
  head = '',
  scripts = [],
  noindex = false,
  page = '',
  nextHead = '',
}) {
  const fullTitle = title ? `${title} — ${site.name}` : `${site.name} — ${site.tagline}`;
  const desc = description || site.description;
  const canonicalUrl = canonical ? `${site.url}/${canonical.replace(/^\/+/, '')}` : `${site.url}/`;
  const navHtml = NAV.map(([href, label, key]) => `<a class="nav__link ${current === key ? 'is-active' : ''}" href="${root}${href}" ${current === key ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  const mobileNavHtml = NAV.map(([href, label, key]) => `<a class="mobile-nav__link ${current === key ? 'is-active' : ''}" href="${root}${href}"><span>${label}</span>${icon('arrow-up-right')}</a>`).join('');
  const year = new Date().getUTCFullYear();
  const extraScripts = scripts.map((src) => `<script src="${root}${src}" defer></script>`).join('\n  ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${attr(truncate(desc, 200))}">
  <meta name="theme-color" content="#123b33">
  <meta name="color-scheme" content="light">
  <link rel="icon" type="image/svg+xml" href="${root}assets/favicon.svg">
  <link rel="preload" href="${root}assets/fonts/newsreader-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${root}assets/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}assets/css/styles.css">
  <link rel="stylesheet" href="${root}assets/css/pages.css">
  <link rel="stylesheet" href="${root}assets/css/learn.css">
  <link rel="canonical" href="${attr(canonicalUrl)}">
  <link rel="alternate" type="application/rss+xml" title="${attr(site.name)} journal" href="${root}feed.xml">
  <link rel="alternate" type="application/rss+xml" title="${attr(site.name)} jobs" href="${root}jobs.xml">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${attr(site.name)}">
  <meta property="og:title" content="${attr(fullTitle)}">
  <meta property="og:description" content="${attr(truncate(desc, 200))}">
  <meta property="og:url" content="${attr(canonicalUrl)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${attr(fullTitle)}">
  <meta name="twitter:description" content="${attr(truncate(desc, 200))}">
  ${noindex ? '<meta name="robots" content="noindex,nofollow">' : ''}
  ${head}
</head>
<body class="${attr(bodyClass)}" data-root="${attr(root)}" data-page="${attr(page)}" data-repo="${attr(site.repo || `${site.owner}/${site.repoName}`)}" data-owner="${attr(site.owner)}" data-repo-name="${attr(site.repoName)}" data-branch="${attr(site.branch || 'main')}">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header" data-header>
    <div class="container site-header__inner">
      <a class="brand" href="${root}" aria-label="${attr(site.name)} home">
        ${logoMark()}
        <span class="brand__text"><span class="brand__name">${esc(site.name)}</span><span class="brand__sub">Field guide</span></span>
      </a>
      <nav class="nav" aria-label="Primary">${navHtml}</nav>
      <div class="site-header__actions">
        <a class="btn btn--small btn--dark site-header__cta" href="${root}brief/#ask">${icon('sparkles')} Ask the agent</a>
        <button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav" data-nav-toggle>
          <span class="nav-toggle__open">${icon('menu')}</span><span class="nav-toggle__close">${icon('close')}</span>
        </button>
      </div>
    </div>
    <div class="mobile-nav" id="mobile-nav" data-mobile-nav>
      <div class="container mobile-nav__inner">
        <nav aria-label="Mobile">${mobileNavHtml}</nav>
        <a class="btn btn--accent btn--wide" href="${root}brief/#ask">${icon('sparkles')} Ask the Field Agent</a>
        <div class="mobile-nav__small"><a href="${root}studio/">Editor's desk</a><span>·</span><a href="${root}feed.xml">RSS</a><span>·</span><a href="${root}about/">How it works</a></div>
      </div>
    </div>
  </header>
  <main id="main" class="page ${attr(pageClass)}">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="container">
      <div class="footer-top">
        <div class="footer-top__copy">
          <p class="eyebrow eyebrow--light"><span class="eyebrow__line"></span>Stay in the current</p>
          <h2>One useful signal,<br><em>every morning.</em></h2>
          <p class="footer-top__intro">Read the daily brief, scan the board, or start the course. No inbox required — follow along with RSS or watch the repository.</p>
          <div class="footer-top__actions">
            <a class="btn btn--accent" href="${root}feed.xml">${icon('rss')} Journal RSS</a>
            <a class="btn btn--ghost-light" href="https://github.com/${attr(site.repo || `${site.owner}/${site.repoName}`)}" target="_blank" rel="noopener">${icon('github')} View on GitHub</a>
          </div>
        </div>
        <div class="footer-top__art" aria-hidden="true">
          <svg viewBox="0 0 420 260" fill="none">
            <path d="M8 88c64 0 68-48 132-48s70 68 136 68 72-78 136-78" stroke="#9fd8c4" stroke-width="2.5" opacity=".55"/>
            <path d="M8 130c64 0 68-48 132-48s70 68 136 68 72-78 136-78" stroke="#f4f0e6" stroke-width="2.5" opacity=".3"/>
            <path d="M8 172c64 0 68-48 132-48s70 68 136 68 72-78 136-78" stroke="#d8f06a" stroke-width="3"/>
            <path d="M8 214c64 0 68-48 132-48s70 68 136 68 72-78 136-78" stroke="#9fd8c4" stroke-width="2.5" opacity=".45"/>
            <circle cx="276" cy="114" r="11" fill="#f26b4a" stroke="#123b33" stroke-width="4"/>
            <circle cx="140" cy="40" r="5" fill="#d8f06a"/>
            <circle cx="392" cy="192" r="6" fill="#f4f0e6"/>
          </svg>
        </div>
      </div>
      <div class="footer-grid">
        <div class="footer-col footer-col--brand">
          <a class="brand brand--footer" href="${root}">${logoMark()}<span class="brand__text"><span class="brand__name">${esc(site.name)}</span><span class="brand__sub">Field guide</span></span></a>
          <p>${esc(site.description)}</p>
        </div>
        <div class="footer-col">
          <h3>Explore</h3>
          ${NAV.map(([href, label]) => `<a href="${root}${href}">${label}</a>`).join('')}
        </div>
        <div class="footer-col">
          <h3>How it works</h3>
          <a href="${root}about/">Editorial standards</a>
          <a href="${root}studio/">Editor's desk</a>
          <a href="${root}feed.xml">Journal RSS</a>
          <a href="${root}jobs.xml">Jobs RSS</a>
          <a href="https://github.com/${attr(site.repo || `${site.owner}/${site.repoName}`)}" target="_blank" rel="noopener">Source on GitHub</a>
        </div>
        <div class="footer-col footer-col--sources">
          <h3>Job feed credits</h3>
          ${(site.jobSources || []).slice(0, 4).map((source) => `<a href="${attr(source.url)}" target="_blank" rel="noopener">${esc(source.name)}</a>`).join('')}
          <a href="${root}jobs/#sources">All sources & terms ${icon('arrow-up-right')}</a>
        </div>
      </div>
      <div class="footer-bottom">
        <p>© ${year} ${esc(site.name)}. Built with GitHub Pages.</p>
        <p>AI-assisted where labelled · Current events linked to sources · No fabricated numbers.</p>
      </div>
    </div>
  </footer>
  <script src="${root}assets/js/app.js" defer></script>
  ${extraScripts}
</body>
</html>`;
}
