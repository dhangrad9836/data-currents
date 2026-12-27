---
number: 3
slug: "build-the-first-pipeline"
title: "Build the first pipeline"
summary: "Extract data with Python and load it safely so reruns never create a mess."
week: 2
minutes: 45
quiz:
  - question: "What makes a data load idempotent?"
    options: ["It always inserts duplicate rows", "It runs only once by hand", "Rerunning it with the same input gives the same table state", "It deletes the source data"]
    answer: 2
    explanation: "Idempotency means a repeated run produces the same result, which is essential for retries and backfills."
  - question: "Where should an API key live?"
    options: ["In the README", "In an environment variable or secret store", "In the commit message", "In the raw data folder"]
    answer: 1
    explanation: "Secrets belong outside the code repository, usually in environment variables managed by your shell or scheduler."
  - question: "Which order keeps raw data replayable while producing clean tables?"
    options: ["Clean first, raw last", "Delete raw, then transform", "Load directly into marts with no key", "Save the raw payload, clean and type it, then upsert by key"]
    answer: 3
    explanation: "Raw data is your safety copy. Cleaning and loading by a stable key makes the pipeline repeatable."
---

A pipeline earns trust when running it twice is boring. The first run loads the data. The second run does not double it. This lesson builds that habit with Python, a clear raw layer, and an idempotent load.

## Extract, then stop

Extraction should fetch data and do little else. Keep it small enough that you can rerun it while debugging.

```python
import os
import requests

def extract(url: str) -> list[dict]:
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    payload = response.json()
    return payload["orders"]
```

Read the base URL from an environment variable such as `API_URL`. Never hardcode an API key. If the endpoint paginates, loop until there are no more pages, and stop if the response shape is not what you expect.

Save the raw payload before transforming it:

```text
data/raw/orders/2026-12-27T061500Z.json
```

Treat raw files as append-only evidence. When a transformation breaks, you can replay the raw file instead of calling the source again.

## Split raw from clean

Raw data is messy on purpose: strings, nested objects, and fields you do not need yet. Clean data has types, a primary key, and consistent names.

A simple layout works for a first project:

- `raw`: the original API response or CSV, unchanged.
- `clean`: typed tables with one row per order, keyed by `order_id`.
- `marts`: business-ready tables that answer a specific question.

This separation gives you a safe place to debug. If a number looks wrong, ask whether the problem is extraction, cleaning, or business logic.

## Make reruns safe

An **idempotent** load gives the same result no matter how many times it runs. The easiest pattern is an upsert: insert a new row, or update it if the key already exists.

Here is a complete example with Python's built-in SQLite database:

```python
import sqlite3

conn = sqlite3.connect("warehouse.db")
conn.execute("""
CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    amount REAL NOT NULL,
    updated_at TEXT NOT NULL
)
""")

conn.executemany("""
INSERT INTO orders (order_id, customer_id, amount, updated_at)
VALUES (?, ?, ?, ?)
ON CONFLICT(order_id) DO UPDATE SET
    customer_id = excluded.customer_id,
    amount = excluded.amount,
    updated_at = excluded.updated_at
""", clean_orders)

conn.commit()
conn.close()
```

Run this with the same input ten times and you still have one row per order. Postgres, warehouses, and most databases offer the same idea through `MERGE`, `ON CONFLICT`, or a staging table plus an update.

For a small full snapshot, delete and insert inside one transaction. For large event data, use a key and upsert. Always test the rerun; do not assume it works.

## Retries and logs

Networks fail. Retry a safe `GET` request a few times with a short wait: one second, then two, then four. Add a timeout to every request so a hung server cannot block the job forever.

Use the `logging` module instead of `print` so each run records a timestamp, row counts, and errors. Log how many rows were extracted, cleaned, inserted, and updated. Those numbers become your first debugging tool.

Read configuration from the environment:

```python
api_url = os.environ["API_URL"]
db_path = os.environ.get("DB_PATH", "warehouse.db")
```

Commit a `.env.example` file with empty values, and keep real secrets out of Git. The next lesson adds orchestration, so make each step runnable on its own now: `extract.py`, `transform.py`, `load.py`, or three functions called by one script.

## Your move

Build a two-step pipeline from a public API or a CSV file you are allowed to use.

1. Extract the data and write a raw copy with a timestamp.
2. Clean the rows in Python and upsert them into SQLite using a unique key.
3. Run the pipeline twice. Confirm the row count stays the same.
4. Change one value in the raw file, rerun, and confirm the existing row updates instead of duplicating.

Keep one sample output showing the row count after each run. It proves more than a screenshot of your code.

## Portfolio proof

Add a "Run it" section to your README with the exact commands and required environment variables. Include the rerun test output, a short note on how you handle secrets, and three sample log lines. A reviewer can now clone the project, run it, and see that you understand reliability, not just extraction.
