import { XMLParser } from 'fast-xml-parser';
import {
  asArray,
  decodeEntities,
  stripHtml,
  truncate,
  isHttpUrl,
  todayISO,
} from './config.mjs';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  parseTagValue: false,
  processEntities: true,
});

const UA = 'DataCurrents/1.0 (+https://github.com/dhangrad9836/data-currents; source-linked research agent)';

export const FEEDS = [
  { id: 'startdataengineering', name: 'Start Data Engineering', url: 'https://www.startdataengineering.com/index.xml', topic: 'Engineering' },
  { id: 'roundup', name: 'Analytics Engineering Roundup', url: 'https://roundup.getdbt.com/feed', topic: 'Analytics' },
  { id: 'seattledataguy', name: 'Seattle Data Guy', url: 'https://seattledataguy.substack.com/feed', topic: 'Career' },
  { id: 'dataengineerhub', name: 'DataEngineer Hub', url: 'https://dataengineerhub.blog/rss.xml', topic: 'Engineering' },
  { id: 'datastacksignals', name: 'DataStackSignals', url: 'https://datastacksignals.com/rss.xml', topic: 'Industry' },
  { id: 'dataengineeringweekly', name: 'Data Engineering Weekly', url: 'https://dataengineeringweekly.com/feed', topic: 'Industry' },
];

export const SKILLS = [
  ['Python', /(?<![a-z])python(?![a-z])/i],
  ['SQL', /(?<![a-z])sql(?![a-z])/i],
  ['Spark', /(?<![a-z])spark(?![a-z])/i],
  ['Airflow', /(?<![a-z])airflow(?![a-z])/i],
  ['dbt', /(?<![a-z])dbt(?![a-z])/i],
  ['Snowflake', /(?<![a-z])snowflake(?![a-z])/i],
  ['Databricks', /(?<![a-z])databricks(?![a-z])/i],
  ['AWS', /(?<![a-z])aws(?![a-z])|amazon web services/i],
  ['Azure', /(?<![a-z])azure(?![a-z])/i],
  ['GCP', /(?<![a-z])gcp(?![a-z])|google cloud/i],
  ['Kafka', /(?<![a-z])kafka(?![a-z])/i],
  ['Flink', /(?<![a-z])flink(?![a-z])/i],
  ['Kubernetes', /(?<![a-z])kubernetes|(?<![a-z])k8s(?![a-z])/i],
  ['Docker', /(?<![a-z])docker(?![a-z])/i],
  ['Terraform', /(?<![a-z])terraform(?![a-z])/i],
  ['PostgreSQL', /postgres(?:ql)?/i],
  ['Java', /(?<![a-z])java(?![a-z])/i],
  ['Scala', /(?<![a-z])scala(?![a-z])/i],
  ['Go', /(?<![a-z])golang(?![a-z])|(?<![a-z])go(?![a-z])\s*(?:,|\/|and|developer|engineer|programming)/i],
  ['Data Modeling', /data model(?:ing|s)?|dimensional model/i],
  ['Data Quality', /data quality|data testing|data observability/i],
  ['Airbyte', /(?<![a-z])airbyte(?![a-z])/i],
  ['Fivetran', /(?<![a-z])fivetran(?![a-z])/i],
  ['BigQuery', /(?<![a-z])bigquery(?![a-z])/i],
  ['Redshift', /(?<![a-z])redshift(?![a-z])/i],
  ['Iceberg', /(?<![a-z])iceberg(?![a-z])/i],
  ['Delta Lake', /delta lake/i],
  ['Dagster', /(?<![a-z])dagster(?![a-z])/i],
  ['Prefect', /(?<![a-z])prefect(?![a-z])/i],
  ['CI/CD', /ci\/cd|continuous integration/i],
  ['LLM', /(?<![a-z])llm(?:s)?(?![a-z])|large language model|generative ai/i],
];

export function extractSkills(text) {
  const haystack = String(text ?? '').slice(0, 12_000);
  return SKILLS.filter(([, pattern]) => pattern.test(haystack)).map(([name]) => name);
}

function cleanUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw || !isHttpUrl(raw)) return '';
  try {
    const url = new URL(raw);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach((key) => url.searchParams.delete(key));
    return url.toString();
  } catch {
    return '';
  }
}

function textOf(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return decodeEntities(String(value));
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(' ');
  if (typeof value === 'object') {
    return textOf(value['#text'] ?? value.__cdata ?? value._ ?? '');
  }
  return '';
}

function parseDate(value) {
  const raw = textOf(value).trim();
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function fetchText(url, timeout = 22_000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, application/json, text/xml, */*' },
    signal: AbortSignal.timeout(timeout),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function firstLink(entry) {
  const links = asArray(entry?.link);
  for (const link of links) {
    if (typeof link === 'string') return link;
    if (link && typeof link === 'object') {
      const href = link['@_href'] || link['@_url'];
      if (href) return href;
    }
  }
  return textOf(entry?.id) || textOf(entry?.guid) || '';
}

function parseFeedXml(xml, feed) {
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel || doc?.feed || doc?.['rdf:RDF'];
  const entries = asArray(channel?.item || channel?.entry);
  const items = [];
  for (const entry of entries) {
    let title = stripHtml(textOf(entry?.title));
    let url = cleanUrl(firstLink(entry));
    if (!title || title.length < 12 || !url) continue;
    const sourceNode = entry?.source;
    const publisher = stripHtml(textOf(sourceNode));
    if (publisher) {
      const suffix = ` - ${publisher}`;
      if (title.endsWith(suffix)) title = title.slice(0, -suffix.length).trim();
    }
    const summaryRaw = entry?.description ?? entry?.summary ?? entry?.content ?? entry?.['content:encoded'] ?? entry?.['media:description'] ?? '';
    const summary = truncate(stripHtml(textOf(summaryRaw)), 240);
    const published = parseDate(entry?.pubDate ?? entry?.published ?? entry?.updated ?? entry?.['dc:date']);
    items.push({
      title,
      url,
      source: publisher || feed.name,
      sourceId: feed.id,
      topic: feed.topic || 'News',
      publishedAt: published,
      snippet: summary,
      via: publisher ? feed.name : null,
    });
  }
  return items;
}

function googleNewsFeed(query, forBrief) {
  const q = forBrief
    ? `("data engineering" OR "data engineer" OR "analytics engineering" OR "dbt" OR "Apache Spark" OR "Apache Airflow" OR "Snowflake" OR "Databricks" OR "data pipeline") when:10d`
    : `(query) ("data engineering" OR "data engineer" OR "analytics engineering" OR "data platform") when:21d`.replace('(query)', `(${query})`);
  return {
    id: 'googlenews',
    name: 'Google News',
    topic: 'News',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`,
  };
}

async function fetchRssFeed(feed) {
  const xml = await fetchText(feed.url);
  return parseFeedXml(xml, feed);
}

async function fetchHackerNews(query, forBrief) {
  const endpoint = forBrief ? 'search_by_date' : 'search';
  const url = `https://hn.algolia.com/api/v1/${endpoint}?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=10`;
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(22_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.hits || [])
    .filter((hit) => hit.title && hit.title.length > 12)
    .filter((hit) => {
      if (!forBrief) return true;
      const onTopic = /\b(data|sql|database|pipeline|pipelines|warehouse|lakehouse|etl|elt|dbt|spark|airflow|kafka|analytics|streaming|orchestration|snowflake|databricks|bigquery|postgres|duckdb|parquet|vector|llm)\b/i.test(hit.title);
      const signal = (hit.points ?? 0) + (hit.num_comments ?? 0) >= 5;
      return onTopic && signal;
    })
    .map((hit) => ({
      title: String(hit.title),
      url: cleanUrl(hit.url) || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      source: 'Hacker News',
      sourceId: 'hackernews',
      topic: 'Community',
      publishedAt: hit.created_at || null,
      snippet: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments on Hacker News`,
    }));
}

const DATA_TOPIC = /\b(data engineer(?:ing)?|analytics engineer(?:ing)?|data platform|data pipeline|data warehouse|data lake(?:house)?|lakehouse|etl|elt|dbt|apache spark|spark|apache airflow|airflow|kafka|flink|databricks|snowflake|bigquery|redshift|iceberg|delta lake|data quality|data modeling|data architecture|streaming data|data ops|sql|python|duckdb|dagster|prefect|airbyte|fivetran|data science|data analyst|data skills?|data careers?|data jobs?)\b/i;

const QUESTION_STOP = new Set((
  'a an the and or but nor for so yet with without from into onto about above after before between through during over under again further then once here there when where why how what which who whom whose this that these those am is are was were be been being have has had do does did doing can could should would will shall may might must ' +
  'i me my we our you your they them their it its he she his her not no yes just very too also only than as at by in on of to up out off ' +
  'right now currently current latest new best top good great really actually much many more most some any all both each few other such own same ' +
  'data engineer engineering role roles job jobs skill skills matter matters need needs want wants learn learning worth first get gets make makes work works working'
).split(/\s+/));

function queryTerms(query) {
  const words = String(query || '').toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
  return [...new Set(words.filter((word) => !QUESTION_STOP.has(word)))].slice(0, 12);
}

// Reader questions get only on-topic results: a data-field term in the title or summary,
// or at least two distinct question terms in the title. This keeps local-news filler out.
function itemIsRelevant(item, terms) {
  const title = String(item.title || '');
  const snippet = String(item.snippet || '');
  if (DATA_TOPIC.test(title) || DATA_TOPIC.test(snippet)) return true;
  if (!terms.length) return false;
  const titleText = title.toLowerCase();
  const snippetText = snippet.toLowerCase();
  const titleHits = terms.filter((term) => titleText.includes(term)).length;
  if (titleHits >= 2) return true;
  const snippetHits = terms.filter((term) => snippetText.includes(term)).length;
  return titleHits >= 1 && snippetHits >= 2;
}

function dedupeAndSelect(items, limit, perSource = 3, maxAgeDays = 45) {
  const now = Date.now();
  const seen = new Set();
  const fresh = [];
  for (const item of items) {
    if (!item || !item.title || !item.url) continue;
    const key = item.url.replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (item.publishedAt) {
      const age = now - new Date(item.publishedAt).getTime();
      if (age > maxAgeDays * 86_400_000 || age < -2 * 86_400_000) continue;
    }
    fresh.push(item);
  }
  fresh.sort((a, b) => {
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });
  const counts = new Map();
  const selected = [];
  for (const item of fresh) {
    const count = counts.get(item.sourceId) || 0;
    if (count >= perSource) continue;
    counts.set(item.sourceId, count + 1);
    selected.push(item);
    if (selected.length >= limit) break;
  }
  return selected;
}

/**
 * Search trusted public sources for a brief or a reader question.
 * No AI is required for this step: it returns live, cited source items.
 */
export async function collectResearch({ query = '', forBrief = true, limit = 24, perSource = 3 } = {}) {
  const gnews = googleNewsFeed(query || 'data engineering', forBrief);
  const rssFeeds = forBrief ? [...FEEDS, gnews] : [gnews];
  const tasks = rssFeeds.map(async (feed) => {
    try {
      return { feed: feed.id, items: await fetchRssFeed(feed) };
    } catch (error) {
      return { feed: feed.id, items: [], error: String(error.message || error) };
    }
  });
  const hnTask = fetchHackerNews(forBrief ? 'data engineering' : query || 'data engineering', forBrief)
    .then((items) => ({ feed: 'hackernews', items }))
    .catch((error) => ({ feed: 'hackernews', items: [], error: String(error.message || error) }));

  const results = await Promise.all([...tasks, hnTask]);
  let items = [];
  const errors = [];
  for (const result of results) {
    if (result.error) errors.push(`${result.feed}: ${result.error}`);
    items.push(...result.items);
  }
  if (!forBrief) {
    const terms = queryTerms(query);
    items = items.filter((item) => itemIsRelevant(item, terms));
  }

  const selected = dedupeAndSelect(items, limit, perSource, forBrief ? 35 : 60);
  return {
    fetchedAt: new Date().toISOString(),
    scanned: results.length,
    rawCount: items.length,
    errors,
    items: selected.map((item, index) => ({ ...item, ref: index + 1 })),
  };
}

export function pickDigestItems(items, limit = 5) {
  const preferred = items.filter((item) => item.sourceId !== 'googlenews');
  const fromNews = items.filter((item) => item.sourceId === 'googlenews' && /\b(data engineer(?:ing)?|analytics engineer(?:ing)?|data pipeline|data platform|data warehouse|data lakehouse|lakehouse|apache spark|apache airflow|airflow|dbt|databricks|snowflake (?:inc|cloud|data|warehouse)|data ops|data quality|streaming data|etl|elt)\b/i.test(item.title));
  const pool = [...preferred, ...fromNews];
  const selected = [];
  const usedSources = new Set();
  for (const pass of [0, 1]) {
    for (const item of pool) {
      if (selected.length >= limit) return selected;
      if (pass === 0 && usedSources.has(item.sourceId)) continue;
      if (selected.includes(item)) continue;
      selected.push(item);
      usedSources.add(item.sourceId);
    }
  }
  return selected;
}

export function sourceDateLabel(iso) {
  if (!iso) return 'Undated';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Undated';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function researchContext(items, maxItems = 18) {
  return items.slice(0, maxItems).map((item, index) => {
    const date = item.publishedAt ? item.publishedAt.slice(0, 10) : 'undated';
    const via = item.via ? ` via ${item.via}` : '';
    const snippet = item.snippet ? `\n   Summary: ${truncate(item.snippet, 220)}` : '';
    return `[${index + 1}] ${item.title}\n   Source: ${item.source}${via} · ${date}\n   URL: ${item.url}${snippet}`;
  }).join('\n\n');
}

export function jobMarket(jobsData) {
  const jobs = Array.isArray(jobsData?.jobs) ? jobsData.jobs : [];
  const generatedAt = jobsData?.generatedAt || new Date().toISOString();
  const genMs = new Date(generatedAt).getTime();
  const newCutoff = genMs - 86_400_000;
  const fresh = jobs.filter((job) => new Date(job.firstSeen || job.postedAt || 0).getTime() >= newCutoff);
  const remote = jobs.filter((job) => job.remote).length;
  const skillCounts = jobsData?.meta?.skills?.length ? jobsData.meta.skills : countSkills(jobs);
  const familyCounts = {};
  for (const job of jobs) familyCounts[job.family || 'Data Engineering'] = (familyCounts[job.family || 'Data Engineering'] || 0) + 1;
  const topFamily = Object.entries(familyCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Data Engineering';
  return {
    generatedAt,
    total: jobs.length,
    newCount: fresh.length,
    remoteShare: jobs.length ? Math.round((remote / jobs.length) * 100) : 0,
    skills: skillCounts.slice(0, 8),
    families: familyCounts,
    topFamily,
    sourcesWithJobs: new Set(jobs.map((job) => job.sourceName)).size,
  };
}

export function countSkills(jobs) {
  const counts = new Map();
  for (const job of jobs) {
    for (const skill of job.skills || []) counts.set(skill, (counts.get(skill) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

export function findRelevantJobs(question, jobsData, limit = 4) {
  const jobs = Array.isArray(jobsData?.jobs) ? jobsData.jobs : [];
  const words = String(question || '').toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
  const stop = new Set(['the', 'and', 'for', 'with', 'how', 'what', 'are', 'from', 'into', 'data', 'engineer', 'engineering', 'jobs', 'job', 'role', 'roles', 'should', 'can', 'you', 'your', 'about']);
  const terms = [...new Set(words.filter((word) => !stop.has(word)))];
  if (!jobs.length) return [];
  const ranked = jobs.map((job) => {
    const hay = `${job.title} ${job.company} ${(job.skills || []).join(' ')} ${job.level || ''} ${job.family || ''}`.toLowerCase();
    const score = terms.reduce((sum, term) => sum + (hay.includes(term) ? 1 : 0), 0);
    return { job, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || new Date(b.job.postedAt || 0) - new Date(a.job.postedAt || 0));
  return ranked.slice(0, limit).map((entry) => entry.job);
}

export { todayISO };
