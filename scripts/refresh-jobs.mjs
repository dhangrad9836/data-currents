/**
 * Daily job refresh.
 * Pulls public feeds (no keys), keeps roles that are actually data engineering
 * or closely adjacent, dedupes them, remembers first-seen dates, and writes
 * public/data/jobs.json. Attribution rules are documented in content/site.json.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import {
  PATHS,
  asArray,
  stripHtml,
  truncate,
  isHttpUrl,
  readSite,
  todayISO,
} from '../lib/config.mjs';
import { extractSkills, countSkills } from '../lib/research.mjs';

const UA = 'DataCurrents/1.0 (+https://github.com/dhangrad9836/data-currents; job feed reader)';
const MAX_AGE_DAYS = 30;
const MAX_JOBS = 320;
const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', trimValues: true });

const ROLE_RE = /\b(data engineer(?:ing)?|analytics engineer|data platform|data architect|data infrastructure|data warehouse|etl (?:developer|engineer|consultant|specialist)|elt developer|big data (?:engineer|developer|architect)|dataops|data ops|data operations engineer|database reliability|data reliability|bi engineer|business intelligence engineer|data modeler|streaming (?:data )?engineer|data integration (?:developer|engineer|lead|specialist)|data developer|snowflake (?:developer|engineer|architect)|databricks (?:developer|engineer|architect)|informatica (?:developer|consultant)|data pipeline engineer|(?:software|backend|platform|cloud|infrastructure) engineer[, /-]+(?:data|analytics|data platform)|data[, /-]+(?:software|platform|backend) engineer)\b/i;
const REJECT_RE = /\b(data cent(?:er|re)|data entry|data annotat|data analyst|data scien|data governance|data privacy|data steward|master data|salesforce|sap)\b/i;
const CORE_RE = /\b(data engineer|analytics engineer|data platform|data architect|etl|data warehouse|big data|dataops|data ops|database reliability|data modeler|bi engineer|business intelligence engineer|data integration|snowflake|databricks|informatica)\b/i;

function hash(value) {
  return crypto.createHash('sha1').update(value).digest('hex').slice(0, 16);
}

function normalizeSpace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function keyPart(value) {
  return normalizeSpace(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function isDataRole(title, extra = '') {
  const t = normalizeSpace(title);
  if (t.length < 4) return false;
  if (!ROLE_RE.test(t)) {
    const combined = `${t} ${extra}`;
    if (!/\bdata engineer|analytics engineer|data platform|data architect\b/i.test(combined)) return false;
    if (!/\bengineer|architect|developer|platform\b/i.test(t)) return false;
  }
  if (REJECT_RE.test(t) && !CORE_RE.test(t)) return false;
  return true;
}

function roleFamily(title) {
  const t = normalizeSpace(title).toLowerCase();
  if (/analytics engineer|bi engineer|business intelligence engineer|data modeler|dbt/.test(t)) return 'Analytics Engineering';
  if (/data platform|data architect|data infrastructure|streaming|ml platform|machine learning infrastructure|platform engineer|cloud engineer|infrastructure engineer/.test(t)) return 'Platform & Architecture';
  if (/dataops|data ops|database reliability|data reliability|etl|elt|data integration|data warehouse|informatica/.test(t)) return 'DataOps & Reliability';
  return 'Data Engineering';
}

function normalizeLevel(title, hint = '') {
  const text = `${hint || ''} ${title || ''}`.toLowerCase();
  if (/\bintern\b|\binternship\b/.test(text)) return 'Internship';
  if (/\b(lead|principal|staff|head|director|manager|vp|chief)\b/.test(text)) return 'Lead';
  if (/\b(senior|sr\.?|snr)\b/.test(text)) return 'Senior';
  if (/\b(junior|jr\.?|graduate|entry.level|new grad|associate|apprentice|early career)\b/.test(text)) return 'Junior';
  if (/\bmid.level\b|\bmid\b/.test(text)) return 'Mid';
  return 'Mid';
}

function normalizeJobType(value, title = '') {
  const text = `${asArray(value).join(' ')} ${title}`.toLowerCase();
  if (/intern/.test(text)) return 'Internship';
  if (/part.time/.test(text)) return 'Part-time';
  if (/contract|contractor|freelance|temporary|temp\b/.test(text)) return 'Contract';
  if (/full.time|permanent/.test(text)) return 'Full-time';
  return 'Full-time';
}

function inferRegion(...values) {
  const text = values.filter(Boolean).join(' ').toLowerCase();
  if (!text.trim()) return 'Other';
  const checks = [
    ['North America', /\b(usa|u\.s\.?|united states|north america|canada|california|new york|texas|washington|boston|chicago|seattle|austin|denver|atlanta|toronto|vancouver|americas|us only|usa only)\b/],
    ['Europe', /\b(europe|emea|united kingdom|uk|britain|london|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|portugal|lisbon|ireland|dublin|sweden|stockholm|switzerland|zurich|italy|rome|romania|bucharest|estonia|tallinn|czech|prague|austria|vienna|belgium|brussels|denmark|copenhagen|norway|oslo|finland|helsinki|luxembourg|greece|athens|hungary|budapest|homeoffice|deutschland)\b/],
    ['Asia-Pacific', /\b(asia|apac|india|singapore|australia|sydney|melbourne|japan|tokyo|indonesia|jakarta|philippines|manila|pakistan|new zealand|auckland|hong kong|korea|seoul|china|shanghai|beijing|malaysia|kuala lumpur|vietnam|thailand|bangalore|bengaluru|hyderabad|pune)\b/],
    ['Latin America', /\b(latam|latin america|south america|brazil|argentina|mexico|colombia|chile|peru|uruguay|costa rica)\b/],
    ['Middle East & Africa', /\b(africa|nigeria|lagos|kenya|nairobi|south africa|uae|dubai|abu dhabi|israel|tel aviv|middle east|egypt|morocco|saudi)\b/],
    ['Worldwide', /\b(worldwide|anywhere|global|work from anywhere|all countries|remote)\b/],
  ];
  for (const [region, pattern] of checks) if (pattern.test(text)) return region;
  return 'Other';
}

function formatSalary({ min, max, currency = 'USD', period = 'yearly' } = {}) {
  const lo = Number(min);
  const hi = Number(max);
  if (!Number.isFinite(lo) && !Number.isFinite(hi)) return null;
  const cur = String(currency || 'USD').toUpperCase();
  const fmt = (value) => {
    if (value >= 1000) return `${Math.round(value / 1000)}k`;
    return String(Math.round(value));
  };
  const prefix = cur === 'USD' ? '$' : `${cur} `;
  const range = Number.isFinite(lo) && Number.isFinite(hi) && lo !== hi
    ? `${prefix}${fmt(lo)}–${fmt(hi)}`
    : `${prefix}${fmt(Number.isFinite(lo) ? lo : hi)}`;
  const per = String(period || '').toLowerCase();
  const suffix = /year|annual/.test(per) ? '/ yr' : /month/.test(per) ? '/ mo' : /hour|hr/.test(per) ? '/ hr' : /day/.test(per) ? '/ day' : '';
  return suffix ? `${range} ${suffix}` : range;
}

function safeDate(value, fallback) {
  if (!value) return fallback;
  let date;
  if (typeof value === 'number') {
    date = new Date(value < 10_000_000_000 ? value * 1000 : value);
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return fallback;
  const now = Date.now();
  if (date.getTime() > now + 2 * 86_400_000) return fallback;
  return date.toISOString();
}

async function fetchJson(url, timeout = 28_000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchText(url, timeout = 28_000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function firstLink(entry) {
  const links = asArray(entry?.link);
  for (const link of links) {
    if (typeof link === 'string') return link;
    if (link && typeof link === 'object' && link['@_href']) return link['@_href'];
  }
  return typeof entry?.link === 'string' ? entry.link : '';
}

function xmlText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (value && typeof value === 'object') return String(value['#text'] ?? '');
  return '';
}

/* ----------------------------- source adapters ---------------------------- */

async function fromJobicy(now) {
  const queries = [
    ['"data engineer"', 50],
    ['"analytics engineer"', 30],
    ['"data platform"', 30],
    ['"data architect"', 20],
  ];
  const pages = await Promise.all(queries.map(([tag, count]) =>
    fetchJson(`https://jobicy.com/api/jobs?count=${count}&order=match&tag=${encodeURIComponent(tag)}`).catch(() => ({ jobs: [] }))));
  const seen = new Set();
  const data = { jobs: [] };
  for (const page of pages) {
    for (const job of asArray(page.jobs)) {
      if (job?.id && !seen.has(job.id)) { seen.add(job.id); data.jobs.push(job); }
    }
  }
  if (!data.jobs.length) throw new Error('No Jobicy results returned');
  return asArray(data.jobs).map((job) => {
    const description = stripHtml(job.jobDescription || job.jobExcerpt || '');
    return {
      source: 'jobicy',
      sourceId: `jobicy-${job.id}`,
      title: normalizeSpace(job.jobTitle),
      company: normalizeSpace(job.companyName) || 'Unlisted company',
      url: job.url,
      location: normalizeSpace(asArray(job.jobGeo).join(', ')) || 'Remote',
      remote: true,
      region: inferRegion(asArray(job.jobGeo).join(' '), job.jobTitle),
      jobType: normalizeJobType(job.jobType, job.jobTitle),
      level: normalizeLevel(job.jobTitle, job.jobLevel),
      salary: formatSalary({ min: job.salaryMin, max: job.salaryMax, currency: job.salaryCurrency, period: job.salaryPeriod }),
      postedAt: safeDate(job.pubDate, now),
      tags: [...asArray(job.jobIndustry), ...asArray(job.jobType)].map(normalizeSpace).filter(Boolean).slice(0, 5),
      skills: extractSkills(`${job.jobTitle} ${description}`),
      snippet: truncate(job.jobExcerpt || description, 220),
      rawDescription: description.slice(0, 8000),
    };
  });
}

async function fromRemoteOK(now) {
  const data = await fetchJson('https://remoteok.com/api');
  return asArray(data).filter((job) => job && typeof job === 'object' && job.id && job.position).map((job) => {
    const description = stripHtml(job.description || '');
    return {
      source: 'remoteok',
      sourceId: `remoteok-${job.id}`,
      title: normalizeSpace(job.position),
      company: normalizeSpace(job.company) || 'Unlisted company',
      url: job.url || job.apply_url,
      location: normalizeSpace(job.location) || 'Remote',
      remote: true,
      region: inferRegion(job.location, job.position),
      jobType: normalizeJobType([], job.position),
      level: normalizeLevel(job.position),
      salary: formatSalary({ min: job.salary_min, max: job.salary_max, currency: 'USD', period: 'yearly' }),
      postedAt: safeDate(job.epoch || job.date, now),
      tags: asArray(job.tags).map(normalizeSpace).filter(Boolean).slice(0, 6),
      skills: extractSkills(`${job.position} ${description} ${asArray(job.tags).join(' ')}`),
      snippet: truncate(description, 220),
      rawDescription: description.slice(0, 8000),
    };
  });
}

async function fromRemotive(now) {
  const data = await fetchJson('https://remotive.com/api/remote-jobs?search=data');
  return asArray(data.jobs).map((job) => {
    const description = stripHtml(job.description || '');
    return {
      source: 'remotive',
      sourceId: `remotive-${job.id}`,
      title: normalizeSpace(job.title),
      company: normalizeSpace(job.company_name) || 'Unlisted company',
      url: job.url,
      location: normalizeSpace(job.candidate_required_location) || 'Remote',
      remote: true,
      region: inferRegion(job.candidate_required_location, job.title),
      jobType: normalizeJobType(job.job_type, job.title),
      level: normalizeLevel(job.title),
      salary: normalizeSpace(job.salary) && !/^competitive$/i.test(normalizeSpace(job.salary)) ? truncate(normalizeSpace(job.salary), 48) : null,
      postedAt: safeDate(job.publication_date, now),
      tags: [...asArray(job.tags), job.category].map(normalizeSpace).filter(Boolean).slice(0, 6),
      skills: extractSkills(`${job.title} ${description} ${asArray(job.tags).join(' ')}`),
      snippet: truncate(description, 220),
      rawDescription: description.slice(0, 8000),
    };
  });
}

async function fromArbeitnow(now) {
  const pages = await Promise.all([1, 2, 3, 4].map((page) =>
    fetchJson(`https://www.arbeitnow.com/api/job-board-api?page=${page}`).catch(() => ({ data: [] }))));
  const seen = new Set();
  const jobs = [];
  for (const page of pages) {
    for (const job of asArray(page.data)) {
      if (job?.slug && !seen.has(job.slug)) { seen.add(job.slug); jobs.push(job); }
    }
  }
  if (!jobs.length) throw new Error('No Arbeitnow results returned');
  return asArray(jobs).map((job) => {
    const description = stripHtml(job.description || '');
    return {
      source: 'arbeitnow',
      sourceId: `arbeitnow-${job.slug}`,
      title: normalizeSpace(job.title),
      company: normalizeSpace(job.company_name) || 'Unlisted company',
      url: job.url,
      location: normalizeSpace(job.location) || (job.remote ? 'Remote' : 'Germany'),
      remote: Boolean(job.remote),
      region: inferRegion(job.location, job.remote ? 'remote' : ''),
      jobType: normalizeJobType(job.job_types, job.title),
      level: normalizeLevel(job.title),
      salary: null,
      postedAt: safeDate(job.created_at, now),
      tags: asArray(job.tags).map(normalizeSpace).filter(Boolean).slice(0, 6),
      skills: extractSkills(`${job.title} ${description} ${asArray(job.tags).join(' ')}`),
      snippet: truncate(description, 220),
      rawDescription: description.slice(0, 8000),
    };
  });
}

async function fromWeWorkRemotely(now) {
  const feeds = [
    'https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss',
    'https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss',
    'https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss',
  ];
  const docs = await Promise.all(feeds.map((url) => fetchText(url).catch(() => '')));
  const items = [];
  const seen = new Set();
  for (const xml of docs) {
    if (!xml) continue;
    const doc = xmlParser.parse(xml);
    for (const item of asArray(doc?.rss?.channel?.item)) {
      const link = firstLink(item);
      if (!link || seen.has(link)) continue;
      seen.add(link);
      items.push(item);
    }
  }
  if (!items.length) throw new Error('No We Work Remotely results returned');
  return items.map((item) => {
    const fullTitle = stripHtml(xmlText(item.title));
    const company = fullTitle.includes(':') ? normalizeSpace(fullTitle.split(':')[0]) : 'Unlisted company';
    const title = fullTitle.includes(':') ? normalizeSpace(fullTitle.split(':').slice(1).join(':')) : fullTitle;
    const description = stripHtml(xmlText(item.description));
    const region = normalizeSpace(xmlText(item.region));
    const type = normalizeSpace(xmlText(item.type));
    const link = firstLink(item);
    return {
      source: 'weworkremotely',
      sourceId: `wwr-${hash(link || fullTitle)}`,
      title,
      company,
      url: link,
      location: region || 'Remote',
      remote: true,
      region: inferRegion(region),
      jobType: normalizeJobType(type, title),
      level: normalizeLevel(title),
      salary: null,
      postedAt: safeDate(xmlText(item.pubDate), now),
      tags: [xmlText(item.category), type].map(normalizeSpace).filter(Boolean).slice(0, 5),
      skills: extractSkills(`${title} ${description}`),
      snippet: truncate(description, 220),
      rawDescription: description.slice(0, 8000),
    };
  });
}

async function fromDataJobs(now) {
  const queries = ['data engineer', 'analytics engineer', 'data platform', 'etl'];
  const pages = await Promise.all(queries.map((q) =>
    fetchJson(`https://datajobs.io/jobs.json?q=${encodeURIComponent(q)}`).catch(() => ({ jobs: [] }))));
  const seen = new Set();
  const data = { jobs: [] };
  for (const page of pages) {
    for (const job of asArray(page.jobs)) {
      if (job?.id && !seen.has(job.id)) { seen.add(job.id); data.jobs.push(job); }
    }
  }
  if (!data.jobs.length) throw new Error('No DataJobs.io results returned');
  return asArray(data.jobs).map((job) => {
    const arrangement = normalizeSpace(job.work_arrangement).toLowerCase();
    const salary = job.salary && typeof job.salary === 'object'
      ? formatSalary({ min: job.salary.min, max: job.salary.max, currency: job.salary.currency, period: job.salary.period })
      : null;
    const location = normalizeSpace(job.location) || normalizeSpace(job.remote_area) || (arrangement === 'remote' ? 'Remote' : 'Not listed');
    return {
      source: 'datajobs',
      sourceId: `datajobs-${job.id}`,
      title: normalizeSpace(job.title),
      company: normalizeSpace(job.company) || 'Unlisted company',
      url: job.url,
      location,
      remote: arrangement === 'remote',
      region: inferRegion(job.remote_area, job.location, arrangement),
      jobType: normalizeJobType(job.job_type, job.title),
      level: normalizeLevel(job.title, job.experience_duration),
      salary,
      postedAt: safeDate(job.added_at || job.posted_on, now),
      tags: [job.field, job.work_arrangement, job.early_career_title].map(normalizeSpace).filter(Boolean).slice(0, 5),
      skills: extractSkills(`${job.title} ${job.field} ${job.remote_area} ${job.early_career_title}`),
      snippet: truncate(`${job.title} at ${job.company}. ${job.work_arrangement || ''} role in ${job.field || 'data'}.`, 220),
      rawDescription: '',
    };
  });
}

async function fromJobsEveryHour(now) {
  const skills = ['snowflake', 'dbt', 'spark', 'sql'];
  const pages = await Promise.all(skills.map((skill) =>
    fetchJson(`https://jobseveryhour.com/api/v1/skills/${skill}.json`).catch(() => ({ jobs: [] }))));
  const seen = new Set();
  const jobs = [];
  for (const page of pages) {
    for (const job of asArray(page.jobs)) {
      if (job?.id && !seen.has(job.id)) { seen.add(job.id); jobs.push(job); }
    }
  }
  if (!jobs.length) throw new Error('No Jobs Every Hour results returned');
  return jobs.map((job) => ({
    source: 'jobseveryhour',
    sourceId: `jseh-${job.id}`,
    title: normalizeSpace(job.title),
    company: normalizeSpace(job.company) || 'Unlisted company',
    url: job.url,
    location: normalizeSpace(job.location) || (job.remote ? 'Remote' : 'Not listed'),
    remote: Boolean(job.remote),
    region: inferRegion(job.location, job.remote ? 'remote' : ''),
    jobType: normalizeJobType([], job.title),
    level: normalizeLevel(job.title),
    salary: normalizeSpace(job.salary) || null,
    postedAt: safeDate(job.posted_at || job.posted, now),
    tags: [job.category, job.skills].flat().map(normalizeSpace).filter(Boolean).slice(0, 5),
    skills: extractSkills(`${job.title} ${job.category || ''} ${asArray(job.skills).join(' ')}`),
    snippet: truncate(`${job.title} at ${job.company}. ${job.category || 'Data role'}${job.remote ? ' · Remote' : ''}.`, 220),
    rawDescription: '',
  }));
}

/* ------------------------------ normalization ----------------------------- */

function enrich(raw, now, firstRun) {
  const url = isHttpUrl(raw.url) ? raw.url : '';
  if (!url) return null;
  const title = normalizeSpace(raw.title);
  if (!title || !isDataRole(title)) return null;
  const postedAt = raw.postedAt || now;
  const company = normalizeSpace(raw.company) || 'Unlisted company';
  const description = raw.rawDescription || '';
  const skills = [...new Set([...(raw.skills || []), ...extractSkills(`${title} ${description}`)])].slice(0, 10);
  const firstSeen = firstRun ? postedAt : now;
  const job = {
    id: `job-${hash(`${raw.source}:${raw.sourceId}`)}`,
    source: raw.source,
    sourceId: raw.sourceId,
    title,
    company,
    url,
    location: normalizeSpace(raw.location) || 'Not listed',
    remote: Boolean(raw.remote),
    region: raw.region || 'Other',
    jobType: raw.jobType || 'Full-time',
    level: raw.level || 'Mid',
    family: roleFamily(title),
    salary: raw.salary || null,
    postedAt,
    firstSeen,
    lastSeen: now,
    tags: [...new Set((raw.tags || []).map(normalizeSpace).filter(Boolean))].slice(0, 6),
    skills,
    snippet: truncate(raw.snippet || description, 220),
    dedupeKey: `${keyPart(company)}|${keyPart(title)}`,
  };
  return job;
}

function richer(a, b) {
  let scoreA = (a.salary ? 2 : 0) + (a.snippet?.length || 0) / 300 + (a.skills?.length || 0) / 20 + (a.source === 'datajobs' ? 0.2 : 0);
  let scoreB = (b.salary ? 2 : 0) + (b.snippet?.length || 0) / 300 + (b.skills?.length || 0) / 20 + (b.source === 'datajobs' ? 0.2 : 0);
  return scoreB > scoreA ? b : a;
}

function mergeDuplicate(existing, incoming) {
  const primary = richer(existing, incoming);
  const secondary = primary === existing ? incoming : existing;
  return {
    ...primary,
    salary: primary.salary || secondary.salary,
    snippet: primary.snippet || secondary.snippet,
    skills: [...new Set([...(primary.skills || []), ...(secondary.skills || [])])].slice(0, 10),
    tags: [...new Set([...(primary.tags || []), ...(secondary.tags || [])])].slice(0, 6),
    firstSeen: [existing.firstSeen, incoming.firstSeen].filter(Boolean).sort()[0] || primary.firstSeen,
    lastSeen: incoming.lastSeen || existing.lastSeen,
  };
}

async function main() {
  const site = await readSite();
  const now = new Date().toISOString();
  let previous = null;
  try {
    previous = JSON.parse(await fs.readFile(PATHS.jobs, 'utf8'));
  } catch {
    previous = null;
  }
  const prevJobs = Array.isArray(previous?.jobs) ? previous.jobs : [];
  const firstRun = !previous;

  const adapters = [
    ['Jobicy', fromJobicy],
    ['Remote OK', fromRemoteOK],
    ['Remotive', fromRemotive],
    ['Arbeitnow', fromArbeitnow],
    ['We Work Remotely', fromWeWorkRemotely],
    ['DataJobs.io', fromDataJobs],
    ['Jobs Every Hour', fromJobsEveryHour],
  ];

  const results = await Promise.all(adapters.map(async ([name, fn]) => {
    try {
      const jobs = await fn(now);
      return { name, jobs, count: jobs.length };
    } catch (error) {
      return { name, jobs: [], error: String(error.message || error) };
    }
  }));

  const failures = results.filter((result) => result.error);
  for (const failure of failures) console.warn(`[jobs] ${failure.name} failed: ${failure.error}`);
  const rawJobs = results.flatMap((result) => result.jobs);
  if (!rawJobs.length) {
    if (prevJobs.length) {
      console.warn('[jobs] Every source failed. Keeping the previous jobs file unchanged.');
      return;
    }
    throw new Error('Every job source failed and there is no previous data.');
  }

  const seedFirstSeen = new Map();
  for (const job of prevJobs) {
    if (job.dedupeKey) seedFirstSeen.set(job.dedupeKey, job);
    if (job.id) seedFirstSeen.set(job.id, job);
  }

  const byKey = new Map();
  let matched = 0;
  let rejected = 0;
  for (const raw of rawJobs) {
    const job = enrich(raw, now, firstRun);
    if (!job) { rejected += 1; continue; }
    const prior = firstRun ? null : (seedFirstSeen.get(String(raw.sourceId)) || seedFirstSeen.get(job.dedupeKey));
    if (prior) {
      job.firstSeen = prior.firstSeen || prior.postedAt || now;
      if (prior.id) job.id = prior.id;
      matched += 1;
    }
    const existing = byKey.get(job.dedupeKey);
    if (existing) byKey.set(job.dedupeKey, mergeDuplicate(existing, job));
    else byKey.set(job.dedupeKey, job);
  }

  // Keep older roles seen recently so the board does not reset every day.
  const nowMs = new Date(now).getTime();
  for (const prior of prevJobs) {
    const key = prior.dedupeKey || `${keyPart(prior.company)}|${keyPart(prior.title)}`;
    if (byKey.has(key)) continue;
    const age = nowMs - new Date(prior.postedAt || prior.firstSeen || now).getTime();
    if (age <= MAX_AGE_DAYS * 86_400_000) byKey.set(key, prior);
  }

  const jobs = [...byKey.values()]
    .filter((job) => {
      const age = nowMs - new Date(job.postedAt || job.firstSeen || now).getTime();
      return age <= MAX_AGE_DAYS * 86_400_000;
    })
    .map((job) => ({
      ...job,
      dedupeKey: job.dedupeKey || `${keyPart(job.company)}|${keyPart(job.title)}`,
      skills: job.skills || [],
      tags: job.tags || [],
    }))
    .sort((a, b) => new Date(b.postedAt || 0) - new Date(a.postedAt || 0) || new Date(b.firstSeen || 0) - new Date(a.firstSeen || 0))
    .slice(0, MAX_JOBS);

  const newCutoff = nowMs - 86_400_000;
  const sourceCounts = {};
  for (const job of jobs) sourceCounts[job.source] = (sourceCounts[job.source] || 0) + 1;
  const familyCounts = {};
  for (const job of jobs) familyCounts[job.family] = (familyCounts[job.family] || 0) + 1;
  const regionCounts = {};
  for (const job of jobs) regionCounts[job.region] = (regionCounts[job.region] || 0) + 1;
  const levelCounts = {};
  for (const job of jobs) levelCounts[job.level] = (levelCounts[job.level] || 0) + 1;
  const typeCounts = {};
  for (const job of jobs) typeCounts[job.jobType] = (typeCounts[job.jobType] || 0) + 1;

  const meta = {
    generatedAt: now,
    date: todayISO(now),
    total: jobs.length,
    newCount: jobs.filter((job) => new Date(job.firstSeen || job.postedAt || 0).getTime() >= newCutoff).length,
    remoteCount: jobs.filter((job) => job.remote).length,
    remoteShare: jobs.length ? Math.round((jobs.filter((job) => job.remote).length / jobs.length) * 100) : 0,
    companyCount: new Set(jobs.map((job) => keyPart(job.company))).size,
    sourceCounts,
    familyCounts,
    regionCounts,
    levelCounts,
    typeCounts,
    skills: countSkills(jobs).slice(0, 14),
    fetched: {
      raw: rawJobs.length,
      rejected,
      matched,
      firstRun,
      errors: failures.map((failure) => `${failure.name}: ${failure.error}`),
    },
    sources: site.jobSources.map((source) => ({
      ...source,
      count: sourceCounts[source.id] || 0,
    })),
    attribution: 'Listings link to their original source. Jobicy, Remote OK, Remotive, Arbeitnow, We Work Remotely, DataJobs.io and Jobs Every Hour are credited as sources. Confirm details at the source before applying.',
  };

  const payload = {
    generatedAt: now,
    meta,
    jobs,
  };
  await fs.mkdir(path.dirname(PATHS.jobs), { recursive: true });
  await fs.writeFile(PATHS.jobs, `${JSON.stringify(payload, null, 2)}\n`);

  console.log(`[jobs] ${jobs.length} roles tracked (${meta.newCount} new in the last 24h, ${meta.companyCount} companies).`);
  console.log(`[jobs] by family: ${JSON.stringify(familyCounts)}`);
  console.log(`[jobs] by source: ${JSON.stringify(sourceCounts)}`);
  console.log(`[jobs] fetched ${rawJobs.length}, rejected ${rejected} non-data titles, matched ${matched} to previous records.`);
  if (failures.length) console.warn(`[jobs] partial source failure: ${failures.map((failure) => failure.name).join(', ')}`);
}

main().catch((error) => {
  console.error('[jobs] failed:', error);
  process.exitCode = 1;
});
