# Data Currents

**A field guide to data engineering.** A source-linked blog, a daily research brief, a job board that refreshes every morning, a free six-lesson mini course, and a browser editor for the site owner. It builds as a static site and publishes free on GitHub Pages.

- **Live site:** <https://dhangrad9836.github.io/data-currents>
- **Repository:** <https://github.com/dhangrad9836/data-currents>
- **Stack:** Node.js 22+, a small static-site generator (`scripts/build.mjs`), plain CSS and browser JavaScript, GitHub Actions. No framework, no database, no paid server.

## What is in the site

| Area | Path | What it does |
| --- | --- | --- |
| The Journal | `/journal/` | Essays on architecture, careers, AI in data, and foundations. Every post is labelled **Editorial**, **AI-written**, or **Auto digest**. Drafts stay hidden. |
| The Field Brief | `/brief/` | A daily read built from live public feeds: three currents, a hiring signal from the site's own job snapshot, one career move, and numbered sources. |
| The Board | `/jobs/` | Data engineering roles pulled from public job feeds every morning, deduplicated, tagged, searchable, filterable, saveable, and credited to the source. |
| The First Pipeline | `/course/` | Six free lessons (about 3.5 hours) that end with one tested, documented project. Quizzes and progress are stored only in the reader's browser. |
| Editor's desk | `/studio/` | Owner-only browser editor. Writes Markdown straight to `content/posts/` on GitHub with a fine-grained token. Not indexed by search engines. |
| About | `/about/` | How the agent works, editorial standards, source credits, FAQ. |

Also generated: `/feed.xml`, `/jobs.xml`, `/sitemap.xml`, `/robots.txt`, and `404.html`.

## How it fits together

```text
content/            Markdown posts, course lessons, brief JSON, site settings
lib/                config, AI adapter, research helpers, HTML components, pages
scripts/            build, dev server, job refresh, brief/weekly agent, answer-issue, checks
public/             CSS, browser JS, favicon, generated jobs.json
.github/workflows/  deploy, daily refresh, weekly post, answer reader questions
```

There is no runtime server. `npm run build` renders `dist/`, and GitHub Pages serves that folder.

- **Search first, write second.** `lib/research.mjs` reads RSS feeds, Google News RSS, Hacker News (Algolia), and the local job snapshot. Every source gets a number and a link.
- **AI is optional and server-side only.** `lib/ai.mjs` supports Google Gemini (default free-tier model `gemini-2.5-flash-lite`) or Groq (`openai/gpt-oss-120b`). The model only synthesizes the numbered sources. Keys live in GitHub Actions secrets and never reach the browser.
- **No key? Still useful.** Without a key (or if the model fails or returns a bad shape), the agent writes a clearly labelled **live-source digest**: real headlines, excerpts, and sources with no synthesis. It never pretends an AI wrote it.
- **Jobs are facts, not AI output.** Counts, skills, families, and "new" flags come from `public/data/jobs.json`, built by the refresh script, never from the model.

## Run it locally

Requires **Node.js 22 or newer**.

```bash
npm install
npm run jobs     # fetch the current job snapshot into public/data/jobs.json
npm run brief    # write content/briefs/YYYY-MM-DD.json (live digest without a key)
npm run dev      # build, then serve http://localhost:3000
```

Useful checks:

```bash
npm run check    # validates posts, lessons, quizzes, briefs, jobs, site config
npm run build    # static output in dist/
```

`npm run dev` builds first, then serves `dist/` on `0.0.0.0:3000`. Re-run `npm run build` after changes (the dev server does not watch files). To test AI locally, put `GEMINI_API_KEY=...` or `GROQ_API_KEY=...` in your shell or a local `.env` that you source yourself; never commit it.

## Publish on GitHub Pages

The repository is already set up for Pages through GitHub Actions (`build_type: workflow`). If you are recreating it or need to check the settings:

1. Push the project to a public repository with `main` as the default branch.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. In **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions**. This lets the daily and weekly workflows commit refreshed briefs and posts back to `main`.
4. Open **Actions → Deploy site to GitHub Pages → Run workflow** (or push to `main`). The deploy workflow installs dependencies, refreshes the job snapshot, builds `dist/`, and deploys it.
5. The site appears at `https://<owner>.github.io/data-currents/`. The URL is set in `content/site.json` (`url`). If you rename the repository or use a custom domain, update it there and in `lib/config.mjs` if needed.

**Note about `public/data/jobs.json`:** it is generated, not hand-edited. The deploy workflow runs `npm run jobs` before building, so a fresh clone or first deploy still gets a working board without committing a snapshot.

## Set up the free AI writer (optional)

1. Create a free API key at **Google AI Studio** (for Gemini) or **Groq Cloud**.
2. In the repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Add one of these:

| Secret | Provider | Default model | Optional repository variable |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Google Gemini | `gemini-2.5-flash-lite` | `GEMINI_MODEL` |
| `GROQ_API_KEY` | Groq | `openai/gpt-oss-120b` | `GROQ_MODEL` |

Gemini is used when both keys exist. `GEMINI_MODEL` and `GROQ_MODEL` are optional repository **variables** (same settings screen, **Variables** tab).

Free tiers change and have rate limits. If the provider is rate-limited, unavailable, returns malformed JSON, or the key is missing, the site automatically falls back to the live-source digest and labels it as such. Check the workflow log for the reason. GitHub Models is not used.

## Reader questions: Ask the Field Agent

On `/brief/`, the **Ask the Field Agent** panel opens a prefilled GitHub issue in the repository. Nothing is sent from the static page itself; the reader presses **Create** on GitHub.

- `.github/ISSUE_TEMPLATE/ask-the-agent.md` adds the `agent-question` label and the `[Ask]` title prefix. The labels `agent-question`, `agent-working`, and `agent-answered` are already created in the repository; if you recreate the repo, create them too (GitHub only applies template labels that exist).
- `.github/workflows/answer-question.yml` runs `scripts/answer-issue.mjs` when an issue is opened with `[Ask]` in the title or the `agent-question` label. It refreshes the job snapshot first, then researches. The owner can rerun it from **Actions → Answer reader questions → Run workflow** with an issue number; a rerun updates the existing agent comment instead of posting a duplicate.
- The script searches live sources for the question, finds related roles on the local job board, and then:
  - asks the configured AI model for a cited, 170–300 word answer with key points and next steps; or
  - without a key, posts a source-first answer with on-topic sources, the skills most requested across open roles on the board, and related roles.
- It writes the answer in a comment with a hidden `<!-- data-currents-agent -->` marker, adds `agent-answered`, removes `agent-working`, and closes the issue. Questions are public; readers are warned not to include private information.
- The brief page reads public `agent-question` issues from `api.github.com` in the browser and shows the newest answered ones. Unauthenticated GitHub API requests are limited (about 60 per hour per IP), so the panel shows a "check back" or GitHub fallback link if the limit is hit.

If an answer does not appear, make sure the issue title starts with `[Ask]`, Actions are enabled, and the workflow has `issues: write` permission (it is declared in the file). Questions asked through the site open a new issue, so the reader must complete the GitHub form.

## Publish your own content

### Option A — the Editor's desk (no local setup)

1. Create a **fine-grained personal access token**: GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Repository access: **Only select repositories** → `dhangrad9836/data-currents`.
   - Repository permissions: **Contents → Read and write**. (Metadata read-only is added automatically.) Everything else can stay at **No access**.
   - Give it an expiry date you are comfortable with.
2. Open `/studio/` on your published site and paste the token. Leave **Remember on this device** unticked on shared computers. The token is kept in this browser's local/session storage as you choose and is sent only to `api.github.com`; it is never committed or sent anywhere else.
3. Click **New post** (or select an existing published post). Fill in the title, dek, category, date, author, tags, and Markdown body. The slug fills itself; the preview tab renders a close approximation of the final layout.
4. **Save draft** commits the file with `draft: true`; it stays hidden from the public site. **Publish to the site** commits it without the draft flag. **Publish now** turns a saved draft into a live post. Later edits use **Update live post**.
5. GitHub Pages rebuilds in about one to two minutes after the commit. **Disconnect** removes the token from the browser.

Errors shown in the editor map to token problems: `401` means the token is invalid or expired; `403` means Contents write access is missing; `404` means the token cannot see the repository.

### Option B — Markdown in the repository

Create `content/posts/my-post.md`:

```markdown
---
title: "A clear, specific title"
dek: "One sentence that tells the reader why this matters."
date: "2026-12-27"
category: "Architecture"   # Architecture | Career | AI & Data | Foundations | Field Notes
tags: ["pipelines", "reliability"]
author: "Your Name"
ai: false
featured: false
sources: []
---

## First heading

Write the post here...
```

Add `draft: true` to keep a post out of the build. `npm run check` validates frontmatter, categories, and source URLs.

## Automations and schedules

| Workflow | File | Trigger | What it does |
| --- | --- | --- | --- |
| Deploy site | `.github/workflows/deploy.yml` | Push to `main`, manual | `npm ci` → `npm run jobs` → `npm run build` → deploy `dist/` to Pages. |
| Daily refresh | `.github/workflows/daily.yml` | `17 6 * * *` (06:17 UTC) + manual | Refreshes jobs, writes today's brief, commits `content/briefs/` and `public/data/`, builds, deploys. |
| Weekly field note | `.github/workflows/weekly.yml` | `31 8 * * 1` (Mondays 08:31 UTC) + manual | Refreshes jobs, writes `content/posts/week-in-data-YYYY-MM-DD.md`, commits it, builds, deploys. |
| Answer reader questions | `.github/workflows/answer-question.yml` | Issue opened with `[Ask]` / `agent-question`, manual (issue number) | Refreshes jobs, researches and answers in a public comment, labels, closes. Reruns update the same comment. |

Notes:

- Cron times are UTC. GitHub sometimes delays scheduled runs during busy periods; use **Run workflow** in the Actions tab to run one immediately.
- `node scripts/agent.mjs weekly --force` overwrites an existing weekly post for the same date; without `--force`, the script skips dates that already have one.
- A weekly run on a fresh clone works without an existing `public/data/jobs.json` because the workflow runs `npm run jobs` first.
- The AI writer is only called in these workflows (never in the browser). `GEMINI_API_KEY` / `GROQ_API_KEY` are passed only to the brief, weekly, and answer steps.

## Sources and attribution

Job listings belong to their original sources and employers. Each card links to the original listing and names its source. Source credits and usage notes live in `content/site.json` (`jobSources`) and on `/jobs/#sources` and `/about/#credits`.

Current job feeds: **Jobicy**, **Remote OK**, **Remotive**, **Arbeitnow**, **We Work Remotely**, **DataJobs.io**, and **Jobs Every Hour**. Remote OK, Remotive, DataJobs.io, and Jobs Every Hour ask for credit or a link back; the site does that on every card and in the footer. Feed availability changes, so the mix of sources on any given day can differ.

Research feeds: Start Data Engineering, Analytics Engineering Roundup, Seattle Data Guy, DataEngineer Hub, DataStackSignals, Data Engineering Weekly, Google News RSS (data engineering queries), and Hacker News via Algolia. The agent only cites sources in its numbered list for current-event claims. Current-event items are headlines and excerpts; always check the original before relying on a detail.

## Handy commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build and serve the site locally on port 3000. |
| `npm run build` | Render the full static site into `dist/`. |
| `npm run check` | Validate posts, course lessons and quizzes, briefs, jobs, and site config. |
| `npm run jobs` | Refresh `public/data/jobs.json` from the public job feeds. |
| `npm run brief` | Write `content/briefs/YYYY-MM-DD.json` for today (or `node scripts/agent.mjs brief --date YYYY-MM-DD`). |
| `npm run weekly` | Write this week's field note (skip if today's exists; add `-- --force` to overwrite). |
| `npm run answer` | Answer one issue locally; needs `GITHUB_TOKEN`, `GITHUB_REPOSITORY=owner/repo`, and `ISSUE_NUMBER`. |

## Customize

- **Name, tagline, description, URL, owner, repository:** `content/site.json`. If you rename the repo, update `url`, `repoName`, `repo`, and check `OWNER`/`REPO`/`BASE` in `lib/config.mjs`. The base path for local preview is derived from the project path used by the build.
- **Job source credits:** `content/site.json` → `jobSources`.
- **Colors, fonts, spacing:** CSS variables at the top of `public/assets/css/styles.css`.
- **Feed lists and topic keywords:** `FEEDS` in `lib/research.mjs` and job-feed definitions in `scripts/refresh-jobs.mjs`.
- **Evergreen career moves and weekly tips:** `TRANSITION_MOVES` and `THINGS_TO_TRY` in `scripts/agent.mjs`.
- **Course or posts:** add Markdown files in `content/course/` or `content/posts/`. Lessons need `number`, `slug`, `title`, `summary`, `week`, `minutes`, and exactly three `quiz` questions with four options each.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Pages URL returns 404 | Pages source is not set to **GitHub Actions**, or the deploy workflow failed. Check **Settings → Pages** and the **Actions** tab. |
| Daily or weekly workflow fails at `git push` | Workflow permissions are read-only. Set **Settings → Actions → General → Workflow permissions → Read and write permissions**. |
| Job board says it could not load | `public/data/jobs.json` is missing from the build. Run `npm run jobs` locally, or rerun the deploy workflow, which refreshes jobs before building. |
| Brief still says "Live digest" | No AI key is visible to the workflow, the key is invalid, quota is exhausted, or the model returned a shape that failed validation. Check the workflow log for `[agent] AI ... failed`. Confirm the secret is a **repository** secret, not an environment secret. |
| Reader question issue gets no answer | Title must start with `[Ask]` or carry the `agent-question` label; confirm Actions are enabled and the issue is not a pull request, and that the `agent-question` / `agent-working` / `agent-answered` labels exist. Rerun the **Answer reader questions** workflow from the Actions tab and enter the issue number. |
| Editor's desk cannot connect | Use a fine-grained token with repository access to this repo and **Contents: Read and write**. `401` = invalid/expired token, `403` = permissions, `404` = repository not selected for the token. |
| Ask form opens nothing | The browser blocked the new tab. Use the fallback link that appears under the form, or allow pop-ups for the site. |
| Fonts look like system defaults | Run `npm install`; the build copies the font files from the `@fontsource-variable` packages into `dist/assets/fonts/`. |
| `npm run check` warns about stale jobs | The snapshot is more than 48 hours old. Run `npm run jobs`. |

## Limits and honest caveats

- This is a static site: there is no login, database, or server. Course progress and saved jobs live in the reader's browser only.
- The AI writer is free-tier and optional. Models can be wrong even when they cite sources; every AI-written or AI-assisted item is labelled and links to its sources. Nothing here is a guarantee of employment.
- Job feeds are third-party public feeds. Listings can be stale, duplicated across sources, or removed by the original site; always confirm on the original listing. The board is a sample of public feeds, not a census of the market.
- Reader Q&A uses GitHub Issues and the public GitHub API, so questions are public, and unauthenticated browser reads share GitHub's per-IP rate limit.
- The Studio token lives in the browser. Use a fine-grained token limited to this repository with Contents access, keep an expiry on it, and disconnect on shared devices.
- Scheduled workflows can be delayed by GitHub, and free AI tiers can change. The fallback digest keeps the site publishing even when AI is unavailable.
