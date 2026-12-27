---
number: 6
slug: "prove-it"
title: "Prove it"
summary: "Turn your pipeline into a portfolio project and explain it with confidence."
week: 4
minutes: 40
quiz:
  - question: "Which README section helps a reviewer run your project fastest?"
    options: ["Quickstart with exact commands", "A list of every tool you have heard of", "A long personal biography", "A screenshot of your terminal font"]
    answer: 0
    explanation: "A short, tested quickstart lets a reviewer reproduce your result without guessing at setup steps."
  - question: "When asked about a design choice, which answer is strongest?"
    options: ["Only the tool name", "The tradeoff and why you chose it", "A claim without evidence", "That a tutorial did it"]
    answer: 1
    explanation: "Showing the tradeoff and the reason behind your choice demonstrates judgment, which is what interviews test."
  - question: "What is a good 30-day next step after this course?"
    options: ["Rewrite the project in a new language every day", "Delete the repository", "Polish the README, add tests, then publish a walkthrough", "Wait until you know everything"]
    answer: 2
    explanation: "Finishing one project and explaining it clearly is more valuable than starting many projects that stay unfinished."
---

You have built, tested, and shaped a pipeline. Now make the work visible. A portfolio project is how someone who has never met you decides whether to invite you to an interview.

## Make the work visible

Your README is the front door. A busy reviewer should understand the project in thirty seconds and run it in a few minutes. Use a simple structure:

1. **Problem:** What question does this project answer? "I wanted a reliable daily view of orders from a sample API."
2. **Architecture:** One diagram with source, raw storage, clean tables, marts, and tests.
3. **Quickstart:** Exact commands, environment variables, and required versions. Aim for a fresh reader to reach the first output in under ten minutes.
4. **Data model:** Table names, grain, keys, and a simple schema diagram.
5. **Tests:** What you check and what a failure looks like.
6. **Tradeoffs:** What you chose, what you gave up, and what you would change next.
7. **Next steps:** Two or three concrete improvements.

One diagram, one sample output table, and clear commands are enough. Show a real result from your run.

## GitHub hygiene

Commit in small steps with messages such as `feat: add idempotent orders load` or `test: add duplicate order check`. A readable sequence helps.

Include a `.gitignore` for local databases, logs, virtual environments, and `.env` files. Commit `.env.example` with variable names and empty values. Never commit real API keys or personal data. If your raw data is large, include a small sample and explain how to fetch the rest. A short license is optional.

Also name files clearly. A folder like this is easy to follow:

```text
pipeline/
  extract.py
  transform.py
  load.py
models/
  fct_orders.sql
  dim_customers.sql
tests/
  test_orders.sql
README.md
```

## Explain it in three minutes

Interviews test whether you understand your own work. Prepare a short walkthrough with six beats:

- **Context:** What problem were you solving, and for whom?
- **Constraint:** What made it interesting? Limited time, a changing source, or duplicate records?
- **Decision:** Why did you choose this design? For example: "I chose SQLite and an upsert because the dataset was small and reruns had to be safe."
- **Failure:** What broke? "The API returned an order twice, which inflated totals."
- **Fix:** What did you change? "I added a primary key, deduplicated in staging, and added a uniqueness test."
- **Next:** What would you do with more time, and why?

If AI helped you, say so plainly and explain what you verified yourself. Being able to justify each line matters more than pretending you wrote everything alone.

## From project to résumé

Write bullets that name the action, the tools, and the result. Keep every claim true and measurable from the project:

> Built a Python and SQLite pipeline that loads sample order data, upserts on `order_id`, and runs five data-quality checks. Added a DAG and a runbook so reruns and backfills are repeatable.

That is stronger than "used Python and SQL." If you do not have real users, say "sample dataset" or "public API." Honesty makes the rest of the bullet believable.

## A 30-day plan

One focused project beats five unfinished ones. Here is a practical month:

- **Days 1–7:** Polish the README and diagram. Add tests for uniqueness, required fields, and freshness. Get a friend to follow your quickstart without help.
- **Days 8–14:** Add scheduling with a simple script or a scheduler such as Airflow, Dagster, or Prefect. Add one alert and a runbook.
- **Days 15–21:** Add a dbt-style model or another warehouse layer. Or make the pipeline incremental and compare a full refresh with an incremental run.
- **Days 22–30:** Record a three-minute walkthrough or write a short blog post. Ask two people for feedback, fix the top issue, and apply to a small set of roles whose descriptions match the skills you can now demonstrate.

Each week ends with one visible result, not just more study.

## Your move

Write the README outline using the seven headings above. Then write a short script for a three-minute walkthrough, covering context, decision, failure, fix, and next step. Record yourself on your phone or laptop. Watch it once and note one thing to clarify.

If you do not have a failure story yet, create one safely: load the same data twice without the primary key, observe the duplicate rows, then add the key and test. Real debugging beats a polished story.

## Portfolio proof

Publish the README with a working quickstart and a clear architecture diagram. Add your three-minute video or written walkthrough as a link. End with a short "What I would change with more time" section. Now you have something a hiring manager can read, run, and discuss with you.
