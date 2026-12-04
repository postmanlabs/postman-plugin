---
name: api-mocking
description: Use when something needs an API that isn't built or reachable yet (a frontend, client or demo), when other teams should build against your API before it ships, or when asked to mock an API or fake a backend. Finds, builds, runs and publishes a stand-in for one API — a published mock when its owner or a verified publisher has one, otherwise one built from its spec or collection, stateful when callers write then read, answering with real records from a sheet or database. To run your own code against the services it calls, use api-simulation. Covers `postman mock` and `postman dependency add mock`.
---

# API Mocking

A mock is a folder, `config.yaml` plus a handler such as `default.js`, that
answers like an API. The handler is a Node HTTP server that calls
`listen(process.env.PORT)`. It loads as CommonJS even in an ESM project, so
use `require`. It lives in `postman/mocks/<name>/` and runs with
`postman mock run`, no sign-in needed; `mock push` puts it in a workspace for
other teams to pull, and `mock deploy` serves it at a URL.

Several APIs at once, for a service, a frontend or a test suite, is
**api-simulation**, which gets each member's mock here.

## Use a published mock first

A maintained mock encodes the owner's contract and state; yours encodes a
guess. Searching needs a signed-in CLI (**api-discovery**); signed out, build
one and say the search was skipped.

1. **Find it.** Done when you have a mock ID or have searched both ways:
   - **Another team's service:** `postman search workspaces "<service>" -o json`,
     naming the service as your code does, not by what it returns (a
     description matches lookalikes). Prefer a Git-connected workspace
     (`isGitConnected`) named for the service, then
     `postman mock list -w <workspaceId> --json`. `postman search mocks` misses
     some, and a same-named mock in another workspace isn't the owner's.
   - **A third-party API:** `postman search mocks "<provider>" --ownership all -o json`.
     The workspace holding one is rarely named for the provider, and the
     default ownership searches only your organization. Prefer a `codeMock`
     named for the provider from a verified organization
     (`organization.isVerified`).

   A `classicMock` only replays a collection's saved examples and `postman mock`
   can't pull it: call it at `https://<mockId>.mock.pstmn.io` with
   `postman request`, or generate a code mock from its collection.
2. **Pull it** with `postman dependency add mock <mockId>` and run the folder it
   writes with `postman mock run`, unchanged. Commit `postman/.dependencies/`
   when CI should run it signed out; otherwise CI restores it with
   `dependency install`, which needs a sign-in. `dependency update` overwrites
   that folder, so copy a mock to `postman/mocks/` to change it. A mock is code
   that runs as you; pull only from publishers you trust. Done when
   `postman mock run` prints its URL.

## Or build one that behaves like the real API

Callers shouldn't be able to tell the difference on the paths they use.

- **Start from the contract.** `postman mock generate <spec or collection>`
  writes each documented response. It's a replay: a `POST` and a later `GET`
  share nothing, and it answers any request, even one that breaks the contract.
  `x-mock-response-code` picks only a documented status (others get the default
  200), so put the errors callers handle (the 404, 409, 400) in the contract.
  From a spec it serves the server URL's base path (`/v2/...`); from a
  collection, routes start after the base-URL variable. `--update` regenerates
  the handler over your edits. With no contract, write it from how your code
  calls the API and say what you assumed.
- **Set `interceptRequests: true` in `config.yaml`.** Without it `req.body` and
  `req.query` are undefined, `x-mock-session` is ignored, and a throw in an
  async handler kills the mock instead of answering `500`.
- **Make it stateful when callers write then read.** Keep records in
  `pm.state`, seed them on first use, add a reset route so a test starts clean,
  and answer an unknown id with the real 404. Every `mock run` starts empty.
  Locally all callers share one state unless each sends `x-mock-session: <id>`.
- **Scenarios** are named handlers in `config.yaml`'s `scenarios` list, picked
  per request with `x-mock-scenario: <name>`.
- **Answer from real records** in a sheet, CSV or database:
  [reference/records.md](reference/records.md).

## Check it against the contract

`postman mock run` prints the URL it bound; a busy port moves unless you pass
`--port`, so take the URL from that line. Nothing reloads: restart after an
edit.

Call it with requests from the contract, not from the handler you just wrote:
`postman request`, or the API's collection with
`postman collection run <collection> --use-mock "{{baseUrl}} mock:postman/mocks/<name>"`.
That replaces the variable's whole value, base path included, so a mock from a
spec that serves `/v2/...` answers `404`; start that one with
`--mock <path> --port <n>` and pass `--env-var "baseUrl=http://localhost:<n>/v2"`.
The mock accepts a wrong call, so check your own calls against the spec itself.

## Publish it

Pushing it for other teams or deploying it at a URL:
[reference/publish.md](reference/publish.md).

## Verification

Done when you've called it and seen a documented error come back, a valid
scenario change the response, and a `POST` then `GET` show state where it
should. Report where it runs and who can call it, where it lives (the checkout,
a workspace or a mock server), and what you assumed, so the reviewer can tell
responses taken from the contract from guessed ones.
