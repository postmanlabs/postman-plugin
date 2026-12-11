---
name: find-api-owners-and-callers
description: Use when you need to know who owns an API, which services call an endpoint or field, what a service depends on, or what a change could break beyond this repository, or when looking for an existing collection, spec or mock in your organization. Searching the checked-out code misses callers in other repositories, so this asks organization-wide sources and confirms what they say before acting on it. Use for requests such as "who consumes this endpoint", "which team owns the billing API" or "what calls this field".
---

# Find who owns or calls an API

The checkout shows the callers inside it. The callers that break are usually
in another repository, another team's workspace, or only visible in traffic.

1. **Start with the question:** owner, callers, dependencies or impact of a
   specific change. Name the endpoint, field or service exactly.
2. **Search the checkout first.** It is fast and exact for what it holds.
3. **Then ask organization-wide sources:** service catalogs, API registries,
   code search across repositories, traces and gateway logs.
4. **Confirm before acting.** Organization-wide sources are only as complete
   as what was connected to them. Open the call site, contract or traffic
   behind each lead. A new caller may not be indexed yet.
5. **A miss is not absence.** Say which sources were searched and which were
   not.

## With Postman

These need a signed-in CLI, because they read your team's and other teams'
workspaces. Check `postman status` first. If signing in isn't possible, skip
them and say so.

- `postman context-graph ask "<question>" --wait` answers ownership,
  dependency and impact questions from Postman definitions, repository call
  sites and runtime telemetry across your organization. Ask about a repository
  by its `git remote` name, because a close name can match another repository.
  It uses the signed-in API key's team.
- `postman search <requests|collections|specs|mocks|workspaces> "<query>"`
  finds concrete resources. Widen with `--ownership all` before you declare
  something absent. Check the owner and content; a similar name isn't enough.
- `postman dependency add <collection|environment|mock> <id>` brings another
  team's resource into this repository as a dependency, recorded in
  `.postman/resources.yaml`, without taking ownership of it.
  `postman dependency install` restores dependencies in CI.

## Verification

Report the question, each source asked and what it returned, the leads you
confirmed and how, and the sources you couldn't search.
