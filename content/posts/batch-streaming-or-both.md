---
title: "Batch, streaming, or both? A decision guide"
dek: "Start with how fast a decision must change, then pick the simplest system that meets it."
date: "2026-12-18"
category: "Architecture"
tags: ["batch", "streaming", "architecture"]
author: "Data Currents Editors"
ai: false
featured: false
sources: []
---

The batch-versus-streaming argument is usually backwards. It begins with a tool: Kafka, Flink, Spark, a scheduler, a warehouse. Then someone asks what problem it solves. Start with a decision and its deadline instead.

A morning dashboard, a fraud check before card approval, and a pricing page that updates every few minutes need different systems. None needs a technology label first.

## Four questions before choosing

### 1. What decision changes, and how late can it be?

Write the decision in one sentence. "A store manager schedules staff for tomorrow." "A payments system blocks a suspicious transfer before approval." "A product team reviews yesterday's funnel."

Ask how late the data can be before the decision changes. If "yesterday's numbers by 7 a.m." is acceptable, batch is the correct requirement, not a compromise. If a five-minute delay loses the transaction, batch is wrong.

Be honest about hidden latency. A pipeline that computes in two minutes but loads at the top of every hour has a worst-case delay of an hour. Users experience the full path, not one component's benchmark.

### 2. What does stale data cost?

For a monthly report, stale means waiting a day. For fraud detection, stale means approving a bad payment. For operational alerts, stale means learning about an outage from a customer.

Real-time is justified when the value of acting sooner exceeds the cost of building and running the faster path. If no decision changes within the hour, the streaming pipeline is probably expensive decoration.

### 3. What operational load can the team carry?

Batch systems fail in familiar ways: a late file, a failed job, a missed dependency. Streaming adds state, partitions, offsets, schema evolution, out-of-order events, watermarks, replay, and consumer lag. Someone must understand all of it at 2 a.m.

That is not an argument against streaming. It is an argument for staffing it. A small on-call team should think twice before adding a real-time stack for a use case that tolerates fifteen minutes of delay.

### 4. Is the event already available in real time?

Many real-time projects die at the source. An old vendor API refreshes hourly. A partner sends a nightly file. A core database has no change feed. Before designing, confirm how events reach you and who owns that path.

Change data capture (CDC) can turn database changes into an event stream, but it brings replication permissions, schema changes, tombstones, and initial snapshots. A scheduled extract is simpler when the source only offers one.

## A starting-point guide

| What the decision needs | Reasonable default | Think harder when |
| --- | --- | --- |
| Daily or weekly reporting | Batch ELT into a warehouse, modeled with SQL | The business actually checks it during the day and acts on intraday changes |
| Hourly operational dashboard | Scheduled micro-batch every 10–15 minutes | Delay causes lost revenue or safety risk |
| Seconds-level risk or personalization | Streaming or an online service path | You cannot staff on-call or the source updates hourly |
| Many consumers of the same events | An event log plus batch refinement | Every consumer rebuilds the same joins by hand |

## The hybrid pattern that usually wins

Most mature platforms are not purely batch or purely streaming. They use each where it is strongest:

1. **Capture events durably.** A message log or CDC stream records changes as they happen, kept for replay.
2. **Land raw data cheaply.** Append-only storage preserves history, including late records.
3. **Refine with batch or micro-batch.** Scheduled jobs deduplicate, clean, test, and model curated tables.
4. **Stream only the urgent path.** A few metrics or alerts get a low-latency route, fed from the same event definitions.

The hard part is not choosing two tools. It is making both paths compute the same thing. If a real-time dashboard and a nightly report calculate "active users" differently, you have two products and one argument. Shared definitions, shared tests, and clear ownership matter more than the engine.

## Inverted thinking in practice

Write a one-page decision record before any build:

- **Decision:** what action changes because of this data?
- **Owner:** who acts, and who owns the pipeline?
- **Current time to data:** how long does the decision wait today?
- **Required time to data:** what is the latest acceptable moment?
- **Correctness rule:** what must be exact, and what can be approximate?
- **Volume and shape:** events per second, burst size, and peak days.
- **History and replay:** how far back must we rebuild, and who responds to alerts?
- **Simplest option:** what would batch alone require, and what would streaming alone cost?

If the simplest option meets the deadline, choose it. Add complexity only for a named requirement.

## Common traps

- **Streaming for a dashboard nobody watches live.** The clickstream is fast; the decision is monthly.
- **Batch for a decision measured in seconds.** The nightly load cannot serve yesterday's fraud.
- **Assuming exactly-once delivery solves counting.** Design consumers to be idempotent and deduplicate on a stable event key.
- **Ignoring time semantics.** Event time, processing time, and ingestion time produce different answers for late data. State which one a metric uses.
- **No backfill or dead-letter plan.** A bug still needs history recomputed, and bad records need somewhere to go besides a silent drop.

## The takeaway

Choose the decision first, then the latency, then the tool. Batch is the right default for most reporting and analytics because it is simpler to operate. Streaming earns its complexity when a decision has seconds-level value, and a hybrid design often wins when you need both. The goal is not to be real-time. The goal is to be on time.

## Further reading

- [Apache Kafka documentation](https://kafka.apache.org/documentation/)
- [Apache Airflow documentation](https://airflow.apache.org/docs/)
- [Apache Iceberg documentation](https://iceberg.apache.org/docs/latest/)
