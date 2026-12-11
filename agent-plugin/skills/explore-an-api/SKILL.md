---
name: explore-an-api
description: Use when you need to learn what an unfamiliar API offers before writing code against it, whether public, partner or another team's internal API, and whatever its protocol. Finds its real contract, sends a few read-only calls to see actual responses, and writes down what the code can rely on, instead of guessing from memory or loading a whole vendor spec. Use for requests such as "what can this API do", "how does the Acme API work" or "which endpoint gives me X".
---

# Explore an API

The goal is a short, correct picture of the parts of the API the task needs:
the operations, how to authenticate, what a real response looks like, and what
goes wrong. Memory of an API is often a version out of date, and a full vendor
spec costs more context than the task needs.

1. **Find the contract before calling anything.** In order of trust: a spec or
   collection the owner publishes, the owner's reference docs, the client code
   already in the repo, then examples elsewhere. Note which source each fact
   came from.
2. **Narrow to the task.** List only the operations the task touches, with
   their required inputs, auth and the errors they document. Ignore the rest.
3. **Send read-only calls.** A real response shows field names, nulls, date
   formats and pagination the docs leave out. Stick to `GET`, list and
   describe operations, or a sandbox, until the user has agreed to writes.
4. **Record what you learned** where the code will be written: base URL, auth
   scheme, the response shape you saw, limits, and open questions.

## With Postman

- **Public APIs.** Orbit returns the task-relevant endpoints, auth and gotchas
  of a public API in a short brief; see **postman:integrate-a-third-party-api**.
  `postman search collections "<api>" --ownership all` finds collections the
  provider or the community published. Prefer a verified publisher.
- **Your organization's APIs.** `postman search <type> "<name>"` finds
  collections, specs and mocks in your team's workspaces, and
  `postman describe` reads a collection's folders, requests and saved
  responses without downloading it. Both need a signed-in CLI. When the
  question is who owns or calls the API, use **postman:find-api-owners-and-callers**.
- **Sending calls.** `postman request` sends HTTP, `postman request grpc
  --list-methods` lists a gRPC server's methods and `postman request graphql
  --introspect` prints a GraphQL schema. See **postman:call-and-debug-apis**.

A search miss is not proof an API is absent: widen the ownership scope or try
the service's own name before you say so.

## Verification

Report the operations the task needs, the source of each fact, the responses
you actually saw, and what is still unknown. Mark any fact you did not observe
or read in the owner's contract as an assumption.
