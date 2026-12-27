/**
 * Lightweight content and data checks. Run with `npm run check`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { PATHS, isHttpUrl, todayISO } from '../lib/config.mjs';

const errors = [];
const warnings = [];
const allowedCategories = new Set(['Architecture', 'Career', 'AI & Data', 'Foundations', 'Field Notes']);

function fail(message) { errors.push(message); }
function warn(message) { warnings.push(message); }
function isNonEmptyString(value) { return typeof value === 'string' && value.trim().length > 0; }

async function listFiles(dir, ext) {
  try {
    return (await fs.readdir(dir)).filter((name) => name.endsWith(ext)).sort();
  } catch {
    return [];
  }
}

async function checkPosts() {
  const files = await listFiles(PATHS.posts, '.md');
  if (!files.length) fail('No posts found in content/posts.');
  let published = 0;
  let featured = 0;
  for (const file of files) {
    const raw = await fs.readFile(path.join(PATHS.posts, file), 'utf8');
    let parsed;
    try {
      parsed = matter(raw);
    } catch (error) {
      fail(`Post ${file}: invalid frontmatter (${error.message}).`);
      continue;
    }
    const data = parsed.data;
    for (const field of ['title', 'dek', 'date', 'category', 'author']) {
      if (!isNonEmptyString(data[field])) fail(`Post ${file}: missing "${field}".`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ''))) fail(`Post ${file}: date must be YYYY-MM-DD.`);
    if (data.date && String(data.date).slice(0, 10) > todayISO() && !data.draft) warn(`Post ${file}: date is in the future.`);
    if (!allowedCategories.has(data.category)) fail(`Post ${file}: category "${data.category}" is not allowed.`);
    if (!Array.isArray(data.tags)) fail(`Post ${file}: tags must be a list.`);
    if (typeof data.ai !== 'boolean') fail(`Post ${file}: ai must be true or false.`);
    if (data.draft === true) continue;
    published += 1;
    if (data.featured === true) featured += 1;
    if (parsed.content.trim().split(/\s+/).length < 120) warn(`Post ${file}: body is short (${parsed.content.trim().split(/\s+/).length} words).`);
    for (const source of data.sources || []) {
      if (!source || !isUrl(source.url)) fail(`Post ${file}: source is missing a valid url.`);
    }
  }
  if (published && featured === 0) warn('No featured post; the newest post will be featured on the homepage.');
  return { files: files.length, published, featured };
}

function isUrl(value) {
  return isHttpUrl(value);
}

async function checkCourse() {
  const files = await listFiles(PATHS.course, '.md');
  if (!files.length) fail('No course lessons found in content/course.');
  let totalMinutes = 0;
  const numbers = new Set();
  for (const file of files) {
    const raw = await fs.readFile(path.join(PATHS.course, file), 'utf8');
    let parsed;
    try {
      parsed = matter(raw);
    } catch (error) {
      fail(`Lesson ${file}: invalid frontmatter (${error.message}).`);
      continue;
    }
    const data = parsed.data;
    for (const field of ['slug', 'title', 'summary']) {
      if (!isNonEmptyString(data[field])) fail(`Lesson ${file}: missing "${field}".`);
    }
    if (!Number.isInteger(data.number)) fail(`Lesson ${file}: number must be an integer.`);
    if (numbers.has(data.number)) fail(`Lesson ${file}: duplicate lesson number ${data.number}.`);
    numbers.add(data.number);
    if (!Number.isInteger(data.minutes) || data.minutes <= 0) fail(`Lesson ${file}: minutes must be a positive integer.`);
    else totalMinutes += data.minutes;
    if (!Array.isArray(data.quiz) || data.quiz.length !== 3) {
      fail(`Lesson ${file}: quiz must have exactly 3 questions.`);
    } else {
      data.quiz.forEach((question, index) => {
        if (!isNonEmptyString(question.question)) fail(`Lesson ${file}: quiz ${index + 1} has no question.`);
        if (!Array.isArray(question.options) || question.options.length !== 4) fail(`Lesson ${file}: quiz ${index + 1} must have 4 options.`);
        if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= (question.options?.length || 0)) fail(`Lesson ${file}: quiz ${index + 1} has an invalid answer index.`);
        if (!isNonEmptyString(question.explanation)) fail(`Lesson ${file}: quiz ${index + 1} has no explanation.`);
      });
    }
    if (!/^##\s+Your move/m.test(parsed.content)) warn(`Lesson ${file}: no "Your move" section.`);
    if (!/^##\s+Portfolio proof/m.test(parsed.content)) warn(`Lesson ${file}: no "Portfolio proof" section.`);
  }
  return { lessons: files.length, totalMinutes };
}

async function checkJobs() {
  let data;
  try {
    data = JSON.parse(await fs.readFile(PATHS.jobs, 'utf8'));
  } catch (error) {
    fail(`public/data/jobs.json is missing or invalid. Run "npm run jobs". (${error.message})`);
    return { jobs: 0 };
  }
  if (!Array.isArray(data.jobs)) {
    fail('jobs.json: jobs must be an array.');
    return { jobs: 0 };
  }
  const ids = new Set();
  for (const job of data.jobs) {
    for (const field of ['id', 'title', 'company', 'url', 'sourceName', 'family', 'region']) {
      if (!isNonEmptyString(job[field])) {
        if (field === 'sourceName') continue; // derived at build time
        fail(`jobs.json: job "${job.title || job.id || '?'}" is missing ${field}.`);
        break;
      }
    }
    if (!isUrl(job.url)) fail(`jobs.json: job "${job.title || '?'}" has an invalid url.`);
    if (ids.has(job.id)) fail(`jobs.json: duplicate job id ${job.id}.`);
    ids.add(job.id);
  }
  if (data.jobs.length < 10) warn(`Only ${data.jobs.length} jobs are on the board.`);
  const staleHours = data.generatedAt ? (Date.now() - new Date(data.generatedAt).getTime()) / 3_600_000 : Infinity;
  if (staleHours > 48) warn(`jobs.json was last refreshed ${Math.round(staleHours)} hours ago.`);
  return { jobs: data.jobs.length, newCount: data.meta?.newCount ?? 0 };
}

async function checkBriefs() {
  const files = await listFiles(PATHS.briefs, '.json');
  for (const file of files) {
    let brief;
    try {
      brief = JSON.parse(await fs.readFile(path.join(PATHS.briefs, file), 'utf8'));
    } catch (error) {
      fail(`Brief ${file}: invalid JSON (${error.message}).`);
      continue;
    }
    for (const field of ['date', 'title', 'shortRead', 'mode']) {
      if (!isNonEmptyString(brief[field])) fail(`Brief ${file}: missing ${field}.`);
    }
    if (!Array.isArray(brief.currents) || brief.currents.length < 3) fail(`Brief ${file}: needs at least 3 currents.`);
    if (!Array.isArray(brief.sources)) fail(`Brief ${file}: sources must be an array.`);
    for (const source of brief.sources || []) {
      if (!isUrl(source.url)) fail(`Brief ${file}: source "${source.title || '?'}" has an invalid url.`);
    }
  }
  return { briefs: files.length };
}

async function checkSite() {
  try {
    const site = JSON.parse(await fs.readFile(PATHS.site, 'utf8'));
    for (const field of ['name', 'description', 'url', 'owner', 'repoName']) {
      if (!isNonEmptyString(site[field])) fail(`content/site.json: missing ${field}.`);
    }
    if (!isUrl(site.url)) fail('content/site.json: url must be a full https URL.');
  } catch (error) {
    fail(`content/site.json is invalid: ${error.message}`);
  }
}

await checkSite();
const posts = await checkPosts();
const course = await checkCourse();
const jobs = await checkJobs();
const briefs = await checkBriefs();

console.log(`Posts: ${posts.published} published (${posts.files} files, ${posts.featured} featured)`);
console.log(`Course: ${course.lessons} lessons, ${course.totalMinutes} minutes`);
console.log(`Jobs: ${jobs.jobs} tracked (${jobs.newCount} new) — checked from the public feed snapshot`);
console.log(`Briefs: ${briefs.briefs} edition(s)`);
if (warnings.length) {
  console.log('\nWarnings:');
  for (const warning of warnings) console.log(`  - ${warning}`);
}
if (errors.length) {
  console.error('\nErrors:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log('\nContent checks passed.');
