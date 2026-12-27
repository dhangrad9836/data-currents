---
title: "The pipeline is not the product"
dek: "A pipeline that runs is not the same as a pipeline that earns trust. Reliability is the product."
date: "2026-12-26"
category: "Architecture"
tags: ["reliability", "data contracts", "observability"]
author: "Data Currents Editors"
ai: false
featured: true
sources: []
---

A green checkmark in an orchestrator feels like success. The DAG finished. The table exists. Nobody has emailed yet. It is a low bar. The real job is turning raw events into data someone can use without checking it twice.

A pipeline is a delivery mechanism. The product is trustworthy data, available when promised, at a cost the business can defend. If a job succeeds but the revenue table is empty, late, or quietly double-counted, it failed. The user found out before the monitoring did.

## "It ran" is not a success metric

A completed task only proves the process exited. It says nothing about whether the output is complete, fresh, or correct. A useful service definition is closer to a product promise:

> For a named audience, this dataset is complete for [time window], available by [deadline], tested against [rules], and owned by [team].

That sentence changes the engineering. Deadlines become design inputs. Tests become acceptance criteria. Cost and ownership get names. The pipeline stops being an art project and starts being a service.

## Five parts of reliability

### 1. Data contracts

A data contract is an agreement between the people who produce data and the people who use it. It covers field names and types, nullability, valid values, uniqueness, freshness, and who to call when something breaks. For an `orders` table, that might mean `order_id` is unique, `status` comes from a fixed set, `updated_at` is in UTC, and a schema change needs a review before release.

You do not need a vendor. Write contracts for your five most important tables. Add assertions in dbt, a warehouse constraint, or an ingestion check. The goal is to make change visible before it becomes an incident.

### 2. Freshness and completeness promises

"Fresh" means different things to finance and fraud. A daily close can accept data from this morning. An operations dashboard cannot. Define the deadline per dataset and per tier:

- **Tier 1:** the business stops without it. Tight deadline, active alerting, a named on-call owner.
- **Tier 2:** important, but a short delay is tolerable. Alert during working hours.
- **Tier 3:** informational. A dashboard badge is enough.

Measure two separate things. Freshness is the age of the newest record or the delay from source event to availability. Completeness is how much of the expected window arrived. A table can be perfectly fresh and missing half of yesterday.

### 3. Observability

Most teams begin with task alerts. That is necessary but not enough. Useful data observability checks for:

- **Freshness:** the newest row is older than allowed.
- **Volume:** row counts fall outside a normal range.
- **Schema:** a column disappears or changes type.
- **Distribution:** null rates, category values, or numeric ranges shift sharply.
- **Lineage:** a failed upstream model explains several downstream warnings at once.

Alert on user impact, not on every suspicious number. Every page needs a runbook: what the user sees, how to confirm the problem, where to look, how to stop the bleeding, and who owns the fix. An alert without a next step is just noise with a timestamp.

### 4. Cost as a first-class signal

A reliable pipeline that scans a whole warehouse every hour is not healthy. Put cost on the same dashboard as runtime and failures. Track daily spend by job or model, bytes scanned per run, and the cost of the biggest consumers. Watch for the usual suspects: repeated full refreshes, `SELECT *` between layers, missing partitions, small files, and forgotten development schemas.

The goal is not the lowest bill. It is knowing which datasets cost a lot and deciding whether their value justifies it.

### 5. Ownership

Every critical dataset needs a team, not a person. A team survives holidays and job changes. Ownership includes intake, change review, deprecation notices, and incident follow-up. When something breaks, ask "who knows this asset?" before searching Slack history.

## A failure table worth pinning

| What happened | Task status | User impact | Signal that catches it |
| --- | --- | --- | --- |
| Upstream API returns an empty page | Success | Yesterday's dashboard repeats | Row-count anomaly, freshness |
| Duplicate events replayed after retry | Success | Revenue is overstated | Uniqueness test, idempotent merge |
| Source renames `country_code` | Failure | Dashboard cannot build | Schema test, contract review |
| Job runs late every Monday | Success, late | Morning meeting has no numbers | SLA freshness alert |

None of the first four are caught by "did the task exit zero?" alone.

## A practical checklist

For each important dataset, answer these before calling it done:

- Who uses it, and what decision does it support?
- What is the promised arrival time, and what happens if it is missed?
- What are the uniqueness, completeness, and validity rules?
- Is the output idempotent when a job runs twice?
- Which alert fires, who receives it, and what does the runbook say?
- Who owns the source contract, and how do changes reach us?
- How do we backfill after a bug, and how do we know it worked?

The answers do not need a platform team or a large budget. They need someone to write them down and treat them as part of the build.

## The takeaway

A working pipeline is the starting line. The product is data people can trust without sending a "hey, is this right?" message. Start with contracts and deadlines for your most important tables, add tests and impact-based alerts, put cost and ownership next to them, and keep the promise specific. Reliability is less glamorous than a new streaming stack, and far more valuable.

## Further reading

- [Apache Airflow documentation](https://airflow.apache.org/docs/)
- [dbt documentation](https://docs.getdbt.com/)
- [OpenLineage documentation](https://openlineage.io/docs/)
