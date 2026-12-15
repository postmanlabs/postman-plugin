---
name: write-api-scripts
description: Use when writing a script, cron job, data sync, migration, CLI tool or other automation whose main job is calling one or more APIs, including chaining calls where one response feeds the next. Makes it safe to rerun, careful with writes and honest about failures, and picks between plain code and a saved, runnable Postman collection. Use for requests such as "write a script that copies users from A to B", "automate this API workflow" or "run this every night".
---

# Write scripts and automations that call APIs

A script that calls APIs runs unattended, against real data, and often more
than once. Write it for the second run and for the run that fails halfway.

1. **Map the calls first.** Note which calls read and which write, what each
   one needs from the one before it, and what has to happen if one fails.
2. **Dry-run by default.** Writes need an explicit flag. Print what would
   change before changing it.
3. **Make it idempotent.** A rerun after a crash should converge, not
   duplicate. Look up before you create, use upserts or idempotency keys, and
   record progress so a rerun can resume.
4. **Handle paging, limits and retries.** See
   **postman:handle-pagination-rate-limits-and-retries**.
5. **Fail loudly.** Exit non-zero on failure, log enough to resume, and print
   a summary of counts read, written, skipped and failed.
6. **Keep credentials and targets in configuration.** See
   **postman:handle-auth-and-secrets**.

## Plain code or a collection

Write plain code when the work is mostly data transformation or belongs inside
an application. Write a Postman collection when the work is a sequence of API
calls that people will rerun, inspect and change. A collection runs its
requests in order, scripts pass values between them, and assertions mark a
step that went wrong:

- An after-response script stores a value with
  `pm.collectionVariables.set("orderId", ...)`, and a later request uses
  `{{orderId}}`.
- `postman collection run <path>` runs it in a terminal, a cron job or CI,
  with `-e` for the target environment, and exits non-zero when an assertion
  fails.
- When the workflow has to repeat on a set schedule, such as a nightly sync,
  a monitor runs the collection for you, keeps each run's history, alerts on
  failure, and needs no machine of your own. See
  **postman:set-up-api-checks-and-alerts**.
- **postman:drive-tests-from-datasets** runs it once per row of a CSV, sheet or
  database table.
- `postman fn` builds code-based workflows when steps need real code between
  calls. Read `postman fn --help`.

The collection's file shapes are in **postman:verify-an-api-change**'s collection file reference.

## Verification

Run it once against a safe target, such as a sandbox or the dry-run mode, and
report what it did: counts, the first failure if any, and the exit code. Then
run it a second time and report that it changed nothing new.
