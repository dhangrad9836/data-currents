---
number: 4
slug: "orchestrate-and-observe"
title: "Orchestrate and observe"
summary: "Run pipeline steps in order, test the data, and know what to do when it breaks."
week: 3
minutes: 35
quiz:
  - question: "What does DAG stand for?"
    options: ["Data Access Gateway", "Direct Analytics Group", "Daily Aggregation Grid", "Directed Acyclic Graph"]
    answer: 3
    explanation: "A DAG describes tasks and their direction, with no loops, so the order of work is unambiguous."
  - question: "A data test written to return problem rows returns five rows. What does that mean?"
    options: ["The test passed", "The test failed and those rows need attention", "The data is fresh", "The pipeline had no input"]
    answer: 1
    explanation: "Tests that return offending rows pass when the result is empty. Five rows means five violations to investigate."
  - question: "Why should tasks be idempotent before you run a backfill?"
    options: ["So reruns rebuild the same result without duplicates", "So tasks run faster", "So alerts turn off automatically", "So credentials are stored in code"]
    answer: 0
    explanation: "A backfill reruns old dates. Idempotent tasks can be repeated safely without doubling data or corrupting outputs."
---

A pipeline that works once on your laptop is a demo. A pipeline that runs every morning, fails loudly, and recovers cleanly is engineering. Orchestration controls the order of work. Observability tells you whether the data is still trustworthy.

## A DAG is a promise

A **DAG**, or directed acyclic graph, is a map of tasks and dependencies. "Directed" means the arrows point from an earlier task to a later one. "Acyclic" means no loops, so the run cannot wait on itself.

For an orders pipeline, the order might be:

```text
extract -> load_raw -> build_orders -> test_orders -> publish_marts
```

Each task should be idempotent, so rerunning yesterday's date is safe. The scheduler should trigger a run when its inputs or schedule are ready, not simply because the clock says so. That is why data-aware scheduling matters.

## Pick a scheduler

You do not need the heaviest tool on day one.

- **cron** is built into Unix systems. It is fine for one or two simple jobs on one machine, though logs and dependency management are limited.
- **Apache Airflow** (https://airflow.apache.org/) is a widely used Python scheduler with mature backfills, retries, and a web UI.
- **Dagster** (https://dagster.io/) centers on data assets and their dependencies, with strong local development and testing.
- **Prefect** (https://www.prefect.io/) lets you write ordinary Python functions and turn them into scheduled flows with less infrastructure.

An Airflow DAG can look as small as this, once the imports and operators are defined:

```python
with DAG("daily_orders", schedule="0 6 * * *", catchup=False):
    extract >> load_raw >> build_orders >> test_orders
```

The syntax differs between tools, but the ideas are shared: dependencies, retries, schedules, and run history. For your first project, a bash script that stops on the first error is a valid scheduler stand-in:

```bash
set -euo pipefail
python pipeline.py extract
python pipeline.py build
python pipeline.py test
```

Move to a scheduler when you need scheduled runs, retries, and a clear history.

## Test the data, not just the code

Software tests check that your code runs. Data tests check that the output is fit to use. Four checks catch many failures:

- **Unique:** the primary key appears once. `SELECT order_id FROM orders GROUP BY order_id HAVING COUNT(*) > 1;`
- **Not null:** required fields have values. `SELECT * FROM orders WHERE customer_id IS NULL;`
- **Accepted values:** status is one of the allowed labels. For example, reject `status = 'shippd'`.
- **Freshness:** the newest row is recent enough. `SELECT MAX(updated_at) FROM orders;`

Write each test so that it returns offending rows. Zero rows means pass. Attach the test to the DAG and stop the run before broken data reaches published tables.

## Alerts need a runbook

An alert should reach a person who can act. Include the task name, the run date, the error, and a link to the logs. A channel that fires on every warning will soon be ignored.

A short runbook is more useful than a long one. For each failure, answer: What does this alert mean? What do I check first? How do I rerun only the failed step? Who owns it if the first check does not fix it? Store it next to the pipeline in the repository.

## Backfills without fear

A **backfill** reruns a pipeline for past dates after you fix a bug or add a new metric. It is where idempotency pays off.

Process one date or partition at a time, limit how many runs happen at once, and validate row counts before and after. Let the scheduler retry a failed partition instead of rerunning the whole year. Record which ranges were backfilled so the next person knows what changed.

## Your move

1. Draw the DAG for your course pipeline. Include at least four tasks and put the data tests after the build step.
2. Write three SQL tests: one for uniqueness, one for a required field, and one for accepted values or freshness.
3. Write a five-line runbook for the most likely failure.
4. Break something on purpose, such as removing the primary key or setting a status to an invalid value. Run the tests and confirm they catch it.

If you do not have a scheduler, add a `run.sh` script with `set -euo pipefail` that executes each step in order and logs the start and end time.

## Portfolio proof

Add the DAG diagram, the test queries, and the runbook to your repository. Then write a short "Failure story" section: what broke, how the test caught it, and what you changed. Interviewers learn more from how you handle failure than from a perfect first run.
