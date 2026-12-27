---
number: 1
slug: "see-the-system"
title: "See the system"
summary: "Map how data moves from a real source to the tables people use."
week: 1
minutes: 25
quiz:
  - question: "Which stage turns raw events into clean business tables?"
    options: ["Serve", "Transform", "Ingest", "Store"]
    answer: 1
    explanation: "Transformation applies business logic, types, and joins so raw data becomes a trustworthy table."
  - question: "A daily sales report is usually best served by which default?"
    options: ["A streaming job with no storage", "A manual spreadsheet export", "A batch pipeline", "A dashboard with no pipeline"]
    answer: 2
    explanation: "Daily reporting does not need second-by-second latency, so a scheduled batch pipeline is simpler and easier to recover."
  - question: "Which role most directly owns reusable ingestion pipelines and their reliability?"
    options: ["Data engineer", "Product designer", "Financial analyst", "Technical writer"]
    answer: 0
    explanation: "Data engineers build and maintain the pipelines that move data reliably from sources into usable storage."
---

Data engineering can look like a wall of tools and job titles. Step back, and the job is easier to see: you make data dependable enough that other people can use it without checking it by hand. This lesson gives you a map you can reuse for every project.

## What a data engineer actually ships

A data engineer ships working data products. The most common product is a table that is fresh, correct, documented, and ready to query. A pipeline is the machine that keeps that table up to date.

That distinction matters when you plan a project. "I built an Airflow DAG" describes activity. "I deliver a daily orders table that is tested for duplicates and freshness" describes an outcome. Employers hire for the outcome, even when the job post lists tools.

You will still write code, fix failures, and tune queries. But every technical choice should answer one question: does this help someone trust and use the data?

## Follow the data

Most pipelines move through five stages:

- **Source:** the app database, payment provider, event stream, or CSV export where data is created.
- **Ingest:** copy data from the source. This can pull an API or read files that arrive in storage.
- **Store:** land the data raw, or load it into a warehouse or lakehouse.
- **Transform:** clean, type, deduplicate, join, and model the data into business tables.
- **Serve:** publish tables, views, or metrics that analysts, applications, or dashboards query.

A useful mental model is a water system. Sources are taps, ingestion is plumbing, storage is the tank, transformation is treatment, and serving is the tap people drink from. If the water is dirty, nobody cares how shiny the pipes are.

## Batch or streaming?

In a **batch** pipeline, you process a chunk of data on a schedule. You might load yesterday's orders at 06:00 every day. Batch is usually cheaper, simpler to test, and easier to recover because you can rerun one date.

In a **streaming** pipeline, records are processed as they arrive. You might track delivery drivers' locations within seconds. Streaming is the right choice when a delay causes real harm or loses real value.

Start with batch unless you can explain why the freshness requirement demands streaming. Plenty of "real-time" needs can be met by a micro-batch job that runs every few minutes. Choose the simplest design that meets the need.

## Who does what

The titles overlap, especially on small teams.

- A **data engineer** builds ingestion, pipelines, storage, and reliability.
- An **analytics engineer** focuses on modeled tables, metrics, and the semantic layer that analysts and BI tools use.
- A **data platform engineer** focuses on infrastructure, access, tooling, and developer experience.

In a small company, one person may do all three. For your first project, do not worry about the title. Focus on moving data safely from a source to a useful table.

## Map a real product

Take a food delivery app. Orders come from the customer app, payment updates come from a payment provider, menu changes come from restaurants, and courier locations come from drivers' phones.

You might load orders and payments in a nightly batch, while keeping courier locations in a streaming pipeline. An analyst uses an orders table to report weekly revenue. Operations uses a delivery-status table to spot late orders.

Now name a failure. What if an order event arrives twice? You would deduplicate on `order_id`. What if payments arrive a day late? Your report must handle that delay. This is the real work: thinking through what can go wrong.

## Your move

Pick a product you use: a banking app, a music service, a gym booking site, or something at your job. Spend twenty minutes drawing five boxes: source, ingest, store, transform, and serve.

Then write one sentence for each item:

1. The main source and what creates the data.
2. How fresh the data must be.
3. Who consumes the final table.
4. One likely failure.
5. One table name and what a single row means.

Keep the diagram rough. A photo of a whiteboard is fine. The goal is to show that you can see a system before you touch a tool.

## Portfolio proof

Put the diagram at the top of your project README. Under it, add three short bullets: the source, the freshness target, and the main failure mode you designed for. Commit them with a message like `docs: map order data flow`. A reviewer can now understand your project in thirty seconds.

Next, you will learn how to turn that flow into tables that do not lie.
