---
name: write-and-debug-graphql
description: Use when writing, debugging or testing GraphQL queries, mutations or subscriptions, inspecting or changing a GraphQL schema, or working out why a GraphQL call returns errors or nulls with an HTTP 200. Starts from the live or published schema, validates the document against it, and reads the errors array instead of trusting the status code. Use for requests such as "write a query for the user's orders", "why does this mutation return null" or "what does this GraphQL API expose".
---

# Write and debug GraphQL

GraphQL usually answers `200` even when the operation failed. The truth is in
the `errors` array and in which fields came back `null`.

1. **Get the schema first,** by introspection or from the SDL the owner
   publishes. Some production servers disable introspection, so ask for the
   SDL.
2. **Write against the schema.** Use the exact field names, required
   arguments, input types and enums. Pass values as variables, not by
   splicing strings into the document.
3. **Validate before sending.** Most errors are schema mismatches that
   validation catches without a network call.
4. **Read the response fully.** `data` and `errors` can both be present. An
   error's `path` names the field that failed, and a nullable parent becomes
   `null` when a child fails. Partial data is not success.
5. **Ask only for what the code uses.** Large selections cost the server and
   can trip query-cost limits. Page through connections the way the schema
   defines.
6. **When changing a schema,** removing or renaming a field or argument,
   or making it non-null, breaks callers. Deprecate with `@deprecated` first;
   see **postman:make-a-breaking-change**.

## With Postman

- `postman request graphql <url> --introspect` prints the schema as SDL, and
  `--schema <file-or-url>` loads one when introspection is off.
- `postman request graphql <url> --query @op.graphql --variables @vars.json`
  sends an operation. `--script-after-response` asserts with `pm.test`, and
  failed assertions change the exit code. Subscriptions stream with `--json`.
  `postman request graphql --help` has the rest.
- A saved `graphql-request` file keeps the query, variables and scripts for
  reruns. Its fields are in
  [reference/graphql-request-files.md](reference/graphql-request-files.md).

## Verification

Report the schema source, the operation and variables, and the `data` and
`errors` returned, plus the assertions that passed. Say if any field came back
`null` and why.
