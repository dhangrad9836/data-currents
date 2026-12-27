---
title: "The 90-day map from analyst to data engineer"
dek: "A practical three-phase plan to build, harden, and present one data pipeline that proves you can do the job."
date: "2026-12-14"
category: "Career"
tags: ["career transition", "portfolio", "learning plan"]
author: "Data Currents Editors"
ai: false
featured: false
sources: []
---

Analysts make strong data engineering candidates. You already know how to ask a business question, check a number, and explain a result to someone who does not care about your SQL. What you usually lack is evidence that you can build and operate a system others depend on.

Certificates do not close that gap. Shipping one pipeline, hardening it, and telling its story clearly does. This three-phase map takes about twelve weeks at six to ten focused hours a week. If you have less time, extend the calendar rather than skipping the build.

## Weeks 1–4: Build the thinnest complete pipeline

The first month is for seeing a full path from source to answer, even if each piece is small.

**Learn just enough:** Python for files and HTTP requests, SQL, Git, and one execution environment. Pick local PostgreSQL, DuckDB, or a free tier. Do not spend these weeks comparing cloud certifications.

**What to build:** choose a public API or open dataset you find interesting. Ingest the raw response into a landing table. Model a clean table from it. Add a query or small dashboard that answers one question. Schedule the whole thing to run without you pressing a button.

Keep scope embarrassingly small: one endpoint, one entity, one final table. A weather pipeline that builds a daily temperature mart is enough. A sprawling "enterprise lakehouse" that never runs is not.

**The artifact:** a public repository with a README containing:

- One paragraph on what decision the output supports.
- A simple diagram: source → raw → model → output.
- Setup steps that work from a clean clone, including environment variables.
- The schedule, how to trigger a manual run, and known limitations.

**Reality check:** can you explain each table's grain, source, allowed lateness, and what happens if the API fails? Fix that before adding tools.

## Weeks 5–8: Harden it like someone else operates it

This phase separates a tutorial from evidence of engineering judgment.

**Add orchestration.** Move your script into Airflow, Dagster, Prefect, or cron if that is honest for the size. Name tasks clearly, set bounded retries, and avoid manual state.

**Make loads idempotent.** Running twice for the same date must not duplicate rows. Use a merge on a natural key, delete-and-insert for a partition, or append with deduplication. Prove it: run the same window twice and show identical row counts.

**Add incremental processing.** Load only new or changed records for one model. Handle late arrivals with a lookback window or merge. Document how a backfill works, then run one for a prior date.

**Add tests that would catch a real bug.** At minimum: primary-key uniqueness, not-null on critical fields, accepted values for status columns, and a relationship check between fact and dimension. Tests show you know what "correct" means.

**Add observability basics.** Log row counts per run. Alert on a failed run or test. Keep secrets out of the repository. Run tests on every pull request. Write a runbook for the three most likely failures.

**The upgrade:** add a short architecture decision record that explains one trade-off and an incident note about a failure you caused and fixed. That note shows how you think when things break.

## Weeks 9–12: Package, practice, and present

Now turn the work into a story a hiring manager can evaluate quickly.

**Finish the capstone.** Add one extension that matches the jobs you want: a quality dashboard, a second source, a cost estimate, or infrastructure as code. Do not add a tool you cannot operate. Depth reads better than breadth.

**Prepare a five-minute walkthrough.** Answer in order: What decision does this support? What is the architecture? Where does it break and how do you know? What trade-off did you make? What would you change at ten times the data? Aim for clarity.

**Reframe your analyst experience.** You are not starting from zero:

| Analyst experience | Engineering translation | Evidence to bring |
| --- | --- | --- |
| Rebuilt a monthly spreadsheet report | Automated extraction and validation | Before/after process, time saved, checks added |
| Wrote complex SQL for a stakeholder | Designed a reusable model with defined grain | Model diagram, tests |
| Investigated a metric drop | Traced lineage and found an upstream defect | Timeline, root cause, prevention |
| Managed conflicting metric definitions | Negotiated and documented one shared definition | One-page definition, example queries |

**Practice interviews out loud.** Most loops include SQL, Python data work, pipeline design, and behavioral questions. For SQL, narrate your grain and assumptions before typing. For design, start with requirements and latency before naming tools. Use specific stories from your current job and the project.

**Share the work.** Write a short post about one problem and how you fixed it. Ask a few practitioners for a specific critique. A portfolio gets you conversations, not a guaranteed job; feedback makes the next conversation better.

## Avoid tutorial hell

Three rules keep you moving:

1. **One artifact at a time.** A course is useful only if it feeds the pipeline you are building.
2. **Stop following when you can build without the video.** Use official docs and error messages next.
3. **Timebox confusion.** After thirty minutes, write down what you tried, ask a focused question, and continue. Keep a debug log; it becomes interview material.

## The takeaway

You do not need a platform team to prove you can do data engineering. You need one small pipeline that runs on a schedule, handles reruns safely, tests its output, alerts when it breaks, and comes with a clear explanation of its trade-offs. Build it, harden it, and present it. The tools are replaceable. The evidence that you can own a system is not.

## Further reading

- [Apache Airflow documentation](https://airflow.apache.org/docs/)
- [Dagster documentation](https://docs.dagster.io/)
- [dbt documentation](https://docs.getdbt.com/)
