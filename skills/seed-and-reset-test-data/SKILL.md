---
name: seed-and-reset-test-data
description: Use when tests, demos or environments need known data put in place through an API (users, accounts, orders, products) and removed afterwards, or when tests interfere with each other through shared data. Seeds through the public API so the data is valid, tags everything a run creates, and cleans up even when the run fails. Use for requests such as "create test users before the suite runs", "reset the staging data" or "our API tests fail when run twice".
---

# Seed and reset test data through APIs

Tests that share data fail in ways that depend on order and timing. Give each
run its own data, create it in a way the API accepts, and remove it when the
run is done.

1. **Seed through the API,** not by writing to the database directly. The API
   enforces the rules real data follows, and the seed exercises those rules.
2. **Make each run unique.** Add a run id to names, emails and keys, so
   parallel and repeated runs don't collide.
3. **Record what you create.** Keep the ids the API returns, so cleanup
   deletes exactly those and nothing else.
4. **Make seeding idempotent.** Look up before creating, or upsert, so a
   rerun after a crash doesn't duplicate.
5. **Clean up even on failure.** Run teardown whether or not the tests passed.
   Have a sweep that removes anything tagged with an old run id.
6. **Never seed or reset production.** Confirm the target before any bulk
   create or delete.

## With Postman

- A collection can be the seed: requests that create records, with
  after-response scripts that store each id, such as
  `pm.collectionVariables.set("userId", ...)`. A teardown folder deletes by
  those ids. `postman collection run <collection> -e <environment>` runs it
  against the chosen target. File shapes are in **postman:verify-an-api-change**'s collection file reference.
- Seed many records from one source with
  **postman:drive-tests-from-datasets**: one create request, run once per row.
- `--bail` stops at the first failure and skips a teardown request at the
  end. When leftover data matters, run teardown as a separate step that
  always runs.
- For a stand-in that starts from seeded data on every run, instead of a real
  service, use **postman:run-against-mocks**.

## Verification

Report the target, what was created (with counts and the run id), and that
cleanup removed it, by querying for leftovers. Name any record cleanup
couldn't remove.
