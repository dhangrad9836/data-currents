---
title: "Where AI fits in a data platform (and where it does not)"
dek: "Use probabilistic tools where mistakes are cheap to catch, and deterministic code where the numbers must hold."
date: "2026-12-20"
category: "AI & Data"
tags: ["ai", "semantic layer", "governance"]
author: "Data Currents Editors"
ai: false
featured: false
sources: []
---

The useful question is not whether AI can write SQL. It can. The useful question is where a probabilistic assistant reduces work without weakening trust, and where it adds risk.

A data platform is a set of promises: revenue means this, access follows this rule, this number arrives by this time. AI can help people find and understand those promises. It should not silently change them.

## Where AI fits well

### Discovery and documentation

Most warehouses are poorly described. Tables have cryptic names, columns lack definitions, and lineage lives in someone's memory. AI is genuinely helpful here. Point it at schema metadata, query history, and existing docs, and ask for draft descriptions, candidate join keys, and plain-language summaries of complex models.

The key word is draft. A human owner reviews and publishes. The assistant can do a first pass across hundreds of tables; it cannot know that finance uses a different definition of "active customer" unless that definition is supplied.

### Text-to-SQL behind a semantic layer

The worst version of text-to-SQL hands a model raw table names and lets it guess. It will produce plausible SQL, join on the wrong key, forget refunds, and answer with confidence.

The better version constrains the model to a governed semantic layer: approved metrics, dimensions, filters, and join paths. The model translates a question into a query against those definitions. It states its assumptions and shows the SQL. The user can inspect and correct it.

Guardrails that matter:

- Read-only credentials, with row limits and statement timeouts.
- A curated set of datasets and certified metrics, not every table in the warehouse.
- A visible "not sure" path. Ambiguous questions should trigger a clarifying question or a handoff, not a guess.
- Logging of every question, query, and user correction for review.
- Clear labels: this is an assistant, and the reported number is only as good as the metric definitions.

### Incident triage and postmortems

When a dashboard breaks, an assistant can assemble the timeline: which upstream job ran late, what deployed, which tests failed, and who changed the model. It can draft an incident summary and suggest checks. The on-call engineer still decides what to roll back.

### Drafting tests, migrations, and docs

AI is good at proposing not-null or accepted-value tests after seeing a sample of data, outlining a migration plan, or explaining an unfamiliar query. Treat these as proposals in a pull request. A reviewer checks them like any other code.

## Where AI does not fit

### Core transformations that move money or status

If a table feeds financial reporting, billing, regulatory filings, or access decisions, the transformation should be deterministic: versioned code, reviewed, tested, and reproducible. The same input must produce the same output. Generative models do not belong in that path just because they can write SQL.

### Permissions and policy decisions

Access should follow explicit, auditable rules. Do not let a language model decide who can see customer data, and do not give an assistant broad credentials in hopes that a prompt will keep it safe. Policy belongs in code and identity systems.

### Silent repairs in production

An agent that notices a null spike and "fixes" values by overwriting them is a liability. It may erase the evidence of an upstream bug. Assistants can open a ticket, suggest a remediation, or prepare a dry-run change. A human or a pre-approved rule should apply production writes.

### Replacing ownership

Metadata quality is the real bottleneck. If no one owns the table, defines the metric, or updates the catalogue, an assistant will confidently repeat stale assumptions. AI makes a messy platform faster to misuse.

## What makes an AI feature work

A simple deployment path beats a flashy demo.

**Days 1–30: Fix the inputs.** Pick the twenty questions the business asks most. Write down their metric definitions and make owners and descriptions current. If the semantic layer does not cover those questions, no model can compensate.

**Days 31–60: Build an evaluation set.** Collect fifty to one hundred real questions with verified answers and edge cases. Decide what passes before you ship. Track:

| Dimension | What to check |
| --- | --- |
| Correctness | Does the result match the verified answer, including filters and time range? |
| Safety | Did it refuse out-of-scope data or unsafe requests? |
| Grounding | Are tables, metrics, and assumptions traceable to approved definitions? |
| Clarity | Would an analyst notice a wrong assumption from the response? |
| Cost and speed | Is the answer quick and cheap enough for routine use? |
| Calibration | Does confidence match accuracy? Does it ask when unsure? |

**Days 61–90: Roll out to a small group.** Start with analysts who can spot errors. Keep a feedback button. Review failures weekly, add them to the evaluation set, and fix the definitions that caused them.

## Security is part of the design

Treat table comments, uploaded files, and query results as untrusted input. A column comment can contain instructions; the assistant must never treat that text as permission. Limit tools, scope credentials, redact sensitive fields, and log actions.

## The takeaway

AI fits where drafts are cheap to review: discovery, explanation, triage, and natural-language access over governed definitions. It fits poorly where outputs must be exact and unattended. Start with metadata and a semantic layer, measure against real questions, and keep a human accountable at the boundary where data becomes a decision. The winning setup is not "AI everywhere." It is AI in the right places, on a platform solid enough to deserve it.

## Further reading

- [dbt documentation](https://docs.getdbt.com/)
- [OpenLineage documentation](https://openlineage.io/docs/)
