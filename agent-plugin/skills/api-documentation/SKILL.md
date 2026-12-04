---
name: api-documentation
description: Use when defining or improving an API contract, generating docs from a spec or collection, publishing docs, or checking how well AI agents can call an API. Writes the inputs, auth, errors and examples that callers, tests and mocks reuse, and scores agent readiness before and after. Use for requests such as "publish API docs" or "is this API ready for agents".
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
5. **Score agent readiness** when the goal is how well agents can use the API:
   choosing an operation, supplying valid inputs, recovering from an error.
   Skip it for a typo fix or a change that touches neither. Score the artifact
   consumers use: `postman collection ai-readiness <path-or-id>` for a
   collection, a local v3 directory included, or `postman spec ai-readiness
   <path-or-id>` for a spec, rather than generating a collection just to score
   it. Read `readiness` and its bucket (Limited, Fair, Good, Excellent) apart
   from `confidence`: low confidence means signals couldn't be measured, so a
   high score can still hide gaps. Close the gaps that change a caller's
   behavior (unclear required inputs, missing auth, errors with no recovery)
   from established behavior, since invented certainty raises the score while
   misleading agents. Rescore the edited artifact. Done when you have the
   before and after scores and the gaps still open. A `--min-score` gate
   belongs in CI (**ci-integration**).
6. **Deliver to the audience.** Local files serve Git review; a workspace push
   shares them with teammates and doesn't publish a public page or change
   permissions. A public documentation link goes through
   **postman-mcp-server**'s documentation workflow, after the audience is
   settled (a pause in **api-engineer**'s Autonomy). Done when the files are
   committed, or the published link and its visibility are in hand.

## Verification

The edited artifact parses (`postman spec lint` or `postman collection lint`)
and its examples agree with the contract. For a publication, open the page and
report its actual link and visibility; an upload alone doesn't show readers
usable docs. For a readiness score, report the target, whether it read a
collection or a spec, the score, bucket and confidence before and after, and
the gaps left; a readiness score measures consumability, not live
correctness. Name any behavior left undocumented or unverified.
