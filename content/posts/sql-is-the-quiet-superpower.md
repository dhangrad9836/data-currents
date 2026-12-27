---
title: "SQL is the quiet superpower"
dek: "Tools change every year. The ability to reason in SQL compounds for a career."
date: "2026-12-22"
category: "Foundations"
tags: ["sql", "career", "foundations"]
author: "Data Currents Editors"
ai: false
featured: false
sources: []
---

Data engineering has no shortage of new tools. The market is loud about orchestration, warehouses, streaming engines, and assistants that promise to write every query. Under all of it, SQL remains the language that turns rows into a trustworthy answer.

That is good news for anyone trying to break in. You need a database, a dataset, and a habit of asking why a query returns what it returns.

## Four skills that compound

### 1. Joins and grain

Most wrong queries are wrong before they are written, because the author never named the output grain. Grain means: what does one row represent? One order? One customer per day? One event?

Write it down first. "One row per customer per calendar day, in UTC." Then check each join against that grain. Joining customers to orders and grouping back to customer works only if you are careful. Joining to a second many-side table multiplies rows and inflates every sum. This fan-out is a common cause of quietly wrong dashboards.

Before adding a join, ask:

- What is the key on each side, and is it unique?
- Does the join keep all rows I need, or silently drop them?
- If the right side has multiple matches, should I aggregate before joining?
- Did a `WHERE` filter turn my `LEFT JOIN` into an inner join? Filters on the right table belong in the join condition or a later CTE.

### 2. Window functions

Window functions let you compare a row with related rows without collapsing them. They are the difference between "I can query" and "I can model."

Useful patterns:

- **Latest record per key:** `ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY updated_at DESC, ingestion_id DESC)` in a CTE, then keep row 1. Add a deterministic tie-breaker.
- **Running totals:** `SUM(amount) OVER (PARTITION BY account_id ORDER BY event_time ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`.
- **Previous value and gaps:** `LAG(event_time)` and date differences, useful for sessions and expiry logic.

Remember the order of operations: `WHERE` filters rows before windows run, so you cannot filter on `ROW_NUMBER()` in the same `WHERE` clause. Wrap it in a CTE. Make the ordering deterministic; events with the same timestamp can otherwise swap places between runs.

### 3. Query plans

You can go a long way without reading a query plan, until something takes twenty minutes. Learn `EXPLAIN` and `EXPLAIN ANALYZE` in your engine. Look for big gaps between estimated and actual rows, repeated scans, expensive joins, and steps that spill to disk.

Common fixes include filtering earlier, selecting only needed columns, removing accidental cross joins, making predicates index-friendly, and using partitions. "Add an index" is not a diagnosis. Keep a note when a rewrite makes a query faster: before, after, and why.

### 4. Incremental logic

Full refreshes are fine when data is small. They stop being fine when a daily job reprocesses years of history. Incremental models bring their own questions:

- What is the high-water mark, and which column holds it?
- How do late records get picked up?
- If a row changes, do we append a version or merge the latest state?
- What makes a rerun idempotent, so running the same window twice does not double money?

A merge on a stable unique key is a good default for current-state tables. Event tables often want append-only loads with deduplication on event ID. Date partitions let you backfill without touching everything. The SQL is half the design; the other half is how the scheduler runs it again tomorrow.

## A study plan that actually builds skill

Spend thirty to forty-five minutes a day for four weeks, and build in public. Use any relational engine with sample data. A local PostgreSQL or DuckDB database is enough; you do not need a cloud warehouse to learn joins.

- **Week 1: Grain and joins.** Take three related tables and ten business questions. For each, state the grain, write the query, and test it against a hand-checked subset.
- **Week 2: Windows and CTEs.** Solve latest status per entity, running totals, month-over-month change, and gap problems. Rewrite one nested query as named CTEs.
- **Week 3: Plans and performance.** Generate a larger table. Compare plans before and after adding an index, narrowing a scan, or pre-aggregating.
- **Week 4: Incremental and testing.** Build one table incrementally with a merge. Add uniqueness and not-null checks. Reload one day and prove the totals still match.

For each exercise, write three sentences: the grain, why the query is correct, and which edge case could break it. That reflection is where learning sticks.

## Interview traps to rehearse

- **Second-highest salary:** decide how to handle ties and `NULL`s. `DENSE_RANK` and `LIMIT 1 OFFSET 1` behave differently.
- **`COUNT(*)` versus `COUNT(column)`:** the second ignores `NULL`s.
- **`NOT IN` with `NULL`s:** one unexpected `NULL` can make the query return no rows. A `NOT EXISTS` anti-join is usually safer.
- **Deduplication without a tie-breaker:** correct today, nondeterministic tomorrow.
- **Date boundaries and time zones:** "yesterday" depends on the timezone and on whether the end date is inclusive. State your assumption.

Interviewers are testing whether you can define a problem, state an assumption, and defend the result.

## The takeaway

SQL is not the thing you learn before the real work. It is the real work: defining grain, controlling joins, using windows deliberately, reading plans, and making reruns safe. Tools will keep changing around it. Your ability to reason clearly about rows will keep paying.

## Further reading

- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [DuckDB documentation](https://duckdb.org/docs/)
- [dbt documentation](https://docs.getdbt.com/)
