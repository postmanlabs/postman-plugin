---
name: api-documentation
description: Use when defining or improving an API contract, generating documentation from a collection or OpenAPI spec, publishing API docs, or sharing a documentation link. Makes auth, inputs, responses, and examples reusable by callers, tests, and mocks. Use for requests such as "publish API docs".
---

# API Documentation

A maintained **contract** lets callers integrate without reading the
implementation, and its examples become the mocks and tests that check it. It
lives beside the code: the spec under `postman/specs/`, the requests, examples
and tests generated from it under `postman/collections/`, so a reviewer reads
a changed guarantee beside the code that implements it.

1. **Start from the source of truth.** An OpenAPI spec describes the interface
   for tooling; a collection adds runnable requests, examples and assertions.
   Keep both when both uses matter, with one direction of generation so they
   don't compete. When several specs could be authoritative,
   `postman init --json --spec <path>` records the one that is. Done when you
   can name the authoritative file.
2. **Generate the collection from an authoritative spec** with
   `postman spec generate collection <spec-path-or-id> -n "<collection-name>"`.
   Done when you've compared the result with any existing collection, keeping
   its maintained scripts and examples, before replacing it.
3. **Describe what changes a caller's decision:** required and optional
   inputs, auth and scopes, response guarantees, pagination, retryable
   failures, side effects. Take guarantees from the agreed contract or
   verified behavior, and label an unresolved design choice as unresolved.
   Use [REST design guidance](reference/rest-api-best-practices.md) when a
   choice affects usability or compatibility. Done when each operation states
   each of these that applies.
4. **Save examples for the consequential cases,** errors included: a
   success-only example hides the failure path callers must handle, and the
   mock built from it. **collection-schema-v3** has the file shapes;
   **variables** keeps credentials out of examples. Done when each documented
   error has an example.
5. **Deliver to the audience.** Local files serve Git review; a workspace push
   shares them with teammates and doesn't publish a public page or change
   permissions. A public documentation link goes through
   **postman-mcp-server**'s documentation workflow, after the audience is
   settled (a pause in **api-engineer**'s Autonomy).

## Verification

The edited artifact parses (`postman spec lint` or `postman collection lint`)
and its examples agree with the contract. For a publication, open the page and
report its actual link and visibility; an upload alone doesn't show readers
usable docs. Name any behavior left undocumented or unverified.
