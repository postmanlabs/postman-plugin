---
name: datasets
description: Use when a collection run, mock, simulation, monitor or load test needs many rows from CSV, JSON or spreadsheet files or a Postgres, MySQL, SQL Server or JDBC database, or for `.dataset.yaml` manifests, SQL views or pm.datasets() in scripts. One live source of rows for tests, CI, mocks and load tests, no export scripts or credentials in Git. Use for requests such as "run this collection over database rows", "seed this mock with test data" or "query our test database".
---

# Datasets

A **dataset** is named, queryable tables over files and databases; a saved
**view** turns a query into reusable rows. It is the one source of rows every
workflow reads, and a `--ref-only` source re-reads the sheet, CSV or table
people already maintain, so tests don't drift from it and nobody runs an export
script. A source a dataset can't read (a Markdown table, a SQLite file) still
belongs in one: convert it to CSV or JSON and add that file `--ref-only`. A
`collection run -d` file is only for rows your own code computes at run time.

| Workflow | What it adds | Entry point |
| --- | --- | --- |
| Collection runs | One iteration per row | `collection run --iteration-data-dataset <path-or-id> --iteration-data-view <name-or-id>` |
| Test scripts | Expected values queried, not hard-coded | `collection run --dataset <path-or-dir>`, then `pm.datasets(<datasetId>)` |
| Mocks and simulations | Answers from real records | `mock run` / `simulation run --dataset <path-or-dir>` (**api-mocking**) |
| Flows | One flow run per row | `flows run --iteration-data-dataset … --iteration-data-view …` (**flows**) |
| Monitors | The test cases, on a schedule | `monitor create --dataset-id <id> --dataset-view-id <id>` (**api-monitoring**) |
| Load tests | Its own row per VU | `performance run --dataset-id <id> --dataset-view-id <id> --dataset-distribution fixed` (**performance-testing**) |
| Exploring data | SQL before writing a test | `dataset query <path-or-id> -q "<sql>"` |

## Where it lives

- **A local manifest with file sources** needs no sign-in or plan, so a
  teammate, a CI job or a mock runs it from a fresh checkout.
- **Database sources** need a sign-in and a paid plan; read
  [reference/databases.md](reference/databases.md) before adding one.
- **A workspace dataset** is what monitors and performance runs read, by ID.
  Their file sources must be added with `--upload`, which sends the file to
  Postman (a pause in **api-engineer**'s Autonomy when it may hold keys).
  `--file` alone registers a local path. Datasets are pushed with the
  workspace; there is no `dataset push`.

## Build one

```sh
Y=postman/datasets/catalog.dataset.yaml
postman dataset create $Y --name catalog
postman dataset source add -d $Y --file data/catalog.xlsx --ref-only --json
# One source per worksheet: read sources[].table (here source_Products).
# Change each value: to a path relative to the manifest: ../../data/catalog.xlsx
postman dataset query $Y -q "SELECT sku, price FROM source_Products WHERE active = 1"
postman dataset view create -d $Y -n active_products -q "SELECT sku, price FROM source_Products WHERE active = 1"
postman collection run <collection> --iteration-data-dataset $Y --iteration-data-view active_products
```

1. **Pick the source the rows really come from:** a file people edit
   (`--ref-only`, read in place on every run), a fixture you write once
   (copied into `data_dir`, a snapshot), or a database when current rows are
   the point. Done when the source is added and `dataset query` returns rows.
2. **Make `--ref-only` paths portable.** `source add` records an absolute path;
   change each `value:` to a path relative to the manifest (not `data_dir`).
   Done when the manifest holds no absolute path.
3. **Name tables plainly.** A CSV or JSON file needs `source add -n <name>`,
   which becomes its table: `users` is queried as `users`. Spreadsheets name a
   table per worksheet ([reference/spreadsheets.md](reference/spreadsheets.md)).
   Done when `dataset query` succeeds against each table name you use.
4. **Prove the query, then save the view.** Query parameters are positional
   (`$1`, `$2`, with `-p` values in order). The iteration flags need a
   parameter-free view, since the runner has no query-parameter input. Done
   when `dataset view create` succeeds and the view's row count is known.
5. **Commit** the manifest and its source files. Keep engine state (`data.db`,
   `meta.db`, `daemon.log`, caches) out of the repository. Done when
   `git status` shows only those.

For hand-edited manifest fields, read [reference/schema.md](reference/schema.md).

## Iteration or script access

`--iteration-data-dataset` with `--iteration-data-view` feeds one row per
iteration, columns as `{{variables}}`, and excludes `-d`. Repeatable
`--dataset <path-or-dir>` exposes `pm.datasets()` to scripts and creates no
iterations. Without it, a run discovers `.dataset.yaml` files in the
collection's repository; passing it turns discovery off.

`pm.datasets()` takes the manifest's dataset `id`, not its path or name, and
`executeView()` takes a view `id`. Access is lazy, invalid YAML can be skipped
with only a warning, and a rejected call nothing catches is silent, so assert
on the rows:

```js
const { rows } = await pm.datasets('<datasetId>')
  .executeQuery('SELECT id, name FROM users WHERE id = $1', ['2']);
const users = [];
for await (const row of rows) users.push(row);
pm.test('fixture rows loaded', () => pm.expect(users).to.not.be.empty);
```

On a hosted collection `--dataset` is no access-control boundary: scripts can
read any dataset the session can. Inspect a collection's data access before
running untrusted scripts with that session.

## Results that mislead

- CSV columns load as TEXT, so `CAST` before numeric comparison; spreadsheet
  columns are typed, with booleans as `1`/`0`.
- A view with no rows still runs one iteration with its `{{variables}}`
  unresolved.
- A generic server-error wrapper can hide a SQL or connection error. Read the
  structured `--json` error and its remediation, or `--debug`, to find the
  layer before retrying.
- An unknown-table error usually means a different table name; list the
  tables before concluding the data is missing.
- Deleting a dataset keeps its source files. Deleting a workspace dataset is
  permanent and repairs nothing.

## Verification

Report the queried columns and row count, local or workspace location, live or
copied sources, and federated or native execution. For an iteration run, the
iteration count matches the view's rows within the configured limits; that
shows the wiring, not that the rows cover every behavior the test needs.
