---
name: design-an-endpoint
description: Use when adding an endpoint or changing what an existing one accepts or returns (fields, status codes, errors, auth, pagination, limits), however small the code edit. Settles the contract before the code, so an intended change can be told from a regression and callers, tests and mocks share one definition. Not for refactors that keep behavior or for changes that remove or rename something callers use (that is postman:make-a-breaking-change). Use for requests such as "add a refunds endpoint" or "return the user's plan in this response".
---

# Design or change an endpoint

The contract is what callers rely on. Write it first and the code has a target,
the tests have expectations, and a reviewer can see the change in one place.

1. **Start from the existing contract.** Find the spec, collection or the
   handlers and tests that define the endpoint today. Change it where behavior
   changes, and keep it in the repo beside the code.
2. **Write the change as a contract:** method and path, request fields with
   types and which are required, response fields, every status code with its
   error body, auth and scopes, pagination, idempotency and side effects.
3. **Design for the caller.** Use the conventions the API already has for
   naming, errors, paging and versioning. Make additions optional so existing
   callers keep working. Flag choices that make callers' code harder or later
   changes breaking, with the tradeoff.
   [reference/rest-api-best-practices.md](reference/rest-api-best-practices.md)
   helps when a choice affects usability or compatibility.
4. **Add examples for the cases callers handle,** errors included. A success
   example alone hides the failure path, and examples become mock responses.
5. **Implement to the contract,** then check the implementation against it.
   See **postman:verify-an-api-change**.

If the change removes, renames or retypes something callers use, it is a
breaking change. Stop and use **postman:make-a-breaking-change**.

## With Postman

- An OpenAPI spec describes the interface for tools. A collection adds
  runnable requests, examples and assertions. When both exist, pick one as the
  source and generate the other: `postman spec generate collection <spec>` or
  `postman collection generate spec <collection>`. Inspect the result before it
  replaces a maintained file. Scripts and examples carry knowledge. Request,
  example and definition file shapes are in **postman:verify-an-api-change**'s collection file reference.
- `postman spec lint <spec>` checks the spec's structure, and with a
  workspace it applies the team's governance rules.
- `postman mock generate <spec-or-collection>` turns the contract into a mock
  that callers can build against before the code exists. See
  **postman:share-an-api**.

## Verification

Report the contract change, where it lives, and the checks that show the
implementation matches it. Separate what you decided from what you assumed,
and list open design questions.
