---
number: 5
slug: "serve-it-well"
title: "Serve it well"
summary: "Model facts, dimensions, and marts that are easy to query and cheap to run."
week: 3
minutes: 35
quiz:
  - question: "What is the main benefit of partitioning a large orders table by date?"
    options: ["It removes the need for tests", "Queries filtering by date can read fewer partitions", "It encrypts every column", "It makes every query faster regardless of filters"]
    answer: 1
    explanation: "Partition pruning lets the engine skip partitions that cannot match the date filter, reducing data scanned."
  - question: "What is the grain of the fct_orders table described in this lesson?"
    options: ["One row per customer", "One row per product", "One row per order", "One row per day"]
    answer: 2
    explanation: "The fact table holds one row per order, while customer attributes live in dim_customers."
  - question: "In dbt, what does ref('stg_orders') do?"
    options: ["Runs Python tests", "Deletes upstream tables", "Creates a dashboard", "References another model so dependencies are tracked in the right order"]
    answer: 3
    explanation: "The ref function points to another model and lets dbt build a dependency graph and run models in the correct order."
---

A table becomes a product when someone else depends on it. Serving well means organizing data so common questions are easy to answer, queries scan less data, and definitions are written down. This lesson covers the warehouse side of the job without turning it into a tool tour.

## From storage to serving

A **data warehouse** stores structured tables for SQL analytics. A **data lake** stores files and is flexible but needs organization. A **lakehouse** adds table features on top of file storage.

For your first project, start with the serving layer: which tables will people query, and what does one row of each mean? Name those outputs as **marts**. Ugly intermediate steps can live in staging; the mart should be clean and documented.

## Columnar storage and partitions

Columnar storage keeps values from the same column together. A query that reads only `order_id` and `amount` can skip unrelated columns instead of scanning entire rows. That is why analytics engines favor it.

**Partitioning** splits a table into pieces by a column such as `order_date`. A query that filters on the partition column can skip whole pieces of the table:

```sql
SELECT DATE(order_ts) AS order_date, SUM(amount) AS revenue
FROM marts.fct_orders
WHERE order_ts >= DATE '2026-12-01'
  AND order_ts < DATE '2027-01-01'
GROUP BY DATE(order_ts)
ORDER BY order_date;
```

The filter must match the partition key to help the engine prune. Partitioning every column, or creating tiny daily pieces for a small table, can create too many small files and slow things down. Partition the large tables that are filtered by a common date or region; measure before adding more.

## Shape facts and dimensions

A star schema keeps facts and dimensions separate.

- `fct_orders` has one row per order. It contains the measures (`amount`), the foreign keys (`customer_id`, `date_key`), and the order timestamp.
- `dim_customers` has one row per customer. It contains descriptive attributes such as country, signup date, and segment.

Do not mix grains. Do not put one row of customer details on every order if that forces you to redefine the order table. Joining the fact to the dimension is cheap and keeps each table honest. Use a stable key for every dimension and test that it is unique.

## Models, not mystery SQL

A **model** is a SQL query with a declared input, output, and purpose. dbt (https://www.getdbt.com/) is a common tool for organizing models, tests, and documentation. It asks you to build in layers:

```text
sources -> staging -> intermediate -> marts
```

Staging models rename and type source columns. Intermediate models combine and reshape. Marts expose the facts and dimensions people use. In dbt, a mart model file such as `models/marts/fct_orders.sql` can be as simple as:

```sql
SELECT
    order_id,
    customer_id,
    order_ts,
    status,
    amount
FROM {{ ref('stg_orders') }}
WHERE status IS NOT NULL;
```

`ref('stg_orders')` tells dbt which model this SQL depends on, so it can build the dependency graph and run things in order. Materialization controls how the model is stored: as a view, a table, or an incremental table. Start with views for light transformations; switch to tables or incremental models when queries are slow or expensive.

## Cost and performance basics

Cloud warehouses charge for compute time or bytes scanned, so a slow query often costs money. Before optimizing, measure: how long does the query take, how much data does it scan, and who runs it?

Three practical habits reduce cost:

1. Select only the columns you need instead of `SELECT *` in production models.
2. Filter on partition keys early so the engine reads less data.
3. For large event tables, load only new or changed records with an incremental model instead of rebuilding all history.

Views save storage but recompute on every query. Tables make reads faster but use space and need refreshing. The right choice depends on the query pattern.

## Your move

Using the clean orders data from lesson 3, design two tables:

1. `fct_orders`: one row per order, with `order_id` as the key, `customer_id`, `order_ts`, `status`, and `amount`.
2. `dim_customers`: one row per customer, with `customer_id`, `country`, and `signup_date`.

Choose a partition strategy for `fct_orders` and justify it. Then write two queries: daily completed revenue and total orders per customer. For each query, name which partitions the engine can skip.

## Portfolio proof

Add a schema diagram with both tables, their keys, and their grain. Include the SQL for each table and the two example queries. Write a short note explaining your partition key, why you chose it, and how you would measure whether it helps. This shows that you can design for people who will query your data, not only for the pipeline that fills it.
