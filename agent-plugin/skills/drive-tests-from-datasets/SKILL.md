---
name: drive-tests-from-datasets
description: Use when the same API checks, runs, mocks, monitors or load tests should cover many cases from a CSV, JSON, spreadsheet or SQL database (Postgres, MySQL, SQL Server, JDBC), or when working with `.dataset.yaml` files, dataset views or pm.datasets() in scripts. Uses one live source of rows that people already maintain, instead of exported copies that drift. Use for requests such as "run these tests over every row of this sheet", "test every coupon in QA's plan" or "query our test database from a test".
---

# Drive tests and runs from datasets

One sample request tests one case. The bug is usually in the row nobody tried:
the expired coupon, the zero-stock SKU, the non-USD price. Test the cases that
already exist where people keep them.

1. **Use the rows from where they live:** a test-plan sheet, a fixture CSV,
   a database table. Don't hand-copy them into a test file. A copy drifts
   the day someone adds a case.
2. **Pick the rows with a query,** such as active products or tenants on a
   given plan, not by editing a file by hand.
3. **Check the row count before running.** An empty selection quietly tests
   nothing.
4. **Keep credentials out of the data source config.** See
   **postman:handle-auth-and-secrets**.
5. **Prefer file fixtures in PR gates** over a live database. They need no
   network, sign-in or credentials.

## With Postman

A dataset is a `.dataset.yaml` file that turns files and databases into
queryable tables. A saved view is a query you can run by name.

- `postman dataset create <path>.dataset.yaml`, then `postman dataset source
  add`, attaches a CSV, JSON, spreadsheet or database. `--ref-only` reads the
  file in place on every run, so today's rows are tested. It records an
  absolute path, so make it relative to the manifest before committing.
- `postman dataset query <path> -q "<sql>"` tries a query, and `postman
  dataset view create` saves it. CSV columns are text, so `CAST` them before
  comparing numbers.
- `postman collection run <collection> --iteration-data-dataset <path>
  --iteration-data-view <view>` runs one iteration per row, with columns as
  `{{variables}}`. `--dataset <path>` instead lets scripts call
  `pm.datasets('<datasetId>')`, which takes the manifest's `id`, not its name
  or path.
- The same dataset feeds mocks and simulations (**postman:run-against-mocks**),
  monitors (**postman:set-up-api-checks-and-alerts**) and load tests
  (**postman:load-test-an-api**). Monitors and load tests need a workspace
  dataset whose sources were uploaded. Ask before uploading anything
  sensitive.
- File datasets need no sign-in. Database sources need a sign-in and a paid
  plan, and JDBC needs Enterprise. Database credentials take `vault:<KEY>` or
  `env:<NAME>`, never a literal. `postman dataset source add --help` is
  authoritative on secrets.
- The manifest's fields are in [reference/schema.md](reference/schema.md),
  and worksheet handling is in [reference/spreadsheets.md](reference/spreadsheets.md).
  Commit the manifest and source files, but not engine state such as
  `data.db`, `meta.db` or logs.

## Verification

Report the source, the query or view, the row count, and the iterations run,
with passes and failures. Matching counts show the wiring works. They don't
show the rows cover every case.
