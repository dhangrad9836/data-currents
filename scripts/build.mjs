import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import {
  ROOT,
  PATHS,
  readSite,
  slugify,
  truncate,
  readingMinutes,
  todayISO,
  escapeXml,
  rfc822,
  isHttpUrl,
  decodeEntities,
} from '../lib/config.mjs';
import {
  esc,
  attr,
  fmtDate,
  layout,
  provenanceBadge,
} from '../lib/ui.mjs';
import * as pages from '../lib/pages.mjs';

const ALLOWED_TAGS = [
  'a', 'p', 'h2', 'h3', 'h4', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'hr', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'img', 'figure', 'figcaption', 'details', 'summary', 'span', 'sup', 'sub',
];

function dateString(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value ?? '');
  const match = text.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : todayISO();
}

function renderMarkdown(markdown, { withToc = false } = {}) {
  let html = marked.parse(String(markdown || ''), { gfm: true, breaks: false });
  const toc = [];
  const used = new Map();
  html = html.replace(/<h([234])>([\s\S]*?)<\/h\1>/g, (match, level, inner) => {
    const plain = decodeEntities(inner.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    let id = slugify(plain).slice(0, 64) || `section-${toc.length + 1}`;
    const count = used.get(id) || 0;
    used.set(id, count + 1);
    if (count) id = `${id}-${count + 1}`;
    if (withToc && level === '2') toc.push({ id, text: plain });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  const clean = sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'loading'],
      h2: ['id'],
      h3: ['id'],
      h4: ['id'],
      th: ['align', 'colspan', 'rowspan'],
      td: ['align', 'colspan', 'rowspan'],
      code: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: (tagName, attribs) => {
        const hrefValue = String(attribs.href || '');
        if (/^https?:\/\//i.test(hrefValue)) {
          return { tagName, attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } };
        }
        return { tagName, attribs };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
  });
  return { html: clean, toc };
}

async function loadPosts() {
  let files = [];
  try {
    files = (await fs.readdir(PATHS.posts)).filter((name) => name.endsWith('.md'));
  } catch {
    files = [];
  }
  const posts = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(PATHS.posts, file), 'utf8');
    const parsed = matter(raw);
    const data = parsed.data || {};
    if (data.draft === true) continue;
    const slug = file.replace(/\.md$/i, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const category = String(data.category || 'Field Notes');
    const { html, toc } = renderMarkdown(parsed.content, { withToc: true });
    const sources = (Array.isArray(data.sources) ? data.sources : [])
      .filter((source) => source && isHttpUrl(source.url))
      .map((source) => ({ title: String(source.title || source.url), url: String(source.url), source: source.source ? String(source.source) : '' }));
    posts.push({
      ...data,
      slug,
      title: String(data.title || 'Untitled note'),
      dek: String(data.dek || truncate(parsed.content.replace(/[#>*_`\-\[\]]/g, ''), 170)),
      date: dateString(data.date),
      category,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      author: String(data.author || 'Data Currents Editors'),
      ai: Boolean(data.ai),
      mode: String(data.mode || (data.ai ? 'ai' : 'editorial')),
      featured: Boolean(data.featured),
      sources,
      html,
      toc,
      readMinutes: readingMinutes(parsed.content),
      body: parsed.content,
    });
  }
  posts.sort((a, b) => new Date(`${b.date}T00:00:00Z`) - new Date(`${a.date}T00:00:00Z`) || a.title.localeCompare(b.title));
  return posts;
}

async function loadCourse() {
  let files = [];
  try {
    files = (await fs.readdir(PATHS.course)).filter((name) => name.endsWith('.md'));
  } catch {
    files = [];
  }
  const lessons = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(PATHS.course, file), 'utf8');
    const parsed = matter(raw);
    const data = parsed.data || {};
    const slug = String(data.slug || file.replace(/\.md$/i, '').replace(/^\d+-/, ''));
    const quiz = (Array.isArray(data.quiz) ? data.quiz : []).map((question) => ({
      question: String(question.question || ''),
      options: (Array.isArray(question.options) ? question.options : []).map(String),
      answer: Number(question.answer),
      explanation: String(question.explanation || ''),
    })).filter((question) => question.question && question.options.length >= 2);
    lessons.push({
      ...data,
      slug,
      number: Number(data.number) || lessons.length + 1,
      title: String(data.title || 'Untitled lesson'),
      summary: String(data.summary || ''),
      week: Number(data.week) || 1,
      minutes: Number(data.minutes) || 20,
      quiz,
      html: renderMarkdown(parsed.content).html,
    });
  }
  lessons.sort((a, b) => a.number - b.number);
  const totalMinutes = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
  return { lessons, totalMinutes };
}

async function loadBriefs() {
  let files = [];
  try {
    files = (await fs.readdir(PATHS.briefs)).filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name));
  } catch {
    files = [];
  }
  const briefs = [];
  for (const file of files) {
    try {
      const brief = JSON.parse(await fs.readFile(path.join(PATHS.briefs, file), 'utf8'));
      if (!brief || !Array.isArray(brief.currents) || !brief.date) continue;
      if (!Array.isArray(brief.sources)) brief.sources = [];
      briefs.push({
        ...brief,
        mode: brief.mode === 'ai' ? 'ai' : 'digest',
        currents: brief.currents.map((current) => ({
          ...current,
          sourceIds: Array.isArray(current.sourceIds) ? current.sourceIds : [],
        })),
      });
    } catch (error) {
      console.warn(`[build] skipped brief ${file}: ${error.message}`);
    }
  }
  briefs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return briefs;
}

async function loadJobs(site) {
  let raw;
  try {
    raw = JSON.parse(await fs.readFile(PATHS.jobs, 'utf8'));
  } catch {
    raw = { generatedAt: new Date().toISOString(), meta: { total: 0, sources: [], skills: [] }, jobs: [] };
  }
  const meta = raw.meta || {};
  const sourceList = (meta.sources?.length ? meta.sources : site.jobSources || []);
  const sourceMap = new Map(sourceList.map((source) => [source.id, source]));
  const jobs = (raw.jobs || []).map((job) => {
    const source = sourceMap.get(job.source) || {};
    return { ...job, sourceName: source.name || job.source || 'Source', sourceUrl: source.url || '#' };
  });
  return { ...raw, meta: { ...meta, sources: sourceList }, jobs };
}

function rssFeed(site, posts) {
  const items = posts.slice(0, 30).map((post) => {
    const link = `${site.url}/journal/${post.slug}/`;
    const content = post.html.replace(/\]\]>/g, ']]]]><![CDATA[>');
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${rfc822(`${post.date}T12:00:00Z`)}</pubDate>
      <dc:creator>${escapeXml(post.author)}</dc:creator>
      <category>${escapeXml(post.category)}</category>
      <description>${escapeXml(post.dek)}</description>
      <content:encoded><![CDATA[${content}]]></content:encoded>
    </item>`;
  }).join('\n');
  const last = posts[0] ? rfc822(`${posts[0].date}T12:00:00Z`) : rfc822();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(site.name)} — Journal</title>
    <link>${escapeXml(`${site.url}/journal/`)}</link>
    <atom:link href="${escapeXml(`${site.url}/feed.xml`)}" rel="self" type="application/rss+xml"/>
    <description>${escapeXml(site.description)}</description>
    <language>en</language>
    <lastBuildDate>${last}</lastBuildDate>
    <image>
      <url>${escapeXml(`${site.url}/assets/favicon.svg`)}</url>
      <title>${escapeXml(site.name)}</title>
      <link>${escapeXml(site.url)}</link>
    </image>
${items}
  </channel>
</rss>
`;
}

function jobsFeed(site, jobsData) {
  const items = (jobsData.jobs || []).slice(0, 40).map((job) => `    <item>
      <title>${escapeXml(`${job.title} — ${job.company}`)}</title>
      <link>${escapeXml(job.url)}</link>
      <guid isPermaLink="false">${escapeXml(job.id)}</guid>
      <pubDate>${rfc822(job.postedAt || job.firstSeen || jobsData.generatedAt)}</pubDate>
      <category>${escapeXml(job.family || 'Data Engineering')}</category>
      <description>${escapeXml(`${job.company} · ${job.location} · ${job.remote ? 'Remote' : 'On-site or hybrid'}${job.salary ? ` · ${job.salary}` : ''}. Source: ${job.sourceName}. Added to the board: ${job.firstSeen || 'unknown'}.`)}</description>
      <source url="${escapeXml(`${site.url}/jobs.xml`)}">${escapeXml(site.name)} Job Board</source>
    </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.name)} — Data Engineering Jobs</title>
    <link>${escapeXml(`${site.url}/jobs/`)}</link>
    <atom:link href="${escapeXml(`${site.url}/jobs.xml`)}" rel="self" type="application/rss+xml"/>
    <description>Data engineering and adjacent roles, refreshed daily. Listings link to their original sources.</description>
    <language>en</language>
    <lastBuildDate>${rfc822(jobsData.generatedAt)}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

function sitemap(site, routes) {
  const urls = routes.map((route) => `  <url><loc>${escapeXml(`${site.url}/${route.loc}`.replace(/([^/])$/, '$1/'))}</loc>${route.lastmod ? `<lastmod>${escapeXml(route.lastmod)}</lastmod>` : ''}</url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

async function copyStatic() {
  await fs.rm(PATHS.dist, { recursive: true, force: true });
  await fs.mkdir(PATHS.dist, { recursive: true });
  await fs.cp(PATHS.public, PATHS.dist, { recursive: true });
  const fonts = [
    ['newsreader', 'newsreader-latin-wght-normal.woff2'],
    ['newsreader', 'newsreader-latin-wght-italic.woff2'],
    ['manrope', 'manrope-latin-wght-normal.woff2'],
    ['jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2'],
  ];
  const fontDir = path.join(PATHS.dist, 'assets', 'fonts');
  await fs.mkdir(fontDir, { recursive: true });
  for (const [pkg, file] of fonts) {
    const source = path.join(ROOT, 'node_modules', '@fontsource-variable', pkg, 'files', file);
    try {
      await fs.copyFile(source, path.join(fontDir, file));
    } catch (error) {
      console.warn(`[build] font missing: ${pkg}/${file} (${error.code})`);
    }
  }
}

async function write(rel, content) {
  const target = path.join(PATHS.dist, rel);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content);
}

async function main() {
  const site = await readSite();
  const [posts, course, briefs, jobsData] = await Promise.all([
    loadPosts(), loadCourse(), loadBriefs(), readSite().then(loadJobs),
  ]);
  const latestBrief = briefs[0] || null;
  const basePath = new URL(site.url).pathname.replace(/\/+$/, '');
  const routes = [];

  await copyStatic();

  const page = (opts) => layout({ site, ...opts });

  // Home
  await write('index.html', page({
    title: '',
    description: site.description,
    root: '',
    current: '',
    page: 'home',
    canonical: '',
    body: pages.homePage({ site, posts, course, brief: latestBrief, jobsData }),
  }));
  routes.push({ loc: '', lastmod: todayISO() });

  // Journal index
  await write('journal/index.html', page({
    title: 'The Journal',
    description: 'Practical data engineering essays: pipelines, modeling, careers, and where AI helps. Editorial work and agent-written notes are clearly labelled.',
    root: '../',
    current: 'journal',
    page: 'journal',
    canonical: 'journal/',
    scripts: ['assets/js/journal.js'],
    body: pages.journalPage({ posts }),
  }));
  routes.push({ loc: 'journal', lastmod: posts[0]?.date });

  // Posts
  for (const post of posts) {
    await write(`journal/${post.slug}/index.html`, page({
      title: post.title,
      description: post.dek,
      root: '../../',
      current: 'journal',
      page: 'post',
      bodyClass: 'is-post-page',
      canonical: `journal/${post.slug}/`,
      head: `<meta property="article:published_time" content="${attr(post.date)}"><meta property="article:section" content="${attr(post.category)}"><meta name="author" content="${attr(post.author)}">`,
      body: pages.postPage({ post, posts }),
    }));
    routes.push({ loc: `journal/${post.slug}`, lastmod: post.date });
  }

  // Brief, dated editions, archive
  if (latestBrief) {
    await write('brief/index.html', page({
      title: 'The Field Brief',
      description: 'A daily, source-linked read on data engineering trends, hiring signals, and one career move to try.',
      root: '../',
      current: 'brief',
      page: 'brief',
      canonical: 'brief/',
      scripts: ['assets/js/brief.js'],
      body: pages.briefPage({ brief: latestBrief, briefs, jobsData }),
    }));
    for (const brief of briefs) {
      await write(`brief/${brief.date}/index.html`, page({
        title: brief.mode === 'ai' ? brief.title : `Field Brief · ${fmtDate(brief.date)}`,
        description: truncate(brief.shortRead, 180),
        root: '../../',
        current: 'brief',
        page: 'brief',
        canonical: `brief/${brief.date}/`,
        scripts: ['assets/js/brief.js'],
        body: pages.briefPage({ brief, briefs, jobsData }),
      }));
      routes.push({ loc: `brief/${brief.date}`, lastmod: brief.date });
    }
    await write('brief/archive/index.html', page({
      title: 'Field Brief archive',
      description: 'Every edition of the Data Currents Field Brief, newest first.',
      root: '../../',
      current: 'brief',
      page: 'brief-archive',
      canonical: 'brief/archive/',
      body: pages.briefArchivePage({ briefs }),
    }));
    routes.push({ loc: 'brief', lastmod: latestBrief.date });
    routes.push({ loc: 'brief/archive', lastmod: latestBrief.date });
  }

  // Jobs
  await write('jobs/index.html', page({
    title: 'The Board — data engineering jobs',
    description: 'Data engineering, analytics engineering, and platform roles refreshed daily from public job feeds. Deduped, credited, and linked to the source.',
    root: '../',
    current: 'jobs',
    page: 'jobs',
    canonical: 'jobs/',
    scripts: ['assets/js/jobs.js'],
    body: pages.jobsPage({ site, jobsData }),
  }));
  routes.push({ loc: 'jobs', lastmod: (jobsData.generatedAt || todayISO()).slice(0, 10) });

  // Course and lessons
  await write('course/index.html', page({
    title: 'The First Pipeline — free data engineering mini course',
    description: 'A free six-lesson mini course for aspiring data engineers. Build, test, and present one small pipeline. No signup.',
    root: '../',
    current: 'course',
    page: 'course',
    canonical: 'course/',
    scripts: ['assets/js/course.js'],
    body: pages.coursePage({ site, course }),
  }));
  routes.push({ loc: 'course', lastmod: todayISO() });
  course.lessons.forEach((lesson, index) => {
    routes.push({ loc: `course/${lesson.slug}`, lastmod: todayISO() });
    return lesson;
  });
  for (const [index, lesson] of course.lessons.entries()) {
    await write(`course/${lesson.slug}/index.html`, page({
      title: `${lesson.title} — The First Pipeline, lesson ${lesson.number}`,
      description: lesson.summary,
      root: '../../',
      current: 'course',
      page: 'lesson',
      bodyClass: 'is-lesson-page',
      canonical: `course/${lesson.slug}/`,
      scripts: ['assets/js/course.js'],
      body: pages.lessonPage({ lesson, lessons: course.lessons, index }),
    }));
  }

  // About
  await write('about/index.html', page({
    title: 'About & editorial standards',
    description: 'How Data Currents uses live sources, free AI, a daily job board, and an open publishing process — and the standards behind it.',
    root: '../',
    current: 'about',
    page: 'about',
    canonical: 'about/',
    body: pages.aboutPage({ site, posts, jobsData, course }),
  }));
  routes.push({ loc: 'about', lastmod: todayISO() });

  // Owner studio (not indexed)
  await write('studio/index.html', page({
    title: "Editor's desk",
    description: 'Owner-only publishing desk for Data Currents.',
    root: '../',
    current: '',
    page: 'studio',
    noindex: true,
    canonical: 'studio/',
    scripts: ['assets/js/studio.js'],
    body: pages.studioPage({ site }),
  }));

  // 404
  const notFoundRoot = `${basePath}/`;
  await write('404.html', page({
    title: 'Page not found',
    description: 'The page you wanted is not here.',
    root: notFoundRoot,
    current: '',
    page: '404',
    noindex: true,
    canonical: '404.html',
    body: pages.notFoundPage(),
  }));

  // Feeds and metadata
  await write('feed.xml', rssFeed(site, posts));
  await write('jobs.xml', jobsFeed(site, jobsData));
  await write('sitemap.xml', sitemap(site, routes));
  await write('robots.txt', `User-agent: *\nAllow: /\nDisallow: ${basePath}/studio/\n\nSitemap: ${site.url}/sitemap.xml\n`);
  await write('.nojekyll', '');

  console.log(`[build] ${routes.length} pages in sitemap · ${posts.length} posts · ${course.lessons.length} lessons · ${briefs.length} brief(s) · ${jobsData.jobs.length} jobs`);
  console.log(`[build] output: ${PATHS.dist}`);
}

main().catch((error) => {
  console.error('[build] failed:', error);
  process.exitCode = 1;
});
