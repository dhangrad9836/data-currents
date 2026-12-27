/**
 * Field Agent
 *   node scripts/agent.mjs brief      -> content/briefs/YYYY-MM-DD.json
 *   node scripts/agent.mjs weekly     -> content/posts/week-in-data-YYYY-MM-DD.md
 *   node scripts/agent.mjs brief --force / --date YYYY-MM-DD
 *
 * Search is done against live public sources first. AI is used only to
 * synthesize those numbered sources. If no key is set (or the call fails),
 * the script writes a clearly labelled, source-linked digest instead.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  PATHS,
  readSite,
  todayISO,
  slugify,
  truncate,
  isHttpUrl,
} from '../lib/config.mjs';
import { getAIProvider } from '../lib/ai.mjs';
import { askAIJson } from '../lib/ai.mjs';
import {
  collectResearch,
  researchContext,
  jobMarket,
  pickDigestItems,
} from '../lib/research.mjs';

const ALLOWED_CATEGORIES = ['Architecture', 'Career', 'AI & Data', 'Foundations', 'Field Notes'];

const TRANSITION_MOVES = [
  {
    title: 'Make one load safe to run twice',
    body: 'Pick the one table you own or built in a course. Run its load for the same date twice. If the row count changes, you have found the first thing a hiring manager will probe in a portfolio review.',
    exercise: 'Add a uniqueness test on the natural key, rerun yesterday\'s load, and confirm the count stays the same.',
  },
  {
    title: 'Write the service promise for one table',
    body: 'A useful data engineer can name who uses a table, when it must arrive, and what happens if it is late. Write that promise in five lines before touching the orchestration tool.',
    exercise: 'Add a "Service promise" block to your project README: audience, deadline, freshness rule, owner, and escalation path.',
  },
  {
    title: 'Read one query plan',
    body: 'Find the slowest query in your project or at work. Run EXPLAIN on it. Look for a full scan where a filter should be, or a join that multiplies rows. You do not need to fix it today; you need to see it.',
    exercise: 'Write three sentences in your debug log: what the planner does, why it is slow, and the first change you would test.',
  },
  {
    title: 'Turn a failure into a runbook',
    body: 'The best interview story is not "it broke and I fixed it". It is "here is how we detect it, contain it, and stop it from returning". A short runbook turns a stressful incident into evidence of ownership.',
    exercise: 'Pick one failure mode in your project and write: symptom, first check, stop-the-bleeding step, root-cause check, follow-up test.',
  },
  {
    title: 'Add one test that would have caught a real bug',
    body: 'A test that never fails is decoration. Look for the place where your data could silently go wrong: duplicates, null keys, an unexpected status, a missing day. Test that.',
    exercise: 'Add one uniqueness test and one accepted-values test to your project. Break the data on purpose and confirm both alerts fire.',
  },
  {
    title: 'Translate your current job into pipeline language',
    body: 'If you are moving from analytics, operations, or backend work, your experience already maps to data engineering. The missing piece is naming the engineering evidence.',
    exercise: 'Rewrite one resume bullet as: input, failure you handled, safeguard you added, and measurable outcome. Keep it truthful.',
  },
  {
    title: 'Draw the boundary between batch and streaming',
    body: 'Most systems need less real-time than the tool list suggests. Draw where seconds matter and where a daily table is enough. That judgment is what senior interviews test.',
    exercise: 'Take your project idea and write the freshness target for each output. If no decision changes within five minutes, make it batch.',
  },
];

const THINGS_TO_TRY = [
  'Run one query with EXPLAIN and write down the first step you would change.',
  'Open one job listing you would want, underline every unmet requirement, and pick the one you can close this week.',
  'Add a runbook line for the failure you hit most recently.',
  'Read the source of one trend in this brief, then write two sentences on how it affects your current stack.',
  'Make a load idempotent: run it twice for the same window and compare row counts.',
  'Ask a more experienced engineer for one specific critique of your project README.',
];

function parseArgs(argv) {
  const args = { command: 'brief', flags: new Set(), date: null };
  args.command = argv[2] || 'brief';
  for (let i = 3; i < argv.length; i += 1) {
    if (argv[i] === '--force') args.flags.add('force');
    if (argv[i] === '--date' && argv[i + 1]) { args.date = argv[i + 1]; i += 1; }
    if (argv[i].startsWith('--date=')) args.date = argv[i].slice(7);
  }
  return args;
}

function cleanLine(value, max = 240) {
  return truncate(String(value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
}

function cleanParagraph(value, max = 1200) {
  return String(value ?? '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim().slice(0, max);
}

function wordCount(markdown) {
  return String(markdown).replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
}

function dayOfYear(date) {
  const d = new Date(`${date}T00:00:00Z`);
  return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000);
}

async function readJobsData() {
  try {
    return JSON.parse(await fs.readFile(PATHS.jobs, 'utf8'));
  } catch {
    return { jobs: [], meta: { skills: [] } };
  }
}

function jobFacts(market) {
  const skills = market.skills.slice(0, 6).map((skill) => `${skill.name} (${skill.count})`).join(', ') || 'not enough data yet';
  const familyCount = market.families[market.topFamily] || 0;
  return [
    `Roles tracked: ${market.total}`,
    `New to the board in the last 24h: ${market.newCount}`,
    `Largest role family: ${market.topFamily} (${familyCount})`,
    `Marked remote: ${market.remoteShare}%`,
    `Skills most mentioned across titles and descriptions: ${skills}`,
  ].join('\n');
}

function marketNarrative(market) {
  const topSkills = market.skills.slice(0, 5).map((skill) => skill.name);
  const skillText = topSkills.length ? ` Most-mentioned skills: ${topSkills.join(', ')}.` : '';
  return {
    headline: `${market.newCount} new to the board · ${market.total} roles tracked`,
    body: `${market.topFamily} is the largest group, with ${market.families[market.topFamily] || 0} of ${market.total} listings. ${market.remoteShare}% are marked remote.${skillText} Skill counts come from listing text, so treat them as a signal, not a census.`,
  };
}

function normalizeSourceIds(value, maxRef) {
  return [...new Set((Array.isArray(value) ? value : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= maxRef))].slice(0, 4);
}

function pickBriefSources(items, currents, limit = 14) {
  const wanted = new Set();
  for (const current of currents || []) for (const ref of current.sourceIds || []) wanted.add(ref);
  for (const item of items.slice(0, 8)) wanted.add(item.ref);
  return items.filter((item) => wanted.has(item.ref)).slice(0, limit).map((item) => ({
    ref: item.ref,
    title: item.title,
    url: item.url,
    source: item.source,
    via: item.via || null,
    publishedAt: item.publishedAt || null,
    snippet: item.snippet || '',
  }));
}

function fallbackBrief({ date, research, market, note }) {
  const items = pickDigestItems(research.items, 8);
  const currents = items.slice(0, 3).map((item) => ({
    title: truncate(item.title, 120),
    whatChanged: `${item.source}${item.via ? ` via ${item.via}` : ''} published this on ${item.publishedAt ? item.publishedAt.slice(0, 10) : 'an undated feed'}.`,
    whyItMatters: item.snippet || 'Open the source for the full context before you draw a conclusion.',
    action: 'Read the source and note one implication for your stack or your next project.',
    sourceIds: [item.ref],
  }));
  if (!currents.length) {
    currents.push({
      title: 'No fresh source items were available for this run',
      whatChanged: 'The live feeds returned no usable items. The job board may still have fresh roles.',
      whyItMatters: 'An empty scan is a signal to check the sources directly rather than trust a stale brief.',
      action: 'Open the source list on the archive page and check the original feeds.',
      sourceIds: [],
    });
  }
  const idx = dayOfYear(date) % TRANSITION_MOVES.length;
  const move = TRANSITION_MOVES[idx];
  return {
    date,
    title: `Field Brief · ${date}`,
    shortRead: `${research.scanned} live sources were scanned and ${research.items.length} fresh items were kept. ${note} No synthesis has been added: the cards below are source headlines and excerpts, followed by the live job market.`,
    currents,
    hiringSignal: marketNarrative(market),
    transitionMove: move,
    oneThingToTry: THINGS_TO_TRY[idx % THINGS_TO_TRY.length],
    mode: 'digest',
    provider: null,
    model: null,
    note,
    generatedAt: new Date().toISOString(),
    scanned: research.scanned,
    rawCount: research.rawCount,
    jobStats: {
      total: market.total,
      newCount: market.newCount,
      remoteShare: market.remoteShare,
      topFamily: market.topFamily,
      topSkills: market.skills.slice(0, 6),
    },
    sources: items.map((item) => ({
      ref: item.ref,
      title: item.title,
      url: item.url,
      source: item.source,
      via: item.via || null,
      publishedAt: item.publishedAt || null,
      snippet: item.snippet || '',
    })),
  };
}

function normalizeAIBrief(data, { date, research, market, provider, model }) {
  if (!data || typeof data !== 'object') return null;
  const maxRef = research.items.length;
  const rawCurrents = Array.isArray(data.currents) ? data.currents : [];
  const currents = rawCurrents.slice(0, 3).map((current) => ({
    title: cleanLine(current?.title, 110),
    whatChanged: cleanParagraph(current?.whatChanged, 500),
    whyItMatters: cleanParagraph(current?.whyItMatters, 500),
    action: cleanLine(current?.action, 220),
    sourceIds: normalizeSourceIds(current?.sourceIds, maxRef),
  })).filter((current) => current.title && current.whatChanged && current.whyItMatters);
  if (currents.length < 3) return null;
  const cited = currents.flatMap((current) => current.sourceIds);
  if (!cited.length) return null;

  const shortRead = cleanParagraph(data.shortRead, 800);
  if (shortRead.length < 60) return null;
  const marketCopy = marketNarrative(market);
  const idx = dayOfYear(date) % TRANSITION_MOVES.length;
  const fallbackMove = TRANSITION_MOVES[idx];
  return {
    date,
    title: cleanLine(data.title, 90) || `Field Brief · ${date}`,
    shortRead,
    currents,
    hiringSignal: {
      headline: cleanLine(data?.hiringSignal?.headline, 110) || marketCopy.headline,
      body: cleanParagraph(data?.hiringSignal?.body, 650) || marketCopy.body,
    },
    transitionMove: {
      title: cleanLine(data?.transitionMove?.title, 90) || fallbackMove.title,
      body: cleanParagraph(data?.transitionMove?.body, 650) || fallbackMove.body,
      exercise: cleanParagraph(data?.transitionMove?.exercise, 300) || fallbackMove.exercise,
    },
    oneThingToTry: cleanLine(data?.oneThingToTry, 200) || THINGS_TO_TRY[idx % THINGS_TO_TRY.length],
    mode: 'ai',
    provider,
    model,
    note: null,
    generatedAt: new Date().toISOString(),
    scanned: research.scanned,
    rawCount: research.rawCount,
    jobStats: {
      total: market.total,
      newCount: market.newCount,
      remoteShare: market.remoteShare,
      topFamily: market.topFamily,
      topSkills: market.skills.slice(0, 6),
    },
    sources: pickBriefSources(research.items, currents),
  };
}

async function generateBrief(args) {
  const site = await readSite();
  const date = args.date || process.env.DATE || todayISO();
  const outPath = path.join(PATHS.briefs, `${date}.json`);
  const research = await collectResearch({ forBrief: true, limit: 24, perSource: 3 });
  if (!research.items.length) throw new Error('Research returned zero usable source items.');
  const jobsData = await readJobsData();
  const market = jobMarket(jobsData);
  const provider = getAIProvider();

  let brief = null;
  if (provider) {
    const system = [
      `You are Field Agent, the research writer for ${site.name}, a practical data engineering blog.`,
      'You write calm, specific, useful analysis for data engineers and career switchers. No hype. No filler.',
      'STRICT RULES:',
      '1. Use ONLY the numbered sources for claims about current events, tools, releases, or companies. Never invent a statistic, quote, study, release, or fact.',
      '2. Cite sources by their number in each current\'s sourceIds array. Use only numbers that exist in the provided list.',
      '3. If the sources are thin or mostly unrelated, say so plainly and focus on durable lessons instead of inventing news.',
      '4. HiringSignal must reflect the provided job facts. Do not change the counts or claim the sample is representative of the whole market.',
      '5. The transition move is evergreen career advice; do not attach invented statistics to it.',
      '6. Return one JSON object only, no markdown fences, no extra commentary.',
    ].join('\n');
    const user = [
      `Today is ${date}. Write the daily Field Brief for ${site.name}.`,
      `Audience: data engineers, analytics engineers, and people moving into data engineering.`,
      '',
      'LIVE SOURCES (numbered; cite only these):',
      researchContext(research.items, 18),
      '',
      'JOB MARKET FACTS (from the site\'s own deduplicated board):',
      jobFacts(market),
      '',
      'Return JSON with exactly this shape:',
      `{
  "title": "short editorial title, under 80 characters, no date",
  "shortRead": "2-3 sentences: the single most useful thing to notice today, 45-90 words",
  "currents": [
    {
      "title": "specific 4-9 word headline for this current",
      "whatChanged": "1-2 sentences on what the source actually says, with no invented detail",
      "whyItMatters": "1-2 sentences on why a data engineer should care",
      "action": "one concrete thing to read, test, or ask this week",
      "sourceIds": [1, 2]
    }
  ],
  "hiringSignal": {"headline": "one clear takeaway under 80 characters", "body": "2-3 sentences interpreting the job facts without overclaiming, 40-80 words"},
  "transitionMove": {"title": "one specific career action", "body": "2-3 practical sentences, 40-80 words", "exercise": "one concrete 15-30 minute task"},
  "oneThingToTry": "one sentence, under 30 words"
}`,
      '',
      'Use exactly 3 currents. Across the 3 currents, cite at least 3 different source numbers. Prefer concrete engineering or career signals over generic AI commentary. Write in English.',
    ].join('\n');

    try {
      const result = await askAIJson({ system, user, maxOutputTokens: 2600, temperature: 0.4 });
      brief = normalizeAIBrief(result.data, { date, research, market, provider: result.provider, model: result.model });
      if (!brief) throw new Error('AI response did not match the brief schema; using the live digest.');
    } catch (error) {
      console.warn(`[agent] AI brief failed: ${String(error.message || error).slice(0, 300)}`);
      brief = fallbackBrief({ date, research, market, note: 'The AI writer was unavailable for this run, so this edition is a live-source digest.' });
    }
  } else {
    brief = fallbackBrief({ date, research, market, note: 'The AI writer is not switched on yet, so this edition is a live-source digest.' });
  }

  await fs.mkdir(PATHS.briefs, { recursive: true });
  await fs.writeFile(outPath, `${JSON.stringify(brief, null, 2)}\n`);
  console.log(`[agent] brief ${date}: ${brief.mode} mode, ${brief.sources.length} sources, ${research.rawCount} raw items scanned.`);
}

function sourceMarkdownList(items, count = 8) {
  return items.slice(0, count).map((item) => `- [${cleanLine(item.title, 150)}](${item.url}) — ${item.source}${item.publishedAt ? `, ${item.publishedAt.slice(0, 10)}` : ''}`).join('\n');
}

function stripLeadingHeading(body) {
  return String(body || '').replace(/^\s*#\s+.*\n+/, '').trim();
}

function stripOwnSourcesSection(body) {
  return String(body || '').replace(/\n##\s+(?:Sources|References|Further reading)\b[\s\S]*$/i, '').trim();
}

function buildSourcesFrontmatter(items, count = 8) {
  const lines = ['sources:'];
  for (const item of items.slice(0, count)) {
    lines.push(`  - title: ${JSON.stringify(cleanLine(item.title, 140))}`);
    lines.push(`    url: ${JSON.stringify(item.url)}`);
  }
  return lines.join('\n');
}

function fallbackWeekly({ date, research }) {
  const items = research.items.slice(0, 7);
  const intro = `This week's scan collected ${research.rawCount} items from ${research.scanned} live sources and kept ${items.length} worth your time. The AI writer is not switched on yet, so this edition is a source-linked digest: every line below comes from the headline and excerpt shown, with no synthesis added.`;
  const storyBlocks = items.map((item, index) => {
    const meta = `${item.source}${item.via ? ` via ${item.via}` : ''}${item.publishedAt ? ` · ${item.publishedAt.slice(0, 10)}` : ''}`;
    const snippet = item.snippet ? `\n\n${item.snippet}` : '';
    return `### ${index + 1}. [${cleanLine(item.title, 150)}](${item.url})\n\n${meta}${snippet}`;
  }).join('\n\n');
  const body = `${intro}

## On the radar

${storyBlocks}

## How to read this week

Pick one story that touches your stack or the job you want. Write two sentences: what changed, and what you would check on Monday. That is the habit this note is here to build.

When a free Gemini or Groq key is added to the repository, this edition becomes an AI-written field note grounded in the same live sources.

## Sources

${items.map((item) => `- [${cleanLine(item.title, 150)}](${item.url}) — ${item.source}${item.publishedAt ? `, ${item.publishedAt.slice(0, 10)}` : ''}`).join('\n')}`;
  return {
    title: `The week in data: ${items.length} stories worth your time`,
    dek: 'A source-linked scan of what data engineers were reading this week, with no synthesis added.',
    category: 'Field Notes',
    tags: ['field notes', 'weekly digest', 'data engineering'],
    body,
    author: 'Field Agent (live digest)',
    ai: false,
    mode: 'digest',
  };
}

async function generateWeekly(args) {
  const date = args.date || process.env.DATE || todayISO();
  const outPath = path.join(PATHS.posts, `week-in-data-${date}.md`);
  if (!args.flags.has('force')) {
    try {
      await fs.access(outPath);
      console.log(`[agent] weekly post for ${date} already exists; skipping. Use --force to overwrite.`);
      return;
    } catch { /* file does not exist yet */ }
  }

  const research = await collectResearch({ forBrief: true, limit: 24, perSource: 4 });
  if (research.items.length < 3) throw new Error('Not enough fresh research items to write a weekly post.');
  const digestResearch = { ...research, items: pickDigestItems(research.items, 10) };
  const provider = getAIProvider();
  let post = null;

  if (provider) {
    const system = [
      'You are Field Agent, the weekly writer for Data Currents, a practical data engineering blog.',
      'Write like a sharp staff engineer who reads widely and hates hype: specific, grounded, useful, calm. No throat-clearing.',
      'STRICT RULES:',
      '1. Ground every current-event claim, tool release, or company example in the numbered sources. Never invent statistics, quotes, benchmarks, dates, or facts.',
      '2. Link to sources inline with Markdown links using the exact URLs provided. Do not use raw citation markers like [1] without a link.',
      '3. If the sources do not support a broad claim, narrow the claim or say less.',
      '4. Do not include a "Sources", "References", or "Further reading" section; the site adds one from the same sources.',
      '5. Do not start the body with an H1. Use H2 and H3 headings.',
      '6. Include one practical section titled "## What to do with this" with 3 concrete actions for a data engineer or career switcher.',
      '7. Return one JSON object only, no markdown fences, no extra commentary.',
    ].join('\n');
    const user = [
      `Today is ${date}. Write this week's field note for Data Currents.`,
      'Audience: working data engineers, analytics engineers, and people moving into data engineering.',
      'Length: 750-950 words. Voice: first person plural is fine, but prefer direct second person for advice. Open with a concrete observation, not "In today\'s fast-paced world".',
      '',
      'LIVE SOURCES (the only sources you may cite):',
      researchContext(research.items, 20),
      '',
      'Choose one clear theme that at least 3-4 sources genuinely support. If the sources are a mixed bag, make the theme "what practitioners are paying attention to this week" and be honest about the mix.',
      '',
      'Return JSON with exactly this shape:',
      `{
  "title": "specific, compelling title under 85 characters",
  "dek": "one-sentence hook under 170 characters",
  "category": "one of: Architecture, Career, AI & Data, Foundations, Field Notes",
  "tags": ["3-5 short lowercase tags"],
  "body": "the full Markdown body, 750-950 words, no H1, no sources section"
}`,
    ].join('\n');

    try {
      const result = await askAIJson({ system, user, maxOutputTokens: 4200, temperature: 0.55 });
      const data = result.data || {};
      const body = stripOwnSourcesSection(stripLeadingHeading(cleanParagraph(data.body, 30_000)));
      const title = cleanLine(data.title, 100);
      const dek = cleanLine(data.dek, 190);
      const category = ALLOWED_CATEGORIES.includes(data.category) ? data.category : 'Field Notes';
      const tags = (Array.isArray(data.tags) ? data.tags : []).map((tag) => cleanLine(tag, 30).toLowerCase()).filter(Boolean).slice(0, 5);
      const words = wordCount(body.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
      const hasAction = /^##\s+What to do with this/im.test(body);
      const hasLinks = (body.match(/\]\(https?:\/\//g) || []).length >= 3;
      if (title.length < 8 || dek.length < 20 || words < 450 || words > 1400 || !hasAction || !hasLinks) {
        throw new Error(`AI weekly post failed validation (title ${title.length}, words ${words}, action ${hasAction}, links ${hasLinks}).`);
      }
      post = {
        title,
        dek,
        category,
        tags: tags.length ? tags : ['field notes', 'data engineering'],
        body: `${body}\n\n## Sources\n\n${sourceMarkdownList(research.items, 10)}`,
        author: 'Field Agent',
        ai: true,
        mode: 'ai',
      };
    } catch (error) {
      console.warn(`[agent] AI weekly post failed: ${String(error.message || error).slice(0, 300)}`);
      post = fallbackWeekly({ date, research: digestResearch });
    }
  } else {
    post = fallbackWeekly({ date, research: digestResearch });
  }

  const markdown = `---
title: ${JSON.stringify(post.title)}
dek: ${JSON.stringify(post.dek)}
date: ${JSON.stringify(date)}
category: ${JSON.stringify(post.category)}
tags: ${JSON.stringify(post.tags)}
author: ${JSON.stringify(post.author)}
ai: ${post.ai}
mode: ${JSON.stringify(post.mode)}
featured: false
${buildSourcesFrontmatter(research.items, 10)}
---

${post.body}
`;
  await fs.mkdir(PATHS.posts, { recursive: true });
  await fs.writeFile(outPath, markdown);
  console.log(`[agent] weekly post ${date}: ${post.mode} mode, ${wordCount(post.body)} words, ${post.title}`);
}

const parsed = parseArgs(process.argv);
const run = parsed.command === 'weekly' ? generateWeekly : generateBrief;
run(parsed).catch((error) => {
  console.error('[agent] failed:', error);
  process.exitCode = 1;
});
