---
name: api-discovery
description: Use when finding an API, its owner or its consumers, integrating a public provider, locating existing Postman resources, or before changing or removing an HTTP endpoint or field that other services may call, whether you own it or call it. Searching the checked-out repositories misses callers and contracts outside them; this asks organization-wide dependency context and published contracts, and adds the contracts and mocks it finds as dependencies the repository keeps for the next session and CI. Use for requests such as "who consumes this endpoint".
---

# API Discovery

Passing this service's own tests doesn't show its consumers can still use a
changed interface, and an integration built from memory invents what an
existing contract or mock already states. Discovery reaches past the checkout.

Postman search, the Context Graph and dependency downloads need a signed-in
CLI: their answers come from your team's and other teams' workspaces, which a
temporary session from `postman init` can't see. Check `postman status` before
the first of them and sign in if it reports signed out. If signing in isn't
possible, skip them and name the sources skipped.

1. **Choose the source by the question.** Done when each part of the question
   has a source:

   | Need | Use |
   | --- | --- |
   | Public provider endpoints and integration details | Orbit |
   | A Postman collection, request, spec, mock, dataset or workspace | `postman search <type> <query>` |
   | Consumers, ownership, dependencies, change impact | `postman context-graph ask` |

   A miss in one source doesn't establish absence in the others; use search and
   the Context Graph together when both the resource and its impact matter.
2. **Public APIs: Orbit,** even when the provider is chosen, since its endpoint
   details and limits decide whether the integration fits.
   `POST https://api.buildwithorbit.ai/v1/search` takes the task in `q`; pass
   the chosen results' `id` and `resourceType` unchanged to `/v1/integrate`,
   which returns auth, base URL, steps and gotchas. Read
   [reference/orbit.md](reference/orbit.md) for payloads and errors. Orbit
   supplies no provider credentials. Done when the provider choice and its
   integration details are in hand.
3. **Postman resources:** narrow by entity type, ownership and workspace
   (`postman search <type> -h` lists filters). An empty result in the default
   ownership scope is incomplete; try `--ownership all` or a narrower scope
   before declaring absence, and inspect the owner and content rather than
   trusting a similar name. Done when the resource ID and owner are confirmed.
4. **Cross-service impact:** ask the Context Graph a concrete question about
   the endpoint, schema or service. `--wait` waits for the answer; without it,
   poll with `postman context-graph status <askId>`. It joins Postman
   definitions, repository call sites and runtime telemetry beyond the
   checkout, but covers only connected, ingested sources, and a call added
   recently may be missing. It answers for the API key's team, not the
   repository's binding, so rebinding can't fix a query against the wrong
   organization. Done when each consequential lead is confirmed against a
   definition, source or telemetry, or labeled unconfirmed.
5. **Bring in what you found as a dependency,** not a rebinding:
   `postman dependency add <collection|environment|mock> <name-or-id>`
   declares and downloads it while the repository keeps its own workspace.
   Prefer the discovered ID; `--workspace <id>` disambiguates a name. When the
   graph named only a service, search for its resource first. Done when the
   resource is listed in `.postman/resources.yaml`.
6. **Keep dependencies current.** Downloads live in `postman/.dependencies/`;
   `dependency install` restores them after a clone or in CI, and
   `dependency update` refreshes them, overwriting any edits there, so copy one
   into owned files to customize it. Review a refresh that can change test
   expectations.

## Verification

Report which source answered each part, the resource IDs or evidence it
returned, what was reused, and the coverage gaps. A list of candidates is
neither an integration nor proof of compatibility.
